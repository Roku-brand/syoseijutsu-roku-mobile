import { useLayoutEffect } from 'react';
import { useIsFocused } from 'expo-router';
import { useMainSectionNavigation } from './main-section-state';
import { Pressable, View } from 'react-native';
import { canReadTechnique, canReadTheory } from '@/access/access-config';
import { useAccess } from '@/access/access-state';
import { techniqueById, theoryById } from '@/data/catalog';
import { isRetiredTheoryId } from '@/data/theory-knowledge';
import { AppText } from '@/components/ui';
import { colors } from '@/constants/theme';

const labelStyle = { color: colors.goldDeep, fontSize: 13, lineHeight: 21, fontWeight: '600' } as const;

export type ReadingList = { label: '検索結果' | 'お気に入り'; ids: string[] };
// Associate the list with its own stack entry. No private search or saved IDs
// are placed in a shared detail URL. Freeze the order when reading starts.
export function useReadingOrder(label: ReadingList['label'], ids: string[]) {
  const { page } = useMainSectionNavigation();
  const focused = useIsFocused();
  const { isPaid, catalogRevision } = useAccess();
  useLayoutEffect(() => {
    if (focused && !/^\/(card|theory)\//.test(page.pathname)) {
      const access = isPaid ? 'paid' : 'guest';
      const readable = [...new Set(ids)].filter(id => techniqueById.has(id)
        ? canReadTechnique(access, id) : theoryById.has(id) && !isRetiredTheoryId(id) && canReadTheory(access, id));
      page.order = { label, ids: readable };
    }
  }, [page, focused, label, ids, isPaid, catalogRevision]);
}
export function useReadingList(id: string) {
  const { page } = useMainSectionNavigation();
  return page.order?.ids.includes(id) ? page.order : undefined;
}

export function ListPosition({ list, id, open }: { list?: ReadingList; id: string; open: (id: string) => void }) {
  if (!list || list.ids.length < 2) return null;
  const index = list.ids.indexOf(id);
  const button = (step: number) => <Pressable accessibilityRole="button"
    accessibilityLabel={step < 0 ? '一覧の前の項目' : '一覧の次の項目'}
    onPress={() => open(list.ids[(index + step + list.ids.length) % list.ids.length])}
    style={{ minWidth: 44, minHeight: 44, justifyContent: 'center', alignItems: 'center' }}>
    <AppText style={[labelStyle, { fontSize: 21 }]}>{step < 0 ? '‹' : '›'}</AppText>
  </Pressable>;
  return <View testID="reading-position" style={{ flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'space-between' }}>
    {button(-1)}
    <AppText numberOfLines={1} style={[labelStyle, { flexShrink: 1 }]}>{list.label}　{index+1} / {list.ids.length}</AppText>
    {button(1)}
  </View>;
}
