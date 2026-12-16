import { Image } from 'expo-image';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors } from '@/constants/theme';
import { resolveFeatureArtwork, type FeatureFrame } from '@/data/feature-images';
import type { FeatureArticle } from '@/data/features';

export function FeatureVisual({ article, style, frame = 'article' }: { article: FeatureArticle; style?: StyleProp<ViewStyle>; frame?: FeatureFrame }) {
  const { source, alt, favorRight } = resolveFeatureArtwork(article, frame);
  const zoom = favorRight && frame === 'thumbnail';

  return <View style={[styles.frame, style]}>
    <Image source={source} accessibilityLabel={alt} contentFit="cover" contentPosition={favorRight && frame === 'hero' ? 'right center' : 'center'} style={zoom ? styles.thumbnailArtwork : StyleSheet.absoluteFill} />
  </View>;
}

const styles = StyleSheet.create({
  frame: { overflow: 'hidden', backgroundColor: colors.paperDeep },
  thumbnailArtwork: { position: 'absolute', right: 0, top: '-13%', width: '126%', height: '126%' },
});
