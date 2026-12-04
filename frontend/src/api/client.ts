import { Platform } from 'react-native';
import {
  CallSession,
  Listener,
  OtpRequestResponse,
  OtpVerifyResponse,
  WalletResponse,
  WalletTransaction,
} from '../types/pulse';

const API_PORT = process.env.EXPO_PUBLIC_API_PORT || '8080';

const DEFAULT_BASE_URL =
  Platform.OS === 'android'
    ? `http://10.0.2.2:${API_PORT}`
    : `http://localhost:${API_PORT}`;

export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || DEFAULT_BASE_URL;

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }

  return data as T;
}

export const pulseApi = {
  requestOtp(phone: string) {
    return request<OtpRequestResponse>('/auth/otp/request', {
      method: 'POST',
      body: JSON.stringify({ phone }),
    });
  },

  verifyOtp(phone: string, code: string) {
    return request<OtpVerifyResponse>('/auth/otp/verify', {
      method: 'POST',
      body: JSON.stringify({ phone, code }),
    });
  },

  getWallet(token: string) {
    return request<WalletResponse>('/wallet', { method: 'GET' }, token);
  },

  getTransactions(token: string) {
    return request<WalletTransaction[]>(
      '/wallet/transactions',
      { method: 'GET' },
      token
    );
  },

  topUp(token: string, amount: number) {
    return request<WalletResponse>(
      '/wallet/topups',
      {
        method: 'POST',
        body: JSON.stringify({ amount }),
      },
      token
    );
  },

  withdraw(token: string, amount: number) {
    return request<WalletResponse>(
      '/wallet/withdrawals',
      {
        method: 'POST',
        body: JSON.stringify({ amount }),
      },
      token
    );
  },

  getListeners() {
    return request<Listener[]>('/listeners', { method: 'GET' });
  },

  getCallHistory(token: string) {
    return request<CallSession[]>('/calls', { method: 'GET' }, token);
  },

  startCall(token: string, listenerId: string, idempotencyKey: string) {
    return request<CallSession>(
      '/calls',
      {
        method: 'POST',
        headers: {
          'Idempotency-Key': idempotencyKey,
        },
        body: JSON.stringify({
          listener_id: listenerId,
          idempotency_key: idempotencyKey,
        }),
      },
      token
    );
  },

  heartbeat(token: string, callId: string) {
    return request<CallSession>(
      `/calls/${callId}/heartbeat`,
      { method: 'POST' },
      token
    );
  },

  endCall(token: string, callId: string) {
    return request<CallSession>(
      `/calls/${callId}/end`,
      { method: 'POST' },
      token
    );
  },
};
