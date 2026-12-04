import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  Text,
  TextInput,
  View,
} from 'react-native';
import { pulseApi } from '../api/client';
import { styles } from './TopUpModal.styles';

interface TopUpModalProps {
  visible: boolean;
  token: string;
  mode?: 'topup' | 'withdraw';
  availableBalance?: number;
  onClose: () => void;
  onSuccess: (newBalance: number) => void;
}

const PRESET_AMOUNTS = [5, 10, 20];
const PAYMENT_METHODS = [
  { id: 'upi', title: 'UPI', sub: 'pulse@upi' },
  { id: 'card', title: 'Card', sub: '•••• 4242' },
  { id: 'netbanking', title: 'Bank', sub: 'Instant' },
];

export function TopUpModal({
  visible,
  token,
  mode = 'topup',
  availableBalance = 0,
  onClose,
  onSuccess,
}: TopUpModalProps) {
  const [selected, setSelected] = useState<number>(5);
  const [customInput, setCustomInput] = useState<string>('5');
  const [method, setMethod] = useState<string>('upi');
  const [step, setStep] = useState<'form' | 'processing' | 'success'>('form');
  const [updatedBalance, setUpdatedBalance] = useState<number>(availableBalance);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setStep('form');
      setError(null);
    }
  }, [visible]);

  const isWithdraw = mode === 'withdraw';
  const parsedAmount = Number.parseInt(customInput, 10);
  const isValid =
    Number.isFinite(parsedAmount) &&
    parsedAmount > 0 &&
    (!isWithdraw || parsedAmount <= availableBalance);

  const activeMethod = PAYMENT_METHODS.find((m) => m.id === method) ?? PAYMENT_METHODS[0];

  function handleSelectPreset(amt: number) {
    setSelected(amt);
    setCustomInput(String(amt));
    setError(null);
  }

  async function handleProceedToGateway() {
    if (!isValid || step !== 'form') return;
    setStep('processing');
    setError(null);
    try {
      await new Promise((resolve) => setTimeout(resolve, 900));
      const res = isWithdraw
        ? await pulseApi.withdraw(token, parsedAmount)
        : await pulseApi.topUp(token, parsedAmount);
      setUpdatedBalance(res.balance);
      onSuccess(res.balance);
      setStep('success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment failed');
      setStep('form');
    }
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>
              {isWithdraw ? 'Withdraw Funds' : 'PulsePay Checkout'}
            </Text>
            {step !== 'processing' ? (
              <Pressable onPress={onClose}>
                <Text style={styles.closeText}>Close</Text>
              </Pressable>
            ) : null}
          </View>

          {step === 'form' ? (
            <>
              {isWithdraw ? (
                <Text style={styles.sectionLabel}>
                  Available balance: ₹{availableBalance}
                </Text>
              ) : null}

              <Text style={styles.sectionLabel}>Select Amount</Text>
              <View style={styles.presetRow}>
                {PRESET_AMOUNTS.map((amt) => {
                  const active = selected === amt && customInput === String(amt);
                  return (
                    <Pressable
                      key={amt}
                      style={[styles.presetChip, active && styles.presetChipActive]}
                      onPress={() => handleSelectPreset(amt)}
                    >
                      <Text style={[styles.presetText, active && styles.presetTextActive]}>
                        {isWithdraw ? `₹${amt}` : `+₹${amt}`}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text style={styles.sectionLabel}>Custom Amount (₹)</Text>
              <TextInput
                style={styles.input}
                value={customInput}
                onChangeText={(text) => {
                  setCustomInput(text.replace(/[^0-9]/g, ''));
                  setError(null);
                }}
                keyboardType="number-pad"
                placeholder="Enter amount"
              />

              <Text style={styles.sectionLabel}>
                {isWithdraw ? 'Payout Method (Mock)' : 'Payment Gateway Method (Mock)'}
              </Text>
              <View style={styles.methodRow}>
                {PAYMENT_METHODS.map((m) => {
                  const active = m.id === method;
                  return (
                    <Pressable
                      key={m.id}
                      style={[styles.methodChip, active && styles.methodChipActive]}
                      onPress={() => setMethod(m.id)}
                    >
                      <Text style={styles.methodChipTitle}>{m.title}</Text>
                      <Text style={styles.methodChipSub}>{m.sub}</Text>
                    </Pressable>
                  );
                })}
              </View>

              {error ? <Text style={styles.error}>{error}</Text> : null}

              <Pressable
                style={[styles.payBtn, !isValid && styles.disabled]}
                onPress={handleProceedToGateway}
                disabled={!isValid}
              >
                <Text style={styles.payText}>
                  {isValid
                    ? isWithdraw
                      ? `Withdraw ₹${parsedAmount} via ${activeMethod.title}`
                      : `Pay ₹${parsedAmount} via ${activeMethod.title}`
                    : isWithdraw && parsedAmount > availableBalance
                      ? 'Exceeds Available Balance'
                      : 'Enter Valid Amount'}
                </Text>
              </Pressable>
            </>
          ) : step === 'processing' ? (
            <View style={styles.gatewayBox}>
              <Text style={styles.gatewayBrand}>PULSEPAY GATEWAY · SANDBOX</Text>
              <Text style={styles.gatewayAmount}>₹{parsedAmount}</Text>
              <Text style={styles.gatewayMeta}>
                {isWithdraw ? 'Initiating payout' : 'Authorizing'} via {activeMethod.title} ({activeMethod.sub})
              </Text>
              <ActivityIndicator size="large" color="#60A5FA" />
            </View>
          ) : (
            <View style={styles.gatewayBox}>
              <View style={styles.successCircle}>
                <Text style={styles.successCheck}>✓</Text>
              </View>
              <Text style={styles.successTitle}>
                {isWithdraw ? 'Withdrawal Processed' : 'Payment Successful'}
              </Text>
              <Text style={styles.successSub}>
                ₹{parsedAmount} {isWithdraw ? 'debited' : 'credited'} · New balance: ₹{updatedBalance}
              </Text>
              <Pressable style={styles.doneBtn} onPress={onClose}>
                <Text style={styles.payText}>Done</Text>
              </Pressable>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}
