import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useAccess } from '@/access/access-state';
import { colors, contentBadgeColor, fonts, layout } from '@/constants/theme';
import { getHomeShelves, podium } from '@/data/home-shelves';
import { DEFAULT_RANKINGS, fetchPopularRankings, type RankedContent } from '@/data/popular-rankings';
import type { ReadingContent } from '@/data/reading-recommendations';
import { useResponsiveLayout } from '@/hooks/use-responsive-layout';
import { APP_ROUTES, techniqueRoute, theoryRoute } from '@/navigation/app-routes';
import { HomeSectionHeading } from './home-section-heading';
import { KnowledgeFavoriteButton } from './knowledge-favorite-button';
import { ReadingCardImage, readingCardStyles as preview } from './recent-reading-preview';
import { TechniqueTitle } from './technique-title';
import { PersonaCard } from './persona-catalog';
import { CategoryArt } from './ranking-art';

const metal = ['#92651E', '#526F7B', '#915938'];
const gap = 10;
const fade = 'linear-gradient(90deg, #FFFCF6 0%, rgba(255,252,246,0.81) 36%, rgba(255,252,246,0.18) 100%)';

function Badge({ label, color, compact = false }: { label: string; color: string; compact?: boolean }) {
  return <Text style={[s.badge, compact && s.compactBadge, { backgroundColor: color }]}>{label}</Text>;
}

function Save({ kind, id, title }: { kind: ReadingContent['type']; id: string; title: string }) {
  return <View style={s.save}>
    <View pointerEvents="none" style={s.saveSurface} />
    <KnowledgeFavoriteButton kind={kind} id={id} title={title} />
  </View>;
}

function RankCard({ item, index, wide, narrow }: {
  item: RankedContent; index: number; wide: boolean; narrow: boolean;
}) {
  const router = useRouter();
  const { division, content_id: id, category_id: category, category_title: label, title } = item;
  const route = division === 'technique' ? techniqueRoute(id) : theoryRoute(id);
  return <View testID={`home-rank-${division}`} style={[s.rankCard, index === 0 && s.first]}>
    <View pointerEvents="none" style={s.art}>
      <CategoryArt category={category} compact />
      <View style={s.fade} />
    </View>
    <Pressable accessibilityRole="link" accessibilityLabel={`${index + 1}位 ${label} ${title}を読む`}
      style={({ pressed }) => [s.rankBody, wide && s.wideBody, pressed && s.pressed]} onPress={() => router.push(route)}>
      <View style={[s.rankMeta, wide && s.wideMeta, narrow && s.tight]}>
        <Text style={[s.number, wide && s.wideNumber, narrow && s.smallNumber, { color: metal[index] }]}>0{index + 1}</Text>
        {!wide && <Badge compact={narrow} label={label} color={contentBadgeColor(division, category)} />}
      </View>
      <View style={wide && s.wideCopy}>
        {wide && <Badge label={label} color={contentBadgeColor(division, category)} />}
        <Text style={[s.rankTitle, wide && s.wideTitle]}>{title}</Text>
      </View>
    </Pressable>
    <View style={s.save}><KnowledgeFavoriteButton kind={division} id={id} title={title} /></View>
  </View>;
}

function ShelfCard({ item, summary, width, wide }: {
  item: ReadingContent; summary: string; width?: number; wide: boolean;
}) {
  const router = useRouter();
  const { title } = item.card;
  const id = item.type === 'technique' ? item.card.id : item.card.tagId;
  const category = item.type === 'technique' ? item.card.categoryKey : 'theory';
  const label = item.type === 'technique' ? item.card.categoryName : '理論';
  const context = item.type === 'technique' ? item.card.subcategory.trim() : item.card.categoryTitle;
  const small = item.type === 'theory' && !wide;
  return <View testID={`home-${item.type}-card`} style={[preview.contentCard, width ? { width } : s.half]}>
    <Pressable accessibilityRole="link" accessibilityLabel={title + 'を読む'}
      onPress={() => router.push(item.type === 'technique' ? techniqueRoute(id) : theoryRoute(id))}
      style={({ pressed }) => [s.fill, pressed && s.pressed]}>
      <ReadingCardImage category={category} label={label} height={small ? 62 : item.type === 'theory' ? 108 : 84} />
      <View style={[preview.contentBody, small && s.narrowBody]}>
        <View style={s.meta}>
          <Text style={[preview.categoryLabel, item.type === 'theory' && s.charcoal]}>{label}</Text>
          {context ? <Text testID={item.type === 'technique' ? 'home-technique-persona' : undefined} style={s.context}>{context}</Text> : null}
        </View>
        {item.type === 'technique'
          ? <TechniqueTitle title={title} minimumFontSize={14} maxLines={2} style={preview.contentTitle} />
          : <Text style={[preview.contentTitle, s.theoryTitle, small && s.smallTitle]}>{title}</Text>}
        <Text numberOfLines={small ? 3 : 2} style={preview.contentSummary}>{summary}</Text>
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
    <View testID="home-popular-section" style={s.section}>
      <HomeSectionHeading title="人気ランキング" href={APP_ROUTES.popular} id="popular" />
      <View style={s.ranks}>
        <View style={s.divider} pointerEvents="none" />
        <View style={s.pair}>
          {['処世術部門', '理論部門'].map(label =>
            <View key={label} style={s.division}><Text accessibilityRole="header" aria-level={3} style={s.divisionTitle}>{label}</Text></View>)}
        </View>
        {left.map((item, i) => <View key={item.content_id} style={s.pair}>
          <RankCard item={item} index={i} wide={wide} narrow={width < 380} />
          <RankCard item={right[i]} index={i} wide={wide} narrow={width < 380} />
        </View>)}
      </View>
    </View>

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
          summary={card.essence!} width={cardWidth} wide={wide} />)}
      </ScrollView>
    </View>

    <View testID="home-theories-section" style={s.section}>
      <HomeSectionHeading title="理論" href="/theories" id="theories" />
      <View style={s.grid}>
        {concepts.map(({ card, summary }) => <ShelfCard key={card.tagId} item={{ type: 'theory', card }}
          summary={summary} wide={wide} />)}
      </View>
    </View>
  </>;
}

const s = StyleSheet.create({
  section: { marginTop: 20 },
  pressed: { opacity: .68 },
  fill: { flex: 1 },
  half: { flexBasis: '46%', flexGrow: 1, minWidth: 0 },
  save: { position: 'absolute', top: 0, right: 0 },
  saveSurface: { position: 'absolute', top: 6, right: 6, width: 32, height: 32, borderRadius: 16, backgroundColor: '#FFFDF9F5' },
  charcoal: { color: colors.theoryCharcoal, borderColor: '#ADB0B2', backgroundColor: '#F2F3F3' },
  badge: { overflow: 'hidden', borderRadius: 5, paddingHorizontal: 6, paddingVertical: 1,
    color: colors.white, fontFamily: fonts.serif, fontSize: 11, fontWeight: '600', lineHeight: 16, flexShrink: 1 },
  compactBadge: { fontSize: 10, paddingHorizontal: 3 },
  ranks: { gap: 8 },
  divider: { position: 'absolute', left: '50%', top: 0, bottom: 0, width: StyleSheet.hairlineWidth, backgroundColor: '#D3C3A8' },
  pair: { flexDirection: 'row', gap: 16 },
  division: { flex: 1, alignItems: 'center', borderBottomWidth: 1, borderColor: colors.goldSoft },
  divisionTitle: { fontFamily: fonts.serif, color: colors.ink, fontSize: 16, lineHeight: 25, fontWeight: '600',
    paddingHorizontal: 9, paddingBottom: 5, borderBottomWidth: 1, borderColor: colors.gold, marginBottom: -1 },
  rankCard: { flex: 1, minWidth: 0, borderWidth: 1, borderRadius: 10, borderColor: '#E3D9C8', overflow: 'hidden', backgroundColor: '#FFFCF6' },
  first: { borderColor: '#D5BE97', backgroundColor: '#FFF9EF' },
  art: { position: 'absolute', top: 0, right: 0, bottom: 0, width: '56%', opacity: .39 },
  fade: { ...StyleSheet.absoluteFill, ...(Platform.OS === 'web' ? { backgroundImage: fade } as ViewStyle : { experimental_backgroundImage: fade }) },
  rankBody: { flex: 1, paddingHorizontal: 8, paddingBottom: 10, minHeight: 94 },
  rankMeta: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingRight: 34, paddingVertical: 4 },
  tight: { gap: 3, paddingRight: 29 },
  number: { fontFamily: fonts.serif, fontSize: 23, lineHeight: 30, fontWeight: '600' },
  smallNumber: { fontSize: 19 },
  rankTitle: { fontFamily: fonts.serif, fontSize: 14, lineHeight: 21, color: colors.ink, fontWeight: '700' },
  wideBody: { minHeight: 84, flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 18, paddingVertical: 15 },
  wideMeta: { paddingRight: 0 },
  wideCopy: { flex: 1, alignItems: 'flex-start', gap: 6, paddingRight: 26 },
  wideNumber: { fontSize: 30, lineHeight: 40 },
  wideTitle: { fontSize: 18, lineHeight: 26 },
  rail: { flexGrow: 0 },
  railContent: { gap, paddingBottom: 5 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  context: { flex: 1, minWidth: 0, fontFamily: fonts.serif, fontSize: 11, lineHeight: 16, fontWeight: '600', color: colors.inkSoft },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap },
  theoryTitle: { color: colors.theoryCharcoal },
  smallTitle: { fontSize: 15, lineHeight: 22, minHeight: 44 },
  narrowBody: { paddingHorizontal: 9 },
});
