import { forwardRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '@/constants/theme';
import { DiscoveryControlIcon } from './discovery-control-icon';

export const HOME_DECK_CONTROL_GOLD = '#C6A15D';

/** Shared dimensions and states for the home deck's two actions. */
export const DiscoveryActionButton = forwardRef<View, {
  label: string;
  accessibilityLabel?: string;
  expanded?: boolean;
  disabled: boolean;
  dimWhenDisabled?: boolean;
  testID: string;
  icon?: ReactNode;
  variant: 'outline' | 'icon';
  onPress: () => void;
}>(function DiscoveryActionButton({ label, accessibilityLabel = label, expanded, disabled, dimWhenDisabled = true, testID, icon, variant, onPress }, ref) {
  const [focused, setFocused] = useState(false);
  const outlined = variant === 'outline';
  return <Pressable ref={ref} testID={testID} accessibilityRole="button" accessibilityLabel={accessibilityLabel}
    aria-expanded={expanded} aria-disabled={disabled} accessibilityState={{ disabled, ...(expanded === undefined ? {} : { expanded }) }} disabled={disabled} onPress={onPress}
    onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
    style={({ pressed }) => [styles.button, outlined ? styles.outline : styles.icon, focused && (outlined ? styles.focusedOutline : styles.focusedIcon), disabled && dimWhenDisabled && styles.disabled, pressed && styles.pressed]}>
    {outlined ? <><Text style={styles.label}>{label}</Text><DiscoveryControlIcon name="down" color="#F2E7D2" size={14} /></> : icon}
  </Pressable>;
});

const styles = StyleSheet.create({
  button: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  outline: { minWidth: 96, flexShrink: 1, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: HOME_DECK_CONTROL_GOLD, gap: 7 },
  icon: { width: 44 },
  label: { flexShrink: 1, color: colors.white, fontFamily: fonts.sans, fontSize: 13, lineHeight: 20, fontWeight: '600', textAlign: 'center' },
  focusedOutline: { borderColor: '#FFF0C9' },
  focusedIcon: { opacity: .75 }, disabled: { opacity: .65 }, pressed: { opacity: .8, transform: [{ scale: .98 }] },
});
