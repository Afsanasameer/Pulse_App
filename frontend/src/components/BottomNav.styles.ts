import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingTop: 10,
    paddingBottom: 24,
    paddingHorizontal: 12,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    borderRadius: 10,
  },
  itemActive: {
    backgroundColor: '#EFF6FF',
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'transparent',
    marginBottom: 4,
  },
  dotActive: {
    backgroundColor: '#2563EB',
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  labelActive: {
    color: '#2563EB',
    fontWeight: '800',
  },
});
