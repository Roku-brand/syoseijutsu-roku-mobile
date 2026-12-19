import * as Haptics from 'expo-haptics';
import { useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type Ref } from 'react';
import { Animated, AppState as NativeAppState, Easing, Image, PanResponder, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions, type ViewStyle } from 'react-native';
import { useRouter } from 'expo-router';
import { colors, contentBadgeColor, fonts } from '@/constants/theme';
import { categoryMeta, getTechniqueDisplayId, getTheoryDisplayId, getTheoryCategoryTitle } from '@/data/catalog';
import { getTheoryCategoryLabel, getTheoryReelSummary } from '@/data/theory-display';
import { FAMOUS_QUOTE_SUBCATEGORY_ID } from '@/data/theory-categories';
import { getPersonaPresentation } from '@/data/persona-presentation';
import { argumentPersonas } from '@/data/argument-personas';
import { contentImageUrl } from '@/lib/content-media';
import { layoutTechniqueTitle } from '@/lib/technique-title-layout';
import { personaRoute, techniqueRoute, theoryRoute, upgradeRoute } from '@/navigation/app-routes';
import { allowsHomeDeckSwipeStart } from '@/navigation/stack-gestures';
import { useHomeDiscovery, homeDeckCardKey, type HomeDeckCard, type HomeDeckCover } from '@/hooks/use-home-discovery';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useResponsiveLayout } from '@/hooks/use-responsive-layout';
import type { ScrollRefreshTask } from '@/hooks/use-web-page-elasticity';
import { useWebDeckMotion } from '@/hooks/use-web-deck-motion';
import { deckGestureAxis, deckLayerOrder, deckPose, deckReturnEdge, deckShuffleFrames, deckTurnFrames, HOME_DECK_SIZE, HOME_DECK_LAST, HOME_DECK_SELECTION_SIZE } from '@/data/deck-motion';
import { useAppState } from '@/state/app-state';
import { DiscoveryFilterButton } from './discovery-filter-button';
import { DiscoveryActionButton, HOME_DECK_CONTROL_GOLD } from './discovery-action-button';
import { DiscoveryControlIcon } from './discovery-control-icon';
import { TechniqueTitle } from './technique-title';
import { LoadingOverlay } from './loading-overlay';
import { CategoryArt } from './ranking-art';
import type { ReadingContent } from '@/data/reading-recommendations';
import type { DiscoveryFilter } from '@/data/discovery-filter';

const theoryImage = require('../../assets/home/deck-theory.webp');
const saveOutline = require('../../assets/home/deck-save-outline.png');
const saveFilled = require('../../assets/home/deck-save-filled.png');
const deckImages: Record<string, number> = {
  interpersonal: require('../../assets/home/deck-interpersonal.webp'),
  work: require('../../assets/home/deck-work.webp'),
  life: require('../../assets/home/deck-life.webp'),
};
const compactPhotoMinHeight = 53;
const cardPaper = '#FFF9F0';
const webGesture = Platform.OS === 'web' ? {
  touchAction: 'pan-y pinch-zoom',
  userSelect: 'none', WebkitUserSelect: 'none',
} as unknown as ViewStyle : {};
const faceShadow = Platform.OS === 'web' ? { boxShadow: '0 9px 18px -8px rgba(51,40,22,.23), 0 2px 5px rgba(51,40,22,.08)' } as ViewStyle
  : { shadowColor: '#332816', shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: 5 }, elevation: 2 };
function cardAccent(item: HomeDeckCard) {
  const content = item.type === 'cover' ? item.preview : item;
  return contentBadgeColor(content.type, content.type === 'technique' ? content.card.categoryKey : content.card.categoryId);
}
function imageFor(content: ReadingContent) {
  const fallback = content.type === 'theory' ? theoryImage : deckImages[content.card.categoryKey] ?? theoryImage;
  const uri = contentImageUrl(content.card.imagePath);
  return { fallback, source: uri ? { uri } : fallback };
}

function coverSummary({ group }: HomeDeckCover) {
  if (group.type === 'theory') {
    if (!group.subcategoryId) return '心に残る、5つの格言。';
    if (group.subcategoryId === FAMOUS_QUOTE_SUBCATEGORY_ID) return '心に残る、5つの名言。';
    return `${group.name}をひもとく、5つの理論。`;
  }
  if (group.name === argumentPersonas.argue || group.name === argumentPersonas.legacy) return argumentPersonas.argueSubtitle;
  return getPersonaPresentation(group.name)?.subtitle || 'この人物像につながる、5つの処世術。';
}

export function HomeRecommendationDeck({ cardWidth, cardHeight: baseCardHeight = cardWidth < 300 ? 378 : 408, night = false, fillViewport = false, onOpenCard, refreshRef }: { cardWidth: number; cardHeight?: number; night?: boolean; fillViewport?: boolean; onOpenCard?: () => void; refreshRef?: Ref<ScrollRefreshTask> }) {
  const deck = useHomeDiscovery();
  const { desktop, width: viewportWidth } = useResponsiveLayout();
  const { fontScale } = useWindowDimensions();
  const [fontRevision, setFontRevision] = useState(0);
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    let disposed = false;
    const update = () => { if (!disposed) setFontRevision(value => value + 1); };
    void document.fonts?.ready.then(update);
    document.fonts?.addEventListener('loadingdone', update);
    return () => { disposed = true; document.fonts?.removeEventListener('loadingdone', update); };
  }, []);
  // Keep the cover and all reading cards the same height. Long titles can use additional
  // lines without clipping or moving the shortcut shelf on every swipe.
  const cardHeight = useMemo(() => {
    const compact = night && !desktop;
    const baseSize = compact ? 24 : 25;
    const ratio = compact ? 33 / 24 : 34 / 25;
    const width = cardWidth - 2 - (compact ? 28 : 34);
    const context = Platform.OS === 'web' && typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null;
    const tallest = deck.items.reduce((height, item) => {
      if (!item) return height;
      const quote = item.type === 'theory' && (item.card.knowledgeType === 'aphorism' || !!item.card.quotation);
      const titleSize = quote ? 20 : baseSize;
      // Keep the existing cover measurement so a draw preserves the deck's outer dimensions.
      const layout = layoutTechniqueTitle(item.type === 'cover' ? item.title : item.card.title, width, titleSize, quote ? titleSize : 17, (text, size) => {
        if (context) { context.font = `700 ${size}px ${fonts.serif}`; return context.measureText(text).width + Math.max(0, [...text].length - 1) * .15; }
        return [...text].reduce((sum, char) => sum + (/^[\x20-\x7e]$/.test(char) ? .6 : 1), 0) * size * fontScale + Math.max(0, [...text].length - 1) * .15;
      });
      return Math.max(height, Math.min(quote ? 3 : Infinity, layout.lines.length) * (quote ? 28 : Math.ceil(layout.fontSize * ratio)));
    }, 0);
    // Borders, padding, metadata, rule, up to three quote lines and the photo's
    // minimum height must all fit, including when a title needs extra lines.
    const otherContent = 2 + (compact ? 26 : 32) + 24 + 24 + 5 + (compact ? 20 : 26) + 69 + (compact ? 10 : 17) + (compact ? compactPhotoMinHeight : 110);
    return Math.max(baseCardHeight, otherContent + Math.ceil(tallest * fontScale) + Math.ceil(Math.max(0, fontScale - 1) * 117));
  }, [baseCardHeight, cardWidth, deck.items, desktop, fontScale, fontRevision, night]);
  const root = useRef<View>(null);
  const stage = useRef<View>(null);
  const router = useRouter();
  const reduced = useReducedMotion();
  const [phase, setPhase] = useState<'idle' | 'dragging' | 'moving' | 'settling' | 'shuffle'>('idle');
  const [pendingFilter, setPendingFilter] = useState<DiscoveryFilter | null>(null);
  const selectedFilter = pendingFilter ?? deck.filter;
  const [reverse, setReverse] = useState(false);
  const [returnRaised, setReturnRaised] = useState(false);
  const spin = useRef(new Animated.Value(0)).current;
  const turnProgress = useRef(new Animated.Value(0)).current;
  const mix = useRef(new Animated.Value(0)).current;
  const returnEdge = deckReturnEdge(cardWidth, cardHeight);
  const webMotion = useWebDeckMotion(cardWidth, viewportWidth, returnEdge);
  const locked = useRef(false);
  const turnStartCursor = useRef(0);
  const queuedMoves = useRef<number[]>([]);
  const queuedFrame = useRef<number | null>(null);
  const returnDuration = useRef(0);
  const activeDrag = useRef<{ tracking: boolean; distance: number; lastMotion: number } | null>(null);
  const lastDrag = useRef(0);
  const gestureStartX = useRef(0);
  const gestureAxis = useRef<'undecided' | 'horizontal' | 'vertical'>('undecided');
  const shuffleCompletion = useRef<(() => void) | undefined>(undefined);
  const queuedShuffle = useRef(false);
  const phaseRef = useRef(phase);
  const animation = useRef<Animated.CompositeAnimation | null>(null);
  const finish = useRef<(() => void) | null>(null);
  const latest = useRef({ deck, reduced, cardWidth, returnEdge });
  latest.current = { deck, reduced, cardWidth, returnEdge };
  const driver = Platform.OS !== 'web';
  const busy = phase !== 'idle' || queuedFrame.current !== null;
  const current = deck.items[deck.cursor];
  const shuffleFrames = useMemo(() => Array.from({ length: HOME_DECK_SIZE }, (_, depth) => deckShuffleFrames(depth, cardWidth, viewportWidth)), [cardWidth, viewportWidth]);
  useEffect(() => {
    if (Platform.OS !== 'web' || deck.loading || !current) return;
    const frame = requestAnimationFrame(() => window.dispatchEvent(new Event('roku-home-ready')));
    return () => cancelAnimationFrame(frame);
  }, [deck.loading, !!current]);
  const turnCommitted = phase === 'moving' && deck.cursor !== turnStartCursor.current;
  const renderTurn = !turnCommitted && (phase === 'dragging' || phase === 'moving' || phase === 'settling');
  const returning = reverse && !turnCommitted;
  const reset = (cancelTurn = false) => {
    finish.current = null;
    animation.current?.stop();
    animation.current = null;
    webMotion?.reset();
    spin.setValue(0);
    // Leave the finished pose in place until React detaches it. Reset progress
    // at the start of the next drag, after the resting styles are in place.
    if (cancelTurn && !webMotion) turnProgress.setValue(0);
    mix.setValue(0);
    locked.current = false;
    phaseRef.current = 'idle';
    setPendingFilter(null);
    setReturnRaised(false);
    setReverse(false);
    setPhase('idle');
    shuffleCompletion.current?.();
    shuffleCompletion.current = undefined;
    if (queuedShuffle.current) { queuedShuffle.current = false; queuedFrame.current = requestAnimationFrame(() => { queuedFrame.current = null; shuffleRef.current(); }); }
    else if (queuedMoves.current.length) queuedFrame.current = requestAnimationFrame(() => { queuedFrame.current = null; const step = queuedMoves.current.shift(); if (step) navigation.current(step); });
  };
  useLayoutEffect(() => {
    if (turnCommitted) reset();
    else if ((deck.loading || deck.error) && phase !== 'shuffle' && (locked.current || activeDrag.current)) {
      activeDrag.current = null;
      queuedMoves.current = [];
      reset(true);
    }
  }, [turnCommitted, deck.loading, deck.error]);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const subscription = NativeAppState.addEventListener('change', state => {
      if (state === 'active' || phaseRef.current === 'idle' || phaseRef.current === 'shuffle') return;
      activeDrag.current = null;
      queuedMoves.current = [];
      const completedTurn = phaseRef.current === 'moving' && latest.current.deck.cursor !== turnStartCursor.current;
      reset(!completedTurn);
    });
    return () => subscription.remove();
  }, []);
  useLayoutEffect(() => {
    if (webMotion || !returnRaised || turnCommitted || !finish.current) return;
    // Let the new native z-order reach the mounted views before moving back in.
    const frame = requestAnimationFrame(() => {
      const complete = finish.current;
      if (!complete || phaseRef.current !== 'moving') return;
      animation.current = Animated.timing(turnProgress, { toValue: returning ? 2 : -2, duration: returnDuration.current, easing: Easing.out(Easing.cubic), useNativeDriver: true });
      animation.current.start(({ finished }) => {
        if (!finished) return;
        finish.current = null;
        complete();
      });
    });
    return () => cancelAnimationFrame(frame);
  }, [returnRaised, turnCommitted, returning, webMotion, turnProgress]);
  useEffect(() => () => { finish.current = null; animation.current?.stop(); spin.stopAnimation(); shuffleCompletion.current?.(); if (queuedFrame.current !== null) cancelAnimationFrame(queuedFrame.current); queuedMoves.current = []; }, []);
  useEffect(() => {
    if (reduced && finish.current) {
      const complete = finish.current;
      finish.current = null;
      animation.current?.stop();
      webMotion?.stop();
      complete();
      reset();
    }
  }, [reduced]);
  const navigate = (step: number, velocity = 0, displacement = 0) => {
    const info = latest.current;
    if (info.deck.loading || info.deck.error) return;
    if (locked.current || activeDrag.current?.tracking || queuedFrame.current !== null) { if (queuedMoves.current.length < HOME_DECK_SIZE * 2) queuedMoves.current.push(step); return; }
    locked.current = true;
    turnStartCursor.current = info.deck.cursor;
    setReverse(step < 0);
    phaseRef.current = 'moving';
    setPhase('moving');
    const complete = () => info.deck.move(step);
    finish.current = complete;
    if (info.reduced) { complete(); return; }
    const duration = Math.max(260, 330 - Math.abs(velocity) * 28);
    if (webMotion) { webMotion.cycleCard(step < 0, duration, () => { finish.current = null; complete(); }); return; }
    const target = step < 0 ? 1 : -1;
    if (displacement === 0) turnProgress.setValue(0);
    returnDuration.current = duration * .5;
    animation.current = Animated.timing(turnProgress, { toValue: target, duration: Math.max(50, returnDuration.current * (1 - Math.abs(displacement / info.returnEdge))), easing: Easing.out(Easing.cubic), useNativeDriver: true });
    animation.current.start(({ finished }) => {
      if (!finished || !finish.current) return;
      // Only change stacking after the moving card has cleared the deck.
      setReturnRaised(true);
    });
  };
  const navigation = useRef(navigate);
  navigation.current = navigate;
  const settleDrag = useRef(() => {});
  settleDrag.current = () => {
    if (latest.current.reduced) { reset(); return; }
    locked.current = true;
    phaseRef.current = 'settling';
    setPhase('settling');
    if (webMotion) { webMotion.animate(0, 260, reset, true); return; }
    animation.current = Animated.timing(turnProgress, { toValue: 0, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    animation.current.start(({ finished }) => { if (finished) reset(); });
  };
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const node = stage.current as unknown as HTMLElement | null;
    if (!node) return;
    let touch: { id: number; x: number; y: number } | null = null;
    const start = (event: TouchEvent) => {
      if (event.touches.length !== 1 || !allowsHomeDeckSwipeStart('web', event.touches[0].pageX)) { touch = null; return; }
      const finger = event.touches[0];
      touch = { id: finger.identifier, x: finger.clientX, y: finger.clientY };
      gestureAxis.current = 'undecided';
    };
    const move = (event: TouchEvent) => {
      if (!touch || event.touches.length !== 1 || event.touches[0].identifier !== touch.id) return;
      if (gestureAxis.current === 'undecided') {
        gestureAxis.current = deckGestureAxis(event.touches[0].clientX - touch.x, event.touches[0].clientY - touch.y);
      }
      if (gestureAxis.current === 'horizontal' && phaseRef.current !== 'shuffle' && event.cancelable) event.preventDefault();
    };
    const end = () => { touch = null; };
    node.addEventListener('touchstart', start, { passive: true, capture: true });
    node.addEventListener('touchmove', move, { passive: false, capture: true });
    node.addEventListener('touchend', end, true);
    node.addEventListener('touchcancel', end, true);
    return () => { node.removeEventListener('touchstart', start, true); node.removeEventListener('touchmove', move, true); node.removeEventListener('touchend', end, true); node.removeEventListener('touchcancel', end, true); };
  }, []);
  const trackDrag = (pageX: number) => {
    const drag = activeDrag.current;
    if (!drag || !Number.isFinite(pageX)) return;
    const edge = latest.current.returnEdge;
    drag.distance = Math.max(-edge, Math.min(edge, pageX - gestureStartX.current));
    drag.lastMotion = Date.now();
    if (!drag.tracking) return;
    setReverse(drag.distance > 0);
    if (webMotion) webMotion.drag(drag.distance, drag.distance > 0);
    else turnProgress.setValue(drag.distance / edge);
  };
  const cancelDrag = () => {
    const drag = activeDrag.current;
    activeDrag.current = null;
    if (!drag) return;
    lastDrag.current = Date.now();
    if (drag.tracking) settleDrag.current();
  };
  const responder = useRef(PanResponder.create({
    // x0 is populated on grant, after the responder decision. Record touch-down
    // separately so excluding the browser edge never disables ordinary drags.
    onStartShouldSetPanResponderCapture: event => {
      if (activeDrag.current) return false;
      gestureStartX.current = event.nativeEvent.pageX;
      gestureAxis.current = 'undecided';
      return false;
    },
    onMoveShouldSetPanResponder: (_, gesture) => {
      if (phaseRef.current === 'shuffle' || latest.current.deck.loading || latest.current.deck.error || gesture.numberActiveTouches > 1 || !allowsHomeDeckSwipeStart(Platform.OS, gestureStartX.current)) return false;
      if (gestureAxis.current === 'undecided') {
        gestureAxis.current = deckGestureAxis(gesture.dx, gesture.dy);
      }
      return gestureAxis.current === 'horizontal';
    },
    onPanResponderGrant: event => {
      // Swipes during an animation wait for that animation to finish.
      const tracking = !locked.current && queuedFrame.current === null;
      activeDrag.current = { tracking, distance: 0, lastMotion: 0 };
      if (tracking) {
        if (!webMotion) turnProgress.setValue(0);
        phaseRef.current = 'dragging';
        setPhase('dragging');
      }
      trackDrag(event.nativeEvent.pageX);
    },
    onPanResponderStart: (_, gesture) => { if (gesture.numberActiveTouches > 1) cancelDrag(); },
    onPanResponderMove: (_, gesture) => {
      if (gesture.numberActiveTouches > 1) cancelDrag();
      else trackDrag(gesture.moveX);
    },
    onPanResponderRelease: (_, gesture) => {
      const drag = activeDrag.current;
      activeDrag.current = null;
      if (!drag) return;
      lastDrag.current = Date.now();
      // PanResponder retains the last sampled velocity while the finger rests.
      const velocity = Date.now() - drag.lastMotion < 80 ? gesture.vx : 0;
      const displacement = drag.distance;
      const flicked = Math.abs(velocity) > 0.5 && velocity * displacement > 0 && Math.abs(displacement) >= 12;
      if (Math.abs(displacement) >= latest.current.cardWidth * 0.18 || flicked) {
        navigation.current(displacement < 0 ? 1 : -1, velocity, drag.tracking ? displacement : 0);
        return;
      }
      if (drag.tracking) settleDrag.current();
    },
    onPanResponderTerminate: cancelDrag,
    // Once a horizontal drag wins, keep it until release; vertical gestures
    // are never claimed, so the parent ScrollView can still scroll normally.
    onPanResponderTerminationRequest: () => !activeDrag.current || gestureAxis.current !== 'horizontal',
  })).current;
  const shuffle = (filter?: DiscoveryFilter) => {
    if (deck.loading || (deck.error && !filter)) return;
    if (locked.current && phaseRef.current === 'shuffle') { if (!filter) queuedShuffle.current = true; return; }
    if (locked.current || activeDrag.current || queuedFrame.current !== null) {
      activeDrag.current = null;
      queuedMoves.current = [];
      if (queuedFrame.current !== null) { cancelAnimationFrame(queuedFrame.current); queuedFrame.current = null; }
      reset(true);
    }
    return new Promise<void>(onComplete => {
      locked.current = true;
      shuffleCompletion.current = onComplete;
      if (filter) setPendingFilter(filter);
      else void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
      phaseRef.current = 'shuffle';
      setPhase('shuffle');
      spin.setValue(0);
      if (!reduced) Animated.timing(spin, { toValue: 1, duration: 1160, easing: Easing.inOut(Easing.cubic), useNativeDriver: driver }).start();
      let exchanged = false;
      const exchange = () => { if (!exchanged) { exchanged = true; latest.current.deck.shuffle(filter); } };
      finish.current = exchange;
      if (reduced) { exchange(); reset(); return; }
      if (webMotion) { webMotion.shuffleCards(exchange, reset); return; }
      const timing = (toValue: number) => Animated.timing(mix, { toValue, duration: 540, easing: Easing.inOut(Easing.cubic), useNativeDriver: true });
      animation.current = timing(2.1);
      animation.current.start(({ finished }) => {
        if (!finished) return;
        exchange();
        animation.current = timing(4);
        animation.current.start(({ finished: done }) => { if (done) reset(); });
      });
    });
  };
  const shuffleRef = useRef(shuffle);
  shuffleRef.current = shuffle;
  useImperativeHandle(refreshRef, () => shuffle);
  const open = () => {
    if (!current || locked.current || queuedFrame.current !== null || activeDrag.current || Date.now() - lastDrag.current < 350) return;
    onOpenCard?.();
    if (current.type === 'cover') {
      const { group } = current;
      router.push(group.type === 'persona' ? personaRoute(group.categoryId, group.name) :
        { pathname: '/theories', params: group.subcategoryId ? { category: group.categoryId, subcategory: group.subcategoryId } : { category: group.categoryId } });
      return;
    }
    router.push(current.type === 'technique' ? techniqueRoute(current.card.id) : theoryRoute(current.card.tagId));
  };
  // Keep each card in the same mounted view as the cursor rotates. Depth only
  // controls its transform and stacking, so the incoming face is already laid out.
  const layers = Array.from({ length: HOME_DECK_SIZE }, (_, index) => {
    const slot = HOME_DECK_LAST - index;
    return { slot, depth: (slot - deck.cursor + HOME_DECK_SIZE) % HOME_DECK_SIZE, item: deck.items[slot] };
  });
  const nativePoses = useMemo(() => {
    if (webMotion) return [];
    return Array.from({ length: HOME_DECK_SIZE }, (_, depth) => {
      const { stops, poses } = deckTurnFrames(depth, cardWidth, returnEdge);
      const value = (key: keyof typeof poses[number]) => turnProgress.interpolate({
        inputRange: stops, outputRange: poses.map(pose => pose[key]), extrapolate: 'clamp',
      });
      const rotate = turnProgress.interpolate({
        inputRange: stops, outputRange: poses.map(pose => `${pose.angle}deg`), extrapolate: 'clamp',
      });
      return { transform: [{ translateX: value('x') }, { translateY: value('y') }, { rotate }, { scale: value('scale') }] };
    });
  }, [cardWidth, returnEdge, turnProgress, webMotion]);
  return <View ref={root} style={fillViewport && styles.fillViewport} testID="home-recommendation-deck" tabIndex={0} aria-label="おすすめのカードデッキ。左右にスワイプ、または矢印キーでカードをめくる。ホームの先頭で下に引いてシャッフル" aria-busy={busy || deck.loading} accessibilityState={{ busy: busy || deck.loading }}
    {...(Platform.OS === 'web' ? { onKeyDown: (event: any) => { if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); event.stopPropagation(); root.current?.focus(); navigate(event.key === 'ArrowLeft' ? -1 : 1); } } } : {})}>
    <View testID="home-deck-actions" style={styles.actions}>
      <DiscoveryFilterButton value={selectedFilter} disabled={busy || deck.loading} dimWhenDisabled={deck.loading} quotationState={deck.quotationState} onChange={filter => { if (filter === 'quotation' && deck.quotationState === 'locked') router.push(upgradeRoute('theory', '格言')); else void shuffle(filter); }} />
      <View pointerEvents="none" style={styles.actionDivider} />
      <DiscoveryActionButton testID="home-discovery-refresh" label="シャッフル" variant="icon" disabled={deck.loading || deck.error} dimWhenDisabled={deck.loading || deck.error} onPress={() => { void shuffle(); }}
        icon={<Animated.View style={{ transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }}><DiscoveryControlIcon name="refresh" color={HOME_DECK_CONTROL_GOLD} size={22} /></Animated.View>} />
      <View testID="home-deck-actions-outline" pointerEvents="none" style={styles.actionOutline} />
    </View>
    <View ref={stage} {...responder.panHandlers} testID="home-deck-stage" style={[styles.stage, webGesture, { height: cardHeight + 30 }]}>
      {deck.error ? <View style={styles.empty}><Text style={styles.emptyTitle}>この種類のデッキを用意できませんでした</Text><Pressable accessibilityRole="button" onPress={deck.retry} style={styles.retry}><Text style={styles.subtitle}>もう一度読み込む →</Text></Pressable></View>
        : layers.map(({ slot, depth, item }) => {
          const front = depth === 0;
          const showPaper = phase !== 'shuffle' && (returning ? !front && depth !== HOME_DECK_LAST : depth > 1);
          const rest = deckPose(depth, 0, cardWidth);
          // A reused card gets numeric resting coordinates at the cursor handoff,
          // so it cannot inherit the previous depth's animated position.
          const pose = !webMotion && phase === 'shuffle' ? {
            opacity: mix.interpolate({ inputRange: shuffleFrames[depth].stops, outputRange: shuffleFrames[depth].opacity }),
            transform: [{ translateX: mix.interpolate({ inputRange: shuffleFrames[depth].stops, outputRange: shuffleFrames[depth].x }) }, { translateY: mix.interpolate({ inputRange: shuffleFrames[depth].stops, outputRange: shuffleFrames[depth].y }) }, { rotate: mix.interpolate({ inputRange: shuffleFrames[depth].stops, outputRange: shuffleFrames[depth].angle.map(value => `${value}deg`) }) }, { scale: mix.interpolate({ inputRange: shuffleFrames[depth].stops, outputRange: shuffleFrames[depth].scale }) }],
          } : !webMotion && renderTurn ? nativePoses[depth]
            : { transform: [{ translateX: rest.x }, { translateY: rest.y }, { rotate: `${rest.angle}deg` }, { scale: rest.scale }] };
          return <Animated.View key={slot} nativeID={`home-deck-slot-${depth}`} ref={node => webMotion?.slot(depth, node)} testID={front ? 'home-deck-front' : 'home-deck-layer'} pointerEvents={front && !busy ? 'auto' : 'none'} aria-hidden={!front} accessibilityElementsHidden={!front} importantForAccessibility={!front ? 'no-hide-descendants' : 'auto'}
            style={[styles.slot, { width: cardWidth, zIndex: deckLayerOrder(depth, returning, returnRaised && !turnCommitted) }, pose]}>
            <View style={[styles.flipFace, (front || (returning && depth === HOME_DECK_LAST)) && faceShadow]}>
              {item ? <>
                <DiscoveryFace key={homeDeckCardKey(item)} item={item} width={cardWidth} height={cardHeight} compact={night && !desktop} active={front} visible={!showPaper} disabled={busy} onPress={open} />
                {showPaper ? <View testID="home-deck-paper" style={[StyleSheet.absoluteFill, styles.card, styles.paper, { borderColor: cardAccent(item) }]}>
                  <View style={[styles.paperEdge, { backgroundColor: cardAccent(item) }]} /><View style={[styles.paperEdge, styles.paperEdgeRight, { backgroundColor: cardAccent(item) }]} />
                </View> : null}
              </> : <View testID="home-deck-skeleton" style={[styles.card, { width: cardWidth, height: cardHeight }]}><View style={styles.skeletonLabel} /><View style={styles.skeletonTitle} /><View style={styles.skeletonText} /><View style={styles.skeletonImage} /></View>}
            </View></Animated.View>;
        })}
      <LoadingOverlay message={deck.loading ? 'おすすめを読み込んでいます…' : undefined} />
    </View>
  </View>;
}

type FaceProps = { width: number; height: number; compact: boolean; active: boolean; visible: boolean; disabled: boolean; onPress: () => void };

function DiscoveryFace({ item, ...props }: FaceProps & { item: HomeDeckCard }) {
  return item.type === 'cover' ? <DiscoveryCoverFace item={item} {...props} /> : <DiscoveryContentFace item={item} {...props} />;
}

function DiscoveryCoverFace({ item, width, height, compact, active, visible, disabled, onPress }: FaceProps & { item: HomeDeckCover }) {
  const { group, preview } = item;
  const { fontScale } = useWindowDimensions();
  const [focused, setFocused] = useState(false);
  const [failedSource, setFailedSource] = useState<string>();
  const isTheory = group.type === 'theory';
  const category = isTheory ? group.subcategoryId ? group.categoryTitle : '理論' : preview.type === 'technique' ? preview.card.categoryName : '';
  const unit = group.type === 'persona' ? '処世術' : !group.subcategoryId ? '格言' : group.subcategoryId === FAMOUS_QUOTE_SUBCATEGORY_ID ? '名言' : '理論';
  const photoHeight = Math.round(height * Math.max(.35, .49 - Math.max(0, fontScale - 1) * .12));
  const frameWidth = width - 2;
  // Fit the 3:2 category tile without distorting the existing artwork.
  const tileWidth = Math.max(frameWidth, photoHeight * 1.5);
  const tileHeight = tileWidth / 1.5;
  const portrait = !isTheory ? getPersonaPresentation(group.name)?.image : undefined;
  const { source, fallback } = imageFor(preview);
  const preferred = typeof portrait === 'number' ? portrait : portrait?.uri ? { uri: portrait.uri } : source;
  const photo = typeof preferred !== 'number' && failedSource === preferred.uri ? fallback : preferred;

  return <View testID={active ? 'home-deck-cover' : undefined} style={[styles.card, { width, height }, !visible && styles.hiddenFace, active && focused && styles.focused]}>
    <Pressable testID={active ? 'home-recommendation-card' : undefined} accessibilityRole="link"
      accessibilityLabel={group.name + 'の' + (isTheory ? '理論一覧' : '人物像ページ') + 'を開く'}
      disabled={disabled || !active} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} onPress={onPress} style={styles.coverLink}>
      <View testID={visible ? 'home-deck-photo' : undefined} style={[styles.coverPhoto, { height: photoHeight }]}>
        {isTheory ? <View accessibilityRole="image" accessibilityLabel={group.categoryTitle + 'のイメージ写真'}
          style={{ position: 'absolute', width: tileWidth, height: tileHeight, left: (frameWidth - tileWidth) / 2, top: (photoHeight - tileHeight) / 2 }}>
          <CategoryArt category={group.categoryId} />
        </View> : <Image source={photo} defaultSource={fallback}
          onError={() => { if (typeof photo !== 'number') setFailedSource(photo.uri); }}
          resizeMode="cover" fadeDuration={0} style={styles.photo} accessibilityLabel={group.name + 'のイメージ写真'} />}
      </View>
      <View style={[styles.coverBody, compact && styles.coverBodyCompact]}>
        {category ? <Text testID={active ? 'home-deck-context' : undefined}
          style={[styles.badge, styles.coverBadge, { backgroundColor: cardAccent(item) }]}>{category}</Text> : null}
        <TechniqueTitle testID={active ? 'home-deck-title' : undefined} title={group.name} minimumFontSize={20}
          style={[styles.coverTitle, compact && styles.coverTitleCompact]} />
        <Text testID={active ? 'home-deck-cover-count' : undefined} style={styles.coverCount}>{HOME_DECK_SELECTION_SIZE}つの{unit}</Text>
        <Text testID={active ? 'home-deck-cover-summary' : undefined} numberOfLines={2} style={styles.coverSummary}>{coverSummary(item)}</Text>
      </View>
      <View aria-hidden testID={active ? 'home-deck-read-arrow' : undefined} style={[styles.readArrow, styles.coverReadArrow]}><Text style={styles.readArrowText}>›</Text></View>
    </Pressable>
  </View>;
}

function DiscoveryContentFace({ item: content, width, height, compact, active, visible, disabled, onPress }: FaceProps & { item: ReadingContent }) {
  const { savedIds, savedTheoryIds, toggleSaved, toggleSavedTheory } = useAppState();
  const [failedSource, setFailedSource] = useState<string | number>();
  const [focused, setFocused] = useState(false);
  const theoretical = content.type === 'theory';
  const id = theoretical ? content.card.tagId : content.card.id;
  const saved = (theoretical ? savedTheoryIds : savedIds).includes(id);
  const accent = cardAccent(content);
  const label = theoretical ? '理論' : categoryMeta[content.card.categoryKey]?.label ?? content.card.categoryName;
  const context = theoretical ? getTheoryCategoryLabel(content.card) || getTheoryCategoryTitle(content.card.categoryId) : content.card.subcategory.trim();
  const title = content.card.title;
  const isQuote = theoretical && (content.card.knowledgeType === 'aphorism' || !!content.card.quotation);
  const summary = theoretical ? getTheoryReelSummary(content.card) : content.card.essence || content.card.subtitle || '';
  const image = useMemo(() => imageFor(content), [content]);
  const imageKey = typeof image.source === 'number' ? image.source : image.source.uri;
  return <View style={[styles.card, { width, height }, !visible && styles.hiddenFace, active && focused && styles.focused]}>
    <View pointerEvents="none" accessible={false} style={styles.innerFrame} />
    <Pressable testID={active ? 'home-recommendation-card' : undefined} accessibilityRole="link" accessibilityLabel={title + 'を読む'} disabled={disabled || !active} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} onPress={onPress} style={[styles.cardLink, compact && styles.compactCardLink]}>
      <View style={styles.cardTop}><Text style={[styles.badge, { backgroundColor: accent }]}>{label}</Text><Text testID={active ? 'home-deck-context' : undefined} numberOfLines={1} accessibilityLabel={`${theoretical ? '理論分類' : '人物像'}：${context}`} style={styles.cardKind}>{context}</Text></View>
      <Text testID={active ? 'home-deck-number' : undefined} style={styles.cardNumber}>{theoretical ? getTheoryDisplayId(content.card) : getTechniqueDisplayId(content.card)}</Text>
      {isQuote
        ? <Text testID={active ? 'home-deck-title' : undefined} accessibilityLabel={title} numberOfLines={3} ellipsizeMode="tail" style={[styles.title, styles.quoteTitle]}>{title}</Text>
        : <TechniqueTitle testID={active ? 'home-deck-title' : undefined} title={title} minimumFontSize={17} style={[styles.title, compact && styles.compactTitle]} />}
      <View style={[styles.titleRule, compact && styles.compactTitleRule]}><View style={styles.ruleAccent} /><View style={styles.ruleRest} /></View>
      <View style={styles.quotation}>
        <Text accessible={false} style={styles.quoteMark}>“</Text>
        <Text testID={active ? 'home-deck-essence' : undefined} numberOfLines={3} style={styles.summary}>{summary}</Text>
      </View>
      <View style={[styles.photoWrap, compact && styles.compactPhoto]}><Image testID={visible ? 'home-deck-photo' : undefined} source={failedSource === imageKey ? image.fallback : image.source} defaultSource={image.fallback} onError={() => setFailedSource(imageKey)} fadeDuration={0} resizeMode="cover" style={styles.photo} accessibilityLabel={`${label}のイメージ写真`} /><View testID={active ? 'home-deck-read-arrow' : undefined} style={styles.readArrow}><Text style={styles.readArrowText}>›</Text></View></View>
    </Pressable>
    <Pressable
      testID={active ? 'home-deck-save' : undefined}
      accessibilityRole="button"
      accessibilityLabel={saved ? 'お気に入りから外す' : 'お気に入りに保存'}
      aria-pressed={saved}
      accessibilityState={{ selected: saved }}
      disabled={disabled || !active}
      onPress={() => theoretical ? toggleSavedTheory(id) : toggleSaved(id)}
      style={styles.save}
    >
      <Image
        testID={visible ? 'save-diamond' : undefined}
        source={saved ? saveFilled : saveOutline}
        defaultSource={saveOutline}
        fadeDuration={0}
        accessible={false}
        style={styles.saveDiamond}
      />
    </Pressable>
  </View>;
}

const styles = StyleSheet.create({
  compactCardLink: { padding: 14, paddingTop: 13, paddingBottom: 13 }, compactTitle: { fontSize: 24, lineHeight: 33, fontWeight: '700', paddingTop: 5 },
  compactTitleRule: { marginTop: 8, marginBottom: 9 },
  compactPhoto: { marginTop: 10, minHeight: compactPhotoMinHeight },
  fillViewport: { flexGrow: 1 },
  actions: { alignSelf: 'center', flexDirection: 'row', marginBottom: 10, borderRadius: 999, backgroundColor: 'rgba(7, 27, 25, 0.20)' },
  actionDivider: { alignSelf: 'center', width: StyleSheet.hairlineWidth, height: 24, backgroundColor: HOME_DECK_CONTROL_GOLD, opacity: 0.65 },
  actionOutline: { ...StyleSheet.absoluteFill, borderWidth: 1, borderColor: HOME_DECK_CONTROL_GOLD, borderRadius: 999 },
  paper: { backgroundColor: '#F8F1E5' },
  hiddenFace: { opacity: 0 },
  subtitle: { fontFamily: fonts.sans, fontSize: 12, lineHeight: 20, color: colors.white, marginTop: 3 },
  flipFace: { borderRadius: 20, backgroundColor: cardPaper },
  stage: { alignItems: 'center', justifyContent: 'flex-start', paddingTop: 8, zIndex: 1 }, slot: { position: 'absolute', top: 8, borderRadius: 20 },
  card: { borderRadius: 20, backgroundColor: cardPaper, borderWidth: 1, borderColor: '#CDB98F', overflow: 'hidden' },
  innerFrame: { position: 'absolute', top: 4, left: 4, right: 4, bottom: 4, borderWidth: 1, borderColor: '#D8C7A4', borderRadius: 16 },
  cardLink: { flex: 1, padding: 17, paddingTop: 15 },
  cardTop: { flexDirection: 'row', alignItems: 'center', minHeight: 24, paddingRight: 30 }, badge: { color: '#FFFFFF', fontFamily: fonts.serif, fontSize: 12, lineHeight: 20, paddingHorizontal: 12, paddingVertical: 1, borderRadius: 12, overflow: 'hidden' },
  cardKind: { flex: 1, minWidth: 0, marginLeft: 8, paddingLeft: 8, borderLeftWidth: 1, borderLeftColor: '#D8C8B0', color: '#42413E', fontFamily: fonts.serif, fontSize: 13, lineHeight: 19, fontWeight: '600' },
  cardNumber: { color: '#96702E', fontFamily: fonts.serif, fontSize: 15, lineHeight: 21, fontWeight: '600', marginTop: 3, letterSpacing: .2 },
  title: { color: '#24313A', fontFamily: fonts.serif, fontSize: 25, lineHeight: 34, fontWeight: '700', letterSpacing: .15, paddingTop: 5 },
  quoteTitle: { fontSize: 20, lineHeight: 28 },
  coverLink: { flex: 1 },
  coverPhoto: { overflow: 'hidden', backgroundColor: colors.paperDeep },
  coverBody: { flex: 1, paddingHorizontal: 21, paddingTop: 15, paddingBottom: 13, alignItems: 'flex-start' },
  coverBodyCompact: { paddingHorizontal: 15, paddingTop: 11 },
  coverBadge: { alignSelf: 'flex-start', paddingHorizontal: 9 },
  coverTitle: { width: '100%', marginTop: 5, color: colors.ink, fontFamily: fonts.serif, fontSize: 29, lineHeight: 36, fontWeight: '700' },
  coverTitleCompact: { fontSize: 25, lineHeight: 31 },
  coverCount: { marginTop: 3, color: colors.goldDeep, fontFamily: fonts.serif, fontSize: 14, lineHeight: 19, fontWeight: '600' },
  coverSummary: { marginTop: 5, marginRight: 29, color: colors.inkSoft, fontSize: 13, lineHeight: 18 },
  coverReadArrow: { bottom: 10, right: 10, borderWidth: 1, borderColor: colors.goldSoft },
  titleRule: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 11, marginBottom: 12 }, ruleAccent: { width: 72, height: 3, borderRadius: 2, backgroundColor: '#A67929' }, ruleRest: { flex: 1, height: 1, backgroundColor: '#E2D7C7' },
  quotation: { flexDirection: 'row', alignItems: 'flex-start', minHeight: 48 }, quoteMark: { color: '#B19152', fontFamily: fonts.serif, fontSize: 34, lineHeight: 36, width: 29 },
  summary: { flex: 1, color: '#42413E', fontFamily: fonts.serif, fontSize: 15, lineHeight: 23, fontWeight: '400', borderLeftWidth: 1, borderLeftColor: '#D8C7A4', paddingLeft: 10 },
  photoWrap: { marginTop: 17, flex: 1, minHeight: 110, borderRadius: 13, overflow: 'hidden', backgroundColor: '#E6E0D5' }, photo: { width: '100%', height: '100%' },
  readArrow: { position: 'absolute', right: 9, bottom: 9, width: 32, height: 32, borderRadius: 20, backgroundColor: '#FFFDF5', alignItems: 'center', justifyContent: 'center' }, readArrowText: { color: colors.goldDeep, fontSize: 27, lineHeight: 29 },
  save: { position: 'absolute', right: 6, top: 8, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }, focused: { borderColor: colors.gold },
  saveDiamond: { width: 22, height: 22 },
  paperEdge: { position: 'absolute', left: 0, top: 12, bottom: 12, width: 7, opacity: .35, borderRadius: 3 }, paperEdgeRight: { left: undefined, right: 0 },
  empty: { height: 300, justifyContent: 'center', alignItems: 'center' }, emptyTitle: { fontFamily: fonts.serif, color: colors.white, fontSize: 17 }, retry: { minHeight: 44, justifyContent: 'center' },
  skeletonLabel: { height: 22, width: 58, borderRadius: 12, backgroundColor: '#E9E3D8', margin: 20 }, skeletonTitle: { height: 55, marginHorizontal: 20, backgroundColor: '#EFEAE1', borderRadius: 4 }, skeletonText: { height: 32, margin: 20, backgroundColor: '#F1EDE5', borderRadius: 4 }, skeletonImage: { flex: 1, margin: 18, backgroundColor: '#E9E3D8', borderRadius: 8 },
});
