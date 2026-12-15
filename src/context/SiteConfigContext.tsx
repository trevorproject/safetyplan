import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { defaultQuestions } from '../data/defaultConfig';
import { fetchSiteConfig, questionsForRegion, textsForRegion, type RegionalTextOverrides } from '../lib/siteConfig';
import { SiteConfigContext, SITE_CONFIG_STORAGE_KEY, loadCachedSiteConfig } from './siteConfig';
import { useRegion, type Region } from './region';
import type { WizardQuestion } from '../types/app';

/**
 * Loads what the admins changed (main page texts and wizard questions, per
 * region) from Firestore once, and shares the version for the visitor's
 * region with every page. Until it arrives, and if Firestore can't be reached,
 * the last cached version or the defaults are used, so the site always works.
 * Must sit inside RegionProvider.
 */
export function SiteConfigProvider({ children }: { children: ReactNode }) {
  const { region } = useRegion();
  const [stored, setStored] = useState(loadCachedSiteConfig);

  useEffect(() => {
    let cancelled = false;
    fetchSiteConfig()
      .then((config) => {
        if (!cancelled) setStored(config);
      })
      .catch((error) => console.warn('Could not load the site configuration; using the saved defaults.', error));
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(SITE_CONFIG_STORAGE_KEY, JSON.stringify(stored));
  }, [stored]);

  const setQuestions = useCallback((target: Region, questions: WizardQuestion[] | null) => {
    setStored((prev) => {
      const next = { ...prev.questions };
      if (questions) next[target] = questions;
      else delete next[target];
      return { ...prev, questions: next };
    });
  }, []);
  const setTexts = useCallback((texts: RegionalTextOverrides) => setStored((prev) => ({ ...prev, texts })), []);

  const questions = useMemo(() => questionsForRegion(stored.questions, region, defaultQuestions), [stored.questions, region]);
  const texts = useMemo(() => textsForRegion(stored.texts, region), [stored.texts, region]);

  return (
    <SiteConfigContext.Provider value={{ questions, texts, stored, setQuestions, setTexts }}>{children}</SiteConfigContext.Provider>
  );
}
