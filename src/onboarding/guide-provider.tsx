import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { useGlobalSearchParams, usePathname, useRouter } from 'expo-router';
import { useAuth } from '@/auth/auth-state';
import { useAccess } from '@/access/access-state';
import { COMPLETE_GUIDE_KEY, WELCOME_GUIDE_KEY, readGuideMarker, readPurchaseGuideKeys, writeGuideMarker } from './guide-storage';

export type GuideKind = 'welcome' | 'complete';
type GuideEntry = GuideKind | 'purchase-preview';
type GuideContextValue = {
  kind: GuideKind | null;
  openGuide: (entry: GuideEntry) => void;
  finishGuide: () => void;
  requestPurchaseGuide: (checkoutSessionId?: string) => void;
};
const GuideContext = createContext<GuideContextValue | null>(null);
const guidePath = '/installation-guide';

export function GuideProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { checkout } = useGlobalSearchParams<{ checkout?: string }>();
  const { user, loading, role } = useAuth();
  const { actualAccessState, accessInfo } = useAccess();
  const [ready, setReady] = useState(false);
  const [entry, setEntry] = useState<GuideEntry | null>(null);
  const [purchaseRequestedFor, setPurchaseRequestedFor] = useState<string | null>(null);
  const welcomeDone = useRef(false);
  const seenPurchases = useRef(new Set<string>());
  const entered = useRef(false);
  const canShowComplete = Boolean(user && actualAccessState === 'paid' && accessInfo.status === 'active');

  useEffect(() => {
    let active = true;
    void Promise.all([readGuideMarker(WELCOME_GUIDE_KEY), readGuideMarker(COMPLETE_GUIDE_KEY)]).then(([welcome, purchases]) => {
      if (!active) return;
      welcomeDone.current = welcome === 'done';
      seenPurchases.current = readPurchaseGuideKeys(purchases);
      setReady(true);
    });
    return () => { active = false; };
  }, []);

  const finishWelcome = useCallback(() => {
    welcomeDone.current = true;
    writeGuideMarker(WELCOME_GUIDE_KEY, 'done');
  }, []);

  const openGuide = useCallback((next: GuideEntry) => {
    if (next === 'complete' && !canShowComplete) return;
    if (next === 'purchase-preview' && role !== 'owner') return;
    setEntry(next);
    router.push(guidePath);
  }, [canShowComplete, role, router]);

  useEffect(() => {
    if (pathname === guidePath) {
      entered.current = true;
    } else if (entered.current) {
      entered.current = false;
      if (entry === 'welcome') finishWelcome();
      setEntry(null);
    }
  }, [entry, finishWelcome, pathname]);

  useEffect(() => {
    if (!ready || loading || checkout || pathname !== '/' || !purchaseRequestedFor) return;
    setPurchaseRequestedFor(null);
    if (!canShowComplete || user?.id !== purchaseRequestedFor) return;
    const stamp = accessInfo.purchasedAt ?? accessInfo.accessStartedAt ?? accessInfo.accessExpiresAt;
    if (!stamp) return;
    const key = `${user.id}:${stamp}`;
    if (seenPurchases.current.has(key)) return;
    seenPurchases.current.add(key);
    writeGuideMarker(COMPLETE_GUIDE_KEY, JSON.stringify([...seenPurchases.current]));
    finishWelcome();
    openGuide('complete');
  }, [accessInfo, canShowComplete, checkout, finishWelcome, loading, openGuide, pathname, purchaseRequestedFor, ready, user?.id]);

  useEffect(() => {
    if (!ready || loading || entry || welcomeDone.current || checkout || purchaseRequestedFor) return;
    if (actualAccessState === 'checking' || actualAccessState === 'error') return;
    const homeEntry = pathname === '/' || pathname === '/app';
    const nativeContent = Platform.OS !== 'web' && !/^\/(auth|upgrade|legal|owner|settings|welcome|onboarding|installation-guide)(\/|$)/.test(pathname);
    if (homeEntry || nativeContent) openGuide('welcome');
  }, [actualAccessState, checkout, entry, loading, openGuide, pathname, purchaseRequestedFor, ready]);

  const requestPurchaseGuide = useCallback((checkoutSessionId?: string) => {
    if (checkoutSessionId && user?.id) setPurchaseRequestedFor(user.id);
  }, [user?.id]);

  const finishGuide = useCallback(() => {
    if (entry === 'welcome') finishWelcome();
    router.dismissTo(entry === 'purchase-preview' ? '/settings' : '/');
  }, [entry, finishWelcome, router]);

  let kind: GuideKind | null = null;
  if (entry === 'welcome') kind = 'welcome';
  if ((entry === 'complete' && canShowComplete) || (entry === 'purchase-preview' && role === 'owner')) kind = 'complete';
  const value = useMemo(() => ({ kind, openGuide, finishGuide, requestPurchaseGuide }), [finishGuide, kind, openGuide, requestPurchaseGuide]);
  return <GuideContext.Provider value={value}>{children}</GuideContext.Provider>;
}

export function useGuides() {
  const context = useContext(GuideContext);
  if (!context) throw new Error('useGuides must be used inside GuideProvider');
  return context;
}
