import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import { pulseApi } from '../api/client';
import { OtpVerifyResponse } from '../types/pulse';
import { styles } from './LoginScreen.styles';

interface LoginScreenProps {
  onLoggedIn: (session: OtpVerifyResponse) => void;
}

export function LoginScreen({ onLoggedIn }: LoginScreenProps) {
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [showSmsPopup, setShowSmsPopup] = useState(false);
  const [otpRequested, setOtpRequested] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!showSmsPopup) return;
    const timer = setTimeout(() => {
      setShowSmsPopup(false);
    }, 8000);
    return () => clearTimeout(timer);
  }, [showSmsPopup, devOtp]);

  async function handleRequestOtp() {
    if (loading) return;
    if (!phone.trim()) {
      setError('Please enter your phone number');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await pulseApi.requestOtp(phone.trim());
      setDevOtp(res.dev_otp);
      setShowSmsPopup(Boolean(res.dev_otp));
      setCode('');
      setOtpRequested(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to request OTP');
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp() {
    if (loading) return;
    if (!code.trim()) {
      setError('Please enter the 6-digit OTP');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const session = await pulseApi.verifyOtp(phone.trim(), code.trim());
      onLoggedIn(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid OTP');
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <View pointerEvents="none" style={styles.cornerTopLeft} />
      <View pointerEvents="none" style={styles.cornerTopRight} />
      <View pointerEvents="none" style={styles.cornerBottomLeft} />
      <View pointerEvents="none" style={styles.cornerBottomRight} />

      {showSmsPopup && devOtp ? (
        <Pressable
          style={styles.smsPopup}
          onPress={() => setShowSmsPopup(false)}
        >
          <View style={styles.smsHeader}>
            <Text style={styles.smsApp}>Messages</Text>
            <Text style={styles.smsTime}>now</Text>
          </View>
          <Text style={styles.smsBody}>
            Your Pulse verification code is{' '}
            <Text style={styles.smsCode}>{devOtp}</Text>
          </Text>
        </Pressable>
      ) : null}

      <View style={styles.brandHeader}>
        <View style={styles.logoBadge}>
          <View style={styles.waveBarShort} />
          <View style={styles.waveBarMid} />
          <View style={styles.waveBarTall} />
          <View style={styles.waveBarMid} />
          <View style={styles.waveBarShort} />
        </View>
        <Text style={styles.title}>Pulse</Text>
        <Text style={styles.subtitle}>Real-time audio conversations</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>Phone Number</Text>
        <TextInput
          style={styles.input}
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          autoCapitalize="none"
          placeholder="+910000000001"
        />

        <Pressable
          style={[styles.button, loading && styles.buttonDisabled]}
          onPress={handleRequestOtp}
          disabled={loading}
        >
          {loading && !otpRequested ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.buttonText}>
              {otpRequested ? 'Resend OTP' : 'Request OTP'}
            </Text>
          )}
        </Pressable>

        {otpRequested ? (
          <>
            <Text style={[styles.label, { marginTop: 16 }]}>Enter OTP</Text>
            <TextInput
              style={styles.input}
              value={code}
              onChangeText={setCode}
              keyboardType="number-pad"
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={6}
              placeholder="6-digit code"
            />
            <Pressable
              style={[styles.button, styles.verifyButton, loading && styles.buttonDisabled]}
              onPress={handleVerifyOtp}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.buttonText}>Verify & Continue</Text>
              )}
            </Pressable>
          </>
        ) : null}

        {error ? <Text style={styles.error}>{error}</Text> : null}
      </View>
    </View>
  );
}
