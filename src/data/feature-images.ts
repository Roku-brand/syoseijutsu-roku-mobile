import type { ImageSourcePropType } from 'react-native';
import { contentImageUrl } from '@/lib/content-media';
import { featureCover } from './feature-covers';
import type { FeatureArticle } from './features';

const intelligenceIllustration = require('../../assets/features/true-intelligence-cover.webp');
export const featurePlaceholder = require('../../assets/home/editorial-window-v1.webp');

// These images replace typography already embedded in the current CMS covers.
// A new CMS upload has a different filename and takes precedence automatically.
const thumbnailArtwork = new Map<string, { source: ImageSourcePropType; alt: string }>(Object.entries({
  '1796304943982-hny28xy8.png': {
    source: require('../../assets/features/emotional-labor-thumbnail.webp'),
    alt: '向かい合う二人と、会話の間で笑顔を保つための仮面',
  },
  '1796305386604-vv0zqumf.png': {
    source: require('../../assets/features/detours-thumbnail.webp'),
    alt: '丘の間を巡る金色の道を歩く旅人',
  },
  '1796304744752-dmap0vke.png': {
    source: require('../../assets/features/sense-of-self-thumbnail.webp'),
    alt: '仮面を手に、異なる姿が映る鏡を見つめる人',
  },
  '1796303917582-dwnvtk7p.png': {
    source: require('../../assets/features/limits-of-language-thumbnail.webp'),
    alt: '向き合う二人の間で、吹き出しからこぼれる色と形',
  },
  '1796307070985-8rw2fcnp.png': {
    source: require('../../assets/features/happiness-in-ai-thumbnail.webp'),
    alt: '窓辺で湯飲みを手に、金色の風景と浮かぶ紙片を眺める人',
  },
}));

export const FEATURE_IMAGES: Record<string, ImageSourcePropType> = {
  'bundled:feature-coast': require('../../assets/features/coast.webp'),
  'bundled:feature-forest': require('../../assets/features/forest.webp'),
  'bundled:feature-mountain': require('../../assets/features/mountain.webp'),
};
export function featureImage(path: string | null) {
  return (path && FEATURE_IMAGES[path]) || { uri: path && /^(?:https?:|blob:|data:|file:)/.test(path) ? path : contentImageUrl(path) ?? '' };
}
type FeatureArtworkArticle = Pick<FeatureArticle, 'id' | 'slug' | 'title' | 'image_path' | 'image_alt'>;

export type FeatureFrame = 'article' | 'thumbnail' | 'hero' | 'compact';

export function resolveFeatureArtwork(article: FeatureArtworkArticle, frame: FeatureFrame = 'article') {
  const cover = featureCover(article);
  const filename = article.image_path?.split(/[?#]/, 1)[0]?.split('/').at(-1);
  const thumbnail = frame !== 'article' && filename ? thumbnailArtwork.get(filename) : undefined;
  if (thumbnail) return { ...thumbnail, favorRight: false };
  if (article.slug === 'true-inteligent' && (!article.image_path || article.image_path.startsWith('bundled:feature-'))) {
    return { source: intelligenceIllustration, alt: '折り紙の迷路を縫うように伸びる金色の糸', favorRight: false };
  }
  if (!article.image_path) return { source: featurePlaceholder, alt: undefined, favorRight: false };
  return {
    source: (frame === 'compact' ? cover?.compactSource : cover?.source) ?? featureImage(article.image_path),
    alt: cover?.alt ?? (article.image_alt || article.title),
    favorRight: Boolean(cover),
  };
}

export function featureImageSource(article: Pick<FeatureArticle, 'id' | 'title' | 'image_path'>) {
  return featureCover(article)?.source ?? featureImage(article.image_path);
}
export function featureImageAlt(article: Pick<FeatureArticle, 'id' | 'title' | 'image_path' | 'image_alt'>) {
  return featureCover(article)?.alt ?? (article.image_alt || article.title);
}
