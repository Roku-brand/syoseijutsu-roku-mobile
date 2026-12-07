export const argumentPersonas = {
  category: 'interpersonal',
  avoid: '敵を作らない人',
  legacy: '言い争いに負けない人',
  argue: '言い争いで負けない人',
  avoidSubtitle: '無駄な土俵に立たないための処世術',
  argueSubtitle: '口論で“敗北者”にならないための技術',
} as const;

// Include these CMS-only routes in Expo's static export so shared links have
// pages on GitHub Pages before the published catalog is hydrated.
export const argumentTechniqueIds = [
  'technique-show-goodwill-to-the-person',
  'technique-enjoy-a-conversation-quirk',
  'technique-soften-your-face-when-disagreeing',
  'technique-dont-signal-a-rebuttal-too-early',
  'technique-dont-grade-the-other-person',
  'technique-start-with-one-small-request',
  'technique-dont-yield-to-someones-bad-mood',
  'technique-turn-an-attack-with-humor',
] as const;

export const argumentTheoryIds = ['nondecision-power', 'negative-inquiry', 'golden-bridge'] as const;
