import { Image } from 'expo-image';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useAccess } from '@/access/access-state';
import { catalogIndexTheme, colors, contentBadgeColor, fonts, layout } from '@/constants/theme';
import { getHomeShelves, podium } from '@/data/home-shelves';
import { DEFAULT_RANKINGS, fetchPopularRankings, type RankedContent } from '@/data/popular-rankings';
import { useResponsiveLayout } from '@/hooks/use-responsive-layout';
import { APP_ROUTES, personaRoute, techniqueRoute, theoryRoute } from '@/navigation/app-routes';
import { HomeSectionHeading } from './home-section-heading';
import { KnowledgeFavoriteButton } from './knowledge-favorite-button';
import { CategoryArt } from './ranking-art';

const metal = ['#92651E', '#526F7B', '#915938'];
const ink = catalogIndexTheme.theory;
const gap = 10;
const fade = 'linear-gradient(90deg, #FFFCF6 0%, rgba(255,252,246,0.81) 36%, rgba(255,252,246,0.18) 100%)';

function Badge({ label, color, compact = false }: { label: string; color: string; compact?: boolean }) {
  return <Text style={[s.badge, compact && s.compactBadge, { backgroundColor: color }]}>{label}</Text>;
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

export function HomeContentShelves({ seed }: { seed: number }) {
  const router = useRouter();
  const { width, desktop, narrow } = useResponsiveLayout();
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
  const portrait = Math.max(106, Math.min(184, Math.floor((span - gap * 2) / 3)));
  const columns = span >= 920 ? 4 : span >= 630 ? 3 : 2;
  const book = Math.max(178, Math.min(266, Math.floor((span - gap * (columns - 1)) / columns)));
  const railStyle = [s.rail, { marginHorizontal: -inset }];
  const railContent = [s.railContent, { paddingHorizontal: inset }];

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
        snapToInterval={portrait + gap} decelerationRate="fast">
        {people.map(person => <Pressable key={person.name} accessibilityRole="link" accessibilityLabel={person.name + 'の人物像を開く'}
          testID="home-persona-card" style={({ pressed }) => [{ width: portrait }, pressed && s.pressed]}
          onPress={() => router.push(personaRoute(person.category, person.name))}>
          <Image source={person.image} contentFit="cover" cachePolicy="memory-disk" accessible={false}
            style={[s.portrait, { height: Math.round(portrait * .59) }]} />
          <Text style={s.person}>{person.name}</Text>
        </Pressable>)}
      </ScrollView>
    </View>

    <View testID="home-techniques-section" style={s.section}>
      <HomeSectionHeading title="処世術" href={APP_ROUTES.techniques} id="techniques" />
      <ScrollView horizontal testID="home-techniques-rail" accessibilityLabel="処世術を横にスクロール"
        style={railStyle} contentContainerStyle={railContent} showsHorizontalScrollIndicator={false}
        snapToInterval={book + gap} decelerationRate="fast">
        {techniques.map(card => <View key={card.id} testID="home-technique-card" style={[s.book, { width: book }]}>
          <Pressable accessibilityRole="link" accessibilityLabel={card.title + 'を読む'}
            onPress={() => router.push(techniqueRoute(card.id))} style={({ pressed }) => [s.content, pressed && s.pressed]}>
            <View style={[s.meta, s.bookMeta]}>
              <Badge label={card.categoryName} color={contentBadgeColor('technique', card.categoryKey)} />
              {card.subcategory.trim() ? <Text testID="home-technique-persona" style={s.bookPersona}>{card.subcategory.trim()}</Text> : null}
            </View>
            <Text style={s.bookTitle}>{card.title}</Text>
            <View style={s.quote}>
              <Text accessible={false} style={s.quoteMark}>“</Text>
              <Text style={s.essence}>{card.essence}</Text>
            </View>
          </Pressable>
          <View style={s.save}><KnowledgeFavoriteButton kind="technique" id={card.id} title={card.title} /></View>
        </View>)}
      </ScrollView>
    </View>

    <View testID="home-theories-section" style={s.section}>
      <HomeSectionHeading title="理論" href="/theories" id="theories" />
      <View style={s.grid}>
        {concepts.map(({ card, summary }) => <View key={card.tagId} testID="home-theory-card" style={s.concept}>
          <Pressable accessibilityRole="link" accessibilityLabel={card.title + 'を読む'}
            onPress={() => router.push(theoryRoute(card.tagId))} style={({ pressed }) => [s.content, pressed && s.pressed]}>
            <View style={s.meta}><Badge label={card.categoryTitle} color={ink.accent} /></View>
            <Text style={[s.conceptTitle, narrow && s.smallTitle, wide && s.wideTitle]}>{card.title}</Text>
            <Text style={s.summary}>{summary}</Text>
          </Pressable>
          <View style={s.save}><KnowledgeFavoriteButton kind="theory" id={card.tagId} title={card.title} /></View>
        </View>)}
      </View>
    </View>
  </>;
}

const s = StyleSheet.create({
  section: { marginTop: 20 },
  pressed: { opacity: .68 },
  save: { position: 'absolute', top: 0, right: 0 },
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
  portrait: { width: '100%', backgroundColor: colors.paperDeep, borderRadius: 9 },
  person: { marginTop: 7, fontFamily: fonts.serif, fontWeight: '600', color: colors.ink, textAlign: 'center', fontSize: 14, lineHeight: 21 },
  book: { backgroundColor: catalogIndexTheme.technique.surface, borderColor: catalogIndexTheme.technique.border,
    borderWidth: 1, borderRadius: 12, shadowColor: '#61441C', shadowOffset: { width: 0, height: 2 }, shadowOpacity: .08, shadowRadius: 3, elevation: 1 },
  content: { flex: 1, paddingHorizontal: 12, paddingBottom: 14 },
  meta: { minHeight: 44, alignItems: 'flex-start', paddingRight: 32, justifyContent: 'center' },
  bookMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 6 },
  bookPersona: { flex: 1, minWidth: 0, fontFamily: fonts.serif, fontSize: 11, lineHeight: 16, fontWeight: '600', color: colors.inkSoft },
  bookTitle: { fontFamily: fonts.serif, fontWeight: '700', color: colors.ink, fontSize: 17, lineHeight: 25, minHeight: 50 },
  quote: { marginTop: 9, borderTopWidth: StyleSheet.hairlineWidth, borderColor: catalogIndexTheme.technique.divider,
    flexDirection: 'row', paddingTop: 9, gap: 5 },
  quoteMark: { color: colors.gold, fontSize: 23, fontWeight: '600', fontFamily: fonts.serif, lineHeight: 26 },
  essence: { flex: 1, color: colors.inkSoft, fontFamily: fonts.serif, fontSize: 14, lineHeight: 22 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap },
  concept: { flexBasis: '46%', flexGrow: 1, minWidth: 0, borderRadius: 11, borderWidth: 1, backgroundColor: ink.surface, borderColor: ink.border },
  conceptTitle: { fontFamily: fonts.serif, fontSize: 16, lineHeight: 24, color: ink.ink, fontWeight: '700' },
  smallTitle: { fontSize: 15 },
  summary: { marginTop: 5, color: '#38473E', fontFamily: fonts.serif, fontSize: 14, lineHeight: 22 },
});
