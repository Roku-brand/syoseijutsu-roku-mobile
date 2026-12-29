import { SymbolView } from 'expo-symbols';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useAccess } from '@/access/access-state';
import { colors, contentBadgeColor, fonts, layout } from '@/constants/theme';
import { getHomeShelves, podium } from '@/data/home-shelves';
import { DEFAULT_RANKINGS, fetchPopularRankings, type RankedContent, type RankingDivision } from '@/data/popular-rankings';
import type { ReadingContent } from '@/data/reading-recommendations';
import { getTheoryCategoryLabel } from '@/data/theory-display';
import { useResponsiveLayout } from '@/hooks/use-responsive-layout';
import { APP_ROUTES, techniqueRoute, theoryRoute } from '@/navigation/app-routes';
import { HomeEditorialStrip } from './home-editorial-strip';
import { HomeSectionHeading } from './home-section-heading';
import { KnowledgeFavoriteButton } from './knowledge-favorite-button';
import { ReadingCardImage, readingCardStyles as preview } from './recent-reading-preview';
import { TechniqueTitle } from './technique-title';
import { PersonaCard } from './persona-catalog';
import { CategoryArt } from './ranking-art';

const rankTones = [
  { ink: '#92651E', paper: '#FFF8E7', line: '#D5BE97', fade: 'rgba(255,248,231,0)' },
  { ink: '#546A76', paper: '#F2F6F8', line: '#BFCAD0', fade: 'rgba(242,246,248,0)' },
  { ink: '#915938', paper: '#FCF2E8', line: '#DBBEAC', fade: 'rgba(252,242,232,0)' },
];
const rankingTabs = [
  { division: 'technique', label: '処世術' },
  { division: 'theory', label: '理論' },
] as const;
const gap = 10;

function Save({ kind, id, title }: { kind: ReadingContent['type']; id: string; title: string }) {
  return <View style={s.save}>
    <View pointerEvents="none" style={s.saveSurface} />
    <KnowledgeFavoriteButton kind={kind} id={id} title={title} />
  </View>;
}

function RankCard({ item, wide }: { item: RankedContent; wide: boolean }) {
  const router = useRouter();
  const { division, content_id: id, category_id: category, category_title: label, title, rank } = item;
  const route = division === 'technique' ? techniqueRoute(id) : theoryRoute(id);
  const first = rank === 1;
  const tone = rankTones[rank - 1];
  // Keep the text on a solid surface, letting the illustration peek out to the right.
  const fade = Platform.OS === 'web'
    ? { backgroundImage: `linear-gradient(90deg, ${tone.paper}, ${tone.fade})` } as ViewStyle
    : { experimental_backgroundImage: `linear-gradient(90deg, ${tone.paper}, ${tone.fade})` };

  return <View testID={`home-rank-${division}`} style={[
    s.rankCard, first ? s.firstRank : s.smallRank, { borderColor: tone.line, backgroundColor: tone.paper },
  ]}>
    <View testID="home-rank-art" pointerEvents="none" style={[s.art, first && s.firstArt]}>
      <CategoryArt category={category} compact />
      <View style={[StyleSheet.absoluteFill, fade]} />
    </View>
    <Pressable accessibilityRole="link" accessibilityLabel={`${rank}位 ${label} ${title}を読む`}
      onPress={() => router.push(route)}
      style={({ pressed }) => [s.rankBody, first && s.firstBody, wide && s.wideRankBody, pressed && s.pressed]}>
      <View style={s.rankMeta}>
        <View style={s.rankNumberRow}>
          {first ? <SymbolView size={20} tintColor={tone.ink}
            name={{ ios: 'crown', android: 'emoji_events', web: 'emoji_events' }}
            fallback={<Text style={[s.crown, { color: tone.ink }]}>♕</Text>} /> : null}
          <Text testID="home-rank-number" style={[s.number, first && s.firstNumber, { color: tone.ink }]}>{String(rank).padStart(2, '0')}</Text>
        </View>
        <Text numberOfLines={1} style={[s.badge, { backgroundColor: contentBadgeColor(division, category) }]}>{label}</Text>
      </View>
      <Text testID="home-rank-title" style={[s.rankTitle, first && s.firstTitle, wide && (first ? s.wideFirstTitle : s.wideTitle)]}>{title}</Text>
      {first ? <View style={[s.goldRule, { backgroundColor: tone.ink }]} /> : null}
      <Text aria-hidden accessibilityElementsHidden style={s.rankChevron}>›</Text>
    </Pressable>
    <View style={s.rankSave}><KnowledgeFavoriteButton kind={division} id={id} title={title} /></View>
  </View>;
}

function ShelfCard({ item, width }: {
  item: ReadingContent; width: number;
}) {
  const router = useRouter();
  const { title } = item.card;
  const id = item.type === 'technique' ? item.card.id : item.card.tagId;
  const category = item.type === 'technique' ? item.card.categoryKey : 'theory';
  const label = item.type === 'technique' ? item.card.categoryName : '理論';
  const badgeColor = contentBadgeColor(item.type, category);
  const context = item.type === 'technique' ? item.card.subcategory.trim() : getTheoryCategoryLabel(item.card);
  // Account for the card padding, the label's padding and the gap before the name.
  const contextWidth = width - 48 - [...label].length * 11;
  const contextFontSize = Math.min(11, Math.max(9, Math.floor(contextWidth / Math.max(1, [...context].length))));
  return <View testID={`home-${item.type}-card`} style={[preview.contentCard, { width }]}>
    <Pressable accessibilityRole="link" accessibilityLabel={title + 'を読む'} accessibilityHint={context || undefined}
      onPress={() => router.push(item.type === 'technique' ? techniqueRoute(id) : theoryRoute(id))}
      style={({ pressed }) => [s.fill, pressed && s.pressed]}>
      <ReadingCardImage category={category} label={label} height={84} />
      <View style={preview.contentBody}>
        <View style={s.shelfMeta}>
          <Text testID="home-shelf-category-label" numberOfLines={1} style={[preview.categoryLabel, s.shelfBadge, { backgroundColor: badgeColor, borderColor: badgeColor }]}>{label}</Text>
          {context ? <Text testID={item.type === 'technique' ? 'home-technique-persona' : 'home-theory-category'}
            numberOfLines={1} style={[s.shelfContext, { fontSize: contextFontSize }]}>{context}</Text> : null}
        </View>
        {item.type === 'technique'
          ? <TechniqueTitle title={title} minimumFontSize={14} maxLines={2} style={preview.contentTitle} />
          : <Text style={preview.contentTitle}>{title}</Text>}
      </View>
    </Pressable>
    <Save kind={item.type} id={id} title={title} />
  </View>;
}

export function HomeContentShelves({ seed }: { seed: number }) {
  const { width, desktop } = useResponsiveLayout();
  const { catalogRevision, isPaid } = useAccess();
  const [division, setDivision] = useState<RankingDivision>('technique');
  const [entries, setEntries] = useState(DEFAULT_RANKINGS);
  useFocusEffect(useCallback(() => {
    let active = true;
    fetchPopularRankings().then(rows => {
      if (active && rows.length) setEntries(rows);
    }).catch(() => { /* Keep the last available ranking when offline. */ });
    return () => { active = false; };
  }, []));
  const { left, right, people, techniques, concepts } = useMemo(() => {
    const left = podium(entries, 'technique');
    const right = podium(entries, 'theory');
    return { left, right, ...getHomeShelves(isPaid, [...left, ...right], seed) };
  }, [entries, isPaid, catalogRevision, seed]);

  const ranked = division === 'technique' ? left : right;
  const leader = ranked.find(item => item.rank === 1);
  const runnersUp = ranked.filter(item => item.rank > 1);
  const wide = width >= 700;
  const inset = wide ? 16 : 12;
  const span = Math.min(layout.readingWidth, (width || 390) - (desktop ? 138 : 0)) - inset * 2;
  const cardWidth = desktop ? Math.floor((span - gap * 3) / 4) : Math.min(260, Math.max(210, Math.round(width * .59)));
  const bleed = desktop ? gap / 2 : inset;
  const railStyle = [s.rail, { marginHorizontal: -bleed }];
  const railContent = [s.railContent, { paddingHorizontal: bleed }];

  return <>
    <View testID="home-personas-section" style={s.section}>
      <HomeSectionHeading title="人物像" href={APP_ROUTES.personas} id="personas" />
      <ScrollView horizontal testID="home-personas-rail" accessibilityLabel="人物像を横にスクロール"
        style={railStyle} contentContainerStyle={railContent} showsHorizontalScrollIndicator={false}
        decelerationRate="normal" directionalLockEnabled>
        {people.map(entry => <PersonaCard key={entry.persona.name} testID="home-persona-card"
          entry={entry} variant="rail" railWidth={cardWidth} />)}
      </ScrollView>
    </View>

    <HomeEditorialStrip desktop={desktop} seed={seed} />

    <View testID="home-popular-section" style={[s.section, s.rankingPanel, wide && s.rankingPanelWide]}>
      <HomeSectionHeading title="人気ランキング" href={APP_ROUTES.popular} id="popular" />
      <View accessibilityRole="tablist" accessibilityLabel="人気ランキングの部門" style={s.rankTabs}>
        {rankingTabs.map(tab => {
          const active = division === tab.division;
          return <Pressable key={tab.division} testID={`home-ranking-tab-${tab.division}`}
            accessibilityRole="tab" accessibilityState={{ selected: active }} aria-selected={active}
            onPress={() => setDivision(tab.division)} style={[s.rankTab, active && s.activeRankTab]}>
            <Text style={[s.rankTabText, active && s.activeRankTabText]}>{tab.label}</Text>
          </Pressable>;
        })}
      </View>
      <View style={s.ranks} key={division}>
        {leader ? <RankCard item={leader} wide={wide} /> : null}
        {runnersUp.length ? <View style={s.rankPair}>
          {runnersUp.map(item => <RankCard key={item.content_id} item={item} wide={wide} />)}
        </View> : null}
        {!ranked.length ? <Text style={s.rankNotice}>ランキングはただいま準備中です。</Text> : null}
      </View>
    </View>

    <View testID="home-techniques-section" style={s.section}>
      <HomeSectionHeading title="処世術" href={APP_ROUTES.techniques} id="techniques" />
      <ScrollView horizontal testID="home-techniques-rail" accessibilityLabel="処世術を横にスクロール"
        style={railStyle} contentContainerStyle={railContent} showsHorizontalScrollIndicator={false}
        decelerationRate="normal" directionalLockEnabled>
        {techniques.map(card => <ShelfCard key={card.id} item={{ type: 'technique', card }}
          width={cardWidth} />)}
      </ScrollView>
    </View>

    <View testID="home-theories-section" style={s.section}>
      <HomeSectionHeading title="理論" href="/theories" id="theories" />
      <ScrollView horizontal testID="home-theories-rail" accessibilityLabel="理論を横にスクロール"
        style={railStyle} contentContainerStyle={railContent} showsHorizontalScrollIndicator={false}
        decelerationRate="normal" directionalLockEnabled>
        {concepts.map(({ card }) => <ShelfCard key={card.tagId} item={{ type: 'theory', card }} width={cardWidth} />)}
      </ScrollView>
    </View>
  </>;
}

const s = StyleSheet.create({
  section: { marginTop: 20 },
  pressed: { opacity: .68 },
  fill: { flex: 1 },
  save: { position: 'absolute', top: 0, right: 0 },
  saveSurface: { position: 'absolute', top: 6, right: 6, width: 32, height: 32, borderRadius: 16, backgroundColor: '#FFFDF9F5' },
  rankingPanel: { backgroundColor: '#F7F2E8', borderRadius: 16, padding: 11 },
  rankingPanelWide: { paddingHorizontal: 20, paddingBottom: 18 },
  rankTabs: { flexDirection: 'row', marginBottom: 11 },
  rankTab: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center',
    borderBottomWidth: 2, borderBottomColor: '#DED5C5' },
  activeRankTab: { borderBottomColor: colors.gold },
  rankTabText: { color: colors.inkSoft, fontFamily: fonts.serif, fontSize: 15, fontWeight: '600' },
  activeRankTabText: { color: colors.goldDeep, fontWeight: '700' },
  ranks: { gap: 10 },
  rankNotice: { color: colors.muted, fontSize: 13, lineHeight: 20 },
  rankPair: { flexDirection: 'row', gap: 10 },
  rankCard: { minWidth: 0, borderWidth: 1, borderRadius: 12, overflow: 'hidden' },
  firstRank: { width: '100%', minHeight: 150 },
  smallRank: { flex: 1, minHeight: 132 },
  art: { position: 'absolute', top: 0, right: 0, bottom: 0, width: '63%', opacity: .24 },
  firstArt: { width: '47%', opacity: .35 },
  rankBody: { flex: 1, paddingHorizontal: 11, paddingTop: 12, paddingBottom: 42, gap: 8 },
  firstBody: { paddingHorizontal: 14, paddingTop: 13, paddingBottom: 44 },
  wideRankBody: { paddingHorizontal: 18 },
  rankMeta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 5 },
  rankNumberRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0 },
  crown: { fontSize: 23, lineHeight: 28 },
  number: { fontFamily: fonts.serif, fontSize: 23, lineHeight: 28, fontWeight: '700', fontVariant: ['tabular-nums'] },
  firstNumber: { fontSize: 31, lineHeight: 37 },
  badge: { overflow: 'hidden', borderRadius: 12, paddingHorizontal: 6, paddingVertical: 2,
    color: colors.white, fontFamily: fonts.serif, fontSize: 10, fontWeight: '600', lineHeight: 15, flexShrink: 1 },
  rankTitle: { fontFamily: fonts.serif, fontSize: 15, lineHeight: 22, color: colors.ink, fontWeight: '700' },
  firstTitle: { fontSize: 21, lineHeight: 30 },
  wideTitle: { fontSize: 18, lineHeight: 27 },
  wideFirstTitle: { fontSize: 25, lineHeight: 36 },
  goldRule: { position: 'absolute', bottom: 20, left: 14, width: 39, height: 2 },
  rankSave: { position: 'absolute', right: 21, bottom: 0 },
  rankChevron: { position: 'absolute', right: 12, bottom: 9, fontSize: 22, lineHeight: 25, color: colors.goldDeep },
  shelfMeta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  shelfBadge: { flexShrink: 0, alignSelf: 'center' },
  shelfContext: { flexShrink: 1, minWidth: 0, color: colors.inkSoft, fontFamily: fonts.serif, lineHeight: 16, fontWeight: '600' },
  rail: { flexGrow: 0 },
  railContent: { gap, paddingBottom: 5 },
});
