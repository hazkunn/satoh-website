// ============================================================
// Shared product knowledge — lean types
// ============================================================
// Design principle: the AI prompt must stay SMALL even when the
// catalog grows to thousands of products. The AI only ever needs
// enough to (a) identify a CATEGORY and (b) emit a SEARCH_KEYWORDS
// string. It must NEVER receive product slugs or full series lists
// — those are resolved by the backend (/api/ai/search) from the
// keyword. So a ProductCategoryKnowledge carries NO series data.
// ============================================================

export interface ProductAttributeOption {
  /** Human label, e.g. "A型（直形）" */
  label: string;
  /** How to recognize it from a photo (vision) or a description (text) */
  cue: string;
  /** Search keyword that narrows /inventory?search= to this option */
  keyword: string;
}

export interface ProductAttribute {
  /** Attribute name, e.g. "形状", "材質", "仕上げ" */
  name: string;
  /** Whether this can be judged from a photo (false = text-only / not reliably visible) */
  determinableByPhoto: boolean;
  options: ProductAttributeOption[];
}

export interface ProductCategoryKnowledge {
  /** Stable id, e.g. "grease-nipple" */
  id: string;
  /** Japanese catalog name */
  catalogName: string;
  /** English catalog name */
  catalogNameEn: string;
  maker: string;
  /** Short one-line definition */
  definition: string;
  /** Customer alias phrases that should map to this category */
  aliases: string[];
  /** Short visual description */
  visualSignature: string;
  /** Generic keyword matching ALL series of this category */
  genericKeyword: string;
  /** Identifiable attributes the AI can use to narrow the search */
  attributes: ProductAttribute[];
  /** Short note on how to tell it apart from look-alikes */
  disambiguation: string;
  /** Model-code prefixes / catalog cues that, if legible, allow an exact page */
  exactModelCues: string[];
}
