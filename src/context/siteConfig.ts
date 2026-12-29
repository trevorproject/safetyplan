import { createContext, useContext, useMemo } from 'react';
import { defaultQuestions, localizeQuestions } from '../data/defaultConfig';
import {
  parseQuestions,
  parseRegionalTextOverrides,
  parseVideoUrls,
  type RegionalQuestions,
  type RegionalTextOverrides,
  type RegionalVideoUrls,
  type TextOverrides,
} from '../lib/siteConfig';
import { parseVideoUrl, type VideoSource } from '../lib/purposeVideo';
import { useLanguage, type Language } from './language';
import { REGION_CODES, type Region } from './region';
import type { WizardQuestion, WizardStepConfig } from '../types/app';

export interface SiteConfigContextValue {
  /** The wizard questions for the visitor's region: that region's list, else Global's, else the defaults. */
  questions: WizardQuestion[];
  /** Main page texts changed by the admins for the visitor's region (on top of Global's), per language. */
  texts: TextOverrides;
  /** The purpose video link for the visitor's region (else Global's), per language. */
  videoUrls: Partial<Record<Language, string>>;
  /** Everything the admins saved, for every region (the admin page edits this). */
  stored: { questions: RegionalQuestions; texts: RegionalTextOverrides; videos: RegionalVideoUrls };
  /** Lets the admin page show a save everywhere at once; `null` questions means "no list of its own". */
  setQuestions: (region: Region, questions: WizardQuestion[] | null) => void;
  setTexts: (texts: RegionalTextOverrides) => void;
  setVideos: (videos: RegionalVideoUrls) => void;
}

/**
 * The last config read from Firestore, so a returning visitor sees the admins'
 * texts and questions straight away instead of a flash of the defaults. It is
 * public site content, not user data.
 */
export const SITE_CONFIG_STORAGE_KEY = 'safety-plan-site-config';

export function loadCachedSiteConfig(): SiteConfigContextValue['stored'] {
  const empty = { questions: {}, texts: {}, videos: {} };
  if (typeof window === 'undefined') return empty;
  try {
    const raw = JSON.parse(window.localStorage.getItem(SITE_CONFIG_STORAGE_KEY) ?? 'null');
    if (!raw || typeof raw !== 'object') return empty;
    const questions: RegionalQuestions = {};
    for (const region of REGION_CODES) {
      const list = parseQuestions(raw.questions?.[region]);
      if (list) questions[region] = list;
    }
    return { questions, texts: parseRegionalTextOverrides(raw.texts), videos: parseVideoUrls(raw.videos) };
  } catch {
    return empty;
  }
}

// Defaults (no provider, e.g. in component tests) are the texts and questions written in the code.
export const SiteConfigContext = createContext<SiteConfigContextValue>({
  questions: defaultQuestions,
  texts: {},
  videoUrls: {},
  stored: { questions: {}, texts: {}, videos: {} },
  setQuestions: () => {},
  setTexts: () => {},
  setVideos: () => {},
});

export function useSiteConfig() {
  return useContext(SiteConfigContext);
}

/** The wizard questions for the visitor's region, in the active language. */
export function useWizardSteps(): WizardStepConfig[] {
  const { questions } = useSiteConfig();
  const { language } = useLanguage();
  return useMemo(() => localizeQuestions(questions, language), [questions, language]);
}

/** How to play the purpose video for the visitor's region and language, or `null` when there is none to show. */
export function usePurposeVideo(): VideoSource | null {
  const { videoUrls } = useSiteConfig();
  const { language } = useLanguage();
  const url = videoUrls[language];
  return useMemo(() => parseVideoUrl(url), [url]);
}
