import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { styles } from './BottomNav.styles';

export type NavTab = 'home' | 'wallet' | 'account';

interface BottomNavProps {
  activeTab: NavTab;
  onSelect: (tab: NavTab) => void;
}

const TABS: { id: NavTab; label: string }[] = [
  { id: 'home', label: 'Calls' },
  { id: 'wallet', label: 'Wallet' },
  { id: 'account', label: 'Account' },
];

export function BottomNav({ activeTab, onSelect }: BottomNavProps) {
  return (
    <View style={styles.bar}>
      {TABS.map((tab) => {
        const active = tab.id === activeTab;
        return (
          <Pressable
            key={tab.id}
            style={[styles.item, active && styles.itemActive]}
            onPress={() => onSelect(tab.id)}
          >
            <View style={[styles.dot, active && styles.dotActive]} />
            <Text style={[styles.label, active && styles.labelActive]}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
