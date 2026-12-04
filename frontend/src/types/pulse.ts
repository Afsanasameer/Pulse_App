export interface UserSummary {
  id: string;
  phone: string;
  balance: number;
}

export interface OtpRequestResponse {
  message: string;
  dev_otp: string | null;
  expires_in_seconds: number;
}

export interface OtpVerifyResponse {
  token: string;
  user: UserSummary;
}

export interface WalletResponse {
  balance: number;
}

export interface WalletTransaction {
  id: string;
  type: 'TOPUP' | 'WITHDRAWAL' | 'CALL_CHARGE';
  amount: number;
  balance_after: number;
  description: string;
  created_at: string;
}

export interface Listener {
  id: string;
  name: string;
  status: string;
}

export interface CallSession {
  id: string;
  listener_id: string;
  listener_name: string;
  status: 'active' | 'ended';
  elapsed_seconds: number;
  billed_minutes: number;
  total_charged: number;
  balance: number;
  end_reason: 'user_hangup' | 'insufficient_balance' | null;
}
