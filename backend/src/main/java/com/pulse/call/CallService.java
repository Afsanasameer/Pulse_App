package com.pulse.call;

import com.pulse.auth.User;
import com.pulse.config.ApiException;
import com.pulse.listener.Listener;
import com.pulse.listener.ListenerService;
import com.pulse.wallet.WalletService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class CallService {

    public static final int RATE_PER_MINUTE = 1;

    private final Clock clock;
    private final ListenerService listenerService;
    private final WalletService walletService;
    private final Map<String, CallSession> callsById = new ConcurrentHashMap<>();
    private final Map<String, String> activeCallByCaller = new ConcurrentHashMap<>();
    private final Map<String, String> idempotencyToCallId = new ConcurrentHashMap<>();
    private final Map<String, List<String>> callIdsByCaller = new ConcurrentHashMap<>();

    public CallService(Clock clock, ListenerService listenerService) {
        this(clock, listenerService, new WalletService(clock));
    }

    @Autowired
    public CallService(Clock clock, ListenerService listenerService, WalletService walletService) {
        this.clock = clock;
        this.listenerService = listenerService;
        this.walletService = walletService;
    }

    public synchronized CallResponse startCall(User caller, String listenerId, String idempotencyKey) {
        if (idempotencyKey != null && !idempotencyKey.isBlank()) {
            String existingId = idempotencyToCallId.get(caller.getId() + ":" + idempotencyKey.trim());
            if (existingId != null) {
                CallSession existing = callsById.get(existingId);
                if (existing != null) {
                    return toResponse(existing, caller, clock.instant());
                }
            }
        }

        String activeId = activeCallByCaller.get(caller.getId());
        if (activeId != null) {
            CallSession activeCall = callsById.get(activeId);
            if (activeCall != null && activeCall.getStatus() == CallStatus.ACTIVE) {
                return toResponse(activeCall, caller, clock.instant());
            }
        }

        Listener listener = listenerService.findById(listenerId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Listener not found"));

        if (!caller.tryDebit(RATE_PER_MINUTE)) {
            throw new ApiException(HttpStatus.PAYMENT_REQUIRED, "Insufficient wallet balance to start call");
        }

        Instant now = clock.instant();
        String callId = "call-" + UUID.randomUUID().toString().substring(0, 8);
        CallSession session = new CallSession(
                callId,
                caller.getId(),
                listener.id(),
                listener.name(),
                now,
                idempotencyKey,
                1,
                RATE_PER_MINUTE
        );

        callsById.put(callId, session);
        activeCallByCaller.put(caller.getId(), callId);
        callIdsByCaller
                .computeIfAbsent(caller.getId(), k -> Collections.synchronizedList(new ArrayList<>()))
                .add(callId);
        walletService.recordCallCharge(
                caller.getId(),
                RATE_PER_MINUTE,
                caller.getBalance(),
                listener.name(),
                1
        );
        if (idempotencyKey != null && !idempotencyKey.isBlank()) {
            idempotencyToCallId.put(caller.getId() + ":" + idempotencyKey.trim(), callId);
        }

        return toResponse(session, caller, now);
    }

    public synchronized CallResponse heartbeat(User caller, String callId) {
        CallSession session = requireCallerSession(caller, callId);
        Instant now = clock.instant();

        if (session.getStatus() == CallStatus.ENDED) {
            return toResponse(session, caller, session.getEndedAt());
        }

        boolean endedForBalance = reconcileStartedMinutes(session, caller, now, true);
        Instant refTime = endedForBalance ? session.getEndedAt() : now;
        return toResponse(session, caller, refTime);
    }

    public synchronized CallResponse endCall(User caller, String callId) {
        CallSession session = requireCallerSession(caller, callId);
        Instant now = clock.instant();

        if (session.getStatus() == CallStatus.ENDED) {
            return toResponse(session, caller, session.getEndedAt());
        }

        reconcileStartedMinutes(session, caller, now, false);
        session.end(now, EndReason.USER_HANGUP);
        activeCallByCaller.remove(caller.getId(), session.getId());
        return toResponse(session, caller, now);
    }

    private boolean reconcileStartedMinutes(
            CallSession session,
            User caller,
            Instant now,
            boolean endOnInsufficientBalance) {
        long elapsedSeconds = Math.max(0, Duration.between(session.getStartedAt(), now).getSeconds());
        long startedMinutes = (elapsedSeconds / 60) + 1;
        long deltaMinutes = startedMinutes - session.getBilledMinutes();

        for (long i = 0; i < deltaMinutes; i++) {
            if (!caller.tryDebit(RATE_PER_MINUTE)) {
                if (endOnInsufficientBalance) {
                    session.end(now, EndReason.INSUFFICIENT_BALANCE);
                    activeCallByCaller.remove(caller.getId(), session.getId());
                    return true;
                }
                break;
            }
            session.recordMinuteBilled(RATE_PER_MINUTE);
            walletService.recordCallCharge(
                    caller.getId(),
                    RATE_PER_MINUTE,
                    caller.getBalance(),
                    session.getListenerName(),
                    session.getBilledMinutes()
            );
        }
        return false;
    }

    public synchronized List<CallResponse> getCallHistory(User caller) {
        List<String> ids = callIdsByCaller.get(caller.getId());
        if (ids == null || ids.isEmpty()) {
            return List.of();
        }
        Instant now = clock.instant();
        List<CallResponse> history = new ArrayList<>();
        for (int i = ids.size() - 1; i >= 0; i--) {
            CallSession session = callsById.get(ids.get(i));
            if (session != null) {
                Instant refTime = session.getStatus() == CallStatus.ENDED ? session.getEndedAt() : now;
                history.add(toResponse(session, caller, refTime));
            }
        }
        return history;
    }

    private CallSession requireCallerSession(User caller, String callId) {
        CallSession session = callsById.get(callId);
        if (session == null) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Call not found");
        }
        if (!session.getCallerId().equals(caller.getId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Call does not belong to current caller");
        }
        return session;
    }

    private CallResponse toResponse(CallSession session, User caller, Instant referenceTime) {
        long elapsedSeconds = Math.max(0, Duration.between(session.getStartedAt(), referenceTime).getSeconds());
        return new CallResponse(
                session.getId(),
                session.getListenerId(),
                session.getListenerName(),
                session.getStatus().name().toLowerCase(),
                elapsedSeconds,
                session.getBilledMinutes(),
                session.getTotalCharged(),
                caller.getBalance(),
                session.getEndReason() != null ? session.getEndReason().name().toLowerCase() : null
        );
    }

    public record CallResponse(
            String id,
            String listener_id,
            String listener_name,
            String status,
            long elapsed_seconds,
            long billed_minutes,
            int total_charged,
            int balance,
            String end_reason
    ) {}
}
