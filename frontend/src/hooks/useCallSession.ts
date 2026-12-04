import { useCallback, useEffect, useRef, useState } from 'react';
import { pulseApi } from '../api/client';
import { CallSession } from '../types/pulse';

const HEARTBEAT_INTERVAL_MS = 15_000;

export function useCallSession(token: string, initialCall: CallSession) {
  const [call, setCall] = useState<CallSession>(initialCall);
  const [displaySeconds, setDisplaySeconds] = useState<number>(initialCall.elapsed_seconds);
  const [ending, setEnding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endingRef = useRef(false);

  useEffect(() => {
    if (call.status !== 'active') {
      return;
    }

    const tickTimer = setInterval(() => {
      setDisplaySeconds((prev) => prev + 1);
    }, 1000);

    const heartbeatTimer = setInterval(async () => {
      try {
        const updated = await pulseApi.heartbeat(token, call.id);
        setCall(updated);
        setDisplaySeconds(updated.elapsed_seconds);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Heartbeat failed');
      }
    }, HEARTBEAT_INTERVAL_MS);

    return () => {
      clearInterval(tickTimer);
      clearInterval(heartbeatTimer);
    };
  }, [token, call.id, call.status]);

  const endCall = useCallback(async () => {
    if (endingRef.current || call.status === 'ended') {
      return call;
    }
    endingRef.current = true;
    setEnding(true);
    try {
      const ended = await pulseApi.endCall(token, call.id);
      setCall(ended);
      setDisplaySeconds(ended.elapsed_seconds);
      setError(null);
      return ended;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to end call');
      return null;
    } finally {
      endingRef.current = false;
      setEnding(false);
    }
  }, [token, call]);

  return {
    call,
    displaySeconds,
    ending,
    error,
    endCall,
  };
}
