import React from 'react';
import { Text, View } from 'react-native';
import { styles } from './StatusCard.styles';

interface StatusCardProps {
  label: string;
  value: string;
  subtitle?: string;
}

export function StatusCard({ label, value, subtitle }: StatusCardProps) {
  return (
    <View style={styles.card}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}
