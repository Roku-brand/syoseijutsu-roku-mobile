// Reviewed card-level mechanisms; IDs and the legacy export name remain stable.
import review from '../docs/content/content-network-review-20261016.json' with { type: 'json' };
import freeReview from '../docs/content/free-technique-sync-20261202.json' with { type: 'json' };
import conversationReview from '../docs/content/conversation-listening-20261204.json' with { type: 'json' };
export const master336PrimaryTheoryLinks = {
  ...Object.fromEntries(review.techniques.map(t => [t.id, t.primary])),
  'master336-452': ['kb_1151'],
  ...Object.fromEntries(freeReview.cards.map(card => [card.id, card.primary])),
  ...Object.fromEntries(conversationReview.groups.flat().filter(card => card.links).map(card => [card.id, card.links])),
  'technique-workplace-discretion': ['kb_447', 'kb_111'],
  'technique-keep-personal-resources-private': ['kb_447', 'kb_092'],
  'technique-impression-personal-space': ['personal-space'],
};
export const master336TheoryLinks = master336PrimaryTheoryLinks;
