import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { AppText } from '@/components/ui';
import { FeatureThumbnail } from '@/components/feature-thumbnail';
import { colors, fonts } from '@/constants/theme';
import type { FeatureArticle } from '@/data/features';
import { featureCategoryLabel } from '@/data/feature-categories';
import { featureRoute } from '@/navigation/app-routes';

export function FeatureCard({ article, compact, layout = 'card', style }: { article: FeatureArticle; compact?: boolean; layout?: 'card' | 'feed'; style?: StyleProp<ViewStyle> }) {
  const router = useRouter();
  const feed = layout === 'feed';
  const category = article.category_id ? featureCategoryLabel(article.category_id) : null;
  return <View style={[feed ? styles.feed : styles.card, !feed && compact && styles.compact, style]} testID="feature-card">
    <Pressable accessibilityRole="link" accessibilityLabel={`${article.title}を読む`} onPress={() => router.push(featureRoute(article.slug))}>
      <FeatureThumbnail article={article} rounded={feed} />
      <View style={[styles.copy, feed && styles.feedCopy]}>
        {!feed && category ? <AppText style={styles.category}>{category}</AppText> : null}
        <AppText testID="feature-card-title" style={styles.title}>{article.title}</AppText>
        {article.lead ? <AppText style={styles.lead} numberOfLines={2}>{article.lead}</AppText> : null}
        {feed && category ? <AppText style={[styles.category, styles.feedCategory]}>{category}</AppText> : null}
      </View>
    </Pressable>
  </View>;
}

const styles = StyleSheet.create({
  card: { minWidth: 0, maxWidth: 288, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: 4, overflow: 'hidden' },
  compact: { maxWidth: 320 },
  feed: { minWidth: 0, borderBottomWidth: 1, borderBottomColor: colors.line, paddingBottom: 18 },
  copy: { paddingHorizontal: 14, paddingVertical: 14, gap: 10 },
  feedCopy: { paddingHorizontal: 0, paddingTop: 9, paddingBottom: 0, gap: 5 },
  category: { fontSize: 11, color: colors.goldDeep, lineHeight: 18 },
  feedCategory: { alignSelf: 'flex-start', paddingVertical: 2, paddingHorizontal: 8, borderRadius: 3, overflow: 'hidden', backgroundColor: colors.paperDeep },
  title: { fontFamily: fonts.serif, color: colors.ink, fontSize: 18, lineHeight: 29, fontWeight: '700' },
  lead: { color: colors.muted, fontSize: 13, lineHeight: 23 },
});
