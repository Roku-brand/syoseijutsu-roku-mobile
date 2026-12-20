import { useHydratedWindowDimensions } from '@/hooks/use-hydrated-window-dimensions';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText } from './ui';
import { catalogTheme, colors, fonts, radius, spacing } from '@/constants/theme';

export type FrontFolder = { id: string; name: string; count: number };
const folderAccents = [colors.gold, colors.moss, catalogTheme.categoryBars.work, catalogTheme.categoryBars.interpersonal];

export function FolderFronts({ folders, onOpen, label }: { folders: FrontFolder[]; onOpen: (id: string) => void; label: string }) {
  const { width } = useHydratedWindowDimensions();
  const mobile = width < 768;
  return <View testID="folder-fronts" style={styles.grid}>{folders.map((folder, index) => {
    const colorIndex = folder.id === 'all' ? 0 : folder.id === 'unfiled' ? 1 : /仕事|業務/.test(folder.name) ? 3 : /対人|人間/.test(folder.name) ? 2 : 2 + index % 2;
    return <Pressable
      key={folder.id} testID={`folder-front-${folder.id}`} accessibilityRole="button" accessibilityLabel={`${label}：${folder.name}`}
      onPress={() => onOpen(folder.id)} style={({ pressed }) => [styles.card, mobile && styles.cardMobile, pressed && styles.pressed]}
    >
      <View pointerEvents="none" aria-hidden style={[styles.accent, { backgroundColor: folderAccents[colorIndex] }]} />
      <View style={styles.copy}>
        <AppText numberOfLines={2} style={[styles.name, mobile && styles.nameMobile]}>{folder.name}</AppText>
        <AppText style={styles.count}>{folder.count}件</AppText>
      </View>
      <AppText aria-hidden accessibilityElementsHidden style={styles.arrow}>›</AppText>
    </Pressable>;
  })}</View>;
}
export function MoreCards({ remaining, onPress }: { remaining: number; onPress: () => void }) {
  return remaining > 0 ? <Pressable accessibilityRole="button" accessibilityLabel="次の20件を表示" onPress={onPress} style={styles.more}><AppText style={styles.backText}>もっと見る（残り{remaining}件）</AppText></Pressable> : null;
}
const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  card: {
    width: '47%', flexGrow: 1, maxWidth: '100%', minHeight: 78,
    flexDirection: 'row', alignItems: 'center', gap: spacing.md,
    paddingLeft: 18, paddingRight: spacing.lg, paddingVertical: spacing.md,
    borderRadius: radius.sm, borderWidth: 1, borderColor: colors.line,
    overflow: 'hidden', backgroundColor: colors.surface,
  },
  cardMobile: { width: '100%', minHeight: 72, paddingVertical: 10 },
  accent: { position: 'absolute', top: 0, bottom: 0, left: 0, width: 4 },
  copy: { flex: 1, minWidth: 0, gap: 2 },
  name: { color: colors.ink, fontFamily: fonts.serif, fontSize: 22, lineHeight: 30, fontWeight: '700' },
  nameMobile: { fontSize: 20, lineHeight: 27 },
  count: { color: colors.goldDeep, fontFamily: fonts.serif, fontSize: 13, lineHeight: 19 },
  arrow: { color: colors.goldDeep, fontFamily: fonts.serif, fontSize: 23, lineHeight: 27 },
  backText: { color: colors.goldDeep, fontSize: 13, lineHeight: 21, fontWeight: '600' },
  more: { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 8, borderRadius: 12, borderWidth: 1, borderColor: '#D9C9AA', backgroundColor: '#FFF6E2' },
  pressed: { opacity: 0.75 },
});
