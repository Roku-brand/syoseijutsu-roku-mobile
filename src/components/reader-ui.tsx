import { Pressable, StyleSheet, View } from 'react-native';
import { colors, fonts } from '@/constants/theme';
import { AppText } from './ui';

export function ReaderTitle({ title, note }: { title: string; note?: string }) {
  return <View style={paper.heading}>
    <View style={paper.rule} />
    <AppText accessibilityRole="header" style={paper.title}>{title}</AppText>
    {note ? <AppText style={paper.note}>{note}</AppText> : null}
  </View>;
}

export function ReaderButton({ label, onPress, selected, primary, disabled, name }: {
  label: string; onPress: () => void; selected?: boolean; primary?: boolean; disabled?: boolean; name?: string;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={name ?? label}
    accessibilityState={{ selected, disabled }} disabled={disabled} onPress={onPress}
    style={({pressed}) => [paper.button, selected && paper.selected, primary && paper.primary, (pressed || disabled) && paper.dim]}>
    <AppText style={[paper.buttonText, primary && paper.inverse]}>{label}</AppText>
  </Pressable>;
}

export const paper = StyleSheet.create({
  section: { gap: 14, marginTop: 26 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  rule: { height: 20, width: 3, backgroundColor: colors.gold, borderRadius: 2 },
  title: { color: colors.ink, fontFamily: fonts.serif, fontSize: 20, fontWeight: '700', lineHeight: 30 },
  body: { color: colors.inkSoft, fontFamily: fonts.serif, fontSize: 16, lineHeight: 27 },
  note: { color: colors.muted, fontSize: 13, lineHeight: 21 },
  meta: { color: colors.goldDeep, fontSize: 13, lineHeight: 21, fontWeight: '600' },
  panel: { borderColor: colors.line, borderWidth: 1, borderRadius: 12, backgroundColor: colors.surface, paddingHorizontal: 16, paddingVertical: 16, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  line: { paddingVertical: 12, borderTopWidth: 1, borderColor: colors.line, gap: 6 },
  button: { minHeight: 44, paddingVertical: 8, paddingHorizontal: 13, alignItems: 'center', justifyContent: 'center', borderRadius: 9, borderWidth: 1, borderColor: colors.goldSoft, backgroundColor: colors.surface },
  buttonText: { color: colors.goldDeep, fontFamily: fonts.serif, fontWeight: '600', fontSize: 14, lineHeight: 22, textAlign: 'center' },
  selected: { borderColor: colors.gold, backgroundColor: '#F6EBD8' },
  primary: { backgroundColor: '#273C35', borderColor: '#273C35' },
  inverse: { color: colors.white },
  dim: { opacity: 0.65 },
  input: { minHeight: 48, paddingHorizontal: 14, paddingVertical: 10, fontSize: 16, color: colors.ink, backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.goldSoft, borderRadius: 9 },
});
