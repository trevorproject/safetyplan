import { createContext, useContext, useMemo } from 'react';
import { defaultQuestions, localizeQuestions } from '../data/defaultConfig';
import { parseQuestions, parseRegionalTextOverrides, type RegionalQuestions, type RegionalTextOverrides, type TextOverrides } from '../lib/siteConfig';
import { useLanguage } from './language';
import { REGION_CODES, type Region } from './region';
import type { WizardQuestion, WizardStepConfig } from '../types/app';

export interface SiteConfigContextValue {
  /** The wizard questions for the visitor's region: that region's list, else Global's, else the defaults. */
  questions: WizardQuestion[];
  /** Main page texts changed by the admins for the visitor's region (on top of Global's), per language. */
  texts: TextOverrides;
  /** Everything the admins saved, for every region (the admin page edits this). */
  stored: { questions: RegionalQuestions; texts: RegionalTextOverrides };
  /** Lets the admin page show a save everywhere at once; `null` questions means "no list of its own". */
  setQuestions: (region: Region, questions: WizardQuestion[] | null) => void;
  setTexts: (texts: RegionalTextOverrides) => void;
}

/**
 * The last config read from Firestore, so a returning visitor sees the admins'
 * texts and questions straight away instead of a flash of the defaults. It is
 * public site content, not user data.
 */
export const SITE_CONFIG_STORAGE_KEY = 'safety-plan-site-config';

export function loadCachedSiteConfig(): SiteConfigContextValue['stored'] {
  const empty = { questions: {}, texts: {} };
  if (typeof window === 'undefined') return empty;
  try {
    const raw = JSON.parse(window.localStorage.getItem(SITE_CONFIG_STORAGE_KEY) ?? 'null');
    if (!raw || typeof raw !== 'object') return empty;
    const questions: RegionalQuestions = {};
    for (const region of REGION_CODES) {
      const list = parseQuestions(raw.questions?.[region]);
      if (list) questions[region] = list;
    }
    return { questions, texts: parseRegionalTextOverrides(raw.texts) };
  } catch {
    return empty;
  }
}

// Defaults (no provider, e.g. in component tests) are the texts and questions written in the code.
export const SiteConfigContext = createContext<SiteConfigContextValue>({
  questions: defaultQuestions,
  texts: {},
  stored: { questions: {}, texts: {} },
  setQuestions: () => {},
  setTexts: () => {},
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
