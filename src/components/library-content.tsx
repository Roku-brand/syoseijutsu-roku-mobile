import { useReadingOrder } from '@/navigation/reading-list';
import { useReader } from '@/state/reader-state';
import { normalizeSearchText } from '@/data/search-ranking';
import { paper, ReaderButton } from './reader-ui';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { categoryMeta } from '@/data/catalog';
import { useHydratedWindowDimensions } from '@/hooks/use-hydrated-window-dimensions';
import { useAccess } from '@/access/access-state';
import { categoryPalette, colors, fonts, radius, shadow, spacing } from '@/constants/theme';
import { refreshFeatures, useFeatures } from '@/data/features';
import { featureRoute } from '@/navigation/app-routes';
import { useAppState } from '@/state/app-state';
import { libraryItemKey } from '@/state/library-folders';
import { buildSavedContentRows } from '@/data/saved-content-rows';
import { SavedKindTabs, type SavedKind } from './saved-kind-tabs';
import { SavedKnowledgeCard } from './saved-knowledge-card';
import { MoreCards } from './folder-fronts';
import { AppText } from './ui';

export function LibraryContent({ category, kind }: { category?: string; kind?: string } = {}) {
  'use no memo';
  const router = useRouter();
  const { width } = useHydratedWindowDimensions();
  const [scope, setScope] = useState(category);
  useEffect(() => { setScope(category); setLimit(20); }, [category]);
  const { catalogRevision } = useAccess();
  const { pins, save, ready, failed } = useReader();
  const [query, setQuery] = useState('');
  const [order, setOrder] = useState('保存順');
  const [persona, setPersona] = useState('');
  const [filters, setFilters] = useState(false);
  const [pinMode, setPinMode] = useState(false);
  const { savedIds, savedTheoryIds, savedFeatureIds, historyIds, featureHistoryIds } = useAppState();
  const { articles: featureArticles, loading, error } = useFeatures(savedFeatureIds.length > 0);
  const [selectedKind, setSelectedKind] = useState<SavedKind>(kind === 'theory' || kind === 'feature' ? kind : 'technique');
  const [limit, setLimit] = useState(20);
  useEffect(() => { setSelectedKind(kind === 'theory' || kind === 'feature' ? kind : 'technique'); setLimit(20); }, [kind]);
  const items = useMemo(() => buildSavedContentRows({ savedIds, savedTheoryIds, savedFeatureIds, featureArticles }), [catalogRevision, savedIds, savedTheoryIds, savedFeatureIds, featureArticles]);
  const counts: Record<SavedKind, number> = {
    technique: items.filter(item => item.kind === 'technique').length,
    theory: items.filter(item => item.kind === 'theory').length,
    feature: items.filter(item => item.kind === 'feature').length,
  };
  const scopedRows = items.filter(item => item.kind === selectedKind && (selectedKind !== 'technique' || !scope || item.category === scope));
  const people = [...new Set(scopedRows.map(row => row.description).filter(Boolean))];
  const activePerson = selectedKind === 'technique' && people.includes(persona) ? persona : '';
  const history = selectedKind === 'feature' ? featureHistoryIds : historyIds;
  const rank = new Map(history.map((id, index) => [id, index]));
  const terms = normalizeSearchText(query).split(' ').filter(Boolean);
  const pinned = (row: (typeof items)[number]) => pins.includes(libraryItemKey(row.kind, row.id));
  const visible = scopedRows.filter(row => (!activePerson || row.description === activePerson)
    && terms.every(t => normalizeSearchText([row.title, row.label, row.description].join(' ')).includes(t)))
    .sort((a,b) => Number(pinned(b)) - Number(pinned(a)) || (order === 'タイトル順' ? a.title.localeCompare(b.title, 'ja')
      : order === '閲覧順' ? (rank.get(a.id) ?? Infinity) - (rank.get(b.id) ?? Infinity) : 0));
  useReadingOrder('お気に入り', visible.map(c => c.id));
  const reset = () => { setPersona(''); setQuery(''); setLimit(20); };
  const scoped = selectedKind === 'technique' && Boolean(scope);
  const scopeLabel = scope ? categoryMeta[scope]?.label ?? scope : '';
  const scopePalette = scope ? categoryPalette[scope] : undefined;
  const clearScope = () => { setScope(undefined); setLimit(20); router.setParams({ category: undefined }); };
  const selectKind = (next: SavedKind) => { setSelectedKind(next); reset(); setPinMode(false); setFilters(false); };
  const label = selectedKind === 'technique' ? '処世術' : selectedKind === 'theory' ? '理論' : '特集';
  const featurePending = selectedKind === 'feature' && savedFeatureIds.length > 0 && (loading || Boolean(error));

  return <View testID="library-organizer" style={styles.content}>
    <View style={styles.heading}>
      {width >= 700 ? <AppText accessibilityRole="header" aria-level={2} style={styles.title}>お気に入り</AppText> : null}
      <AppText style={styles.lead}>あとで読み返したい知恵を、種類ごとに見つける</AppText>
    </View>
    <SavedKindTabs selected={selectedKind} onSelect={selectKind} counts={counts} />
    {scoped && scopePalette ? (
      <Pressable accessibilityRole="button" accessibilityLabel={`${scopeLabel}の絞り込みを解除`} onPress={clearScope}
        style={({ pressed }) => [styles.scope, { borderColor: scopePalette.soft, backgroundColor: pressed ? scopePalette.tint : colors.surface }]}>
        <AppText style={styles.scopeLabel}>{scopeLabel}</AppText>
        <AppText aria-hidden accessibilityElementsHidden style={[styles.scopeClose, { color: scopePalette.accent }]}>×</AppText>
      </Pressable>
    ) : null}
    {scopedRows.length ? <>
      <TextInput accessibilityLabel="お気に入り内を検索" placeholder={label + 'のお気に入りを検索'} placeholderTextColor={colors.muted}
        value={query} onChangeText={s => { setQuery(s); setLimit(20); }} style={paper.input} />
      <View style={paper.row}>
        <ReaderButton label={order + (activePerson ? '・絞り込み中' : '') + '　⌄'} selected={filters} onPress={() => setFilters(!filters)} />
        <ReaderButton label={pinMode ? '固定を完了' : '固定を編集'} selected={pinMode} onPress={() => setPinMode(!pinMode)} />
        {query || activePerson ? <ReaderButton label="条件を解除" onPress={reset} /> : null}
      </View>
      {filters ? <View style={paper.panel}>
        <AppText style={paper.meta}>並べ替え</AppText>
        <View style={paper.row}>{['保存順','タイトル順','閲覧順'].map(option =>
          <ReaderButton key={option} label={option} selected={order === option} onPress={() => { setOrder(option); setLimit(20); }} />)}</View>
        {selectedKind === 'technique' && people.length ? <>
          <AppText style={paper.meta}>人物像で絞り込む</AppText>
          <View style={paper.row}>{people.map(person => <ReaderButton key={person} label={person}
            selected={person === activePerson} onPress={() => { setPersona(person === activePerson ? '' : person); setLimit(20); }} />)}</View>
        </> : null}
      </View> : null}
      {pinMode ? <AppText style={paper.note}>固定した項目はこの端末で先頭に表示されます。</AppText> : null}
      {failed ? <AppText style={paper.note}>{failed}</AppText> : null}
    </> : null}
    <View style={styles.kindSection}>
      <View aria-hidden accessibilityElementsHidden style={styles.kindMark} />
      <AppText accessibilityRole="header" aria-level={3} style={styles.kindHeading}>{label}</AppText>
      <AppText style={styles.kindCount}>{`・ ${visible.length}件`}</AppText>
    </View>
    {visible.length && !featurePending ? visible.slice(0, limit).map(row => {
      const key = libraryItemKey(row.kind, row.id);
      return <View key={key} style={{ gap: 5 }}>
        {pinMode ? <ReaderButton label={pinned(row) ? '固定を外す' : '先頭に固定'} disabled={!ready} selected={pinned(row)}
          name={row.title + (pinned(row) ? 'の固定を外す' : 'を先頭に固定')}
          onPress={() => void save({ pins: pinned(row) ? pins.filter(k => k !== key) : [key, ...pins] })} />
          : pinned(row) ? <AppText style={paper.meta}>固定中</AppText> : null}
        <SavedKnowledgeCard row={row} onPress={() => {
          if (row.kind === 'feature') return router.push(featureRoute(row.article?.slug ?? row.id));
          router.push(row.kind === 'theory' ? { pathname: '/theory/[id]', params: { id: row.id } } : { pathname: '/card/[id]', params: { id: row.id } });
        }} />
      </View>;
    }) : scopedRows.length && !featurePending ? <View style={paper.panel}>
      <AppText style={paper.body}>条件に合うお気に入りはありません。</AppText>
      <ReaderButton label="すべて表示" onPress={reset} />
    </View> : <View testID="library-empty" style={styles.empty}>
        <AppText style={styles.emptyTitle}>{selectedKind === 'feature' && savedFeatureIds.length && loading ? '特集を読み込んでいます' : selectedKind === 'feature' && savedFeatureIds.length && error ? '特集を読み込めませんでした' : scoped ? `${scopeLabel}の保存はまだありません` : `${label}のお気に入りはまだありません`}</AppText>
        <AppText style={styles.lead}>{scoped ? 'ほかの分類の処世術も、まとめて読み返せます。' : '気になった知恵の「保存」を押すと、ここに残せます。'}</AppText>
        <Pressable accessibilityRole="button" onPress={selectedKind === 'feature' && error ? () => void refreshFeatures() : scoped ? clearScope : () => router.push(selectedKind === 'feature' ? '/features' : selectedKind === 'theory' ? '/theories' : '/techniques')} style={styles.action}><AppText style={styles.actionText}>{selectedKind === 'feature' && error ? 'もう一度読み込む' : scoped ? 'すべての処世術を見る' : `${label}を探す ›`}</AppText></Pressable>
      </View>}
    <MoreCards remaining={visible.length - limit} onPress={() => setLimit(value => value + 20)} />
  </View>;
}

const styles = StyleSheet.create({
  scope: { alignSelf: 'flex-start', minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 4, borderWidth: 1, borderRadius: radius.pill, ...shadow.card },
  scopeLabel: { fontSize: 13, lineHeight: 22, color: colors.inkSoft, fontWeight: '600' },
  scopeClose: { fontFamily: fonts.sans, fontSize: 16, lineHeight: 22, fontWeight: '600' },
  action: { minHeight: 44, paddingHorizontal: 12, justifyContent: 'center', alignSelf: 'flex-start' },
  actionText: { color: colors.goldDeep, fontSize: 13, lineHeight: 22, fontWeight: '600' },
  content: { width: '100%', gap: 14 },
  heading: { gap: 4, marginBottom: 2 },
  title: { color: colors.ink, fontFamily: fonts.serif, fontSize: 30, lineHeight: 42, fontWeight: '600' },
  lead: { color: colors.inkSoft, fontSize: 13, lineHeight: 22 },
  kindSection: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  kindMark: { width: 3, height: 22, backgroundColor: colors.gold },
  kindHeading: { color: colors.ink, fontFamily: fonts.serif, fontSize: 20, lineHeight: 30, fontWeight: '700' },
  kindCount: { color: colors.muted, fontFamily: fonts.serif, fontSize: 14, lineHeight: 22 },
  empty: { minHeight: 140, justifyContent: 'center', padding: spacing.lg, borderWidth: 1, borderColor: colors.line, borderRadius: 14, backgroundColor: colors.surface },
  emptyTitle: { color: colors.ink, fontFamily: fonts.serif, fontSize: 19, lineHeight: 28 },
});
