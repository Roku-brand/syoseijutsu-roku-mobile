import { Redirect, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import { Fragment, useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { useAccess } from '@/access/access-state';
import { isFreePersona } from '@/access/access-config';
import { LockedPreview } from '@/components/locked-preview';
import { EmptyState, Screen } from '@/components/ui';
import { colors, radius } from '@/constants/theme';
import { categories, getPersonaItems } from '@/data/catalog';
import { getPersonaPresentation } from '@/data/persona-presentation';
import type { CategoryKey } from '@/data/types';
import { useResponsiveLayout } from '@/hooks/use-responsive-layout';
import { NumberedTechniqueRow, TechniqueCollection, TechniqueCollectionIntro } from '@/components/technique-collection';
import { argumentPersonas } from '@/data/argument-personas';
import { groupConversationPersona } from '@/data/group-conversation-persona';
import { personaRoute } from '@/navigation/app-routes';

export function generateStaticParams() {
  const params = categories.flatMap((category) => category.subcategories.map((persona) => ({ category: category.key, name: persona.name })));
  for (const name of [argumentPersonas.avoid, argumentPersonas.argue, argumentPersonas.legacy]) {
    if (!params.some((route) => route.category === argumentPersonas.category && route.name === name)) {
      params.push({ category: argumentPersonas.category, name });
    }
  }
  const { category, name } = groupConversationPersona;
  if (!params.some((route) => route.category === category && route.name === name)) params.push({ category, name });
  return params;
}

export default function PersonaScreen() {
  const { category: categoryKey, name } = useLocalSearchParams<{ category: CategoryKey; name: string }>();
  const { isPaid, catalogRevision } = useAccess();
  const [clientReady, setClientReady] = useState(false);
  useEffect(() => { setClientReady(true); }, []);
  const { width } = useResponsiveLayout();
  const category = categories.find((item) => item.key === categoryKey);
  const persona = category?.subcategories.find((item) => item.name === name);

  if (categoryKey === argumentPersonas.category && name === argumentPersonas.legacy) {
    return <Redirect href={personaRoute(categoryKey, argumentPersonas.argue)} />;
  }

  if (!category || !persona) {
    return <Screen><EmptyState title="人物像が見つかりません" description="前の画面へ戻って、人物像を選び直してください。" /></Screen>;
  }

  const items = getPersonaItems(category.key, persona);
  if (!isPaid && !isFreePersona(persona.name)) {
    return <Screen><LockedPreview title={persona.name} source="discover_technique" /></Screen>;
  }

  const compact = width < 700;
  const presentation = getPersonaPresentation(persona.name);

  return (
    <TechniqueCollection
      key={`${category.key}-${persona.name}`}
      compact={compact}
      scrollTestID="persona-technique-scroll"
      listTestID="persona-technique-list"
      intro={<TechniqueCollectionIntro
        compact={compact} testID="persona-page-intro" titleTestID="persona-page-title"
        title={persona.name} subtitle={presentation?.subtitle ?? persona.articleTitle ?? persona.name} count={items.length}
        trailing={presentation ? <Image
          testID="persona-page-intro-photo" source={presentation.image} accessibilityLabel={`${persona.name}を象徴する写真`}
          contentFit="cover" cachePolicy="memory-disk" style={styles.introImage}
        /> : null}
      />}
    >
      <Fragment key={`${clientReady ? 'live' : 'prerender'}-${catalogRevision}`}>
        {clientReady ? items.map((item, index) => <NumberedTechniqueRow
          key={item.id} compact={compact} index={index} title={item.title} accessibilityLabel={`${item.title}を開く`}
          testID={`persona-technique-row-${index + 1}`} titleTestID={`persona-technique-title-${index + 1}`}
          href={{ pathname: '/card/[id]', params: { id: item.id } }}
        />) : null}
      </Fragment>
    </TechniqueCollection>
  );
}

const styles = StyleSheet.create({
  introImage: { width: '29%', maxWidth: 132, aspectRatio: 1.5, flexShrink: 0, borderRadius: radius.sm, backgroundColor: colors.paperDeep },
});
