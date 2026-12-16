import { Link, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import { BookScreen } from './book-ui';
import { PageScroll } from './page-scroll';
import { TechniqueTitle } from './technique-title';
import { AppText } from './ui';

export function TechniqueCollection({ compact, intro, scrollTestID, listTestID, children }: {
  compact: boolean;
  intro: ReactNode;
  scrollTestID: string;
  listTestID: string;
  children: ReactNode;
}) {
  const column = [styles.column, compact && styles.compactColumn];
  return <BookScreen scroll={false} contentContainerStyle={styles.content}>
    <ScrollView style={styles.fixedIntro} contentContainerStyle={column}
      showsVerticalScrollIndicator={false} bounces={false} overScrollMode="never" keyboardShouldPersistTaps="handled">
      {intro}
    </ScrollView>
    <View style={[column, styles.dividerArea]}><View style={styles.divider} /></View>
    <PageScroll rememberOnTabSwitch testID={scrollTestID} style={styles.list}
      contentContainerStyle={styles.listContent} keyboardShouldPersistTaps="handled">
      <View testID={listTestID} style={column}>{children}</View>
    </PageScroll>
  </BookScreen>;
}

export function TechniqueCollectionIntro({ compact, title, subtitle, count, trailing, testID, titleTestID }: {
  compact: boolean;
  title: string;
  subtitle?: string;
  count: number;
  trailing?: ReactNode;
  testID: string;
  titleTestID?: string;
}) {
  return <View testID={testID} style={[styles.intro, compact && styles.introCompact]}>
    <View style={styles.introCopy}>
      <AppText testID={titleTestID} accessibilityRole="header" aria-level={1} style={[styles.title, compact && styles.titleCompact]}>{title}</AppText>
      {subtitle ? <AppText style={styles.subtitle}>{subtitle}</AppText> : null}
      <AppText style={styles.count}>{count}の処世術</AppText>
    </View>
    {trailing}
  </View>;
}

export function NumberedTechniqueRow({ compact, index, title, accessibilityLabel, testID, titleTestID, maxTitleLines, href, onPress, action }: {
  compact: boolean;
  index: number;
  title: string;
  accessibilityLabel: string;
  testID?: string;
  titleTestID?: string;
  maxTitleLines?: number;
  href?: Href;
  onPress?: () => void;
  action?: ReactNode;
}) {
  const main = <Pressable testID={action ? undefined : testID} accessibilityRole={href ? 'link' : 'button'}
    accessibilityLabel={accessibilityLabel} onPress={onPress}
    style={styles.rowMain}>
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.numberBadge}>
      <AppText variant="serif" style={styles.number}>{String(index + 1).padStart(2, '0')}</AppText>
    </View>
    <TechniqueTitle testID={titleTestID} title={title} maxLines={maxTitleLines} style={[styles.rowTitle, compact && styles.rowTitleCompact]} />
    <AppText aria-hidden accessibilityElementsHidden style={styles.arrow}>›</AppText>
  </Pressable>;

  return <View testID={action ? testID : undefined} style={styles.row}>
    {href ? <Link href={href} asChild>{main}</Link> : main}
    {action}
  </View>;
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: '100%', paddingHorizontal: 0, paddingTop: spacing.sm, paddingBottom: 0 },
  column: { width: '100%', maxWidth: 920, alignSelf: 'center', paddingHorizontal: spacing.lg },
  compactColumn: { paddingHorizontal: spacing.md },
  fixedIntro: { flexGrow: 0, flexShrink: 1, maxHeight: '74%' },
  intro: { width: '100%', padding: spacing.md, flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderWidth: 1, borderColor: colors.line, borderRadius: radius.sm, backgroundColor: colors.surface },
  introCompact: { padding: spacing.sm },
  introCopy: { flex: 1, minWidth: 0 },
  title: { color: colors.ink, fontFamily: fonts.serif, fontSize: 26, lineHeight: 35, fontWeight: '700', letterSpacing: 0.5 },
  titleCompact: { fontSize: 22, lineHeight: 29 },
  subtitle: { maxWidth: 460, marginTop: 3, color: colors.inkSoft, fontSize: 13, lineHeight: 19 },
  count: { marginTop: 4, color: colors.gold, fontFamily: fonts.serif, fontSize: 13, lineHeight: 18, fontWeight: '600' },
  dividerArea: { marginTop: spacing.md },
  divider: { height: 1, backgroundColor: colors.line },
  list: { flex: 1, minHeight: 0, width: '100%' },
  listContent: { paddingBottom: spacing.xl },
  row: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.line },
  rowMain: { flex: 1, minWidth: 0, minHeight: 47, paddingVertical: spacing.sm, paddingHorizontal: spacing.sm, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  numberBadge: { minWidth: 32, minHeight: 26, paddingHorizontal: 4, flexShrink: 0, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.paperDeep },
  number: { color: colors.goldDeep, fontSize: 14, lineHeight: 18, fontStyle: 'italic', fontWeight: '700', fontVariant: ['tabular-nums'] },
  rowTitle: { flex: 1, minWidth: 0, alignSelf: 'center', color: colors.ink, fontFamily: fonts.serif, fontSize: 19, lineHeight: 27, fontWeight: '700' },
  rowTitleCompact: { fontSize: 16, lineHeight: 23 },
  arrow: { flexShrink: 0, color: colors.gold, fontFamily: fonts.serif, fontSize: 23, lineHeight: 27 },
});
