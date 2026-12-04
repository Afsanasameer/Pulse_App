# Pulse — Paid Audio-Call App (KNV-ENG-2026-001)

A compact paid audio-call application with a **Java 17 + Spring Boot 3.4 (Maven)** backend and a **React Native (Expo + TypeScript)** frontend.

- **Media**: Mocked (no WebRTC/audio vendor). The backend is the single source of truth for balance, elapsed time, and billing.
- **Billing**: ₹1 per started minute (debited on connect for minute 1; a 61s call bills ₹2; auto-ends at ₹0 with no extra debit).

---

## Features

- **Mock SMS OTP Login**: Phone + 6-digit OTP login (300s expiry, single-use) with a top SMS notification banner in dev mode.
- **Wallet & PulsePay Sandbox**: View balance, add money (`+₹5`, `+₹10`, `+₹20`, or custom) or withdraw via a simulated **PulsePay** checkout (UPI / Card / Bank).
- **Transaction Ledger & Receipts**: Full transaction history (`TOP UP`, `WITHDRAW`, `CALL`) with clickable payment receipts.
- **Listeners & Calling**: Seeded listeners (**Asha** + 6 additional listeners) with double-tap-safe call initiation (`Idempotency-Key` + active-call lock).
- **Server-Driven In-Call Screen**: Live `mm:ss` timer, ~15s server heartbeats, mock Mute/Speaker controls, manual hangup reconciliation, and automatic termination at `₹0` with inline top-up.

---

## Architecture

```mermaid
flowchart LR
    subgraph Frontend["frontend/ (React Native + Expo + TypeScript)"]
        Login["LoginScreen"]
        Home["HomeScreen (Calls / Wallet / Account + BottomNav)"]
        Call["CallScreen + useCallSession (1s timer + 15s heartbeat)"]
        Modals["TopUpModal (PulsePay) & TransactionReceiptModal"]
        API["pulseApi (fetch + Bearer token)"]
        Login --> API
        Home --> API
        Call --> API
        Modals --> API
    end

    subgraph Backend["backend/ (Java 17 + Spring Boot 3.4 + Maven)"]
        Auth["auth/ (AuthController, AuthService, User)"]
        Wallet["wallet/ (WalletController, WalletService, WalletTransaction)"]
        Listener["listener/ (ListenerController, ListenerService)"]
        CallSvc["call/ (CallController, CallService, CallSession)"]
        Config["config/ (Clock bean, CORS, GlobalExceptionHandler)"]
        Store["Thread-Safe In-Memory Stores (ConcurrentHashMap)"]

        Auth --> Store
        Wallet --> Store
        Listener --> Store
        CallSvc --> Store
        CallSvc --> Wallet
        CallSvc --> Config
        Auth --> Config
    end

    API -- "HTTP / JSON" --> Auth
    API -- "HTTP / JSON" --> Wallet
    API -- "HTTP / JSON" --> Listener
    API -- "HTTP / JSON" --> CallSvc
```

---

## Screen-by-Screen Navigation

1. **Login Screen (`LoginScreen`)**:
   - Enter phone number (e.g., `+910000000001`) and tap **Request OTP**.
   - A top **Messages** notification pops up for 8 seconds with your 6-digit OTP (tap **Resend OTP** if it dismisses).
   - Enter the OTP and tap **Verify & Continue**.
2. **Calls Tab (`HomeScreen` → Calls)**:
   - View **Available Listeners** (**Asha**, **Rohan**, **Meera**, **Kabir**, **Priya**, **Arjun**, **Neha**) and **Recent Calls**.
   - Tap **Call** (or **Top up** if balance is `₹0`) to start a call.
3. **Wallet Tab (`HomeScreen` → Wallet)**:
   - Tap **+ Add Money** or **Withdraw** to open the **PulsePay** checkout (select amount + UPI/Card/Bank → simulated gateway processing → confirmation).
   - Switch between **Transactions** and **Call History**; tap any transaction row to view its full **Receipt**.
4. **In-Call Screen (`CallScreen`)**:
   - Shows live `mm:ss` duration, server-synced remaining balance, total billed, **Mute** / **Speaker** toggles, and **End Call**.
   - Automatically ends when balance reaches `₹0` at the next minute boundary, offering an inline **Add Money to Wallet** button.
5. **Account Tab (`HomeScreen` → Account)**:
   - Shows phone number, balance summary, total calls, rate (`₹1 / started minute`), and **Sign Out**.

---

## Prerequisites & Setup

- **Java 17** (`/opt/homebrew/opt/openjdk@17`)
- **Apache Maven 3.x** (`mvn`)
- **Node.js** (`v18+`) & **npm**

### 1. Run Backend

```bash
cd backend
JAVA_HOME=/opt/homebrew/opt/openjdk@17 mvn spring-boot:run
```

Starts on `http://localhost:8080` (or pass `-Dspring-boot.run.arguments=--server.port=8085` if `8080` is busy).

### 2. Run Frontend

```bash
cd frontend
npm install
npm start
```

- **iOS Simulator**: Press `i` (uses `http://localhost:8080`).
- **Android Emulator**: Press `a` (uses `http://10.0.2.2:8080`).
- **Custom Port / Physical Device**:
  ```bash
  EXPO_PUBLIC_API_URL=http://<HOST_OR_LAN_IP>:8085 npm start
  ```

---

## Test Accounts & Top-Up

- **Seeded Caller**: `+910000000001` (starts at `₹0`)
- **Seeded Listener**: `Asha` (`listener-asha`) + 6 additional listeners
- **Top-Up via UI**: **Wallet → + Add Money** → select amount & method → **Pay**.
- **Top-Up via `curl`**:
  ```bash
  curl -s -X POST http://localhost:8080/auth/otp/request -H "Content-Type: application/json" -d '{"phone":"+910000000001"}'
  curl -s -X POST http://localhost:8080/auth/otp/verify -H "Content-Type: application/json" -d '{"phone":"+910000000001","code":"<OTP>"}'
  curl -s -X POST http://localhost:8080/wallet/topups -H "Authorization: Bearer <TOKEN>" -H "Content-Type: application/json" -d '{"amount":5}'
  ```

---

## Automated Tests & Typecheck

```bash
# Backend (16 JUnit 5 & MockMvc tests)
cd backend && JAVA_HOME=/opt/homebrew/opt/openjdk@17 mvn test

# Frontend (TypeScript strict check)
cd frontend && npm run typecheck
```

---

## API Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/auth/otp/request` | Request mock OTP (`dev_otp` when dev mode enabled) |
| `POST` | `/auth/otp/verify` | Verify OTP and receive Bearer token |
| `GET` | `/wallet` | Get caller wallet balance |
| `GET` | `/wallet/transactions` | Get wallet transaction history |
| `POST` | `/wallet/topups` | Credit wallet (`amount > 0`) |
| `POST` | `/wallet/withdrawals` | Debit wallet (`0 < amount <= balance`) |
| `GET` | `/listeners` | List seeded listeners |
| `GET` | `/calls` | Get caller call history |
| `POST` | `/calls` | Start call (idempotent; debits ₹1 on connect) |
| `POST` | `/calls/{id}/heartbeat` | Reconcile started minutes; auto-end at ₹0 |
| `POST` | `/calls/{id}/end` | Reconcile elapsed minutes and end call |
