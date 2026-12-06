import type { ImageSourcePropType } from 'react-native';
import type { FeatureArticle } from './features';

type FeatureCover = {
  originalImage: string;
  source: ImageSourcePropType;
  compactSource: ImageSourcePropType;
  alt: string;
};

// Keep the illustration after a title edit and honor an image set in the CMS.
const covers: Record<string, FeatureCover> = {
  'five-guidelines': {
    originalImage: 'bundled:feature-coast',
    source: require('../../assets/features/five-guidelines-cover.webp'),
    compactSource: require('../../assets/categories/five-guidelines-thumb.webp'),
    alt: '五つに分かれる金色の道と、進む方向を示すコンパス',
  },
  'meta-comments': {
    originalImage: 'bundled:feature-forest',
    source: require('../../assets/features/meta-comments-cover.webp'),
    compactSource: require('../../assets/categories/meta-comments-thumb.webp'),
    alt: '向かい合う二人の間で、虫眼鏡によって切り分けられる吹き出し',
  },
  '8a718f9d-e1c0-4bd0-8e7d-fae669f935a6': {
    originalImage: 'bundled:feature-coast',
    source: require('../../assets/features/the-secret-behind-age-cover.webp'),
    compactSource: require('../../assets/categories/the-secret-behind-age-thumb.webp'),
    alt: '大きな時計の周囲を別々の速さで歩き、自分の道へ進む人々',
  },
  '788e744e-3659-4876-bcd3-b2d9bffbd92d': {
    originalImage: 'bundled:feature-coast',
    source: require('../../assets/features/be-broken-cover.webp'),
    compactSource: require('../../assets/categories/be-broken-thumb.webp'),
    alt: '途切れた階段の前で立ち止まる人と、その下に続く別の道',
  },
  'e0619024-c6ec-4a47-a374-46c4695a8659': {
    originalImage: 'bundled:feature-forest',
    source: require('../../assets/features/verbalization-cover.webp'),
    compactSource: require('../../assets/categories/verbalization-thumb.webp'),
    alt: '四角い吹き出しの枠からあふれ出す、複雑な色と形の感情',
  },
  '7c1d3cde-175e-4b0c-8578-a176205bdf58': {
    originalImage: 'bundled:feature-coast',
    source: require('../../assets/features/metacognition-cover.webp'),
    compactSource: require('../../assets/categories/metacognition-thumb.webp'),
    alt: '観察するための暗いブースから、明るい舞台へ踏み出す人',
  },
};

export function featureCover(article: Pick<FeatureArticle, 'id' | 'image_path'>) {
  const cover = covers[article.id];
  return cover && article.image_path === cover.originalImage ? cover : undefined;
}
