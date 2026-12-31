import { Image } from 'expo-image';
import { colors } from '@/constants/theme';

const iconPaths = {
  note: '<path d="M5 3h14v13l-5 5H5ZM14 21v-5h5M8 8h8M8 12h6"/>',
  pencil: '<path d="m16 3 5 5M3 21l5-1 13-13a2.8 2.8 0 0 0-5-5L3 15l-1 6ZM4 15l5 5m8 1h3"/>',
  folder: '<path d="M3 5h6l2 3h9a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 1-2Z" transform="translate(0 -2)"/>',
  chevron: '<path d="m5 9 7 7 7-7"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5m4-5v5"/>',
  plus: '<path d="M12 4v16M4 12h16"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
};

export type MemoIconName = keyof typeof iconPaths;

export function MemoIcon({ name, size = 22, color = colors.goldDeep }: { name: MemoIconName; size?: number; color?: string }) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${iconPaths[name]}</svg>`;
  return <Image accessible={false} pointerEvents="none" source={{ uri: `data:image/svg+xml;utf8,${encodeURIComponent(svg)}` }} style={{ width: size, height: size }} />;
}
