import { useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import { categories } from '@/data/catalog';
import { useAccess } from '@/access/access-state';
import { getSearchResults } from '@/data/search-catalog';
import { normalizeSearchText, prepareSearchQuery } from '@/data/search-ranking';
import { personaRoute } from '@/navigation/app-routes';
import { AppText } from './ui';
import { ReaderButton, paper } from './reader-ui';

const concerns = [
  ['頼みを断れない', '断り方'], ['嫌われたくない', '人間関係'],
  ['会話が続かない', '雑談'], ['初対面で緊張する', '第一印象'],
  ['仕事を後回しにする', '先延ばし'], ['失敗を引きずる', '挫折'],
];

export function ConcernPicker({ search }: { search: (term: string) => void }) {
  const [open, setOpen] = useState(false);
  return <View style={{ marginTop: 6 }}>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)}
      style={[paper.row, { minHeight: 44, justifyContent: 'space-between', paddingHorizontal: 8 }]}>
      <AppText style={paper.body}>悩みから探す</AppText>
      <AppText style={paper.meta}>{open ? '閉じる　−' : '場面を選ぶ　＋'}</AppText>
    </Pressable>
    {open ? <View style={paper.row}>{concerns.map(([label,term]) =>
      <ReaderButton label={label} key={label} onPress={() => search(term)} />)}</View> : null}
  </View>;
}

export function RelatedSearch({ query, search }: { query: string; search: (term: string) => void }) {
  const { isPaid, catalogRevision } = useAccess();
  const router = useRouter();
  const matches = useMemo(() => {
    const source = normalizeSearchText(query);
    const terms = new Set([
      ...concerns.filter(([label]) => source.includes(label)).map(([,term]) => term),
      ...prepareSearchQuery(query).reverse().map(t => t.variants.find(v => source.includes(v)) ?? t.text),
    ]);
    return [...terms].filter(term => term !== source && term.length > 1).slice(0,4)
      .map(term => ({ term, ...getSearchResults(term, isPaid) }))
      .filter(m => m.techniqueMatches.length || m.theoryMatches.length || m.personaMatches.length);
  }, [query, isPaid, catalogRevision]);
  const focus = /断れ|断り|断る|嫌われ/.test(query) ? '人に振り回されない人' :
    /会話|雑談/.test(query) ? '会話がうまい人' : /後回し|先延ばし/.test(query) ? 'タスク処理がうまい人' : '';
  const category = focus && categories.find(c => c.subcategories.some(p => p.name === focus));
  const people = category ? [{ subcategory: focus, categoryKey: category.key }] :
    [...new Map(matches.flatMap(m => m.techniqueMatches.slice(0,2)).filter(c => c.subcategory && c.subcategory !== '独立した処世術')
      .map(c => [c.subcategory, c])).values()].slice(0,2);
  if (!matches.length) return <ConcernPicker search={search} />;
  return <View style={[paper.section, { width: '100%' }]}>
    <AppText style={paper.meta}>言葉を分けて探す</AppText>
    {matches.map(m => <Pressable key={m.term} accessibilityRole="button" onPress={() => search(m.term)}
      style={[paper.row, paper.line, { justifyContent: 'space-between' }]}>
      <AppText style={paper.body}>{m.term}</AppText>
      <AppText style={paper.meta}>{[m.techniqueMatches.length && '処世術 ' + m.techniqueMatches.length, m.theoryMatches.length && '理論 ' + m.theoryMatches.length, m.personaMatches.length && '人物像 ' + m.personaMatches.length].filter(Boolean).join('　')}　›</AppText>
    </Pressable>)}
    {people.length ? <AppText style={paper.meta}>関連する人物像</AppText> : null}
    <View style={paper.row}>{people.map(c => <ReaderButton key={c.subcategory} label={c.subcategory} onPress={() => router.push(personaRoute(c.categoryKey,c.subcategory))} />)}</View>
  </View>;
}
