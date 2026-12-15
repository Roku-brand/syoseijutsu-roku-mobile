import { Link, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '@/constants/theme';

type Props = { title: string; href: Href; id: string; linkLabel?: string };

export function HomeSectionHeading({ title, href, id, linkLabel = title }: Props) {
  return <View style={styles.heading}>
    <Link href={href} push asChild>
      <Pressable accessibilityRole="link" style={styles.headingLeft}>
        <View style={styles.accent} />
        <Text accessibilityRole="header" aria-level={2} style={styles.title}>{title}</Text>
      </Pressable>
    </Link>
    <Link href={href} push asChild>
      <Pressable testID={`home-${id}-see-all`} accessibilityRole="link" accessibilityLabel={`${linkLabel}をすべて見る`} style={styles.seeAll}>
        <Text style={styles.seeAllText}>すべて見る →</Text>
      </Pressable>
    </Link>
  </View>;
}

const styles = StyleSheet.create({
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6, gap: 8 },
  headingLeft: { flexDirection: 'row', alignItems: 'center', flexShrink: 1, gap: 9, minHeight: 44 },
  accent: { width: 3, height: 24, backgroundColor: colors.gold, borderRadius: 2 },
  title: { color: colors.ink, fontFamily: fonts.serif, fontSize: 19, lineHeight: 28, fontWeight: '700', flexShrink: 1 },
  seeAll: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 3 },
  seeAllText: { color: colors.goldDeep, fontFamily: fonts.serif, fontSize: 13, fontWeight: '600' },
});
