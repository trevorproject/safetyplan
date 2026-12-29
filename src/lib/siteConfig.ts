import { deleteDoc, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { LANGUAGE_OPTIONS, type Language } from '../context/language';
import { REGION_CODES, type Region } from '../context/region';
import { parseVideoUrl } from './purposeVideo';
import type { QuestionType, WizardQuestion } from '../types/app';

/**
 * Content the admins edit from the admin page, kept in the Firestore collection
 * `siteConfig` (anyone can read it, only admins can write it; see firestore.rules).
 * Everything can differ per region; a region only stores what is different
 * from Global, and Global only stores what is different from the code:
 *
 * - `siteConfig/content`: `{ texts: { global: { en: { <path>: text }, es: {...} }, us: {...}, mx: {...} } }`,
 *   the main page texts the admins changed. A visitor in Mexico sees the
 *   Mexico text, else the Global text, else the text written in
 *   src/data/welcomeContent.ts. (The first version stored `{ texts: { en, es } }`;
 *   that is read as the Global texts.)
 * - `siteConfig/wizard` (Global), `siteConfig/wizard-us`, `siteConfig/wizard-mx`:
 *   `{ questions: WizardQuestion[] }`, a whole list of wizard questions. A
 *   region without its own list uses the Global one, and Global without one
 *   uses `defaultQuestions` (src/data/defaultConfig.ts).
 * - `siteConfig/video`: `{ urls: { global: { en: link, es: link }, us: {...}, mx: {...} } }`,
 *   the home page's purpose video (MPI-250). A visitor in Mexico sees the
 *   Mexico link for their language, else the Global one; with neither, the
 *   home page shows no video.
 */
export const SITE_CONFIG_COLLECTION = 'siteConfig';
export const CONTENT_DOC_ID = 'content';
export const VIDEO_DOC_ID = 'video';
export const WIZARD_DOC_IDS: Record<Region, string> = { global: 'wizard', us: 'wizard-us', mx: 'wizard-mx' };

/** Changed texts per language, keyed by the text's path in the content object (e.g. `heroContent.cta.label`). */
export type TextOverrides = Partial<Record<Language, Record<string, string>>>;

/** Changed texts per region, then per language. */
export type RegionalTextOverrides = Partial<Record<Region, TextOverrides>>;

/** Saved question lists per region; a region that is missing uses Global's (and Global, the defaults). */
export type RegionalQuestions = Partial<Record<Region, WizardQuestion[]>>;

/** Purpose video links per region, then per language; a missing one uses Global's. */
export type RegionalVideoUrls = Partial<Record<Region, Partial<Record<Language, string>>>>;

const LANGUAGES = LANGUAGE_OPTIONS.map((option) => option.code);

/** Keys whose values are routes, URLs or codes, not text: they are never editable and never overridden. */
const NON_TEXT_KEYS = new Set(['to', 'code', 'url', 'id']);

export interface TextField {
  /** Dotted path in the content object, e.g. `featureContent.items.0.heading`. */
  path: string;
  value: string;
}

/** Every editable text in a content object (strings only; routes and codes are skipped), in reading order. */
export function listTextFields(content: unknown, prefix = ''): TextField[] {
  if (typeof content === 'string') return prefix ? [{ path: prefix, value: content }] : [];
  if (!content || typeof content !== 'object') return [];
  return Object.entries(content).flatMap(([key, value]) => {
    if (NON_TEXT_KEYS.has(key)) return [];
    return listTextFields(value, prefix ? `${prefix}.${key}` : key);
  });
}

/** A copy of `content` with the changed texts put in. Blank changes are ignored, so a text can never disappear. */
export function applyTextOverrides<T>(content: T, overrides: Record<string, string> | undefined, prefix = ''): T {
  if (!overrides || Object.keys(overrides).length === 0) return content;
  if (typeof content === 'string') {
    const override = overrides[prefix];
    return (typeof override === 'string' && override.trim() ? override : content) as T;
  }
  if (Array.isArray(content)) {
    return content.map((item, index) => applyTextOverrides(item, overrides, prefix ? `${prefix}.${index}` : String(index))) as T;
  }
  if (content && typeof content === 'object') {
    return Object.fromEntries(
      Object.entries(content).map(([key, value]) => [
        key,
        NON_TEXT_KEYS.has(key) ? value : applyTextOverrides(value, overrides, prefix ? `${prefix}.${key}` : key),
      ]),
    ) as T;
  }
  return content;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/** Reads `texts` from `siteConfig/content`, keeping only non-blank strings in known languages. */
export function parseTextOverrides(value: unknown): TextOverrides {
  const result: TextOverrides = {};
  if (!isRecord(value)) return result;
  for (const language of LANGUAGES) {
    const texts = value[language];
    if (!isRecord(texts)) continue;
    const clean = Object.fromEntries(
      Object.entries(texts).filter((entry): entry is [string, string] => typeof entry[1] === 'string' && entry[1].trim() !== ''),
    );
    if (Object.keys(clean).length > 0) result[language] = clean;
  }
  return result;
}

/**
 * Reads `texts` from `siteConfig/content`. The first version of the admin page
 * saved `{ en, es }` with no regions: that becomes the Global texts.
 */
export function parseRegionalTextOverrides(value: unknown): RegionalTextOverrides {
  if (!isRecord(value)) return {};
  if (LANGUAGES.some((language) => language in value)) {
    const legacy = parseTextOverrides(value);
    return Object.keys(legacy).length > 0 ? { global: legacy } : {};
  }
  const result: RegionalTextOverrides = {};
  for (const region of REGION_CODES) {
    const texts = parseTextOverrides(value[region]);
    if (Object.keys(texts).length > 0) result[region] = texts;
  }
  return result;
}

/** The texts a visitor in `region` sees: that region's changes on top of Global's. */
export function textsForRegion(texts: RegionalTextOverrides, region: Region): TextOverrides {
  if (region === 'global') return texts.global ?? {};
  const result: TextOverrides = {};
  for (const language of LANGUAGES) {
    const merged = { ...texts.global?.[language], ...texts[region]?.[language] };
    if (Object.keys(merged).length > 0) result[language] = merged;
  }
  return result;
}

/** The questions a visitor in `region` is asked: that region's list, else Global's, else `fallback`. */
export function questionsForRegion(questions: RegionalQuestions, region: Region, fallback: WizardQuestion[]): WizardQuestion[] {
  return questions[region] ?? questions.global ?? fallback;
}

/**
 * Reads `urls` from `siteConfig/video`, keeping only links a player can play
 * (see parseVideoUrl), trimmed, in known regions and languages.
 */
export function parseVideoUrls(value: unknown): RegionalVideoUrls {
  const result: RegionalVideoUrls = {};
  if (!isRecord(value)) return result;
  for (const region of REGION_CODES) {
    const urls = value[region];
    if (!isRecord(urls)) continue;
    const clean: Partial<Record<Language, string>> = {};
    for (const language of LANGUAGES) {
      const url = urls[language];
      if (typeof url === 'string' && parseVideoUrl(url)) clean[language] = url.trim();
    }
    if (Object.keys(clean).length > 0) result[region] = clean;
  }
  return result;
}

/** The video link a visitor in `region` gets for each language: that region's, else Global's. */
export function videoUrlsForRegion(urls: RegionalVideoUrls, region: Region): Partial<Record<Language, string>> {
  return { ...urls.global, ...urls[region] };
}

function readLocalizedText(value: unknown): Record<Language, string> {
  const source = isRecord(value) ? value : {};
  return Object.fromEntries(LANGUAGES.map((language) => [language, typeof source[language] === 'string' ? source[language] : ''])) as Record<Language, string>;
}

function readLocalizedList(value: unknown): Record<Language, string[]> {
  const source = isRecord(value) ? value : {};
  return Object.fromEntries(
    LANGUAGES.map((language) => {
      const list = source[language];
      return [language, Array.isArray(list) ? list.filter((item): item is string => typeof item === 'string') : []];
    }),
  ) as Record<Language, string[]>;
}

/**
 * Reads `questions` from `siteConfig/wizard`. Returns `null` (use the default
 * questions) unless it is a non-empty list of valid questions, so a broken
 * document can never leave the wizard without questions.
 */
export function parseQuestions(value: unknown): WizardQuestion[] | null {
  if (!Array.isArray(value) || value.length === 0) return null;
  const questions: WizardQuestion[] = value.map((item) => {
    const source = isRecord(item) ? item : {};
    const type: QuestionType = source.type === 'text' ? 'text' : 'list';
    return {
      id: typeof source.id === 'string' ? source.id : '',
      type,
      title: readLocalizedText(source.title),
      description: readLocalizedText(source.description),
      placeholder: readLocalizedText(source.placeholder),
      addLabel: readLocalizedText(source.addLabel),
      planLabel: readLocalizedText(source.planLabel),
      options: type === 'list' ? readLocalizedList(source.options) : readLocalizedList(undefined),
    };
  });
  return validateQuestions(questions).length === 0 ? questions : null;
}

export type QuestionProblemCode = 'none' | 'missingId' | 'duplicateId' | 'missingTitle' | 'optionCount' | 'blankOption';

export interface QuestionProblem {
  /** Position of the question in the list, or -1 for a problem with the list as a whole. */
  index: number;
  code: QuestionProblemCode;
  language?: Language;
}

/**
 * What would stop a list of questions from working: no questions, an id
 * missing or used twice, a title missing in a language, or suggestion lists
 * that don't line up between languages (picked suggestions are translated by
 * their position, so each language needs the same number of them).
 */
export function validateQuestions(questions: WizardQuestion[]): QuestionProblem[] {
  const problems: QuestionProblem[] = [];
  if (questions.length === 0) problems.push({ index: -1, code: 'none' });
  const seen = new Set<string>();
  questions.forEach((question, index) => {
    if (!question.id.trim()) problems.push({ index, code: 'missingId' });
    else if (seen.has(question.id)) problems.push({ index, code: 'duplicateId' });
    seen.add(question.id);

    for (const language of LANGUAGES) {
      if (!question.title[language]?.trim()) problems.push({ index, code: 'missingTitle', language });
    }

    if (question.type === 'list') {
      const counts = LANGUAGES.map((language) => question.options[language].length);
      if (new Set(counts).size > 1) problems.push({ index, code: 'optionCount' });
      for (const language of LANGUAGES) {
        if (question.options[language].some((option) => !option.trim())) problems.push({ index, code: 'blankOption', language });
      }
    }
  });
  return problems;
}

function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/** A url-safe id from a title that no other question uses yet (`my-question`, `my-question-2`…). */
export function makeUniqueId(text: string, taken: Iterable<string>, fallback = 'question'): string {
  const used = new Set(taken);
  const base = slugify(text) || fallback;
  let id = base;
  for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
  return id;
}

export function emptyQuestion(type: QuestionType, id: string): WizardQuestion {
  const blank = () => Object.fromEntries(LANGUAGES.map((language) => [language, ''])) as Record<Language, string>;
  return {
    id,
    type,
    title: blank(),
    description: blank(),
    placeholder: blank(),
    addLabel: blank(),
    planLabel: blank(),
    options: Object.fromEntries(LANGUAGES.map((language) => [language, []])) as unknown as Record<Language, string[]>,
  };
}

/** Trims every text, drops blank suggestions and the parts a question type doesn't use, before saving. */
export function cleanQuestion(question: WizardQuestion): WizardQuestion {
  const trimText = (value: Record<Language, string>) =>
    Object.fromEntries(LANGUAGES.map((language) => [language, (value[language] ?? '').trim()])) as Record<Language, string>;
  const isList = question.type === 'list';
  return {
    id: question.id.trim(),
    type: question.type,
    title: trimText(question.title),
    description: trimText(question.description),
    placeholder: trimText(question.placeholder),
    addLabel: isList ? trimText(question.addLabel) : trimText({ en: '', es: '' }),
    planLabel: trimText(question.planLabel),
    options: Object.fromEntries(
      LANGUAGES.map((language) => [language, isList ? question.options[language].map((option) => option.trim()).filter(Boolean) : []]),
    ) as unknown as Record<Language, string[]>,
  };
}

function requireDb() {
  if (!db) throw new Error('Firebase is not configured');
  return db;
}

export interface StoredSiteConfig {
  /** Saved question lists; unusable ones are left out, so the region falls back to Global or the defaults. */
  questions: RegionalQuestions;
  texts: RegionalTextOverrides;
  videos: RegionalVideoUrls;
}

/** Reads every `siteConfig` document. Throws when Firestore can't be reached. */
export async function fetchSiteConfig(): Promise<StoredSiteConfig> {
  const firestore = requireDb();
  // The video is read on its own: if it can't be (e.g. rules not deployed yet), the texts and questions still load.
  const video = getDoc(doc(firestore, SITE_CONFIG_COLLECTION, VIDEO_DOC_ID)).catch((error) => {
    console.warn('Could not load the purpose video.', error);
    return null;
  });
  const [content, ...wizards] = await Promise.all([
    getDoc(doc(firestore, SITE_CONFIG_COLLECTION, CONTENT_DOC_ID)),
    ...REGION_CODES.map((region) => getDoc(doc(firestore, SITE_CONFIG_COLLECTION, WIZARD_DOC_IDS[region]))),
  ]);
  const videoSnap = await video;
  const questions: RegionalQuestions = {};
  REGION_CODES.forEach((region, index) => {
    const snap = wizards[index];
    const list = snap.exists() ? parseQuestions(snap.data()?.questions) : null;
    if (list) questions[region] = list;
  });
  return {
    texts: content.exists() ? parseRegionalTextOverrides(content.data()?.texts) : {},
    questions,
    videos: videoSnap?.exists() ? parseVideoUrls(videoSnap.data()?.urls) : {},
  };
}

/**
 * Replaces the purpose video links of every region (admins only). Throws if a
 * link can't be played, so the home page never gets one it would have to hide.
 */
export async function saveVideoUrls(urls: RegionalVideoUrls) {
  const clean = parseVideoUrls(urls);
  for (const region of REGION_CODES) {
    for (const language of LANGUAGES) {
      if (urls[region]?.[language]?.trim() && clean[region]?.[language] === undefined) throw new Error('A video link cannot be played');
    }
  }
  await setDoc(doc(requireDb(), SITE_CONFIG_COLLECTION, VIDEO_DOC_ID), { urls: clean, updatedAt: serverTimestamp() });
}

/** Replaces the main page texts the admins changed, for every region (admins only). */
export async function saveTextOverrides(texts: RegionalTextOverrides) {
  await setDoc(doc(requireDb(), SITE_CONFIG_COLLECTION, CONTENT_DOC_ID), {
    texts: parseRegionalTextOverrides(texts),
    updatedAt: serverTimestamp(),
  });
}

/** Replaces a region's whole list of wizard questions (admins only). Throws if the list isn't valid. */
export async function saveQuestions(questions: WizardQuestion[], region: Region = 'global') {
  const clean = questions.map(cleanQuestion);
  if (validateQuestions(clean).length > 0) throw new Error('The questions are not valid');
  await setDoc(doc(requireDb(), SITE_CONFIG_COLLECTION, WIZARD_DOC_IDS[region]), { questions: clean, updatedAt: serverTimestamp() });
}

/**
 * Deletes a region's saved questions (admins only): a region goes back to the
 * Global questions, and Global goes back to the default ones.
 */
export async function resetQuestions(region: Region = 'global') {
  await deleteDoc(doc(requireDb(), SITE_CONFIG_COLLECTION, WIZARD_DOC_IDS[region]));
}
