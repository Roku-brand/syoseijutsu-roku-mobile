import { useEffect, useState } from 'react';
import { useRootNavigationState, useRoute } from 'expo-router';
import { Pressable, View } from 'react-native';
import { AppText } from '@/components/ui';
import { paper } from '@/components/reader-ui';

export type ReadingList = { label: string; ids: string[] };
// Associate the list with its own stack entry. No private search or saved IDs
// are placed in a shared detail URL. Freeze the order when reading starts.
const lists = new Map<string, ReadingList>();
export function useReadingOrder(label: string, ids: string[]) {
  const { key } = useRoute();
  useEffect(() => {
    lists.set(key, { label, ids: [...new Set(ids)] });
    return () => { lists.delete(key); };
  }, [key, label, ids]);
}
export function useReadingList(id: string) {
  const route = useRoute();
  const state = useRootNavigationState();
  const [list] = useState(() => {
    const index = state?.routes.findIndex(r => r.key === route.key) ?? -1;
    return index > 0 ? lists.get(state.routes[index - 1].key) : undefined;
  });
  return list?.ids.includes(id) ? list : undefined;
}

export function ListPosition({ list, id, open }: { list?: ReadingList; id: string; open: (id: string) => void }) {
  if (!list || list.ids.length < 2) return null;
  const index = list.ids.indexOf(id);
  const button = (step: number) => <Pressable accessibilityRole="button"
    accessibilityLabel={step < 0 ? '一覧の前の項目' : '一覧の次の項目'}
    onPress={() => open(list.ids[(index + step + list.ids.length) % list.ids.length])}
    style={{ minWidth: 44, minHeight: 44, justifyContent: 'center', alignItems: 'center' }}>
    <AppText style={[paper.meta, { fontSize: 21 }]}>{step < 0 ? '‹' : '›'}</AppText>
  </Pressable>;
  return <View testID="reading-position" style={[paper.row, { justifyContent: 'space-between', flexWrap: 'nowrap' }]}>
    {button(-1)}
    <AppText numberOfLines={1} style={[paper.meta, { flexShrink: 1 }]}>{list.label}　{index+1} / {list.ids.length}</AppText>
    {button(1)}
  </View>;
}
