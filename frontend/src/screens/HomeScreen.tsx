import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { pulseApi } from '../api/client';
import { BottomNav, NavTab } from '../components/BottomNav';
import { TopUpModal } from '../components/TopUpModal';
import { TransactionReceiptModal } from '../components/TransactionReceiptModal';
import { CallSession, Listener, UserSummary, WalletTransaction } from '../types/pulse';
import { styles } from './HomeScreen.styles';

interface HomeScreenProps {
  token: string;
  user: UserSummary;
  onCallStarted: (call: CallSession) => void;
  onLogout: () => void;
}

function formatDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function HomeScreen({ token, user, onCallStarted, onLogout }: HomeScreenProps) {
  const [balance, setBalance] = useState<number>(user.balance);
  const [listeners, setListeners] = useState<Listener[]>([
    { id: 'listener-asha', name: 'Asha', status: 'online' },
  ]);
  const [calls, setCalls] = useState<CallSession[]>([]);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [navTab, setNavTab] = useState<NavTab>('home');
  const [historyTab, setHistoryTab] = useState<'transactions' | 'calls'>('transactions');
  const [modalMode, setModalMode] = useState<'topup' | 'withdraw' | null>(null);
  const [selectedTxn, setSelectedTxn] = useState<WalletTransaction | null>(null);
  const [startingId, setStartingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const callLockRef = useRef(false);

  const refreshData = useCallback(async () => {
    try {
      const [wallet, listenerList, callHistory, txnHistory] = await Promise.all([
        pulseApi.getWallet(token),
        pulseApi.getListeners(),
        pulseApi.getCallHistory(token),
        pulseApi.getTransactions(token),
      ]);
      setBalance(wallet.balance);
      if (listenerList.length > 0) {
        setListeners(listenerList);
      }
      setCalls(callHistory);
      setTransactions(txnHistory);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load data');
    }
  }, [token]);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  async function handleStartCall(listenerId: string) {
    if (callLockRef.current || startingId) return;
    if (balance < 1) {
      setModalMode('topup');
      return;
    }

    callLockRef.current = true;
    setStartingId(listenerId);
    setError(null);

    const idempotencyKey = `call-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    try {
      const call = await pulseApi.startCall(token, listenerId, idempotencyKey);
      setBalance(call.balance);
      onCallStarted(call);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start call');
    } finally {
      callLockRef.current = false;
      setStartingId(null);
    }
  }

  return (
    <View style={styles.root}>
      <View style={styles.body}>
        <View style={styles.header}>
          <View>
            <Text style={styles.brand}>
              {navTab === 'home' ? 'Pulse' : navTab === 'wallet' ? 'Wallet' : 'Account'}
            </Text>
            <Text style={styles.phone}>{user.phone}</Text>
          </View>
          <Pressable
            style={styles.balancePill}
            onPress={() => setNavTab('wallet')}
          >
            <Text style={styles.balancePillText}>₹{balance}</Text>
          </Pressable>
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        {navTab === 'home' ? (
          <>
            <Text style={styles.sectionTitle}>
              Available Listeners ({listeners.length})
            </Text>
            <ScrollView
              style={{ maxHeight: 270 }}
              showsVerticalScrollIndicator={false}
            >
              {listeners.map((l) => {
                const isStarting = startingId === l.id;
                return (
                  <View key={l.id} style={styles.listenerCard}>
                    <View style={styles.listenerLeft}>
                      <View style={styles.avatar}>
                        <Text style={styles.avatarText}>{l.name.charAt(0)}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.listenerName}>{l.name}</Text>
                        <Text style={styles.listenerMeta}>● Online · ₹1/min</Text>
                      </View>
                    </View>
                    <Pressable
                      style={[styles.callBtn, Boolean(startingId) && styles.disabled]}
                      onPress={() => handleStartCall(l.id)}
                      disabled={Boolean(startingId)}
                    >
                      {isStarting ? (
                        <ActivityIndicator color="#FFFFFF" />
                      ) : (
                        <Text style={styles.callBtnText}>
                          {balance < 1 ? 'Top up' : 'Call'}
                        </Text>
                      )}
                    </Pressable>
                  </View>
                );
              })}
            </ScrollView>

            <Text style={[styles.sectionTitle, { marginTop: 14 }]}>
              Recent Calls ({calls.length})
            </Text>
            <ScrollView
              style={styles.scrollList}
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
            >
              {calls.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Text style={styles.emptyText}>
                    No calls yet. Top up and call a listener.
                  </Text>
                </View>
              ) : (
                calls.map((c) => (
                  <View key={c.id} style={styles.historyRow}>
                    <View style={styles.historyLeft}>
                      <Text style={styles.historyTitle}>Call with {c.listener_name}</Text>
                      <Text style={styles.historySub}>
                        {formatDuration(c.elapsed_seconds)} ·{' '}
                        {c.end_reason === 'insufficient_balance'
                          ? 'Auto-ended (₹0 balance)'
                          : c.status === 'active'
                            ? 'Active'
                            : 'Ended by you'}
                      </Text>
                    </View>
                    <Text style={styles.debitAmount}>-₹{c.total_charged}</Text>
                  </View>
                ))
              )}
            </ScrollView>
          </>
        ) : null}

        {navTab === 'wallet' ? (
          <>
            <View style={styles.walletCard}>
              <Text style={styles.walletLabel}>WALLET BALANCE</Text>
              <Text style={styles.walletValue}>₹{balance}</Text>
              <Text style={styles.walletSub}>
                ₹1 per started minute · Auto-ends at ₹0
              </Text>
              <View style={styles.walletActions}>
                <Pressable
                  style={styles.addMoneyBtn}
                  onPress={() => setModalMode('topup')}
                >
                  <Text style={styles.addMoneyText}>+ Add Money</Text>
                </Pressable>
                <Pressable
                  style={[styles.withdrawBtn, balance < 1 && styles.disabled]}
                  onPress={() => setModalMode('withdraw')}
                  disabled={balance < 1}
                >
                  <Text style={styles.withdrawText}>Withdraw</Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.tabRow}>
              <Pressable
                style={[
                  styles.tabBtn,
                  historyTab === 'transactions' && styles.tabBtnActive,
                ]}
                onPress={() => setHistoryTab('transactions')}
              >
                <Text
                  style={[
                    styles.tabText,
                    historyTab === 'transactions' && styles.tabTextActive,
                  ]}
                >
                  Transactions ({transactions.length})
                </Text>
              </Pressable>
              <Pressable
                style={[styles.tabBtn, historyTab === 'calls' && styles.tabBtnActive]}
                onPress={() => setHistoryTab('calls')}
              >
                <Text
                  style={[
                    styles.tabText,
                    historyTab === 'calls' && styles.tabTextActive,
                  ]}
                >
                  Call History ({calls.length})
                </Text>
              </Pressable>
            </View>

            <ScrollView
              style={styles.scrollList}
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
            >
              {historyTab === 'transactions' ? (
                transactions.length === 0 ? (
                  <View style={styles.emptyBox}>
                    <Text style={styles.emptyText}>No transactions yet.</Text>
                  </View>
                ) : (
                  transactions.map((t) => {
                    const isTopUp = t.type === 'TOPUP';
                    const isWithdraw = t.type === 'WITHDRAWAL';
                    return (
                      <Pressable
                        key={t.id}
                        style={styles.historyRow}
                        onPress={() => setSelectedTxn(t)}
                      >
                        <View style={styles.historyLeft}>
                          <View style={styles.txnBadgeRow}>
                            <View
                              style={
                                isTopUp
                                  ? styles.badgeTopup
                                  : isWithdraw
                                    ? styles.badgeWithdraw
                                    : styles.badgeCall
                              }
                            >
                              <Text
                                style={
                                  isTopUp
                                    ? styles.badgeTextTopup
                                    : isWithdraw
                                      ? styles.badgeTextWithdraw
                                      : styles.badgeTextCall
                                }
                              >
                                {isTopUp ? 'TOP UP' : isWithdraw ? 'WITHDRAW' : 'CALL'}
                              </Text>
                            </View>
                            <Text style={styles.historySub}>
                              {formatTime(t.created_at)}
                            </Text>
                          </View>
                          <Text style={styles.historyTitle}>{t.description}</Text>
                          <Text style={styles.historySub}>
                            Balance after: ₹{t.balance_after} · Tap for receipt
                          </Text>
                        </View>
                        <Text
                          style={
                            isTopUp
                              ? styles.creditAmount
                              : isWithdraw
                                ? styles.withdrawAmount
                                : styles.debitAmount
                          }
                        >
                          {isTopUp ? `+₹${t.amount}` : `-₹${Math.abs(t.amount)}`}
                        </Text>
                      </Pressable>
                    );
                  })
                )
              ) : calls.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Text style={styles.emptyText}>No calls yet.</Text>
                </View>
              ) : (
                calls.map((c) => (
                  <View key={c.id} style={styles.historyRow}>
                    <View style={styles.historyLeft}>
                      <Text style={styles.historyTitle}>Call with {c.listener_name}</Text>
                      <Text style={styles.historySub}>
                        {formatDuration(c.elapsed_seconds)} ·{' '}
                        {c.end_reason === 'insufficient_balance'
                          ? 'Auto-ended (₹0 balance)'
                          : c.status === 'active'
                            ? 'Active'
                            : 'Ended by you'}
                      </Text>
                    </View>
                    <Text style={styles.debitAmount}>-₹{c.total_charged}</Text>
                  </View>
                ))
              )}
            </ScrollView>
          </>
        ) : null}

        {navTab === 'account' ? (
          <>
            <View style={styles.accountCard}>
              <View style={styles.accountRow}>
                <Text style={styles.accountLabel}>Phone</Text>
                <Text style={styles.accountValue}>{user.phone}</Text>
              </View>
              <View style={styles.accountRow}>
                <Text style={styles.accountLabel}>Wallet Balance</Text>
                <Text style={styles.accountValue}>₹{balance}</Text>
              </View>
              <View style={styles.accountRow}>
                <Text style={styles.accountLabel}>Total Calls</Text>
                <Text style={styles.accountValue}>{calls.length}</Text>
              </View>
              <View style={[styles.accountRow, { borderBottomWidth: 0 }]}>
                <Text style={styles.accountLabel}>Call Rate</Text>
                <Text style={styles.accountValue}>₹1 / started minute</Text>
              </View>
            </View>

            <Pressable style={styles.signOutBtn} onPress={onLogout}>
              <Text style={styles.signOutText}>Sign Out</Text>
            </Pressable>
          </>
        ) : null}
      </View>

      <BottomNav activeTab={navTab} onSelect={setNavTab} />

      <TopUpModal
        visible={modalMode !== null}
        token={token}
        mode={modalMode ?? 'topup'}
        availableBalance={balance}
        onClose={() => setModalMode(null)}
        onSuccess={(newBalance) => {
          setBalance(newBalance);
          refreshData();
        }}
      />

      <TransactionReceiptModal
        transaction={selectedTxn}
        onClose={() => setSelectedTxn(null)}
      />
    </View>
  );
}
