import { useMemo } from 'react';
import { HomeSectionHeading } from './home-section-heading';
import { useRouter } from 'expo-router';
import { Image, Platform, Pressable, ScrollView, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { useFeatures } from '@/data/features';
import { featurePlaceholder } from '@/data/feature-images';
import { FeatureVisual } from './feature-visual';
import { colors, fonts } from '@/constants/theme';
import { APP_ROUTES, featureRoute } from '@/navigation/app-routes';
import { useHydratedWindowDimensions } from '@/hooks/use-hydrated-window-dimensions';

const shade = 'linear-gradient(180deg, rgba(12,15,14,0) 15%, rgba(12,15,14,0.74) 100%)';

/** Small, swipeable editorial shelf. Unlike the former full-screen hero, it
 * follows the daily deck and premium link without stealing the first viewport. */
export function HomeEditorialStrip({ desktop }: { desktop: boolean }) {
  const router = useRouter();
  const { width } = useHydratedWindowDimensions();
  const cardWidth = Math.max(224, Math.min(330, (width - 24) * .70));
  const mobileCard = !desktop ? { width: cardWidth, height: Math.round(cardWidth * (9 / 16)) } : undefined;
  const { articles } = useFeatures();
  const featured = useMemo(() => {
    const published = articles.filter(article => article.status === 'published' && article.series_id === 'editorial' && article.show_in_list);
    const selected = published.filter(article => article.is_featured);
    return [...selected, ...published.filter(article => !article.is_featured)].slice(0, 5);
  }, [articles]);

  return <View testID="home-editorial-section" style={styles.section}>
    <HomeSectionHeading title="編集部の特集" id="editorial" linkLabel="特集" href={APP_ROUTES.features} />
    <ScrollView testID="home-editorial-rail" horizontal showsHorizontalScrollIndicator={false} style={[styles.rail, { height: (mobileCard?.height ?? 158) + 10 }]}
      snapToInterval={(mobileCard?.width ?? 280) + 10} decelerationRate="fast" disableIntervalMomentum
      contentContainerStyle={styles.railContent} accessibilityLabel="編集部の特集を横にスクロール">
      {!featured.length ? (
        <Pressable testID="home-editorial-fallback" accessibilityRole="link" accessibilityLabel="特集一覧を開く"
          onPress={() => router.push(APP_ROUTES.features)} style={({ pressed }) => [styles.card, desktop && styles.cardDesktop, mobileCard, pressed && styles.pressed]}>
          <Image source={featurePlaceholder} resizeMode="cover" style={styles.image} />
          <View style={styles.imageShade} />
          <View style={styles.copy}>
            <Text style={styles.eyebrow}>特集</Text>
            <Text style={styles.cardTitle}>問いを深める、編集部の特集</Text>
          </View>
        </Pressable>
      ) : featured.map(article => (
        <Pressable key={article.id} testID="home-editorial-card" accessibilityRole="link" accessibilityLabel={`特集「${article.title}」を読む`}
          onPress={() => router.push(featureRoute(article.slug))}
          style={({ pressed }) => [styles.card, desktop && styles.cardDesktop, mobileCard, pressed && styles.pressed]}>
          <FeatureVisual article={article} frame="thumbnail" style={StyleSheet.absoluteFill} />
          <View style={styles.imageShade} />
          <View style={styles.copy}>
            <Text style={styles.eyebrow}>特集</Text>
            <Text style={styles.cardTitle} numberOfLines={2}>{article.title}</Text>
          </View>
        </Pressable>
      ))}
    </ScrollView>
  </View>;
}

const styles = StyleSheet.create({
  section: { marginTop: 18, marginBottom: 0 },
  rail: { marginHorizontal: -12, flexGrow: 0 },
  railContent: { paddingHorizontal: 12, gap: 10, paddingBottom: 10 },
  card: { flexShrink: 0, width: 256, height: 144, borderRadius: 13, overflow: 'hidden', backgroundColor: '#28251E', borderWidth: 1, borderColor: '#DFD5C5' },
  cardDesktop: { width: 280, height: 158 },
  image: { width: '100%', height: '100%' },
  imageShade: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(12,15,14,0.16)',
    ...(Platform.OS === 'web' ? { backgroundImage: shade } as ViewStyle : { experimental_backgroundImage: shade }) },
  copy: { position: 'absolute', left: 15, right: 12, bottom: 12, gap: 5 },
  eyebrow: { color: '#E7C88C', fontFamily: fonts.serif, fontSize: 11, lineHeight: 18, fontWeight: '600' },
  cardTitle: { color: '#FFFDF8', fontFamily: fonts.serif, fontSize: 17, lineHeight: 25, fontWeight: '700' },
  pressed: { opacity: 0.82 },
});
