import { useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { useAccess } from '@/access/access-state';
import { canPlayLearningCase } from '@/access/access-config';
import { BookScreen, bookCardShadow } from '@/components/book-ui';
import { LockMark } from '@/components/lock-mark';
import { AppText } from '@/components/ui';
import { colors, fonts, radius, spacing } from '@/constants/theme';
import learningIndex from '@/data/generated/learning.index.json';
import { learningCases, learningStages } from '@/data/learning';
import { useResponsiveLayout } from '@/hooks/use-responsive-layout';
import { upgradeRoute } from '@/navigation/app-routes';
import { useAppState } from '@/state/app-state';

const guide = require('../../../assets/learn/rokumaru-roadmap.webp');
const chapterDetails = {
  1: { mark: '対', label: '対人術', topics: '安心・信頼・境界線', ink: colors.danger, seal: '#633934' },
  2: { mark: '仕', label: '仕事術', topics: '依頼・会議・交渉', ink: '#355B7A', seal: '#334958' },
  3: { mark: '生', label: '人生術', topics: '不安・選択・失敗', ink: colors.success, seal: '#404E3B' },
} as const;

function LearningProgress({ label, completed, total }: { label: string; completed: number; total: number }) {
  return <View accessibilityRole="progressbar" accessibilityLabel={label}
    aria-valuemin={0} aria-valuemax={total} aria-valuenow={completed} aria-valuetext={`${completed} / ${total} 問`} style={styles.track}>
    <View style={[styles.fill, { width: `${total ? completed / total * 100 : 0}%` }]} />
  </View>;
}

function Chevron({ expanded, sided = false }: { expanded?: boolean; sided?: boolean }) {
  return <View aria-hidden accessibilityElementsHidden style={styles.chevronBox}>
    <View style={[styles.chevron, sided ? styles.chevronRight : expanded ? styles.chevronUp : styles.chevronDown]} />
  </View>;
}

export default function LearnHomeScreen() {
  const router = useRouter();
  const { learningRecords, reviewCaseIds } = useAppState();
  const { isPaid } = useAccess();
  const { desktop, width } = useResponsiveLayout();
  const narrow = width < 410;
  const [showMistakes, setShowMistakes] = useState(false);
  const answers = new Map(learningCases.map(c => [c.id, c.goodChoiceId]));
  const mistakes = learningIndex.filter(c => learningRecords[c.id] && answers.has(c.id) && answers.get(c.id) !== learningRecords[c.id].choiceId);
  const [expandedStages, setExpandedStages] = useState<number[]>([]);
  const [reviewExpanded, setReviewExpanded] = useState(false);
  const completed = learningIndex.filter(item => learningRecords[item.id]).length;
  const reviewCases = learningIndex.filter(item => reviewCaseIds.includes(item.id));
  const hasReview = reviewCases.length > 0;
  const showReview = hasReview && reviewExpanded;

  const canPlay = (id: string) => canPlayLearningCase(isPaid ? 'paid' : 'free', id);
  const openCase = (item: (typeof learningIndex)[number]) => {
    if (!canPlay(item.id)) {
      router.push(upgradeRoute('learning', item.title));
      return;
    }
    router.push({ pathname: '/learn/[caseId]', params: { caseId: item.id, retry: '1' } });
  };

  return <BookScreen testID="learn-scroll" contentContainerStyle={[styles.content, desktop && styles.contentDesktop]}>
    <View testID="learning-hero" style={[styles.hero, desktop && styles.heroDesktop]}>
      <View style={styles.heroCopy}>
        <AppText accessibilityRole="header" aria-level={1} style={[styles.heroTitle, narrow && styles.heroTitleNarrow, desktop && styles.heroTitleDesktop]}>知識を、判断力に。</AppText>
        <View aria-hidden style={styles.heroRule} />
        <AppText testID="learning-hero-lead" style={[styles.heroLead, narrow && {fontSize: width < 350 ? 12 : 13}, desktop && styles.heroLeadDesktop]}>実践問題で、処世術を身につける。</AppText>
      </View>
      <Image source={guide} resizeMode="contain" accessibilityLabel="学びを案内する禄丸" testID="rokumaru-guide"
        style={[styles.guide, narrow && styles.guideNarrow, desktop && styles.guideDesktop]} />
    </View>

    <View testID="learning-overall-progress" style={[styles.card, styles.overall]}>
      <View style={styles.overallHeading}>
        <View style={styles.recordLabel}>
          <SymbolView name={{ ios: 'book', android: 'menu_book', web: 'menu_book' }} size={20} tintColor={colors.goldDeep} />
          <AppText accessibilityRole="header" aria-level={2} style={styles.overallLabel}>学習の記録</AppText>
        </View>
        <AppText style={styles.overallCount}>{completed}<AppText style={styles.overallTotal}> / {learningIndex.length} 問</AppText></AppText>
      </View>
      <LearningProgress label="学習全体の進捗" completed={completed} total={learningIndex.length} />
      <View testID="learning-review-list" style={styles.reviewSection}>
        <Pressable testID="learning-review-toggle" accessibilityRole="button" accessibilityState={{ disabled: !hasReview, expanded: showReview }}
          aria-expanded={showReview} disabled={!hasReview} onPress={() => setReviewExpanded(value => !value)}
          style={({ pressed }) => [styles.reviewToggle, pressed && styles.pressed]}>
          <View style={styles.recordLabel}>
            <SymbolView name={{ ios: 'bookmark', android: 'bookmark_border', web: 'bookmark_border' }} size={18} tintColor={colors.inkSoft} />
            <AppText style={styles.reviewLabel}>あとで復習</AppText>
          </View>
          <View style={styles.reviewCountGroup}>
            <AppText style={styles.reviewLabel}>{reviewCases.length} 問</AppText>
            {hasReview ? <Chevron sided={!showReview} expanded={showReview} /> : null}
          </View>
        </Pressable>
        {showReview ? <View style={styles.caseList}>
          {reviewCases.map(item => {
            const locked = !canPlay(item.id);
            return <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={item.title + (locked ? 'を復習する（完全版）' : 'を復習する')}
              onPress={() => openCase(item)} style={({ pressed }) => [styles.caseRow, pressed && styles.pressed]}>
              <AppText style={styles.caseTitle}>{item.title}</AppText>
              {locked ? <View style={styles.caseAccess}><LockMark /><AppText style={styles.caseAccessText}>完全版</AppText></View> : <Chevron sided />}
            </Pressable>;
          })}
        </View> : null}
      </View>
      {mistakes.length ? <View style={styles.reviewSection}>
        <Pressable accessibilityRole="button" accessibilityState={{expanded: showMistakes}} onPress={() => setShowMistakes(!showMistakes)} style={styles.reviewToggle}>
          <AppText style={styles.reviewLabel}>苦手な問題を復習</AppText>
          <View style={styles.reviewCountGroup}><AppText style={styles.reviewLabel}>{mistakes.length} 問</AppText><Chevron sided={!showMistakes} expanded={showMistakes} /></View>
        </Pressable>
        {showMistakes ? <View style={styles.caseList}>{mistakes.map(item =>
          <Pressable key={item.id} accessibilityRole="button" onPress={() => openCase(item)} style={styles.caseRow}>
            <AppText style={styles.caseTitle}>{item.title}</AppText><Chevron sided />
          </Pressable>)}</View> : null}
      </View> : null}
    </View>

    <View style={styles.sectionHeading}>
      <AppText accessibilityRole="header" aria-level={2} style={styles.sectionTitle}>実践問題</AppText>
      <AppText style={styles.sectionCount}>全{learningStages.length}章</AppText>
    </View>

    <View testID="learning-stage-list" style={styles.roadmap}>
      <View pointerEvents="none" aria-hidden style={styles.roadmapLine} />
      {learningStages.map(stage => {
        const chapter = chapterDetails[stage.number];
        const cases = learningIndex.filter(item => item.stage === stage.number);
        const completeCount = cases.filter(item => learningRecords[item.id]).length;
        const expanded = expandedStages.includes(stage.number);
        const next = cases.find(item => !learningRecords[item.id]) ?? cases[0];
        const action = completeCount === cases.length ? 'もう一度挑戦' : completeCount ? '続きから学ぶ' : '学習を始める';
        const stageLocked = Boolean(next && !canPlay(next.id));

        return <View key={stage.number} style={styles.stageRow}>
          <View aria-hidden accessibilityElementsHidden style={[styles.chapter, { backgroundColor: chapter.seal }]}>
            <AppText style={styles.chapterText}>{chapter.mark}</AppText>
          </View>
          <View testID={`learning-stage-${stage.number}`} style={[styles.card, styles.stageCard, desktop && styles.stageCardDesktop]}>
            <AppText style={[styles.stageNumber, { color: chapter.ink }]}>Stage {stage.number}　{chapter.label}</AppText>
            <AppText accessibilityRole="header" aria-level={3} style={[styles.stageTitle, desktop && styles.stageTitleDesktop]}>{stage.title}</AppText>
            <AppText style={styles.stageIntro}>{chapter.topics}</AppText>
            <View style={styles.caseProgress}>
              <View style={styles.caseTrack}>
                <LearningProgress label={`ステージ${stage.number}の進捗`} completed={completeCount} total={cases.length} />
              </View>
              <AppText style={styles.caseCount}>{completeCount} / {cases.length} 問</AppText>
            </View>
            <View style={styles.stageActions}>
              <Pressable testID={`learning-stage-toggle-${stage.number}`} accessibilityRole="button" accessibilityLabel={`ステージ${stage.number}の問題一覧`}
                accessibilityState={{ expanded }} aria-expanded={expanded}
                onPress={() => setExpandedStages(current => current.includes(stage.number) ? current.filter(number => number !== stage.number) : [...current, stage.number])}
                style={({ pressed }) => [styles.stageToggle, pressed && styles.pressed]}>
                <AppText style={styles.reviewLabel}>問題一覧</AppText><Chevron expanded={expanded} />
              </Pressable>
              <Pressable testID={`learning-challenge-${stage.number}`} accessibilityRole="button"
                accessibilityLabel={`ステージ${stage.number}、${stage.title}${stageLocked ? '（完全版）' : action}`}
                onPress={() => next && openCase(next)} style={({ pressed }) => [styles.challenge, pressed && styles.pressed]}>
                <View style={styles.challengeFace}>
                  {stageLocked ? <LockMark color={colors.goldLight} /> : null}
                  <AppText style={styles.challengeText}>{stageLocked ? '完全版　›' : action + '　→'}</AppText>
                </View>
              </Pressable>
            </View>
            {expanded ? <View style={styles.caseList}>
              {cases.map((item, caseIndex) => {
                const locked = !canPlay(item.id);
                const status = !learningRecords[item.id] ? '未回答' : !answers.has(item.id) ? '回答済み'
                  : answers.get(item.id) === learningRecords[item.id].choiceId ? '正解' : '要復習';
                return <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={item.title + (locked ? 'を開く（完全版）' : '・' + status + 'を開く')}
                  onPress={() => openCase(item)} style={({ pressed }) => [styles.caseRow, pressed && styles.pressed]}>
                  <AppText style={styles.caseNumber}>{String(caseIndex + 1).padStart(2, '0')}</AppText>
                  <AppText numberOfLines={2} style={styles.caseTitle}>{item.title}</AppText>
                  {locked ? <View style={styles.caseAccess}><LockMark /><AppText style={styles.caseAccessText}>完全版</AppText></View> : <AppText style={[styles.caseAccessText, {color: status === '正解' ? colors.success : status === '要復習' ? colors.danger : colors.muted}]}>{status}</AppText>}
                </Pressable>;
              })}
            </View> : null}
          </View>
        </View>;
      })}
    </View>
  </BookScreen>;
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: 740, alignSelf: 'center', paddingHorizontal: spacing.md, paddingTop: 0, paddingBottom: spacing.xxl },
  contentDesktop: { paddingHorizontal: spacing.xl },
  hero: { minHeight: 104, flexDirection: 'row', alignItems: 'center', paddingLeft: spacing.sm, gap: spacing.xs, paddingVertical: spacing.sm },
  heroDesktop: { minHeight: 166, gap: spacing.xl, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  heroCopy: { flex: 1, minWidth: 0 },
  heroTitle: { color: colors.ink, fontFamily: fonts.serif, fontSize: 24, lineHeight: 33, fontWeight: '700' },
  heroTitleNarrow: { fontSize: 21, lineHeight: 29 },
  heroTitleDesktop: { fontSize: 35, lineHeight: 48 },
  heroRule: { width: 48, height: 2, marginTop: 2, borderRadius: 1, backgroundColor: colors.goldLight },
  heroLead: { marginTop: 7, color: colors.inkSoft, fontFamily: fonts.serif, fontSize: 13, lineHeight: 21 },
  heroLeadDesktop: { fontSize: 16, lineHeight: 26 },
  guide: { width: 120, height: 88 },
  guideNarrow: { width: 78, height: 64 },
  guideDesktop: { width: 192, height: 136 },
  card: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.sm, backgroundColor: colors.surface, ...bookCardShadow },
  overall: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  overallHeading: { minHeight: 32, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.xs, marginBottom: spacing.xs },
  recordLabel: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  overallLabel: { color: colors.goldDeep, fontFamily: fonts.serif, fontSize: 16, lineHeight: 24, fontWeight: '700' },
  overallCount: { color: colors.ink, fontFamily: fonts.serif, fontSize: 23, lineHeight: 30, fontWeight: '700', fontVariant: ['tabular-nums'] },
  overallTotal: { fontSize: 14, fontWeight: '400' },
  track: { height: 6, overflow: 'hidden', borderRadius: radius.pill, backgroundColor: colors.paperDeep },
  fill: { height: '100%', backgroundColor: colors.gold, borderRadius: radius.pill },
  reviewSection: { marginTop: spacing.sm, borderTopWidth: 1, borderColor: colors.line },
  reviewToggle: { minHeight: 44, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, paddingVertical: spacing.xs },
  reviewLabel: { color: colors.inkSoft, fontFamily: fonts.serif, fontSize: 14, lineHeight: 21 },
  reviewCountGroup: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  chevronBox: { width: 12, height: 12, alignItems: 'center', justifyContent: 'center' },
  chevron: { width: 6, height: 6, borderRightWidth: 1.4, borderBottomWidth: 1.4, borderColor: colors.inkSoft },
  chevronRight: { transform: [{ rotate: '-45deg' }] },
  chevronDown: { transform: [{ rotate: '45deg' }] },
  chevronUp: { transform: [{ rotate: '225deg' }] },
  sectionHeading: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: spacing.md, marginTop: spacing.lg, marginBottom: 6 },
  sectionTitle: { flexShrink: 1, borderLeftWidth: 3, borderColor: colors.gold, paddingLeft: spacing.sm, color: colors.ink, fontFamily: fonts.serif, fontSize: 21, lineHeight: 30, fontWeight: '700' },
  sectionCount: { color: colors.inkSoft, fontFamily: fonts.serif, fontSize: 13, lineHeight: 20 },
  roadmap: { position: 'relative', gap: 10 },
  roadmapLine: { position: 'absolute', top: 8, bottom: 8, left: 16, width: 1, backgroundColor: colors.goldSoft },
  stageRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  chapter: { width: 33, height: 33, marginTop: 16, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.goldLight, alignItems: 'center', justifyContent: 'center' },
  chapterText: { color: colors.white, fontFamily: fonts.serif, fontSize: 17, lineHeight: 23 },
  stageCard: { flex: 1, minWidth: 0, paddingHorizontal: spacing.md, paddingTop: spacing.sm, paddingBottom: 3 },
  stageCardDesktop: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.sm },
  stageNumber: { fontFamily: fonts.serif, fontSize: 13, lineHeight: 18, fontWeight: '600' },
  stageTitle: { color: colors.ink, fontFamily: fonts.serif, fontSize: 19, lineHeight: 27, fontWeight: '700' },
  stageTitleDesktop: { fontSize: 23, lineHeight: 34 },
  stageIntro: { marginTop: 1, color: colors.inkSoft, fontFamily: fonts.serif, fontSize: 13, lineHeight: 18 },
  caseProgress: { marginTop: spacing.xs, marginBottom: spacing.xs, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  caseTrack: { flex: 1, minWidth: 0 },
  caseCount: { color: colors.ink, fontFamily: fonts.serif, fontSize: 12, lineHeight: 19, fontVariant: ['tabular-nums'] },
  stageActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.xs, borderTopWidth: 1, borderColor: colors.line },
  stageToggle: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingRight: spacing.xs },
  challenge: { marginLeft: 'auto', minHeight: 44, justifyContent: 'center' },
  challengeFace: { minWidth: 124, minHeight: 40, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, borderRadius: 9, backgroundColor: '#273C35' },
  challengeText: { color: colors.white, fontFamily: fonts.serif, fontSize: 13, lineHeight: 20, fontWeight: '600' },
  caseList: { marginVertical: spacing.xs, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radius.sm, backgroundColor: colors.paper },
  caseRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44, paddingVertical: spacing.xs },
  caseNumber: { color: colors.goldDeep, fontFamily: fonts.serif, fontSize: 12, fontVariant: ['tabular-nums'] },
  caseAccess: { flexShrink: 0, flexDirection: 'row', alignItems: 'center', gap: 3 },
  caseAccessText: { color: colors.goldDeep, fontSize: 12, lineHeight: 19, fontWeight: '600' },
  caseTitle: { flex: 1, minWidth: 0, color: colors.inkSoft, fontFamily: fonts.serif, fontSize: 14, lineHeight: 23 },
  pressed: { opacity: 0.75 },
});
