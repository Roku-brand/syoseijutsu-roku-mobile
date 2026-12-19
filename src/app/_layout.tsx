import 'react-native-gesture-handler';
import { MainSectionProvider } from '@/navigation/main-section-state';
import { isFocusedScreen } from '@/navigation/app-routes';
import { HeaderActionsContext } from '@/navigation/header-actions';
import { DiscoverSearchEntryProvider } from '@/navigation/discover-search-entry';
import '@/lib/pwa-install';
import { Stack, useGlobalSearchParams, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { BookHeader } from '@/components/book-ui';
import { colors } from '@/constants/theme';
import { PersistentBottomNav } from '@/components/persistent-bottom-nav';
import { AppStateProvider } from '@/state/app-state';
import { AppToastProvider } from '@/components/app-toast';
import { useHydratedWindowDimensions } from '@/hooks/use-hydrated-window-dimensions';
import { AccessProvider } from '@/access/access-state';
import { AccessBoundary } from '@/access/access-boundary';
import { AuthProvider } from '@/auth/auth-state';
import { SeoMeta } from '@/components/seo-meta';
import { RouteTransition } from '@/components/route-transition';
import { LoadingOverlay } from '@/components/loading-overlay';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useDetailPageTurn } from '@/hooks/use-detail-page-turn';
import { motion } from '@/constants/motion';
import { DataStatusBanner } from '@/components/data-status-banner';
import { GuideProvider } from '@/onboarding/guide-provider';
import { HomeAppearanceProvider } from '@/state/home-appearance';
import { allowsStackSwipe } from '@/navigation/stack-gestures';

const PRIMARY_HEADER_COLOR = '#F7F0E4';

function AppFrame() {
  const back = useRef<(() => void) | null>(null);
  const [manageFolders, setManageFolders] = useState<(() => void) | null>(null);
  const headerActions = useMemo(() => ({ back, manageFolders, setManageFolders }), [manageFolders]);
  const reducedMotion = useReducedMotion();
  const pathname = usePathname();
  const params = useGlobalSearchParams<{ checkout?: string | string[] }>();
  const { width } = useHydratedWindowDimensions();
  const desktop = width >= 1000;
  const checkout = Array.isArray(params.checkout) ? params.checkout[0] : params.checkout;
  const isCheckoutReturn = pathname === '/' && (checkout === 'success' || checkout === 'cancelled');
  const primaryHeader = ['/', '/discover', '/learn', '/my-os', '/features'].includes(pathname) && !isCheckoutReturn;
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const color = primaryHeader ? PRIMARY_HEADER_COLOR : colors.surface;
    document.documentElement.style.setProperty('--roku-status-background', color);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
  }, [primaryHeader]);
  const isWelcome = pathname === '/welcome' || pathname === '/onboarding' || pathname === '/installation-guide';
  const isUpgrade = pathname === '/upgrade' || pathname === '/upgrade-preview';
  // Purchase and settings-detail screens are focused tasks.  Keeping the
  // global navigation there wastes the limited mobile viewport and can cover
  // the purchase CTA at the bottom of the page.
  const showPersistentNavigation = !isWelcome && !isCheckoutReturn && !isFocusedScreen(pathname);
  const appContent = (
    <View style={styles.contentColumn}>
      {!isWelcome && !isCheckoutReturn && !isUpgrade ? (
        <SafeAreaView testID="book-header-safe-area" edges={['top', 'left', 'right']} style={[styles.headerSafeArea, primaryHeader && styles.primaryHeader]}>
          <BookHeader />
        </SafeAreaView>
      ) : null}
      {isUpgrade ? <SafeAreaView edges={['top', 'left', 'right']} style={styles.headerSafeArea} /> : null}
      {!isWelcome && !pathname.startsWith('/owner') ? <DataStatusBanner /> : null}
      <RouteTransition disabled={isWelcome || isCheckoutReturn}>
        <AppStack reducedMotion={reducedMotion} />
      </RouteTransition>
      {showPersistentNavigation && !desktop ? <PersistentBottomNav reducedMotion={reducedMotion} /> : null}
    </View>
  );
  // Keep the route tree mounted when the window crosses the sidebar breakpoint.
  // Otherwise resizing a CMS form discards its selected article and edits.
  return <HeaderActionsContext.Provider value={headerActions}><View style={styles.container}><StatusBar style="dark" /><View style={[styles.desktopFrame, !desktop && styles.mobileFrame]}>{showPersistentNavigation && desktop ? <PersistentBottomNav reducedMotion={reducedMotion} /> : null}{appContent}</View></View></HeaderActionsContext.Provider>;
}

function AppStack({ reducedMotion }: { reducedMotion: boolean }) {
  const turningPage = useDetailPageTurn()?.active;
  return <Stack screenOptions={({ route }) => {
    const detail = route.name === 'card/[id]' || route.name === 'theory/[id]';
    const noAnimation = Platform.OS === 'web' || reducedMotion || route.name === '(tabs)' || (turningPage && detail);
    return {
      headerShown: false,
      contentStyle: { backgroundColor: colors.paper },
      animation: noAnimation ? 'none' : route.name === 'upgrade' ? 'slide_from_bottom' : 'slide_from_right',
      animationDuration: motion.detailDuration,
      gestureEnabled: allowsStackSwipe(route.name),
      fullScreenGestureEnabled: allowsStackSwipe(route.name),
    };
  }} />;
}

export function SuspenseFallback() {
  return <View style={styles.loadingContent}><LoadingOverlay message="画面を読み込んでいます…" /></View>;
}

export default function RootLayout() {
  return <SafeAreaProvider><SeoMeta /><HomeAppearanceProvider><AuthProvider><AppStateProvider><AccessProvider><AppToastProvider><GuideProvider><AccessBoundary><MainSectionProvider><DiscoverSearchEntryProvider><AppFrame /></DiscoverSearchEntryProvider></MainSectionProvider></AccessBoundary></GuideProvider></AppToastProvider></AccessProvider></AppStateProvider></AuthProvider></HomeAppearanceProvider></SafeAreaProvider>;
}
const styles = StyleSheet.create({
  loadingContent: { flex: 1, backgroundColor: colors.paper },
  container: { flex: 1, minHeight: 0, backgroundColor: colors.paper },
  desktopFrame: { flex: 1, minHeight: 0, flexDirection: 'row' },
  mobileFrame: { flexDirection: 'column' },
  contentColumn: { flex: 1, minWidth: 0, minHeight: 0 },
  headerSafeArea: { flexShrink: 0, backgroundColor: colors.surface },
  primaryHeader: { backgroundColor: PRIMARY_HEADER_COLOR },
});
