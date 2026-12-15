import { collection, deleteDoc, doc, getDocs, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { LANGUAGE_OPTIONS } from '../context/language';
import { PHONE_PATTERN, type ResourceRegion } from '../hooks/useResources';
import { makeUniqueId } from './siteConfig';
import type { Localized } from '../types/app';

/**
 * Creating, editing and deleting the crisis resources (`resources` collection,
 * data model in context.md) from the admin page. Only admins can do this; the
 * Firestore rules reject anyone else.
 */
export const RESOURCES_COLLECTION = 'resources';
export const RESOURCE_REGIONS: ResourceRegion[] = ['US', 'MX', 'GLOBAL'];

const LANGUAGES = LANGUAGE_OPTIONS.map((option) => option.code);

/** A resource as the admin form edits it: every field present, text per language. */
export interface ResourceDraft {
  /** The document id; `null` for a resource that hasn't been saved yet. */
  id: string | null;
  region: ResourceRegion;
  isActive: boolean;
  order: number;
  name: Localized<string>;
  description: Localized<string>;
  url: string;
  phone: string;
  imageUrl: string;
  /** Fields the form doesn't edit (`type`, `hours`, `languages`…), kept as they are when saving. */
  extra: Record<string, unknown>;
}

const MANAGED_FIELDS = new Set(['region', 'isActive', 'order', 'name', 'description', 'url', 'phone', 'imageUrl']);

/** A text stored as one string for every language becomes that string in each language. */
function toLocalized(value: unknown): Localized<string> {
  return Object.fromEntries(
    LANGUAGES.map((language) => {
      if (typeof value === 'string') return [language, value];
      const text = value && typeof value === 'object' ? (value as Record<string, unknown>)[language] : undefined;
      return [language, typeof text === 'string' ? text : ''];
    }),
  ) as Localized<string>;
}

export function emptyDraft(region: ResourceRegion = 'GLOBAL'): ResourceDraft {
  return {
    id: null,
    region,
    isActive: true,
    order: 99,
    name: toLocalized(''),
    description: toLocalized(''),
    url: '',
    phone: '',
    imageUrl: '',
    extra: {},
  };
}

/** Reads any `resources` document, even a broken or inactive one, so admins can see and fix it. */
export function draftFromDoc(id: string, data: Record<string, unknown>): ResourceDraft {
  const extra = Object.fromEntries(Object.entries(data).filter(([key]) => !MANAGED_FIELDS.has(key)));
  return {
    id,
    region: RESOURCE_REGIONS.includes(data.region as ResourceRegion) ? (data.region as ResourceRegion) : 'GLOBAL',
    isActive: data.isActive === true,
    order: typeof data.order === 'number' ? data.order : 99,
    name: toLocalized(data.name),
    description: toLocalized(data.description),
    url: typeof data.url === 'string' ? data.url : '',
    phone: typeof data.phone === 'string' ? data.phone : '',
    imageUrl: typeof data.imageUrl === 'string' ? data.imageUrl : '',
    extra,
  };
}

export type ResourceProblem = 'name' | 'contact' | 'website' | 'phone' | 'image' | 'order';

/**
 * Same rules the resources page uses (toRegionResource in useResources.ts), so
 * a resource saved here is never silently hidden: a name in at least one
 * language, an `https://` website and/or a valid phone, an `https://` image.
 */
export function validateDraft(draft: ResourceDraft): ResourceProblem[] {
  const problems: ResourceProblem[] = [];
  const url = draft.url.trim();
  const phone = draft.phone.trim();
  const imageUrl = draft.imageUrl.trim();
  if (LANGUAGES.every((language) => !draft.name[language].trim())) problems.push('name');
  if (!url && !phone) problems.push('contact');
  if (url && !url.startsWith('https://')) problems.push('website');
  if (phone && !PHONE_PATTERN.test(phone)) problems.push('phone');
  if (imageUrl && !imageUrl.startsWith('https://')) problems.push('image');
  if (!Number.isFinite(draft.order)) problems.push('order');
  return problems;
}

/** Only the languages that have text; `undefined` when there is none. */
function localizedForDb(value: Localized<string>): Partial<Localized<string>> | undefined {
  const entries = LANGUAGES.map((language) => [language, value[language].trim()] as const).filter(([, text]) => text);
  return entries.length > 0 ? Object.fromEntries(entries) : undefined;
}

/** The Firestore document for a draft. Empty optional fields are left out. */
export function draftToDoc(draft: ResourceDraft): Record<string, unknown> {
  const data: Record<string, unknown> = {
    ...draft.extra,
    region: draft.region,
    isActive: draft.isActive,
    order: draft.order,
    name: localizedForDb(draft.name),
    description: localizedForDb(draft.description),
    url: draft.url.trim() || undefined,
    phone: draft.phone.trim() || undefined,
    imageUrl: draft.imageUrl.trim() || undefined,
  };
  return Object.fromEntries(Object.entries(data).filter(([, value]) => value !== undefined));
}

/** The id for a new resource, like the seed script's: `<region>-<name>` (e.g. `mx-safe-space-hotline`). */
export function newResourceId(draft: ResourceDraft, takenIds: Iterable<string>): string {
  const name = draft.name.en.trim() || draft.name.es.trim();
  return makeUniqueId(`${draft.region} ${name}`, takenIds, 'resource');
}

/** Sorted like the resources page: by region (US, MX, Global), then by `order`. */
export function sortDrafts(drafts: ResourceDraft[]): ResourceDraft[] {
  return [...drafts].sort(
    (a, b) => RESOURCE_REGIONS.indexOf(a.region) - RESOURCE_REGIONS.indexOf(b.region) || a.order - b.order,
  );
}

function requireDb() {
  if (!db) throw new Error('Firebase is not configured');
  return db;
}

/** Every resource, active or not (admins only). */
export async function fetchAllResources(): Promise<ResourceDraft[]> {
  const snap = await getDocs(collection(requireDb(), RESOURCES_COLLECTION));
  return sortDrafts(snap.docs.map((d) => draftFromDoc(d.id, d.data())));
}

/** Creates or replaces a resource and returns its id (admins only). Throws if the draft isn't valid. */
export async function saveResource(draft: ResourceDraft, takenIds: Iterable<string>): Promise<string> {
  if (validateDraft(draft).length > 0) throw new Error('The resource is not valid');
  const id = draft.id ?? newResourceId(draft, takenIds);
  await setDoc(doc(requireDb(), RESOURCES_COLLECTION, id), draftToDoc(draft));
  return id;
}

export async function deleteResource(id: string) {
  await deleteDoc(doc(requireDb(), RESOURCES_COLLECTION, id));
}
