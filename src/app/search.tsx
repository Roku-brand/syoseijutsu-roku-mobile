import { useReadingOrder } from '@/navigation/reading-list';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useAccess } from '@/access/access-state';
import { BookScreen } from '@/components/book-ui';
import { FeatureCard } from '@/components/feature-card';
import { LoadingOverlay } from '@/components/loading-overlay';
import { catalogIndexLayout } from '@/components/catalog-index-controls';
import { SearchMark } from '@/components/search-mark';
import { TechniqueRow } from '@/components/technique-row';
import { TheoryArchiveCard } from '@/components/theory-archive-card';
import { AppText } from '@/components/ui';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { getFeatureSearchResults, getSearchMode, getSearchResults, POPULAR_SEARCHES, SEARCH_MODES, type BrowseMode } from '@/data/search-catalog';
import { refreshFeatures, useFeatures } from '@/data/features';
import { useHydratedWindowDimensions } from '@/hooks/use-hydrated-window-dimensions';
import { personaRoute } from '@/navigation/app-routes';

function getParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] ?? '' : value ?? '';
}

export default function SearchScreen() {
  'use no memo';
  const params = useLocalSearchParams<{ q?: string; mode?: string; preferredMode?: string }>();
  const router = useRouter();
  const { width } = useHydratedWindowDimensions();
  const compact = width < 700;
  const { isPaid, catalogRevision } = useAccess();
  const initialQuery = getParam(params.q);
  const [query, setQuery] = useState(initialQuery);
  const [submittedQuery, setSubmittedQuery] = useState(initialQuery);
  const requestedMode = getSearchMode(getParam(params.mode));
  const preferredMode = getSearchMode(getParam(params.preferredMode));
  const { articles, loading: featuresLoading, error: featuresError } = useFeatures();
  useEffect(() => {
    setQuery(initialQuery);
    setSubmittedQuery(initialQuery);
  }, [initialQuery]);
  const { techniqueMatches, theoryMatches, personaMatches } = useMemo(
    () => getSearchResults(submittedQuery, isPaid),
    [catalogRevision, isPaid, submittedQuery],
  );
  const featureMatches = useMemo(() => getFeatureSearchResults(articles, submittedQuery), [articles, submittedQuery]);
  const counts = { techniques: techniqueMatches.length, theories: theoryMatches.length, features: featureMatches.length };
  const matchingModes = SEARCH_MODES.filter(item =>
    (item.id !== 'features' || !featuresLoading && !featuresError)
    && (counts[item.id] > 0 || item.id === 'techniques' && personaMatches.length > 0));
  const autoMode = matchingModes.find(item => item.id === preferredMode)?.id ?? matchingModes[0]?.id;
  const mode = requestedMode ?? autoMode ?? preferredMode ?? 'techniques';
  useReadingOrder('検索結果', mode === 'techniques' ? techniqueMatches.map(c => c.id)
    : mode === 'theories' ? theoryMatches.map(c => c.tagId) : []);
  const count = counts[mode];
  const resultKind = SEARCH_MODES.find(item => item.id === mode)?.label;
  const otherMatches = matchingModes.filter(item => item.id !== mode);
  const waitingForAutoResults = !requestedMode && !matchingModes.length && featuresLoading;

  const submitSearch = () => {
    const trimmed = query.trim();
    setSubmittedQuery(trimmed);
    router.setParams({ q: trimmed || undefined });
  };

  const changeMode = (nextMode: BrowseMode) => {
    router.setParams({ q: submittedQuery, mode: nextMode });
  };

  const clearSearch = () => {
    setQuery('');
    setSubmittedQuery('');
    router.setParams({ q: undefined });
  };

  return (
    <BookScreen contentContainerStyle={styles.content}>
      <View style={[styles.searchBox, compact && styles.searchBoxCompact]} testID="independent-search-box">
        <SearchMark />
        <TextInput
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={submitSearch}
          returnKeyType="search"
          placeholder="キーワードを入力"
          placeholderTextColor={colors.muted}
          accessibilityLabel="キーワードを検索"
          style={[styles.searchInput, compact && styles.searchInputCompact]}
        />
        {query ? <Pressable accessibilityRole="button" accessibilityLabel="検索語を消す" onPress={clearSearch} style={styles.clearButton}><AppText style={styles.clearMark}>✕</AppText></Pressable> : null}
        <Pressable accessibilityRole="button" accessibilityLabel="検索を実行" onPress={submitSearch} style={styles.submitButton}><AppText style={styles.submitText}>検索</AppText></Pressable>
      </View>

      <View accessibilityRole="tablist" style={styles.modeTabs}>
        {SEARCH_MODES.map(item => <ModeTab key={item.id} label={item.label} count={submittedQuery && (item.id !== 'features' || (!featuresLoading && !featuresError)) ? counts[item.id] : undefined} selected={mode === item.id} onPress={() => changeMode(item.id)} />)}
      </View>

      {submittedQuery ? (
        <View testID="search-page-results" style={styles.results}>
          {mode === 'techniques' && personaMatches.length ? <View testID="search-persona-results" style={styles.personaResults}>
            <AppText accessibilityRole="header" aria-level={2} style={styles.resultTitle}>人物像から探す</AppText>
            {personaMatches.slice(0, 6).map(({ persona, category }) => <Pressable key={category.key + persona.name} accessibilityRole="button" accessibilityLabel={`${persona.name}の人物像を開く`} onPress={() => router.push(personaRoute(category.key, persona.name))} style={styles.personaResult}><AppText variant="serif">{persona.name}　›</AppText></Pressable>)}
          </View> : null}
          <View style={styles.resultHeading}>
            <AppText style={styles.resultTitle}>「{submittedQuery}」の検索結果</AppText>
            <AppText style={styles.resultNote}>{resultKind}{mode === 'features' && (featuresLoading || featuresError) ? '' : ` ${count}件`}</AppText>
          </View>
          {waitingForAutoResults || mode === 'features' && featuresLoading ? <View style={styles.pendingResults}><LoadingOverlay message="特集を読み込んでいます…" /></View>
            : mode === 'features' && featuresError ? <View accessibilityLiveRegion="polite" style={styles.empty}><AppText style={styles.emptyText}>{featuresError}</AppText><Pressable accessibilityRole="button" accessibilityLabel="特集を再読み込み" onPress={() => void refreshFeatures()} style={styles.retry}><AppText style={styles.clearText}>再読み込み</AppText></Pressable></View>
            : count ? (
            mode === 'features'
              ? <View style={styles.featureGrid}>{featureMatches.map(article => <FeatureCard key={article.id} article={article} compact={compact} style={{ width: compact ? '100%' : '31%' }} />)}</View>
              : <View style={catalogIndexLayout.list}>{mode === 'techniques'
                ? techniqueMatches.map((card) => <TechniqueRow key={card.id} card={card} />)
                : theoryMatches.map((theory) => <TheoryArchiveCard key={theory.tagId} theory={theory} />)}</View>
          ) : mode === 'techniques' && personaMatches.length ? null : <View style={styles.empty} accessibilityLiveRegion="polite">
            <AppText style={styles.emptyText}>{otherMatches.length ? `${resultKind}に一致する項目はありません` : '一致するものはありません'}</AppText>
            {otherMatches.length ? otherMatches.map(item => {
              const label = counts[item.id] ? `${item.label}の${counts[item.id]}件を見る` : '一致する人物像を見る';
              return <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={label} onPress={() => changeMode(item.id)} style={styles.retry}><AppText style={styles.clearText}>{label}　›</AppText></Pressable>;
            }) : <>
              <AppText style={styles.promptText}>短い言葉や、別の表現でも探してみてください。</AppText>
              <View style={styles.suggestions}>{POPULAR_SEARCHES.slice(0, 4).map(item => <Pressable key={item.term} accessibilityRole="button" accessibilityLabel={`${item.term}を検索`} onPress={() => { setQuery(item.term); setSubmittedQuery(item.term); router.setParams({ q: item.term, preferredMode: item.mode }); }} style={styles.personaResult}><AppText>{item.term}</AppText></Pressable>)}</View>
            </>}
          </View>}
        </View>
      ) : (
        <View style={styles.prompt}><AppText style={styles.promptTitle}>気になる言葉を検索してください</AppText><AppText style={styles.promptText}>「検索」ボタン、またはキーボードの検索・Enterで結果を表示します。</AppText></View>
      )}
    </BookScreen>
  );
}

function ModeTab({ label, count, selected, onPress }: { label: string; count?: number; selected: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected }} aria-selected={selected} onPress={onPress} style={[styles.modeTab, selected && styles.modeTabActive]}><AppText style={[styles.modeText, selected && styles.modeTextActive]}>{label}{count !== undefined ? ` ${count}` : ''}</AppText></Pressable>;
}

const styles = StyleSheet.create({
  pendingResults: { minHeight: 144 },
  personaResults: { gap: 8, marginBottom: 24 },
  personaResult: { minHeight: 44, padding: 12, borderWidth: 1, borderColor: colors.line, borderRadius: 12, backgroundColor: colors.surface },
  suggestions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14, justifyContent: 'center' },
  content: { maxWidth: 1260, paddingBottom: spacing.xl * 2 },
  searchBox: { minHeight: 68, paddingHorizontal: spacing.lg, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderWidth: 1, borderColor: colors.gold, borderRadius: radius.pill, backgroundColor: 'rgba(255,253,248,0.75)' },
  searchBoxCompact: { minHeight: 56, paddingHorizontal: spacing.md },
  searchInput: { flex: 1, minWidth: 0, minHeight: 66, padding: 0, margin: 0, color: colors.ink, fontFamily: fonts.serif, fontSize: 16 },
  searchInputCompact: { minHeight: 54, fontSize: 16 },
  clearText: { color: colors.goldDeep, fontSize: 13, fontWeight: '700' },
  clearMark: { color: colors.goldDeep, fontFamily: fonts.sans, fontSize: 18, lineHeight: 24 },
  clearButton: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' },
  submitButton: { minHeight: 44, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: colors.goldDeep, alignItems: 'center', justifyContent: 'center' },
  submitText: { color: colors.white, fontSize: 14, fontWeight: '700' },
  modeTabs: { flexDirection: 'row', width: '100%', maxWidth: 820, alignSelf: 'center', marginTop: spacing.md, padding: 4, borderWidth: 1, borderColor: colors.line, borderRadius: radius.pill, backgroundColor: colors.surface },
  modeTab: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  modeTabActive: { backgroundColor: colors.charcoal },
  modeText: { color: colors.ink, fontFamily: fonts.serif, fontSize: 14, fontWeight: '600' },
  modeTextActive: { color: colors.goldLight },
  results: { marginTop: spacing.xl },
  featureGrid: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'stretch', justifyContent: 'center', gap: 20 },
  retry: { minHeight: 44, padding: spacing.md, justifyContent: 'center' },
  resultHeading: { minHeight: 38, marginBottom: spacing.md, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: spacing.md, flexWrap: 'wrap' },
  resultTitle: { flex: 1, minWidth: 220, color: colors.ink, fontFamily: fonts.serif, fontSize: 20, lineHeight: 29, fontWeight: '600' },
  resultNote: { color: colors.muted, fontFamily: fonts.serif, fontSize: 12 },
  empty: { paddingVertical: 18, minHeight: 180, alignItems: 'center', justifyContent: 'center', borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.line },
  emptyText: { color: colors.muted, fontFamily: fonts.serif, fontSize: 14 },
  prompt: { minHeight: 200, marginTop: spacing.xl, padding: spacing.xl, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, backgroundColor: 'rgba(255,253,248,0.62)' },
  promptTitle: { color: colors.ink, fontFamily: fonts.serif, fontSize: 18, lineHeight: 27, fontWeight: '600', textAlign: 'center' },
  promptText: { maxWidth: 440, marginTop: spacing.sm, color: colors.muted, fontSize: 13, lineHeight: 22, textAlign: 'center' },
});
