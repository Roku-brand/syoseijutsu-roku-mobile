import { StyleSheet, View } from 'react-native';
import { FeatureVisual } from './feature-visual';
import type { FeatureArticle } from '@/data/features';

export function FeatureThumbnail({ article, rounded = false }: { article: FeatureArticle; rounded?: boolean }) {
  return <View testID="feature-thumbnail" style={[styles.frame, rounded && styles.rounded]}>
    <FeatureVisual article={article} frame="thumbnail" style={StyleSheet.absoluteFill} />
  </View>;
}

const styles = StyleSheet.create({
  frame: { width: '100%', aspectRatio: 16 / 9, overflow: 'hidden' },
  rounded: { borderRadius: 4 },
});
