import React, { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { TopUpModal } from '../components/TopUpModal';
import { useCallSession } from '../hooks/useCallSession';
import { CallSession } from '../types/pulse';
import { styles } from './CallScreen.styles';

interface CallScreenProps {
  token: string;
  initialCall: CallSession;
  onFinished: (finalBalance: number) => void;
}

function formatDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function CallScreen({ token, initialCall, onFinished }: CallScreenProps) {
  const { call, displaySeconds, ending, error, endCall } = useCallSession(
    token,
    initialCall
  );
  const [muted, setMuted] = useState(false);
  const [speaker, setSpeaker] = useState(false);
  const [showTopUp, setShowTopUp] = useState(false);
  const [toppedUpBalance, setToppedUpBalance] = useState<number | null>(null);

  const isEnded = call.status === 'ended';
  const currentBalance = toppedUpBalance ?? call.balance;

  return (
    <View style={styles.container}>
      <View style={styles.topSection}>
        <View style={[styles.statusPill, isEnded && styles.statusPillEnded]}>
          <Text style={[styles.statusText, isEnded && styles.statusTextEnded]}>
            {isEnded ? 'CALL ENDED' : 'CONNECTED'}
          </Text>
        </View>

        <View style={styles.avatarRing}>
          <Text style={styles.avatarText}>{call.listener_name.charAt(0)}</Text>
        </View>

        <Text style={styles.listener}>{call.listener_name}</Text>
        <Text style={styles.timer}>{formatDuration(displaySeconds)}</Text>
      </View>

      <View style={styles.balanceCard}>
        <View>
          <Text style={styles.balanceLabel}>REMAINING BALANCE (SERVER)</Text>
          <Text style={styles.balanceValue}>₹{currentBalance}</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={styles.balanceLabel}>TOTAL BILLED</Text>
          <Text style={styles.billedValue}>
            ₹{call.total_charged} ({call.billed_minutes}m)
          </Text>
        </View>
      </View>

      {isEnded ? (
        <View style={styles.summaryBox}>
          <Text style={styles.summaryTitle}>
            {call.end_reason === 'insufficient_balance'
              ? 'Call ended: wallet balance reached ₹0'
              : 'You ended the call'}
          </Text>
          <Text style={styles.summaryMeta}>
            Duration: {formatDuration(call.elapsed_seconds)} · Total billed: ₹
            {call.total_charged}
          </Text>

          {call.end_reason === 'insufficient_balance' ? (
            <Pressable
              style={styles.topUpBtn}
              onPress={() => setShowTopUp(true)}
            >
              <Text style={styles.topUpText}>Add Money to Wallet</Text>
            </Pressable>
          ) : null}

          <Pressable
            style={styles.doneBtn}
            onPress={() => onFinished(currentBalance)}
          >
            <Text style={styles.doneText}>Back to Wallet</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.controls}>
          <View style={styles.actionRow}>
            <Pressable
              style={[styles.actionBtn, muted && styles.actionBtnActive]}
              onPress={() => setMuted((m) => !m)}
            >
              <Text style={styles.actionBtnText}>{muted ? 'Unmute' : 'Mute'}</Text>
            </Pressable>
            <Pressable
              style={[styles.actionBtn, speaker && styles.actionBtnActive]}
              onPress={() => setSpeaker((s) => !s)}
            >
              <Text style={styles.actionBtnText}>
                {speaker ? 'Speaker On' : 'Speaker'}
              </Text>
            </Pressable>
          </View>

          <Pressable
            style={[styles.endBtn, ending && styles.disabled]}
            onPress={endCall}
            disabled={ending}
          >
            {ending ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.endText}>End Call</Text>
            )}
          </Pressable>
        </View>
      )}

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <TopUpModal
        visible={showTopUp}
        token={token}
        onClose={() => setShowTopUp(false)}
        onSuccess={(newBalance) => setToppedUpBalance(newBalance)}
      />
    </View>
  );
}
