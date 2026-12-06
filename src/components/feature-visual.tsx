import { Image } from 'expo-image';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { colors } from '@/constants/theme';
import { featureCover } from '@/data/feature-covers';
import { featureImageAlt, featureImageSource } from '@/data/feature-images';
import type { FeatureArticle } from '@/data/features';

const intelligenceIllustration = require('../../assets/features/true-intelligence-cover.webp');
const defaultIllustration = require('../../assets/home/editorial-window-v1.webp');

export function FeatureVisual({ article, style, frame = 'article' }: { article: FeatureArticle; style?: StyleProp<ViewStyle>; frame?: 'article' | 'thumbnail' | 'hero' }) {
  const cover = featureCover(article);
  const useIntelligenceIllustration = article.slug === 'true-inteligent'
    && (!article.image_path || article.image_path.startsWith('bundled:feature-'));
  const source = useIntelligenceIllustration ? intelligenceIllustration : article.image_path ? featureImageSource(article) : defaultIllustration;
  const alt = useIntelligenceIllustration ? '折り紙の迷路を縫うように伸びる金色の糸' : article.image_path ? featureImageAlt(article) : undefined;
  const zoom = cover && frame === 'thumbnail';

  return <View style={[styles.frame, style]}>
    <Image source={source} accessibilityLabel={alt} contentFit="cover" contentPosition={cover && frame === 'hero' ? 'right center' : 'center'} style={zoom ? styles.thumbnailArtwork : StyleSheet.absoluteFill} />
  </View>;
}

const styles = StyleSheet.create({
  frame: { overflow: 'hidden', backgroundColor: colors.paperDeep },
  thumbnailArtwork: { position: 'absolute', right: 0, top: '-13%', width: '126%', height: '126%' },
});
