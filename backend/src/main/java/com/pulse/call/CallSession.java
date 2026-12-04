package com.pulse.call;

import java.time.Instant;

public class CallSession {
    private final String id;
    private final String callerId;
    private final String listenerId;
    private final String listenerName;
    private final Instant startedAt;
    private final String idempotencyKey;

    private Instant endedAt;
    private CallStatus status;
    private long billedMinutes;
    private int totalCharged;
    private EndReason endReason;

    public CallSession(
            String id,
            String callerId,
            String listenerId,
            String listenerName,
            Instant startedAt,
            String idempotencyKey,
            long billedMinutes,
            int totalCharged) {
        this.id = id;
        this.callerId = callerId;
        this.listenerId = listenerId;
        this.listenerName = listenerName;
        this.startedAt = startedAt;
        this.idempotencyKey = idempotencyKey;
        this.status = CallStatus.ACTIVE;
        this.billedMinutes = billedMinutes;
        this.totalCharged = totalCharged;
    }

    public String getId() {
        return id;
    }

    public String getCallerId() {
        return callerId;
    }

    public String getListenerId() {
        return listenerId;
    }

    public String getListenerName() {
        return listenerName;
    }

    public Instant getStartedAt() {
        return startedAt;
    }

    public String getIdempotencyKey() {
        return idempotencyKey;
    }

    public Instant getEndedAt() {
        return endedAt;
    }

    public CallStatus getStatus() {
        return status;
    }

    public long getBilledMinutes() {
        return billedMinutes;
    }

    public int getTotalCharged() {
        return totalCharged;
    }

    public EndReason getEndReason() {
        return endReason;
    }

    public void recordMinuteBilled(int rate) {
        this.billedMinutes += 1;
        this.totalCharged += rate;
    }

    public void end(Instant endedAt, EndReason reason) {
        this.status = CallStatus.ENDED;
        this.endedAt = endedAt;
        this.endReason = reason;
    }
}
