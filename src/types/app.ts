import type { Language } from '../context/language';

/** One value per supported language. */
export type Localized<T> = Record<Language, T>;

/**
 * `list`: the user writes entries in their own words (and may pick suggestions).
 * `text`: one free-text answer.
 */
export type QuestionType = 'list' | 'text';

/**
 * A wizard question as stored in Firestore (`siteConfig/wizard`) and edited on
 * the admin page: every text in every language, so both languages always have
 * the same questions in the same order.
 */
export interface WizardQuestion {
  /** Stable id: the `#<id>` deep link and the key of the answers in the saved plan. Never changes once created. */
  id: string;
  type: QuestionType;
  title: Localized<string>;
  description: Localized<string>;
  /** Placeholder of the answer fields (list) or of the text box (text). */
  placeholder: Localized<string>;
  /** Label of the button that adds one more answer field (list only), e.g. "Add another warning sign". */
  addLabel: Localized<string>;
  /** Heading of this question's section in the completed plan, the PDF and the shared text. */
  planLabel: Localized<string>;
  /** Suggestion chips (list only). `options.en[i]` must mean the same as `options.es[i]`: picked suggestions are translated by position. */
  options: Localized<string[]>;
}

/** A wizard question in one language, as the wizard and the completed plan use it. */
export interface WizardStepConfig {
  id: string;
  type: QuestionType;
  title: string;
  description: string;
  placeholder?: string;
  /** Label of the button that adds one more answer field, e.g. "Add another warning sign". */
  addLabel?: string;
  planLabel: string;
  options?: string[];
}

export interface SafetyPlanData {
  /** What the user wrote in their own words for each list question, keyed by question id, one entry per field. */
  answers: Record<string, string[]>;
  /** The suggestions the user picked for each list question, keyed by question id. */
  selected: Record<string, string[]>;
  /** The answer to each free-text question, keyed by question id. */
  texts: Record<string, string>;
}
