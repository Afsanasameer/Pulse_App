package com.pulse.call;

import com.pulse.auth.User;
import com.pulse.config.ApiException;
import com.pulse.listener.ListenerService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class CallBillingTest {

    private MutableClock clock;
    private CallService callService;
    private User caller;

    @BeforeEach
    void setUp() {
        clock = new MutableClock(Instant.parse("2026-12-04T10:00:00Z"));
        ListenerService listenerService = new ListenerService();
        callService = new CallService(clock, listenerService);
        caller = new User("caller-1", "+910000000001", 0);
    }

    @Test
    void doubleHeartbeatInSameMinuteResultsInOnlyOneCharge() {
        caller.credit(5);

        CallService.CallResponse started = callService.startCall(caller, ListenerService.SEEDED_LISTENER_ID, "key-1");
        assertEquals(1, started.total_charged());
        assertEquals(4, started.balance());

        clock.advanceSeconds(15);
        CallService.CallResponse hb1 = callService.heartbeat(caller, started.id());
        assertEquals(1, hb1.total_charged());
        assertEquals(4, hb1.balance());
        assertEquals("active", hb1.status());

        clock.advanceSeconds(15);
        CallService.CallResponse hb2 = callService.heartbeat(caller, started.id());
        assertEquals(1, hb2.total_charged());
        assertEquals(4, hb2.balance());
        assertEquals("active", hb2.status());
    }

    @Test
    void sixtyOneSecondCallBillsTwoRupees() {
        caller.credit(5);

        CallService.CallResponse started = callService.startCall(caller, ListenerService.SEEDED_LISTENER_ID, "key-61");
        clock.advanceSeconds(61);

        CallService.CallResponse hb = callService.heartbeat(caller, started.id());
        assertEquals(61, hb.elapsed_seconds());
        assertEquals(2, hb.billed_minutes());
        assertEquals(2, hb.total_charged());
        assertEquals(3, hb.balance());
    }

    @Test
    void callAutoEndsAtZeroBalanceWithNoExtraDebit() {
        caller.credit(1);

        // 0s: minute 1 debited -> balance ₹0, caller gets the paid minute
        CallService.CallResponse started = callService.startCall(caller, ListenerService.SEEDED_LISTENER_ID, "key-zero");
        assertEquals(0, started.balance());
        assertEquals(1, started.total_charged());
        assertEquals("active", started.status());

        // 15s: still in paid minute 1
        clock.advanceSeconds(15);
        CallService.CallResponse hb1 = callService.heartbeat(caller, started.id());
        assertEquals("active", hb1.status());
        assertEquals(0, hb1.balance());
        assertEquals(1, hb1.total_charged());

        // 60s: minute 2 begins, balance is ₹0 -> auto-ends with no extra debit
        clock.advanceSeconds(45);
        CallService.CallResponse autoEnded = callService.heartbeat(caller, started.id());
        assertEquals("ended", autoEnded.status());
        assertEquals("insufficient_balance", autoEnded.end_reason());
        assertEquals(0, autoEnded.balance());
        assertEquals(1, autoEnded.total_charged());
    }

    @Test
    void heartbeatAfterCallTerminationDoesNotDebitAgain() {
        caller.credit(2);

        CallService.CallResponse started = callService.startCall(caller, ListenerService.SEEDED_LISTENER_ID, "key-after");
        clock.advanceSeconds(120);
        CallService.CallResponse autoEnded = callService.heartbeat(caller, started.id());
        assertEquals("ended", autoEnded.status());
        assertEquals(2, autoEnded.total_charged());
        assertEquals(0, autoEnded.balance());

        // Further heartbeat after termination must not debit or change state
        clock.advanceSeconds(60);
        CallService.CallResponse afterTermination = callService.heartbeat(caller, started.id());
        assertEquals("ended", afterTermination.status());
        assertEquals(2, afterTermination.total_charged());
        assertEquals(0, afterTermination.balance());
    }

    @Test
    void doubleTapStartCallIsIdempotentAndDoesNotDoubleDebit() {
        caller.credit(5);

        CallService.CallResponse first = callService.startCall(caller, ListenerService.SEEDED_LISTENER_ID, "tap-1");
        CallService.CallResponse second = callService.startCall(caller, ListenerService.SEEDED_LISTENER_ID, "tap-1");
        CallService.CallResponse thirdWithoutKey = callService.startCall(caller, ListenerService.SEEDED_LISTENER_ID, null);

        assertEquals(first.id(), second.id());
        assertEquals(first.id(), thirdWithoutKey.id());
        assertEquals(4, caller.getBalance());
    }

    @Test
    void manualHangupReconcilesElapsedMinutesAndStopsFutureBilling() {
        caller.credit(5);

        CallService.CallResponse started = callService.startCall(caller, ListenerService.SEEDED_LISTENER_ID, "key-hangup");
        assertEquals(1, started.total_charged());
        assertEquals(4, started.balance());

        // Hang up at 65s without an intermediate heartbeat -> must reconcile minute 2
        clock.advanceSeconds(65);
        CallService.CallResponse ended = callService.endCall(caller, started.id());
        assertEquals("ended", ended.status());
        assertEquals("user_hangup", ended.end_reason());
        assertEquals(65, ended.elapsed_seconds());
        assertEquals(2, ended.billed_minutes());
        assertEquals(2, ended.total_charged());
        assertEquals(3, ended.balance());

        // Subsequent heartbeat after manual hangup must not charge again
        clock.advanceSeconds(60);
        CallService.CallResponse postEnd = callService.heartbeat(caller, started.id());
        assertEquals("ended", postEnd.status());
        assertEquals(2, postEnd.total_charged());
        assertEquals(3, postEnd.balance());
    }

    @Test
    void concurrentHeartbeatRequestsChargeEachPayableMinuteExactlyOnce() throws Exception {
        caller.credit(5);
        CallService.CallResponse started = callService.startCall(caller, ListenerService.SEEDED_LISTENER_ID, "key-concurrent");

        // Advance to minute 2 (65s)
        clock.advanceSeconds(65);

        int threads = 8;
        ExecutorService pool = Executors.newFixedThreadPool(threads);
        CountDownLatch ready = new CountDownLatch(threads);
        CountDownLatch go = new CountDownLatch(1);
        List<Future<CallService.CallResponse>> futures = new ArrayList<>();

        for (int i = 0; i < threads; i++) {
            futures.add(pool.submit(() -> {
                ready.countDown();
                go.await();
                return callService.heartbeat(caller, started.id());
            }));
        }

        ready.await();
        go.countDown();

        for (Future<CallService.CallResponse> f : futures) {
            CallService.CallResponse res = f.get();
            assertEquals(2, res.billed_minutes());
            assertEquals(2, res.total_charged());
            assertEquals(3, res.balance());
        }
        pool.shutdown();
        assertEquals(3, caller.getBalance());
    }

    @Test
    void startCallWithInsufficientWalletBalanceIsRejected() {
        ApiException ex = assertThrows(
                ApiException.class,
                () -> callService.startCall(caller, ListenerService.SEEDED_LISTENER_ID, "key-empty")
        );
        assertEquals(HttpStatus.PAYMENT_REQUIRED, ex.getStatus());
        assertEquals(0, caller.getBalance());
    }

    private static final class MutableClock extends Clock {
        private Instant instant;

        private MutableClock(Instant initial) {
            this.instant = initial;
        }

        void advanceSeconds(long seconds) {
            this.instant = this.instant.plusSeconds(seconds);
        }

        @Override
        public ZoneId getZone() {
            return ZoneId.of("UTC");
        }

        @Override
        public Clock withZone(ZoneId zone) {
            return this;
        }

        @Override
        public Instant instant() {
            return instant;
        }
    }
}
