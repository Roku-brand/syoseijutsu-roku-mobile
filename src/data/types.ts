/** Category IDs are managed in Supabase, so owners may add categories. */
export type CategoryKey = string;

export type TechniqueSource = {
  id: string;
  title: string;
  theories?: string[];
  relatedTheoryIds?: string[];
  relatedTechniqueIds?: string[];
  /** 「主要理論」として先に示す代表的な理論。relatedTheoryIds の部分集合。 */
  primaryTheoryIds?: string[];
  theoryTagIds?: string[];
  subtitle?: string;
  importance?: 1 | 2 | 3;
  explanation?: string;
  essence?: string;
  tags?: string[];
  status?: string;
  displayOrder?: number;
  imagePath?: string | null;
  accessTier?: 'free' | 'complete';
  practicalActions?: TechniquePracticalActions;
};

export type TechniquePracticalActions = {
  todayActions: string[];
  cautions: string[];
};

export type TechniqueCard = TechniqueSource & {
  categoryKey: CategoryKey;
  categoryName: string;
  subcategory: string;
  articleTitle: string;
};

export type TheoryCard = {
  tagId: string;
  /** Public sequence within the major category. The stable route/relation key remains tagId. */
  displayId?: number | null;
  /** Requested number while an item is still a draft. */
  draftDisplayId?: number | null;
  title: string;
  /** 理論を説明する唯一の本文。UIでは「概要」と表示する。 */
  summary: string;
  categoryId: string;
  categoryTitle: string;
  subcategoryId?: string;
  subcategoryTitle?: string;
  /** Independent of the public display number. */
  sortOrder?: number;
  canonicalId?: string;
  legacyIds?: string[];
  mergedFromIds?: string[];
  /** 英語名・邦訳違い・略称など、同じ理論へ到達する検索語。 */
  aliases?: string[];
  /** 編集者が意味的な近さを確認した、次に読む価値の高い理論。 */
  relatedTheoryIds?: string[];
  /** 無料版ではタイトルだけを公開する完全版理論を識別する。 */
  status?: 'published' | 'locked';
  displayOrder?: number | null;
  imagePath?: string | null;
  accessTier?: 'free' | 'complete';
  /** 出典を確認できる理論にだけ保持する補足メタデータ。 */
  provenance?: TheoryProvenance;
  knowledgeType?: KnowledgeType;
  /** 一覧に表示する著者名。格言の本文・出典の公開範囲とは独立した表紙情報。 */
  quotationAuthor?: string;
  quotation?: TheoryQuotation;
  relations?: TheoryRelation[];
};

export type TheoryProvenance = {
  status: 'オリジナル' | '確認済み' | '書誌確認済み' | '一部確認' | '出典不明';
  attribution?: string;
  /** 参照文献の発表・刊行時期。理論の初出年とは限らない。 */
  period?: string;
  works?: string[];
  sources?: { title: string; url: string }[];
  note?: string;
};

export type CatalogCategory = {
  key: CategoryKey;
  name: string;
  subcategories: {
    name: string;
    articleTitle?: string;
    displayOrder?: number;
    items: TechniqueSource[];
  }[];
};

export type KnowledgeType = 'unspecified' | 'theory' | 'principle' | 'phenomenon' | 'model' | 'method' | 'heuristic' | 'thought' | 'aphorism';
export type TheoryQuotation = {
  candidateId?: string; originalText: string; translationText: string; author: string;
  authorDeathYear?: number | null; work: string; locator: string; publicationYear?: number | null;
  // Upper bounds preserve uncertainty in ancient sources without inventing exact dates.
  authorDeathYearUpperBound?: number; publicationYearUpperBound?: number;
  originalLanguage?: string; translationKind: 'original_japanese' | 'independent_translation' | 'classical_transcription' | 'established_translation';
  translationSourceUrl?: string;
  verification: 'pending' | 'verified' | 'rejected'; rightsStatus: 'pending' | 'cleared' | 'blocked';
  rightsBasis: string; sourceUrls: string[]; checkedOn: string; contextNote?: string;
};
export type TheoryRelationType = 'contains' | 'explains' | 'applies' | 'contrasts' | 'complements' | 'related';
export type TheoryRelation = {
  sourceId: string; targetId: string; type: TheoryRelationType;
  reviewStatus: 'draft' | 'confirmed' | 'legacy'; rationale: string; priority: number;
};
