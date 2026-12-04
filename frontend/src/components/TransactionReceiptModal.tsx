import React from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { WalletTransaction } from '../types/pulse';
import { styles } from './TransactionReceiptModal.styles';

interface TransactionReceiptModalProps {
  transaction: WalletTransaction | null;
  onClose: () => void;
}

export function TransactionReceiptModal({
  transaction,
  onClose,
}: TransactionReceiptModalProps) {
  if (!transaction) return null;

  const isTopUp = transaction.type === 'TOPUP';
  const isWithdraw = transaction.type === 'WITHDRAWAL';
  const formattedAmount = isTopUp
    ? `+₹${transaction.amount}`
    : `-₹${Math.abs(transaction.amount)}`;

  const formattedDate = new Date(transaction.created_at).toLocaleString();

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.statusBadge}>
            <Text style={styles.statusText}>COMPLETED</Text>
          </View>

          <Text style={styles.amount}>{formattedAmount}</Text>
          <Text style={styles.subtitle}>{transaction.description}</Text>

          <View style={styles.divider} />

          <View style={styles.row}>
            <Text style={styles.rowLabel}>Transaction ID</Text>
            <Text style={styles.rowValue}>{transaction.id}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Type</Text>
            <Text style={styles.rowValue}>
              {isTopUp ? 'Wallet Top-up' : isWithdraw ? 'Withdrawal' : 'Call Charge'}
            </Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Gateway</Text>
            <Text style={styles.rowValue}>
              {isTopUp || isWithdraw ? 'PulsePay Sandbox (Mock)' : 'Pulse Call Billing'}
            </Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Balance After</Text>
            <Text style={styles.rowValue}>₹{transaction.balance_after}</Text>
          </View>
          <View style={styles.row}>
            <Text style={styles.rowLabel}>Timestamp</Text>
            <Text style={styles.rowValue}>{formattedDate}</Text>
          </View>

          <Pressable style={styles.closeBtn} onPress={onClose}>
            <Text style={styles.closeText}>Close Receipt</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
