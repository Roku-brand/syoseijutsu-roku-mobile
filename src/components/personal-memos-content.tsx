import { useCallback, useContext } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import { personalMemoCopy } from '@/data/personal-dashboard';
import { usePersonalMemos, type PersonalMemoController, type PersonalMemosOptions } from '@/hooks/use-personal-memos';
import { HeaderActionsContext } from '@/navigation/header-actions';
import { useHydratedWindowDimensions } from '@/hooks/use-hydrated-window-dimensions';
import { BookScreen } from './book-ui';
import { NumberedTechniqueRow, TechniqueCollection, TechniqueCollectionIntro } from './technique-collection';
import { AppText } from './ui';
import { FolderFronts, MoreCards } from './folder-fronts';
import { PersonalSectionHeading } from './personal-section-heading';
import { MemoAction, PersonalMemoDialogs } from './personal-memo-dialogs';
import { personalMemoStyles as styles } from './personal-memo-styles';

export function PersonalMemosContent(options: PersonalMemosOptions) {
  const controller = usePersonalMemos(options);
  const headerActions = useContext(HeaderActionsContext);
  const router = useRouter();
  const { folder, openFolder, openFolderManager, preview } = controller;
  const { initialFolder } = options;

  const headerBack = headerActions?.back;
  const setManageFolders = headerActions?.setManageFolders;
  useFocusEffect(useCallback(() => {
    if (preview || !setManageFolders) return;
    setManageFolders(() => openFolderManager);
    return () => setManageFolders(current => current === openFolderManager ? null : current);
  }, [openFolderManager, preview, setManageFolders]));

  useFocusEffect(useCallback(() => {
    if (!headerBack || preview || folder === null) return;
    const backToFolders = () => {
      openFolder(null);
      if (initialFolder && initialFolder !== 'all') router.setParams({ folder: undefined });
    };
    headerBack.current = backToFolders;
    return () => { if (headerBack.current === backToFolders) headerBack.current = null; };
  }, [folder, headerBack, initialFolder, openFolder, preview, router]));

  if (preview) return <View testID="personal-memos-preview">
    <PersonalSectionHeading title="マイ処世術" action="すべて見る ＞"
      actionLabel="マイ処世術をすべて見る" onAction={controller.openAll} />
    <FolderOverview controller={controller} />
    <PersonalMemoDialogs controller={controller} />
  </View>;

  return <View testID="personal-memos-organizer" style={styles.organizer}>
    {folder === null ? <BookScreen>
      <PersonalSectionHeading hideCompactTitle title="マイ処世術"
        subtitle="自分の言葉で残した処世術" />
      <FolderOverview controller={controller} />
    </BookScreen> : <FolderContents key={folder} controller={controller} />}
    <PersonalMemoDialogs controller={controller} />
  </View>;
}

function FolderOverview({ controller }: { controller: PersonalMemoController }) {
  return <View style={styles.folderPreview}>
    {controller.collection.folderTiles.length
      ? <FolderFronts folders={controller.collection.folderTiles} label="マイ処世術" onOpen={controller.openTile} />
      : <Pressable
        testID="personal-memo-first-create" accessibilityRole="button" accessibilityLabel="オリジナルの処世術を作る"
        onPress={() => controller.openComposer()} style={({ pressed }) => [styles.firstCreate, pressed && styles.pressed]}
      ><AppText style={styles.firstCreateText}>オリジナルの処世術を作る＋</AppText></Pressable>}
  </View>;
}

function FolderContents({ controller }: { controller: PersonalMemoController }) {
  const { width } = useHydratedWindowDimensions();
  const compact = width < 700;
  const folderName = controller.collection.nameFor(controller.folder);
  return <TechniqueCollection
    compact={compact}
    scrollTestID="personal-memo-folder-scroll"
    listTestID="personal-memo-folder-list"
    intro={<TechniqueCollectionIntro
      compact={compact} testID="personal-memo-folder-intro" title={folderName} count={controller.visible.length}
      trailing={<MemoAction label="このフォルダーに新規作成" text="新規作成＋" onPress={() => controller.openComposer()} />}
    />}
  >
    {controller.visible.length
      ? controller.visible.slice(0, controller.limit).map((memo, index) => {
        const { title } = personalMemoCopy(memo.text);
        return <NumberedTechniqueRow
          key={memo.id} compact={compact} index={index} title={title} maxTitleLines={2} testID="personal-memo-card"
          accessibilityLabel={`${title}を編集`} onPress={() => controller.openComposer(memo)}
          action={<Pressable accessibilityRole="button" accessibilityLabel={`${title}のメニュー`}
            onPress={() => controller.openMemoMenu(memo)} style={styles.more}>
            <AppText style={styles.moreText}>⋯</AppText>
          </Pressable>}
        />;
      })
      : <View testID="personal-memos-empty" style={styles.empty}>
        <AppText style={styles.emptyTitle}>このフォルダーはまだ空です</AppText>
        <AppText style={styles.excerpt}>右上の「新規作成＋」から、自分の知恵を残せます。</AppText>
      </View>}
    <MoreCards remaining={controller.visible.length - controller.limit} onPress={controller.showMore} />
  </TechniqueCollection>;
}
