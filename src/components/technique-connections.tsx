import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useAccess } from '@/access/access-state';
import { canReadTechnique, canPlayLearningCase } from '@/access/access-config';
import { learningCases } from '@/data/learning';
import { resolveTechniqueId } from '@/data/technique-identity';
import { techniqueCards } from '@/data/catalog';
import type { TechniqueCard } from '@/data/types';
import { techniqueRoute } from '@/navigation/app-routes';
import { AppText } from './ui';
import { paper, ReaderButton, ReaderTitle } from './reader-ui';

export function PracticeQuestions({ id }: { id: string }) {
  const router = useRouter();
  const { isPaid } = useAccess();
  const cases = learningCases.filter(item => canPlayLearningCase(isPaid ? 'paid' : 'free', item.id)
    && item.relatedCardIds.some(key => resolveTechniqueId(key) === id));
  if (!cases.length) return null;
  return <View style={paper.section}>
    <ReaderTitle title="実践問題で試す" />
    {cases.map(item => <ReaderButton key={item.id} label={item.title + '　›'}
      onPress={() => router.push({ pathname: '/learn/[caseId]', params: { caseId: item.id, retry: '1' } })} />)}
  </View>;
}

export function CompareTechniques({ card, related }: { card: TechniqueCard; related: TechniqueCard[] }) {
  const [chosen, choose] = useState('');
  const router = useRouter();
  const { isPaid } = useAccess();
  const options = [...new Set([...related, ...techniqueCards.filter(c => c.subcategory === card.subcategory && c.categoryKey === card.categoryKey)])]
    .filter(c => c.id !== card.id && c.status !== 'locked' && canReadTechnique(isPaid ? 'paid' : 'guest', c.id)).slice(0,4);
  const other = options.find(c => c.id === chosen);
  if (!options.length) return null;
  return <View style={paper.section}>
    <ReaderTitle title="似た処世術と比べる" />
    <View style={paper.row}>{options.map(item => <ReaderButton key={item.id} label={item.title}
      selected={item === other} onPress={() => choose(item === other ? '' : item.id)} />)}</View>
    {other ? <View testID="technique-comparison" style={paper.panel}>
      {[card, other].map((item,i) => <View key={item.id} style={i ? paper.line : { gap: 6 }}>
        <AppText style={paper.meta}>{i ? '比較する処世術' : 'いま読んでいる処世術'}　／　{item.subcategory}</AppText>
        <AppText style={paper.title}>{item.title}</AppText>
        <AppText style={paper.body}>{item.essence || item.subtitle || item.explanation?.split('。')[0]}</AppText>
        {item.practicalActions?.todayActions[0] ? <>
          <AppText style={paper.meta}>最初の一歩</AppText>
          <AppText style={paper.body}>{item.practicalActions.todayActions[0]}</AppText>
        </> : null}
      </View>)}
      <ReaderButton label="比較先を読む　›" onPress={() => router.push(techniqueRoute(other.id))} />
    </View> : null}
  </View>;
}
