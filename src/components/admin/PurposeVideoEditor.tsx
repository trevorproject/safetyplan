import { useId, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { LANGUAGE_OPTIONS, type Language } from '../../context/language';
import { REGION_CODES, type Region } from '../../context/region';
import { useSiteConfig } from '../../context/siteConfig';
import { useAdminContent } from '../../data/adminContent';
import { welcomeContentByLanguage } from '../../data/welcomeContent';
import { parseVideoUrl } from '../../lib/purposeVideo';
import { saveVideoUrls, type RegionalVideoUrls } from '../../lib/siteConfig';
import { PurposeVideo } from '../welcome/PurposeVideo';
import {
  BADGE_CLASS,
  BODY_CLASS,
  CARD_CLASS,
  ERROR_CLASS,
  HEADING_CLASS,
  HINT_CLASS,
  INPUT_CLASS,
  LABEL_CLASS,
  PRIMARY_BUTTON_CLASS,
  SAVE_BAR_CLASS,
  SECONDARY_BUTTON_CLASS,
  STATUS_CLASS,
} from './adminStyles';
import type { AdminScope } from './scope';

const LANGUAGES = LANGUAGE_OPTIONS.map((option) => option.code);

/** What is typed for every region and language ('' = no link of its own). */
type Draft = Record<Region, Record<Language, string>>;

function toDraft(urls: RegionalVideoUrls): Draft {
  return Object.fromEntries(
    REGION_CODES.map((region) => [region, Object.fromEntries(LANGUAGES.map((language) => [language, urls[region]?.[language] ?? '']))]),
  ) as Draft;
}

/** Only the links that were typed, trimmed (the save checks they can be played). */
function toUrls(draft: Draft): RegionalVideoUrls {
  const result: RegionalVideoUrls = {};
  for (const region of REGION_CODES) {
    for (const language of LANGUAGES) {
      const url = draft[region][language].trim();
      if (url) result[region] = { ...result[region], [language]: url };
    }
  }
  return result;
}

type Status = 'idle' | 'saving' | 'saved' | 'error';

/**
 * The home page's purpose video (MPI-250), for the language and region picked
 * in the tabs: one link per language, a region without its own link uses
 * Global's. Links that can't be played are flagged and can't be saved.
 */
export function PurposeVideoEditor({ scope }: { scope: AdminScope }) {
  const content = useAdminContent();
  const text = content.video;
  const { language, region } = scope;
  const regionName = content.scope.regionNames[region];
  const { stored, setVideos } = useSiteConfig();
  const [draft, setDraft] = useState<Draft>(() => toDraft(stored.videos));
  const [syncedVideos, setSyncedVideos] = useState(stored.videos);
  const [status, setStatus] = useState<Status>('idle');
  const inputId = useId();
  const hintId = `${inputId}-hint`;

  const urls = useMemo(() => toUrls(draft), [draft]);
  const dirty = JSON.stringify(urls) !== JSON.stringify(toUrls(toDraft(stored.videos)));
  const problems = REGION_CODES.flatMap((r) => LANGUAGES.filter((l) => draft[r][l].trim() && !parseVideoUrl(draft[r][l])).map((l) => ({ region: r, language: l })));

  // The saved links can arrive from Firestore after this page opened; show them unless the admin is mid-edit.
  if (syncedVideos !== stored.videos) {
    setSyncedVideos(stored.videos);
    if (!dirty) setDraft(toDraft(stored.videos));
  }

  const setValue = (value: string) => {
    setStatus('idle');
    setDraft((prev) => ({ ...prev, [region]: { ...prev[region], [language]: value } }));
  };

  const save = async () => {
    setStatus('saving');
    try {
      await saveVideoUrls(urls);
      setVideos(urls);
      setStatus('saved');
    } catch {
      setStatus('error');
    }
  };

  const typed = draft[region][language];
  const globalUrl = draft.global[language].trim();
  const inheritsGlobal = region !== 'global' && !typed.trim() && Boolean(globalUrl);
  const effectiveUrl = typed.trim() || (region !== 'global' ? globalUrl : '');
  const video = parseVideoUrl(effectiveUrl);
  const invalid = Boolean(effectiveUrl) && !video;
  const hint = invalid ? text.notPlayable : !effectiveUrl ? text.none : inheritsGlobal ? text.usesGlobal : text.playable;

  return (
    <div className="flex flex-col gap-6">
      <div className={CARD_CLASS}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h2 className={HEADING_CLASS}>{text.heading}</h2>
            <p className={`mt-2 ${BODY_CLASS}`}>{text.body}</p>
          </div>
          <Link to="/" target="_blank" rel="noopener" className={`${SECONDARY_BUTTON_CLASS} shrink-0 text-center`}>
            {text.previewLabel}
          </Link>
        </div>
      </div>

      <section className={CARD_CLASS} aria-label={text.heading}>
        <label htmlFor={inputId} className={LABEL_CLASS}>
          {text.urlLabel}
        </label>
        <input
          id={inputId}
          type="url"
          inputMode="url"
          value={typed}
          placeholder={region !== 'global' && globalUrl ? globalUrl : 'https://'}
          onChange={(event) => setValue(event.target.value)}
          aria-describedby={hintId}
          aria-invalid={invalid || undefined}
          className={INPUT_CLASS}
        />
        <p id={hintId} className={invalid ? `mt-3 ${ERROR_CLASS}` : HINT_CLASS}>
          {hint}
        </p>
        {typed.trim() && (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            {region !== 'global' && <span className={BADGE_CLASS}>{text.changedForRegion(regionName)}</span>}
            <button type="button" onClick={() => setValue('')} className="text-sm font-medium text-black underline hover:opacity-70 dark:text-white">
              {region === 'global' ? text.removeLabel : text.useGlobalLabel}
            </button>
          </div>
        )}

        {video && (
          <div className="mt-6">
            <h3 className="text-xl font-medium text-black dark:text-white">{text.previewHeading}</h3>
            <PurposeVideo key={video.src} video={video} title={welcomeContentByLanguage[language].purposeVideoLabel} className="mt-4" />
          </div>
        )}
      </section>

      {problems.length > 0 && (
        <div className={ERROR_CLASS}>
          <p className="font-medium">{text.problemsHeading}</p>
          <ul className="mt-2 list-disc pl-5">
            {problems.map((problem) => (
              <li key={`${problem.region}-${problem.language}`}>
                {text.problemAt(content.languageNames[problem.language], content.scope.regionNames[problem.region])}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className={SAVE_BAR_CLASS}>
        <p role="status" className={STATUS_CLASS}>
          {status === 'saving' ? content.saving : status === 'saved' ? content.saved : dirty ? text.unsavedChanges : ''}
        </p>
        <button type="button" onClick={save} disabled={!dirty || problems.length > 0 || status === 'saving'} className={PRIMARY_BUTTON_CLASS}>
          {text.saveLabel}
        </button>
      </div>
      {status === 'error' && (
        <p role="alert" className={ERROR_CLASS}>
          {content.saveError}
        </p>
      )}
    </div>
  );
}
