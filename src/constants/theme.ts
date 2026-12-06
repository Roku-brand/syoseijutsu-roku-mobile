import { Platform } from 'react-native';

export const colors = {
  ink: '#171712',
  inkSoft: '#3D3A32',
  paper: '#FAF9F5',
  paperDeep: '#F1ECE1',
  surface: '#FFFDF8',
  surfaceDark: '#181817',
  gold: '#926B2E',
  goldLight: '#D2A64A',
  goldDeep: '#7D5923',
  goldSoft: '#E7D9C3',
  moss: '#596558',
  line: '#E6DDCE',
  muted: '#77736C',
  white: '#FFFDF8',
  danger: '#8E3F39',
  success: '#49624A',
  navInk: '#FFFDF8',
  sage: '#E7EEDF',
  charcoal: '#171712',
  theoryCharcoal: '#414649',
} as const;

/** Shared page surface, with accents confined to each kind of catalogue card. */
export const catalogTheme = {
  maxWidth: 1040,
  technique: { border: '#E0D0B8', surface: '#FFFEFB' },
  theory: { ink: '#203F69', text: '#414B5B', muted: '#617D9C', border: '#A8BBD0', surface: '#F8FAFC', inactive: '#ECEFF2' },
  categoryBars: { interpersonal: '#B94C55', work: '#43749D', life: '#4E7B60' } as Record<string, string>,
} as const;

export function contentBadgeColor(kind: 'technique' | 'theory', categoryId: string) {
  return kind === 'theory' ? colors.theoryCharcoal : catalogTheme.categoryBars[categoryId] ?? colors.moss;
}

/** The two index screens share paper and geometry, with separate ink and borders. */
export const catalogIndexTheme = {
  filterSurface: '#F2EEE6',
  cardRadius: 12,
  cardGap: 10,
  technique: {
    accent: colors.goldDeep,
    selected: colors.gold,
    ink: colors.ink,
    border: '#D9CBB7',
    divider: '#DCCFBC',
    surface: '#FFFCF7',
    mountain: '#AC926B',
  },
  theory: {
    accent: '#315B49',
    selected: colors.theoryCharcoal,
    ink: '#172C23',
    border: '#A1B1A6',
    divider: '#8DA298',
    surface: '#FFFDF8',
    mountain: '#7F9585',
  },
} as const;

const builtInCategoryPalette = {
  interpersonal: {
    accent: '#6B5430',
    tint: '#F6F0E5',
    soft: '#EDE2CF',
  },
  work: {
    accent: '#8A682A',
    tint: '#F7F1E7',
    soft: '#EADCC5',
  },
  life: {
    accent: '#4D4A43',
    tint: '#F3EFE7',
    soft: '#E5DED1',
  },
} as const;

type CategoryPalette = { accent: string; tint: string; soft: string };
export const categoryPalette: Record<string, CategoryPalette> = new Proxy(
  builtInCategoryPalette as Record<string, CategoryPalette>,
  {
    get(target, key: string) {
      return target[key] ?? { accent: colors.inkSoft, tint: colors.paper, soft: colors.paperDeep };
    },
  },
);

export const fonts = {
  serif: Platform.select({
    ios: 'Hiragino Mincho ProN',
    android: 'serif',
    web: '"Yu Mincho", "Hiragino Mincho ProN", "Hiragino Mincho Pro", "Noto Serif JP", serif',
    default: 'serif',
  }),
  sans: Platform.select({
    ios: 'Hiragino Sans',
    android: 'sans-serif',
    web: '"Yu Gothic", "Hiragino Kaku Gothic ProN", "Noto Sans JP", system-ui, sans-serif',
    default: 'sans-serif',
  }),
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  section: 40,
} as const;

export const layout = {
  bottomNavHeight: 72,
  bottomNavOuterSpacing: 12,
  bottomContentInset: 112,
  readingWidth: 1040,
} as const;

export const radius = {
  sm: 12,
  md: 18,
  lg: 22,
  pill: 999,
} as const;

export const shadow = {
  card: {
    shadowColor: '#6F604A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.045,
    shadowRadius: 10,
    elevation: 1,
  },
};

export const typography = {
  pageTitle: { fontSize: 26, lineHeight: 36, fontWeight: '600' as const },
  largeTitle: { fontSize: 32, lineHeight: 44, fontWeight: '600' as const },
  sectionTitle: { fontSize: 23, lineHeight: 33, fontWeight: '700' as const },
  cardTitle: { fontSize: 17, lineHeight: 25, fontWeight: '600' as const },
  body: { fontSize: 16, lineHeight: 28 },
  caption: { fontSize: 13, lineHeight: 19 },
} as const;

export const border = {
  hairline: 1,
  color: colors.line,
} as const;
