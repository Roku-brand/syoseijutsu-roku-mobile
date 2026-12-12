import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useAccess } from '@/access/access-state';
import { canReadTechnique } from '@/access/access-config';
import { techniqueById, techniqueCards } from '@/data/catalog';
import { practiceGuidance } from '@/data/search';
import type { TechniqueCard } from '@/data/types';
import { techniqueRoute } from '@/navigation/app-routes';
import { useAppState } from '@/state/app-state';
import { useReader, type Entry } from '@/state/reader-state';
import { colors } from '@/constants/theme';
import { AppText } from './ui';
import { paper, ReaderButton, ReaderTitle } from './reader-ui';

function today() {
  const now = new Date();
  return [now.getFullYear(), String(now.getMonth()+1).padStart(2,'0'), String(now.getDate()).padStart(2,'0')].join('-');
}

function useDay() {
  const [date, setDate] = useState(today);
  useEffect(() => {
    const timer = setInterval(() => setDate(today()), 30000);
    return () => clearInterval(timer);
  }, []);
  return date;
}

function actions(card: TechniqueCard) {
  return card.practicalActions?.todayActions ?? (practiceGuidance[card.categoryKey] ?? practiceGuidance.interpersonal!).actions;
}

function useSuggestions() {
  const { savedIds, historyIds, savedTheoryIds } = useAppState();
  const { isPaid, catalogRevision } = useAccess();
  const date = useDay();
  return useMemo(() => {
    const recent = historyIds.slice(0, 20);
    const visited = new Set([...historyIds, ...savedIds]);
    const interests = new Map<string, number>();
    const add = (tag: string, weight: number) => interests.set(tag, (interests.get(tag) ?? 0) + weight);
    [...savedIds, ...recent].forEach(id => {
      const card = techniqueById.get(id);
      if (!card) { add(id, 2); return; }
      const weight = savedIds.includes(id) ? 3 : 1;
      if (card.subcategory) add(card.subcategory, weight * 2);
      card.theoryTagIds?.forEach(tag => add(tag, weight));
    });
    savedTheoryIds.forEach(id => add(id, 4));
    const readable = techniqueCards.filter(c => c.status !== 'locked' && canReadTechnique(isPaid ? 'paid' : 'guest', c.id));
    const ranked = readable.filter(c => !visited.has(c.id)).map(card => ({
      card, score: [card.subcategory, ...(card.theoryTagIds ?? [])].reduce((total,k) => total + (interests.get(k) ?? 0), 0)
    })).filter(row => row.score > 0).sort((a,b) => b.score - a.score);
    const picks = ranked.slice(0,3).map(row => row.card);
    const pool = [...new Set([...savedIds, ...recent, ...picks.map(c => c.id)])]
      .map(id => readable.find(c => c.id === id)).filter((c): c is TechniqueCard => !!c);
    const candidates = (pool.length ? pool : readable).filter(c => actions(c).length);
    return { date, picks, candidates: candidates.length ? candidates : readable, readable };
  }, [date, savedIds, historyIds, savedTheoryIds, isPaid, catalogRevision]);
}

function EntryRow({ entry, number }: { entry: Entry; number?: number }) {
  const { entries, ready, save } = useReader();
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [draft, setDraft] = useState(entry.result ?? '');
  const router = useRouter();
  const card = techniqueById.get(entry.card);
  return <View style={paper.line}>
    {number ? <AppText style={paper.meta}>実践 {number} を選択中</AppText> : <Pressable accessibilityRole="link" onPress={() => router.push(techniqueRoute(entry.card))}>
      <AppText style={paper.meta}>{entry.day === today() ? '' : entry.day.replaceAll('-', '.') + '　'}{card?.title ?? '処世術'}　›</AppText>
      <AppText style={paper.body}>{entry.action}</AppText>
    </Pressable>}
    {editing ? <>
      <TextInput multiline maxLength={400} value={draft} onChangeText={setDraft} accessibilityLabel="実践の振り返り"
        placeholder="試してみて、どうでしたか？" placeholderTextColor={colors.muted} style={[paper.input,{ minHeight: 86 }]} />
      <View style={paper.row}>
        <ReaderButton primary label="記録を保存" disabled={!ready || !draft.trim()} onPress={async () => {
          if (await save({ entries: entries.map(e => e === entry ? { ...e, result: draft.trim() } : e) })) setEditing(false);
        }} />
        <ReaderButton label="キャンセル" onPress={() => setEditing(false)} />
      </View>
    </> : <>
      {entry.result ? <AppText style={paper.body}>{entry.result}</AppText> : null}
      <View style={paper.row}>
        {confirm ? <>
          <ReaderButton label="この記録を削除" disabled={!ready} onPress={() => void save({ entries: entries.filter(e => e !== entry) })} />
          <ReaderButton label="戻る" onPress={() => setConfirm(false)} />
        </> : <>
          <ReaderButton label={entry.result ? '振り返りを編集' : '結果を記録する'} onPress={() => { setDraft(entry.result ?? ''); setEditing(true); }} />
          <ReaderButton label="削除" onPress={() => setConfirm(true)} />
        </>}
      </View>
    </>}
  </View>;
}

export function ChooseAction({ card, preview, children }: {
  card: TechniqueCard; preview: boolean;
  children: (selected: number, choose?: (index: number) => void) => React.ReactNode;
}) {
  const { entries, ready, save, failed } = useReader();
  const date = useDay();
  const current = entries.find(e => e.day === date);
  const [selected, setSelected] = useState(0);
  const [replace, setReplace] = useState(false);
  const choices = actions(card);
  if (preview || !choices.length) return children(-1);
  if (current?.card === card.id) {
    const index = choices.indexOf(current.action);
    return <>{children(index)}<View style={paper.section}><ReaderTitle title="今日の一践" /><EntryRow entry={current} number={index + 1} />
    {failed ? <AppText style={paper.note}>{failed}</AppText> : null}</View></>;
  }
  return <>
    {children(selected, i => { setSelected(i); setReplace(false); })}
    <View style={paper.section}>
    <ReaderTitle title="今日の一践" note={'実践 ' + (selected + 1) + ' を選択中'} />
    {replace ? <AppText style={paper.note}>今日の「{current?.action}」と振り返りを置き換えます。</AppText> : null}
    <View style={paper.row}>
      <ReaderButton primary disabled={!ready} label={replace ? '置き換える' : '今日の一践にする'} onPress={() => {
        if (current && !replace) { setReplace(true); return; }
        void save({ entries: [{ day: date, action: choices[selected], card: card.id }, ...entries.filter(e => e.day !== date)] });
      }} />
      {replace ? <ReaderButton label="やめる" onPress={() => setReplace(false)} /> : null}
    </View>
    <AppText style={paper.note}>{failed || '実践記録はこの端末にのみ保存されます。'}</AppText>
  </View></>;
}

export function PracticeHistory() {
  const { entries, failed } = useReader();
  const [limit, setLimit] = useState(3);
  return <View style={paper.panel}>
    <ReaderTitle title="実践記録" note={entries.length + '日分・この端末のみ'} />
    {entries.slice(0,limit).map(e => <EntryRow key={e.day + e.card} entry={e} />)}
    {!entries.length ? <AppText style={paper.note}>ホームや処世術の「実践」で今日の一践を選ぶと、ここで振り返れます。</AppText> : null}
    {limit < entries.length ? <ReaderButton label="以前の記録を見る" onPress={() => setLimit(limit + 10)} /> : null}
    {failed ? <AppText style={paper.note}>{failed}</AppText> : null}
  </View>;
}

export function DailyReading() {
  const { date, picks, candidates, readable } = useSuggestions();
  const { entries, ready, failed, save } = useReader();
  const [offset, setOffset] = useState(0);
  const router = useRouter();
  const current = entries.find(e => e.day === date);
  const pool = offset ? readable.filter(c => actions(c).length) : candidates;
  const dayIndex = Math.floor(Date.parse(date) / 86400000);
  const first = candidates[dayIndex % candidates.length];
  const card = offset ? pool[(pool.indexOf(first) + offset) % pool.length] : first;
  const action = card && actions(card)[0];
  return <View testID="home-daily-reading">
    {current || action ? <View testID="daily-practice-panel" style={[paper.section, paper.panel, { borderTopColor: colors.gold, borderTopWidth: 2 }]}>
      <ReaderTitle title="今日の一践" note={date.slice(5).replace('-', ' / ')} />
      {current ? <EntryRow key={date + current.card} entry={current} /> : <>
        <Pressable accessibilityRole="link" onPress={() => router.push(techniqueRoute(card.id))}>
          <AppText style={paper.meta}>{card.title}　›</AppText>
          <AppText style={[paper.body, { marginTop: 6 }]}>{action}</AppText>
        </Pressable>
        <View style={paper.row}>
          <ReaderButton primary disabled={!ready} label="今日はこれを試す" onPress={() => void save({ entries: [{ day: date, action, card: card.id }, ...entries] })} />
          {readable.length > 1 ? <ReaderButton label="別の提案" onPress={() => setOffset(value => value + 1)} /> : null}
        </View>
        <AppText style={paper.note}>記録はこの端末のマイページで振り返れます。</AppText>
      </>}
      {failed ? <AppText style={paper.note}>{failed}</AppText> : null}
    </View> : null}
    {picks.length ? <View style={paper.section}>
      <ReaderTitle title="あなたへのおすすめ" />
      <AppText style={paper.note}>閲覧履歴とお気に入りに関連する処世術</AppText>
      {picks.map(c => <Pressable key={c.id} accessibilityRole="link" style={paper.line} onPress={() => router.push(techniqueRoute(c.id))}>
        <AppText style={paper.meta}>{c.subcategory || c.categoryName}</AppText>
        <AppText style={paper.body}>{c.title}　›</AppText>
      </Pressable>)}
    </View> : null}
  </View>;
}
