import { useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing } from '@/constants/theme';
import { MoreCards } from './folder-fronts';
import { useHydratedWindowDimensions } from '@/hooks/use-hydrated-window-dimensions';
import type { PersonalMemoController } from '@/hooks/use-personal-memos';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { MemoComposer } from './personal-memo-composer';
import { MemoIcon, type MemoIconName } from './personal-memo-icon';
import { AppText } from './ui';
import { personalMemoStyles as styles } from './personal-memo-styles';

export function MemoAction({ label, text, onPress, disabled = false, appearance = 'text', danger = false }: {
  label: string;
  text?: string;
  onPress: () => void;
  disabled?: boolean;
  appearance?: 'text' | 'outline' | 'solid';
  danger?: boolean;
}) {
  const solid = appearance === 'solid';
  return <Pressable
    accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.action, appearance === 'outline' && styles.outline, solid && styles.primary,
      solid && danger && styles.dangerPrimary, disabled && styles.disabled, pressed && styles.pressed]}
  ><AppText style={[styles.actionText, danger && styles.dangerText, solid && styles.primaryText]}>{text ?? label}</AppText></Pressable>;
}

function DialogFrame({ label, title, subject, closeLabel, onClose, children, footer, keyboard = false }: {
  label: string;
  title: string;
  subject?: string;
  closeLabel: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  keyboard?: boolean;
}) {
  const { width } = useHydratedWindowDimensions();
  const insets = useSafeAreaInsets();
  const compact = width < 600;
  return <KeyboardAvoidingView
    behavior={keyboard && Platform.OS === 'ios' ? 'padding' : undefined}
    style={[styles.backdrop, compact ? styles.sheetPosition : styles.center, { paddingTop: Math.max(spacing.xl, insets.top) }]}
  >
    <View role="dialog" aria-modal accessibilityViewIsModal accessibilityLabel={label} tabIndex={-1}
      style={[styles.dialog, compact && styles.sheet, compact && { paddingBottom: insets.bottom }]}>
      <View style={styles.dialogHeader}>
        <View style={styles.dialogCopy}>
          <AppText accessibilityRole="header" numberOfLines={2} style={styles.dialogTitle}>{title}</AppText>
          {subject ? <AppText numberOfLines={2} style={styles.dialogSubject}>{subject}</AppText> : null}
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={onClose}
          style={({ pressed }) => [styles.close, pressed && styles.pressed]}><MemoIcon name="close" size={20} /></Pressable>
      </View>
      <ScrollView style={styles.dialogScroll} contentContainerStyle={styles.dialogBody} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
      {footer}
    </View>
  </KeyboardAvoidingView>;
}

function ActionRow({ label, text, icon, onPress, danger = false, separated = false }: {
  label: string;
  text?: string;
  icon: MemoIconName;
  onPress: () => void;
  danger?: boolean;
  separated?: boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label}
    onPress={onPress} style={({ pressed }) => [styles.menuRow, separated && styles.menuDivider, pressed && styles.menuRowPressed]}>
    <View style={[styles.menuIcon, danger && styles.dangerIcon]}>
      <MemoIcon name={icon} size={18} color={danger ? colors.danger : colors.goldDeep} />
    </View>
    <AppText style={[styles.menuText, danger && styles.dangerText]}>{text ?? label}</AppText>
    <AppText aria-hidden style={styles.menuArrow}>›</AppText>
  </Pressable>;
}

function FolderOrganizer({ controller }: { controller: PersonalMemoController }) {
  const { folder, collection, visible, personalMemoFolders } = controller;
  const [mode, setMode] = useState<'select' | 'move' | 'delete'>('select');
  const [selected, setSelected] = useState(new Set<string>());
  const [newName, setNewName] = useState('');
  const selectedMemos = visible.filter(memo => selected.has(memo.id));
  const ids = new Set(selectedMemos.map(memo => memo.id));
  const count = ids.size;
  const name = collection.nameFor(folder);
  const frame = { label: 'このフォルダーを整理', closeLabel: '整理を閉じる', onClose: controller.closeDialog };
  const back = () => setMode('select');
  const toggle = (id: string) => setSelected(current => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });

  if (mode === 'delete') return <DialogFrame {...frame} title={count + '件の処世術を削除'} subject={name}
    footer={<View style={styles.selectionBar}>
      <MemoAction label="戻る" onPress={back} />
      <MemoAction label="削除する" appearance="solid" danger disabled={!count} onPress={() => controller.deleteMemos(ids)} />
    </View>}>
    <AppText style={styles.dialogDescription}>選択した処世術をメモと一緒に削除しますか？</AppText>
    {selectedMemos.map(memo => <AppText key={memo.id} style={styles.dialogDescription}>{memo.text}</AppText>)}
  </DialogFrame>;

  if (mode === 'move') return <DialogFrame {...frame} title="移動先を選択" subject={name + 'から' + count + '件を移動'} keyboard>
    {count > 0 && <>
      <View style={styles.menuGroup}>
        {folder !== 'unfiled' && <ActionRow label="保存先：未整理" text="未整理" icon="folder" onPress={() => controller.moveMemos(ids, null)} />}
        {personalMemoFolders.filter(item => item.id !== folder).map((item, index) =>
          <ActionRow key={item.id} label={'保存先：' + item.name} text={item.name} icon="folder"
            separated={folder !== 'unfiled' || index > 0} onPress={() => controller.moveMemos(ids, item.id)} />
        )}
      </View>
      <View style={styles.inputGroup}>
        <AppText style={styles.inputLabel}>新しいフォルダーへ移動</AppText>
        <TextInput accessibilityLabel="新しいフォルダー名" maxLength={32} value={newName} onChangeText={setNewName}
          placeholder="フォルダー名" placeholderTextColor={colors.muted} style={styles.folderInput} />
      </View>
    </>}
    <View style={styles.actions}>
      <MemoAction label="戻る" onPress={back} />
      <MemoAction label="作成して移動" appearance="solid" disabled={!count || !newName.trim()} onPress={() => controller.moveToNewFolder(ids, newName)} />
    </View>
  </DialogFrame>;

  return <DialogFrame {...frame} title="このフォルダーを整理" subject={name}
    footer={visible.length > 0 && <View style={styles.selectionBar}>
      <AppText style={styles.selectedCount} accessibilityLiveRegion="polite">{count}件選択中</AppText>
      <MemoAction label="削除" danger disabled={!count} onPress={() => setMode('delete')} />
      <MemoAction label="移動" appearance="solid" disabled={!count} onPress={() => setMode('move')} />
    </View>}>
    {folder && folder !== 'unfiled' && <View style={styles.menuGroup}>
      <ActionRow label={name + 'を編集'} text="フォルダー名を変更" icon="pencil" onPress={() => controller.openFolderEditor(folder)} />
      <ActionRow label={name + 'を削除'} text="フォルダーだけ削除" icon="trash" danger separated onPress={() => controller.confirmFolderDelete(folder)} />
    </View>}
    {visible.length ? <>
      <AppText style={styles.inputLabel}>移動・削除する処世術を選択</AppText>
      <View style={styles.menuGroup}>
        {visible.slice(0, controller.limit).map((memo, index) => {
          const checked = ids.has(memo.id);
          return <Pressable key={memo.id} accessibilityRole="checkbox" accessibilityLabel={memo.text}
            accessibilityState={{ checked }} aria-checked={checked} onPress={() => toggle(memo.id)}
            style={[styles.menuRow, index > 0 && styles.menuDivider, checked && styles.menuRowPressed]}>
            <View style={[styles.choice, checked && styles.checked]}>{checked && <MemoIcon name="check" size={16} color={colors.white} />}</View>
            <AppText style={styles.choiceText}>{memo.text}</AppText>
          </Pressable>;
        })}
      </View>
      <MoreCards remaining={visible.length - controller.limit} onPress={controller.showMore} />
    </> : <AppText style={styles.dialogDescription}>このフォルダーはまだ空です</AppText>}
  </DialogFrame>;
}

function FolderManager({ controller }: { controller: PersonalMemoController }) {
  return <DialogFrame label="マイ処世術フォルダーの管理" title="フォルダーを管理" closeLabel="フォルダー管理を閉じる" onClose={controller.closeDialog}>
    <View style={styles.menuGroup}>
      <ActionRow label="フォルダーを追加" icon="plus" onPress={() => controller.openFolderEditor()} />
    </View>
    {controller.personalMemoFolders.length ? <View style={styles.menuGroup}>
      {controller.personalMemoFolders.map((item, index) => <View key={item.id} style={[styles.folderManagerRow, index > 0 && styles.menuDivider]}>
        <MemoIcon name="folder" size={18} />
        <AppText numberOfLines={2} style={styles.managerFolderName}>{item.name}</AppText>
        <MemoAction label={item.name + 'を編集'} text="名前を変更" onPress={() => controller.openFolderEditor(item.id)} />
        <MemoAction label={item.name + 'を削除'} text="削除" danger onPress={() => controller.confirmFolderDelete(item.id)} />
      </View>)}
    </View> : <AppText style={styles.dialogDescription}>フォルダーはまだありません。</AppText>}
  </DialogFrame>;
}

function FolderEditor({ controller }: { controller: PersonalMemoController }) {
  if (controller.dialog?.kind !== 'folder-editor') return null;
  const { id, name } = controller.dialog;
  return <DialogFrame label="マイ処世術フォルダーの編集" title={id ? '名前を変更' : 'フォルダーを追加'}
    closeLabel="フォルダー編集を閉じる" onClose={controller.closeDialog} keyboard>
    <View style={styles.inputGroup}>
      <AppText style={styles.inputLabel}>フォルダー名</AppText>
      <TextInput accessibilityLabel="フォルダー名" maxLength={32} value={name} onChangeText={controller.updateFolderName}
        placeholder="例：仕事で使う知恵" placeholderTextColor={colors.muted} style={styles.folderInput} />
      <AppText style={styles.counter}>{name.length} / 32文字</AppText>
    </View>
    <View style={styles.actions}>
      <MemoAction label="戻る" appearance="outline" onPress={controller.openFolderManager} />
      <MemoAction label={id ? 'フォルダー名を保存' : 'フォルダーを作成'} text={id ? '保存する' : '作成する'}
        appearance="solid" disabled={!name.trim()} onPress={controller.saveFolder} />
    </View>
  </DialogFrame>;
}

function FolderDeletion({ controller }: { controller: PersonalMemoController }) {
  if (controller.dialog?.kind !== 'folder-delete') return null;
  const { id } = controller.dialog;
  return <DialogFrame label="マイ処世術フォルダーの編集" title="フォルダーを削除" subject={controller.collection.nameFor(id)}
    closeLabel="フォルダー削除を閉じる" onClose={controller.closeDialog}>
    <AppText style={styles.dialogDescription}>フォルダーだけを削除します。中のマイ処世術は「未整理」に戻ります。</AppText>
    <View style={styles.actions}>
      <MemoAction label="削除を取り消す" text="戻る" appearance="outline" onPress={controller.openFolderManager} />
      <MemoAction label="フォルダーだけ削除" text="削除する" appearance="solid" danger onPress={() => controller.deleteFolder(id)} />
    </View>
  </DialogFrame>;
}

export function PersonalMemoDialogs({ controller }: { controller: PersonalMemoController }) {
  const reducedMotion = useReducedMotion();
  let content: ReactNode = null;
  switch (controller.dialog?.kind) {
    case 'composer': content = <MemoComposer controller={controller} />; break;
    case 'folder-manager':
      content = controller.folder === null ? <FolderManager controller={controller} /> : <FolderOrganizer key={controller.folder} controller={controller} />;
      break;
    case 'folder-editor': content = <FolderEditor controller={controller} />; break;
    case 'folder-delete': content = <FolderDeletion controller={controller} />; break;
  }
  return <Modal transparent visible={controller.dialog !== null} animationType={reducedMotion ? 'none' : 'fade'} onRequestClose={controller.closeDialog}>{content}</Modal>;
}
