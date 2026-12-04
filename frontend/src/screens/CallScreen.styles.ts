import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 24,
    paddingTop: 68,
    backgroundColor: '#0F172A',
    justifyContent: 'space-between',
    paddingBottom: 40,
  },
  topSection: {
    alignItems: 'center',
  },
  statusPill: {
    backgroundColor: 'rgba(16, 185, 129, 0.16)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginBottom: 24,
  },
  statusPillEnded: {
    backgroundColor: 'rgba(239, 68, 68, 0.16)',
  },
  statusText: {
    color: '#34D399',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  statusTextEnded: {
    color: '#FCA5A5',
  },
  avatarRing: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#1E293B',
    borderWidth: 2,
    borderColor: '#34D399',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  avatarText: {
    fontSize: 38,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  listener: {
    fontSize: 32,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  timer: {
    fontSize: 48,
    fontWeight: '700',
    color: '#E2E8F0',
    marginTop: 6,
    fontVariant: ['tabular-nums'],
  },
  balanceCard: {
    backgroundColor: '#1E293B',
    borderRadius: 16,
    padding: 18,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  balanceLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94A3B8',
    letterSpacing: 0.6,
  },
  balanceValue: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 4,
  },
  billedValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#CBD5E1',
    marginTop: 8,
  },
  controls: {
    gap: 14,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 12,
  },
  actionBtn: {
    flex: 1,
    backgroundColor: '#1E293B',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  actionBtnActive: {
    backgroundColor: '#334155',
    borderWidth: 1,
    borderColor: '#60A5FA',
  },
  actionBtnText: {
    color: '#F8FAFC',
    fontWeight: '600',
    fontSize: 15,
  },
  endBtn: {
    backgroundColor: '#DC2626',
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
  },
  endText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
  },
  summaryBox: {
    backgroundColor: '#1E293B',
    borderRadius: 16,
    padding: 18,
    gap: 10,
  },
  summaryTitle: {
    color: '#F8FAFC',
    fontSize: 17,
    fontWeight: '700',
  },
  summaryMeta: {
    color: '#94A3B8',
    fontSize: 14,
    marginBottom: 4,
  },
  topUpBtn: {
    backgroundColor: '#059669',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  topUpText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
  doneBtn: {
    backgroundColor: '#2563EB',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  doneText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
  disabled: {
    opacity: 0.6,
  },
  error: {
    color: '#FCA5A5',
    fontSize: 13,
    textAlign: 'center',
  },
});
