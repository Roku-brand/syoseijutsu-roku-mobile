import { useRouter } from 'expo-router';
import { useMemo, useRef } from 'react';
import { FeatureVisual } from './feature-visual';
import { Linking, Platform, Pressable, StyleSheet, View, type TextStyle } from 'react-native';
import { EditorialByline } from '@/components/editorial-guide';
import { useEditorialCharacters, type EditorialCharacter } from '@/data/editorial-characters';
import { guidelineTitle, mobileFeatureHeading } from '@/data/feature-heading';
import { featureCategoryLabel } from '@/data/feature-categories';
import { GENERATIONAL_CONCERNS, lifeStageLabel } from '@/data/feature-series';
import { AppText } from '@/components/ui';
import { colors, fonts } from '@/constants/theme';
import { type FeatureArticle } from '@/data/features';
import { techniqueById, theoryById } from '@/data/catalog';
import { useAccess } from '@/access/access-state';
import { resolveTechniqueId } from '@/data/technique-identity';
import { resolveTheoryIds } from '@/data/theory-taxonomy';
import { APP_ROUTES, featureRoute, techniqueRoute, theoryRoute } from '@/navigation/app-routes';
import { useHydratedWindowDimensions } from '@/hooks/use-hydrated-window-dimensions';

export { FEATURE_IMAGES, featureImage } from '@/data/feature-images';
function InlineText({ text }: { text: string }) {
  return <AppText style={styles.paragraph}>{text.split(/(\*\*[^*]+\*\*)/g).map((part, index) => <AppText key={index} style={part.startsWith('**') ? styles.bold : styles.paragraph}>{part.startsWith('**') ? part.slice(2, -2) : part}</AppText>)}</AppText>;
}
export function FeatureBody({ body, title, onNavigateSection }: { body: string; title?: string; onNavigateSection?: (section: View) => void }) {
  const sections = useRef<Record<number, View | null>>({});
  const blocks = body.replace(/\r\n/g, '\n').split(/\n\s*\n/).map(block => block.trim()).filter(Boolean);
  if (blocks[0]?.replace(/^#{1,3}\s+/, '').trim() === title?.trim()) blocks.shift();
  const chapters = blocks.flatMap((block, index) => { const heading = /^#{1,2}\s+(.+)$/.exec(block); return heading ? [{ index, title: heading[1] }] : []; });
  return <View testID="feature-body" style={styles.body}>
    {chapters.length > 2 && onNavigateSection ? <View style={styles.contents} testID="feature-table-of-contents"><AppText style={styles.contentsTitle}>目次</AppText>{chapters.map(chapter => <Pressable key={chapter.index} accessibilityRole="button" accessibilityLabel={`${chapter.title}へ移動`} onPress={() => { const section = sections.current[chapter.index]; if (section) onNavigateSection(section); }} style={styles.chapter}><AppText style={styles.chapterText}>{chapter.title}</AppText><AppText style={styles.arrow}>↓</AppText></Pressable>)}</View> : null}
    {blocks.map((block, index) => {
    if (/^(?:-{3,}|\*{3,}|_{3,})$/.test(block)) return <View key={index} testID="feature-divider" style={styles.divider} />;
    const heading = /^(#{1,3})\s+([\s\S]+)$/.exec(block);
    if (heading) return <View key={index} ref={node => { sections.current[index] = node; }} testID="feature-section-heading" style={styles.headingBlock}><AppText accessibilityRole="header" aria-level={heading[1].length === 3 ? 3 : 2} style={[styles.heading, heading[1].length === 3 && styles.subheading]}>{heading[2]}</AppText></View>;
    if (/^[-*]\s/.test(block)) return <View key={index} style={styles.list}>{block.split('\n').map((line, lineIndex) => <View key={lineIndex} style={styles.listRow}><AppText style={styles.bullet}>•</AppText><View style={styles.listText}><InlineText text={line.replace(/^[-*]\s+/, '')} /></View></View>)}</View>;
    if (/^>\s?/.test(block)) return <View key={index} style={styles.quote}><InlineText text={block.replace(/^>\s?/gm, '')} /></View>;
    return <InlineText key={index} text={block} />;
  })}</View>;
}
export function FeatureArticleContent({ article, preview = false, others = [], characters, onNavigateSection }: { article: FeatureArticle; preview?: boolean; others?: FeatureArticle[]; characters?: EditorialCharacter[]; onNavigateSection?: (section: View) => void }) {
  const router = useRouter();
  const { catalogRevision } = useAccess();
  const publicCharacters = useEditorialCharacters(!characters);
  const character = (characters ?? publicCharacters.characters).find(item => item.id === article.editorial_character_id && item.status === 'published');
  const relatedFeatures = article.related_feature_ids.map(id => others.find(item => item.id === id && item.id !== article.id && item.status === 'published')).filter((item): item is FeatureArticle => Boolean(item));
  const { width } = useHydratedWindowDimensions();
  const compact = width < 700;
  const mobile = width < 480;
  const title = mobile ? mobileFeatureHeading(article.title) : article.title;
  const lead = mobile ? mobileFeatureHeading(article.lead) : article.lead;
  const compactGuidelineTitle = mobile && title.startsWith(guidelineTitle);
  const subtitleStart = compactGuidelineTitle ? title.indexOf('\n') : -1;
  const subtitleStyle = width < 365 ? styles.guidelineSubtitleNarrow : styles.guidelineSubtitle;
  const shortArticle = article.series_id === GENERATIONAL_CONCERNS;
  const classification = shortArticle ? lifeStageLabel(article.life_stage) : article.category_id ? featureCategoryLabel(article.category_id) : null;
  const techniques = useMemo(() => [...new Set(article.related_technique_ids.map(resolveTechniqueId))]
    .map(id => techniqueById.get(id)).filter(item => item && item.title !== '完全版の処世術'), [article.related_technique_ids, catalogRevision]);
  const theories = useMemo(() => resolveTheoryIds(article.related_theory_ids)
    .map(id => theoryById.get(id)).filter(item => item && item.title !== '完全版の理論'), [article.related_theory_ids, catalogRevision]);
  return <View style={styles.article} testID="feature-article">
    <View style={styles.articleHeader}>
      {classification ? <AppText style={styles.category}>{classification}</AppText> : null}
      <AppText
        style={[styles.articleTitle, compact && styles.articleTitleCompact, compactGuidelineTitle && { fontSize: width < 365 ? 18 : 21, lineHeight: width < 365 ? 30 : 34 }]}
        accessibilityRole="header" aria-level={1} lineBreakStrategyIOS="standard" textBreakStrategy="highQuality"
      >{subtitleStart < 0 ? title : <>{title.slice(0, subtitleStart + 1)}<AppText style={[styles.guidelineSubtitleText, subtitleStyle]}>{title.slice(subtitleStart + 1)}</AppText></>}</AppText>
      {lead ? <AppText style={[styles.lead, mobile && lead.includes('可変性の自覚・\n偶然の設計') && subtitleStyle]} lineBreakStrategyIOS="standard" textBreakStrategy="highQuality">{lead}</AppText> : null}
    </View>
    {!shortArticle ? <FeatureVisual article={article} compact={compact} style={[styles.articleImage, compact && styles.articleImageCompact]} /> : null}
    <View style={[styles.readingColumn, shortArticle && styles.shortReadingColumn]}><EditorialByline character={character} preview={preview} /><FeatureBody body={article.body} title={article.title} onNavigateSection={onNavigateSection} />
      {article.source_references.length ? <View style={styles.related} testID="feature-references"><AppText style={styles.relatedHeading} accessibilityRole="header" aria-level={2}>参考文献・出典</AppText>{article.source_references.map((reference, index) => <View key={index} style={styles.reference}><Pressable accessibilityRole={reference.url ? 'link' : undefined} accessibilityLabel={reference.title} disabled={!reference.url || preview} onPress={() => reference.url && void Linking.openURL(reference.url)}><AppText style={[styles.relatedTitle, reference.url && styles.category]}>{reference.title}{reference.url ? ' ↗' : ''}</AppText></Pressable>{reference.note ? <AppText style={styles.referenceNote}>{reference.note}</AppText> : null}</View>)}</View> : null}
      {techniques.length || theories.length ? <AppText accessibilityRole="header" aria-level={2} style={styles.knowledgeHeading}>この記事に関連する知識</AppText> : null}
      {techniques.length ? <View style={styles.related}><AppText style={styles.relatedHeading} accessibilityRole="header" aria-level={2}>関連する処世術</AppText>{techniques.map(item => item ? <Pressable key={item.id} accessibilityRole="link" onPress={() => !preview && router.push(techniqueRoute(item.id))} style={styles.relatedRow}><AppText style={styles.relatedTitle}>{item.title}</AppText><AppText style={styles.arrow}>→</AppText></Pressable> : null)}</View> : null}
      {theories.length ? <View style={styles.related}><AppText style={styles.relatedHeading} accessibilityRole="header" aria-level={2}>関連する理論</AppText>{theories.map(item => item ? <Pressable key={item.tagId} accessibilityRole="link" onPress={() => !preview && router.push(theoryRoute(item.tagId))} style={styles.relatedRow}><AppText style={styles.relatedTitle}>{item.title}</AppText><AppText style={styles.arrow}>→</AppText></Pressable> : null)}</View> : null}
      {!preview && relatedFeatures.length ? <View style={styles.related}><AppText style={styles.relatedHeading} accessibilityRole="header" aria-level={2}>あわせて読みたい</AppText>{relatedFeatures.map(item => <Pressable key={item.id} accessibilityRole="link" onPress={() => router.push(featureRoute(item.slug))} style={styles.relatedRow}><AppText style={styles.relatedTitle}>{item.title}</AppText><AppText style={styles.arrow}>→</AppText></Pressable>)}</View> : null}
      {!preview ? <Pressable accessibilityRole="link" onPress={() => router.push(shortArticle ? { pathname: APP_ROUTES.features, params: { series: GENERATIONAL_CONCERNS } } : APP_ROUTES.features)} style={styles.back}><AppText style={styles.arrow}>← 特集一覧へ</AppText></Pressable> : null}
    </View>
  </View>;
}
const styles = StyleSheet.create({
  guidelineSubtitleText: { color: colors.ink, fontFamily: fonts.serif },
  guidelineSubtitle: { fontSize: 17, lineHeight: 26 },
  guidelineSubtitleNarrow: { fontSize: 14, lineHeight: 22 },
  shortReadingColumn: { marginTop: 0 },
  divider: { width: 64, height: 1, alignSelf: 'center', backgroundColor: colors.goldSoft, marginVertical: 12 },
  contents: { borderWidth: 1, borderColor: colors.line, borderRadius: 12, backgroundColor: colors.surface, padding: 18, marginBottom: 12 },
  contentsTitle: { fontFamily: fonts.serif, fontSize: 20, lineHeight: 30, marginBottom: 8 },
  chapter: { minHeight: 44, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 16, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  chapterText: { flex: 1, color: colors.inkSoft, fontSize: 14, lineHeight: 24 },
  category: { color: colors.goldDeep, fontSize: 13, lineHeight: 23 }, knowledgeHeading: { marginTop: 46, fontFamily: fonts.serif, fontSize: 25, lineHeight: 38 }, reference: { marginBottom: 16, gap: 6 }, referenceNote: { color: colors.muted, fontSize: 13, lineHeight: 24 },
  article: { width: '100%', maxWidth: 1120, alignSelf: 'center', paddingBottom: 36 }, articleHeader: { alignItems: 'center', paddingTop: 30, paddingBottom: 28, gap: 20 }, articleTitle: { maxWidth: 890, fontFamily: fonts.serif, color: colors.ink, fontSize: 42, lineHeight: 64, textAlign: 'center', ...(Platform.OS === 'web' ? { textWrap: 'balance', lineBreak: 'strict' } as TextStyle : {}) }, articleTitleCompact: { fontSize: 28, lineHeight: 44 }, lead: { maxWidth: 780, fontFamily: fonts.serif, fontSize: 16, lineHeight: 30, color: colors.inkSoft, textAlign: 'center' }, articleImage: { width: '100%', aspectRatio: 2.2, borderRadius: 16, backgroundColor: colors.line }, articleImageCompact: { aspectRatio: 1.5, borderRadius: 10 }, readingColumn: { width: '100%', maxWidth: 740, alignSelf: 'center', marginTop: 36 }, body: { gap: 22 }, paragraph: { fontFamily: fonts.serif, fontSize: 17, lineHeight: 34, color: colors.ink, letterSpacing: 0.25 }, bold: { fontWeight: '700' }, headingBlock: { borderLeftWidth: 1, borderLeftColor: colors.gold, paddingLeft: 18, paddingVertical: 4, marginTop: 22 }, heading: { fontFamily: fonts.serif, fontSize: 24, lineHeight: 40, color: colors.ink }, subheading: { fontSize: 20, lineHeight: 34 }, list: { gap: 8 }, listRow: { flexDirection: 'row', gap: 12 }, bullet: { color: colors.gold, fontSize: 20, lineHeight: 34 }, listText: { flex: 1 }, quote: { borderLeftWidth: 2, borderLeftColor: colors.gold, paddingLeft: 18 }, related: { marginTop: 46, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 24 }, relatedHeading: { fontFamily: fonts.serif, fontSize: 23, lineHeight: 34, marginBottom: 16 }, relatedRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.line }, relatedTitle: { flex: 1, fontFamily: fonts.serif, fontSize: 16, lineHeight: 27 }, arrow: { color: colors.gold, fontSize: 15 }, back: { marginTop: 30, paddingVertical: 12, minHeight: 44 }, bookmark: { minHeight: 44, flexDirection: 'row', gap: 6, alignItems: 'center', paddingHorizontal: 6 }, bookmarkText: { color: colors.gold, fontSize: 23 }, bookmarkLabel: { color: colors.gold, fontSize: 12 }, saved: { fontWeight: '700' },
});
