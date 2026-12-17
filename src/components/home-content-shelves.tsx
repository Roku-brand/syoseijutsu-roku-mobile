import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAccess } from '@/access/access-state';
import { colors, contentBadgeColor, fonts, layout } from '@/constants/theme';
import { techniqueById } from '@/data/catalog';
import { getHomeShelves, podium } from '@/data/home-shelves';
import { resolveTechniqueId } from '@/data/technique-identity';
import { DEFAULT_RANKINGS, fetchPopularRankings, type RankedContent } from '@/data/popular-rankings';
import type { ReadingContent } from '@/data/reading-recommendations';
import { getTheoryCategoryLabel } from '@/data/theory-display';
import { useResponsiveLayout } from '@/hooks/use-responsive-layout';
import { APP_ROUTES, techniqueRoute, theoryRoute } from '@/navigation/app-routes';
import { HomeSectionHeading } from './home-section-heading';
import { KnowledgeFavoriteButton } from './knowledge-favorite-button';
import { ReadingCardImage, readingCardStyles as preview } from './recent-reading-preview';
import { TechniqueTitle } from './technique-title';
import { PersonaCard } from './persona-catalog';

const rankTones = ['#92651E', '#546A76', '#915938'];
const gap = 10;

function Save({ kind, id, title }: { kind: ReadingContent['type']; id: string; title: string }) {
  return <View style={s.save}>
    <View pointerEvents="none" style={s.saveSurface} />
    <KnowledgeFavoriteButton kind={kind} id={id} title={title} />
  </View>;
}

function RankCard({ item, compact, narrow }: { item: RankedContent; compact: boolean; narrow: boolean }) {
  const router = useRouter();
  const { division, content_id: id, category_id: category, category_title: label, title, rank } = item;
  const route = division === 'technique' ? techniqueRoute(id) : theoryRoute(id);
  const persona = division === 'technique'
    ? techniqueById.get(resolveTechniqueId(id))?.subcategory.trim() : undefined;

  return <View testID={'home-rank-' + division} style={[s.rankCard, compact && s.rankCardCompact, narrow && s.rankCardNarrow]}>
    <Pressable accessibilityRole="link" accessibilityLabel={rank + '位 ' + label + ' ' + title + 'を読む'} accessibilityHint={persona || undefined}
      onPress={() => router.push(route)} style={({ pressed }) => [s.rankBody, compact && s.rankBodyCompact, pressed && s.pressed]}>
      <Text testID="home-rank-number" style={[s.number, compact && s.numberCompact, { color: rankTones[rank - 1] }]}>{String(rank).padStart(2, '0')}</Text>
      <View style={[s.rankCopy, compact && s.rankCopyCompact]}>
        <View style={[s.rankMeta, compact && s.rankMetaCompact, compact && !narrow && s.rankMetaInline]}>
          <Text testID="home-rank-category" style={[s.badge, { backgroundColor: contentBadgeColor(division, category) }]}>{label}</Text>
          {persona ? <Text testID="home-rank-persona" style={s.rankPersona}>{persona}</Text> : null}
        </View>
        <Text testID="home-rank-title" style={[s.rankTitle, compact && s.rankTitleCompact]}>{title}</Text>
      </View>
    </Pressable>
    <View style={[s.rankSave, compact && s.rankSaveCompact]}><KnowledgeFavoriteButton kind={division} id={id} title={title} /></View>
  </View>;
}

function HomeRanking({ left, right, compact, narrow }: { left: RankedContent[]; right: RankedContent[]; compact: boolean; narrow: boolean }) {
  return <View testID="home-popular-section" style={s.section}>
    <HomeSectionHeading title="人気ランキング" href={APP_ROUTES.popular} id="popular" />
    <View style={[s.ranks, compact && s.ranksCompact]}>
      <View pointerEvents="none" style={s.rankDivider} />
      <View style={[s.rankPair, compact && s.rankPairCompact]}>
        {['処世術部門', '理論部門'].map(label => <Text key={label} accessibilityRole="header" aria-level={3}
          style={[s.rankHeading, compact && s.rankHeadingCompact]}>{label}</Text>)}
      </View>
      {[1, 2, 3].map(rank => {
        const technique = left.find(item => item.rank === rank);
        const theory = right.find(item => item.rank === rank);
        if (!technique && !theory) return null;
        return <View key={rank} style={[s.rankPair, compact && s.rankPairCompact]}>
          {technique ? <RankCard item={technique} compact={compact} narrow={narrow} /> : <View style={s.rankPlaceholder} />}
          {theory ? <RankCard item={theory} compact={compact} narrow={narrow} /> : <View style={s.rankPlaceholder} />}
        </View>;
      })}
    </View>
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

  const wide = width >= 700;
  const inset = wide ? 16 : 12;
  const span = Math.min(layout.readingWidth, (width || 390) - (desktop ? 138 : 0)) - inset * 2;
  const cardWidth = desktop ? Math.floor((span - gap * 3) / 4) : Math.min(260, Math.max(210, Math.round(width * .59)));
  const bleed = desktop ? gap / 2 : inset;
  const railStyle = [s.rail, { marginHorizontal: -bleed }];
  const railContent = [s.railContent, { paddingHorizontal: bleed }];

  return <>
    <HomeRanking left={left} right={right} compact={!wide} narrow={width > 0 && width < 360} />

    <View testID="home-personas-section" style={s.section}>
      <HomeSectionHeading title="人物像" href={APP_ROUTES.personas} id="personas" />
      <ScrollView horizontal testID="home-personas-rail" accessibilityLabel="人物像を横にスクロール"
        style={railStyle} contentContainerStyle={railContent} showsHorizontalScrollIndicator={false}
        snapToInterval={cardWidth + gap} decelerationRate="fast">
        {people.map(entry => <PersonaCard key={entry.persona.name} testID="home-persona-card"
          entry={entry} variant="rail" railWidth={cardWidth} />)}
      </ScrollView>
    </View>

    <View testID="home-techniques-section" style={s.section}>
      <HomeSectionHeading title="処世術" href={APP_ROUTES.techniques} id="techniques" />
      <ScrollView horizontal testID="home-techniques-rail" accessibilityLabel="処世術を横にスクロール"
        style={railStyle} contentContainerStyle={railContent} showsHorizontalScrollIndicator={false}
        snapToInterval={cardWidth + gap} decelerationRate="fast">
        {techniques.map(card => <ShelfCard key={card.id} item={{ type: 'technique', card }}
          width={cardWidth} />)}
      </ScrollView>
    </View>

    <View testID="home-theories-section" style={s.section}>
      <HomeSectionHeading title="理論" href="/theories" id="theories" />
      <ScrollView horizontal testID="home-theories-rail" accessibilityLabel="理論を横にスクロール"
        style={railStyle} contentContainerStyle={railContent} showsHorizontalScrollIndicator={false}
        snapToInterval={cardWidth + gap} decelerationRate="fast">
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
  ranks: { position: 'relative', gap: 8 },
  ranksCompact: { gap: 6 },
  rankPair: { flexDirection: 'row', alignItems: 'stretch', gap: 20 },
  rankPairCompact: { gap: 12 },
  rankDivider: { position: 'absolute', top: 0, bottom: 0, left: '50%', width: StyleSheet.hairlineWidth, backgroundColor: colors.line },
  rankHeading: { flex: 1, textAlign: 'center', color: colors.ink, fontFamily: fonts.serif, fontSize: 16, lineHeight: 24, fontWeight: '700' },
  rankHeadingCompact: { fontSize: 14, lineHeight: 21 },
  rankCard: { flex: 1, minWidth: 0, minHeight: 79, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 10, borderColor: colors.line, backgroundColor: colors.surface },
  rankPlaceholder: { flex: 1 },
  rankCardCompact: { minHeight: 98, alignItems: 'stretch' },
  rankCardNarrow: { minHeight: 108 },
  rankBody: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 12, paddingVertical: 8 },
  rankBodyCompact: { alignItems: 'flex-start', gap: 4, paddingLeft: 6, paddingRight: 3, paddingVertical: 7 },
  number: { alignSelf: 'center', color: colors.goldDeep, fontFamily: fonts.serif, fontSize: 25, lineHeight: 32, fontWeight: '700', fontVariant: ['tabular-nums'] },
  numberCompact: { alignSelf: 'flex-start', fontSize: 18, lineHeight: 23, marginTop: 2 },
  rankCopy: { flex: 1, minWidth: 0, gap: 4 },
  rankCopyCompact: { gap: 3 },
  rankMeta: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 6, rowGap: 2 },
  rankMetaCompact: { minHeight: 35, paddingRight: 34, columnGap: 4 },
  rankMetaInline: { flexWrap: 'nowrap' },
  badge: { maxWidth: '100%', flexShrink: 0, overflow: 'hidden', borderRadius: 8, paddingHorizontal: 4, paddingVertical: 1,
    color: colors.white, fontFamily: fonts.serif, fontSize: 10, lineHeight: 14, fontWeight: '600' },
  rankPersona: { maxWidth: '100%', minWidth: 0, flexShrink: 1, color: colors.inkSoft, fontFamily: fonts.serif, fontSize: 11, lineHeight: 14, fontWeight: '600' },
  rankTitle: { color: colors.ink, fontFamily: fonts.serif, fontSize: 17, lineHeight: 24, fontWeight: '700' },
  rankTitleCompact: { fontSize: 14, lineHeight: 20 },
  rankSave: { flexShrink: 0 },
  rankSaveCompact: { position: 'absolute', top: 0, right: 0 },
  shelfMeta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  shelfBadge: { flexShrink: 0, alignSelf: 'center' },
  shelfContext: { flexShrink: 1, minWidth: 0, color: colors.inkSoft, fontFamily: fonts.serif, lineHeight: 16, fontWeight: '600' },
  rail: { flexGrow: 0 },
  railContent: { gap, paddingBottom: 5 },
});
