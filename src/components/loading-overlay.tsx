import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '@/constants/theme';
import { useReducedMotion } from '@/hooks/use-reduced-motion';

const LOADING_DELAY_MS = 300;

export function LoadingOverlay({ message }: { message?: string }) {
  return message ? <DelayedLoadingOverlay message={message} /> : null;
}

function DelayedLoadingOverlay({ message }: { message: string }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), LOADING_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);

  return visible ? (
    <View testID="page-loading" pointerEvents="none" style={styles.overlay}>
      <LoadingIndicator message={message} />
    </View>
  ) : null;
}

export function LoadingIndicator({ message }: { message: string }) {
  const reducedMotion = useReducedMotion();
  return (
    <View
      role={Platform.OS === 'web' ? 'status' : undefined}
      accessibilityLiveRegion="polite"
      style={styles.status}
    >
      <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {reducedMotion
          ? <Text style={styles.staticMark}>…</Text>
          : <ActivityIndicator size="large" color={colors.white} />}
      </View>
      <Text style={styles.label}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(23, 23, 18, 0.44)',
    padding: 16,
  },
  status: {
    alignItems: 'center',
    gap: 9,
    borderRadius: 14,
    backgroundColor: colors.theoryCharcoal,
    paddingHorizontal: 19,
    paddingVertical: 13,
  },
  staticMark: { color: colors.white, fontSize: 30, lineHeight: 36 },
  label: { color: colors.white, fontFamily: fonts.sans, fontSize: 14, lineHeight: 21, textAlign: 'center' },
});
