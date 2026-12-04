# Design Notes — Pulse

## Key Design Decisions

1. **Debit on Connect (₹1 upfront for Minute 1)**
   - On `POST /calls`, the server immediately checks `balance >= 1` and debits `₹1` for the first started minute (`billed_minutes = 1`).
   - Why: Avoids a separate "hold vs. settle" two-phase state machine while guaranteeing a caller with `₹0` cannot connect.

2. **Started-Minute Billing & Zero-Balance Auto-End**
   - On each `POST /calls/:id/heartbeat`, the server computes:
     - `elapsed_seconds = floor((now - started_at) / 1000)`
     - `started_minutes = floor(elapsed_seconds / 60) + 1`
     - `delta = started_minutes - call.billed_minutes`
   - Multiple heartbeats in the same minute have `delta <= 0`, so no extra charge occurs.
   - When a new minute starts (`delta > 0`) and the wallet has `₹0`, `tryDebit(1)` fails and the server immediately marks the call `ended` (`end_reason = "insufficient_balance"`) with **no extra debit**.

3. **Double-Tap Safety on Start Call**
   - The frontend disables the Call button via a `useRef` lock and generates a per-tap `idempotency_key`.
   - The backend checks both `(caller_id, idempotency_key)` and any existing `active` call for that caller inside a `synchronized` method, returning the existing call instead of creating a second one.

4. **Server as Source of Truth + Testable Clock**
   - `CallService` injects `java.time.Clock` so JUnit tests advance time deterministically (`0s` → `15s` → `61s` → `120s`) without `Thread.sleep()`.
   - The frontend runs a local 1s timer only for smooth UI display and overwrites it with the server's `elapsed_seconds` and `balance` on every heartbeat response.

---

## One Thing AI Got Wrong That I Fixed by Hand

> **Manual hangup (`POST /calls/:id/end`) skipped elapsed-minute reconciliation:**
> The initial `CallService.endCall()` implementation marked the call `ENDED` immediately without reconciling elapsed started minutes since the last heartbeat. If a caller connected at `0s` (`₹1` billed) and manually hung up at `65s` before the next 15s heartbeat fired, the call would end having billed only `₹1` instead of `₹2`.
>
> I extracted a shared `reconcileStartedMinutes(...)` helper used by both `heartbeat()` and `endCall()` so manual hangup reconciles all payable started minutes up to `now` without ever overdrawing the wallet.

## Known Limitations

- Storage is in-memory (`ConcurrentHashMap`), so restarting the backend resets balances and calls to the initial seed state.
- `CallService` synchronizes billing per service instance; multi-instance horizontal scaling would require database row locks or distributed locks.
- `pulse.auth.dev-otp-enabled=true` is enabled in `application.properties` for local development/demo and should be set to `false` in production.
