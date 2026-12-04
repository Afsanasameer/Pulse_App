import React, { useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { CallScreen } from './src/screens/CallScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { CallSession, OtpVerifyResponse, UserSummary } from './src/types/pulse';

export default function App() {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserSummary | null>(null);
  const [activeCall, setActiveCall] = useState<CallSession | null>(null);

  function handleLoggedIn(session: OtpVerifyResponse) {
    setToken(session.token);
    setUser(session.user);
  }

  function handleLogout() {
    setActiveCall(null);
    setToken(null);
    setUser(null);
  }

  function handleCallFinished(finalBalance: number) {
    setActiveCall(null);
    setUser((prev) => (prev ? { ...prev, balance: finalBalance } : prev));
  }

  if (!token || !user) {
    return (
      <>
        <StatusBar style="dark" />
        <LoginScreen onLoggedIn={handleLoggedIn} />
      </>
    );
  }

  if (activeCall) {
    return (
      <>
        <StatusBar style="light" />
        <CallScreen
          token={token}
          initialCall={activeCall}
          onFinished={handleCallFinished}
        />
      </>
    );
  }

  return (
    <>
      <StatusBar style="dark" />
      <HomeScreen
        token={token}
        user={user}
        onCallStarted={setActiveCall}
        onLogout={handleLogout}
      />
    </>
  );
}
