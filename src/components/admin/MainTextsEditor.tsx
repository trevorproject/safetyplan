import { useId, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { LANGUAGE_OPTIONS, type Language } from '../../context/language';
import { REGION_CODES, type Region } from '../../context/region';
import { useSiteConfig } from '../../context/siteConfig';
import { useAdminContent } from '../../data/adminContent';
import { editableWelcomeContent, isEditableWelcomePath } from '../../data/welcomeContent';
import { listTextFields, parseRegionalTextOverrides, saveTextOverrides, type RegionalTextOverrides } from '../../lib/siteConfig';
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

/** The original text of every field, per language. */
const ORIGINALS = Object.fromEntries(
  LANGUAGES.map((language) => [
    language,
    Object.fromEntries(listTextFields(editableWelcomeContent(language)).map(({ path, value }) => [path, value])),
  ]),
) as Record<Language, Record<string, string>>;

/** The fields in reading order, grouped by the part of the page they belong to. */
const SECTIONS = listTextFields(editableWelcomeContent('en')).reduce<{ key: string; paths: string[] }[]>((groups, { path }) => {
  const key = path.split('.')[0];
  const group = groups.find((item) => item.key === key);
  if (group) group.paths.push(path);
  else groups.push({ key, paths: [path] });
  return groups;
}, []);

/** What is typed in every field, for every region and language (only fields the admin touched). */
type Draft = Record<Region, Record<Language, Record<string, string>>>;

/** Only the editable sections are loaded; a change saved earlier to any other text is dropped on the next save. */
function toDraft(texts: RegionalTextOverrides): Draft {
  return Object.fromEntries(
    REGION_CODES.map((region) => [
      region,
      Object.fromEntries(
        LANGUAGES.map((language) => [
          language,
          Object.fromEntries(Object.entries(texts[region]?.[language] ?? {}).filter(([path]) => isEditableWelcomePath(path))),
        ]),
      ),
    ]),
  ) as Draft;
}

/** The text a field shows when this region hasn't changed it: Global's text for a region, the original for Global. */
function inheritedText(draft: Draft, region: Region, language: Language, path: string): string {
  const original = ORIGINALS[language][path];
  if (region === 'global') return original;
  const global = draft.global[language][path]?.trim();
  return global || original;
}

/** Only the texts that differ from what the region would otherwise show, and aren't blank. */
function toOverrides(draft: Draft): RegionalTextOverrides {
  return parseRegionalTextOverrides(
    Object.fromEntries(
      REGION_CODES.map((region) => [
        region,
        Object.fromEntries(
          LANGUAGES.map((language) => [
            language,
            Object.fromEntries(
              Object.entries(draft[region][language])
                .map(([path, text]) => [path, text.trim()] as const)
                .filter(([path, text]) => text !== inheritedText(draft, region, language, path)),
            ),
          ]),
        ),
      ]),
    ),
  );
}

type Status = 'idle' | 'saving' | 'saved' | 'error';

/** Every text of the home page, navbar and footer, for the language and region picked in the tabs. */
export function MainTextsEditor({ scope }: { scope: AdminScope }) {
  const content = useAdminContent();
  const { language, region } = scope;
  const regionName = content.scope.regionNames[region];
  const { stored, setTexts } = useSiteConfig();
  const [draft, setDraft] = useState<Draft>(() => toDraft(stored.texts));
  const [syncedTexts, setSyncedTexts] = useState(stored.texts);
  const [status, setStatus] = useState<Status>('idle');
  const idBase = useId();

  const overrides = useMemo(() => toOverrides(draft), [draft]);
  // Compared with the saved texts of the editable sections only (see toDraft).
  const savedOverrides = useMemo(() => toOverrides(toDraft(stored.texts)), [stored.texts]);
  const dirty = JSON.stringify(overrides) !== JSON.stringify(savedOverrides);

  // The saved texts can arrive from Firestore after this page opened; show them unless the admin is mid-edit.
  if (syncedTexts !== stored.texts) {
    setSyncedTexts(stored.texts);
    if (!dirty) setDraft(toDraft(stored.texts));
  }

  const setValue = (path: string, text: string) => {
    setStatus('idle');
    setDraft((prev) => ({ ...prev, [region]: { ...prev[region], [language]: { ...prev[region][language], [path]: text } } }));
  };

  const reset = (path: string) => {
    setStatus('idle');
    setDraft((prev) => {
      const texts = { ...prev[region][language] };
      delete texts[path];
      return { ...prev, [region]: { ...prev[region], [language]: texts } };
    });
  };

  const fieldLabel = (path: string) => {
    const [section, ...rest] = path.split('.');
    const sectionName = content.texts.sections[section] ?? section;
    if (rest.length === 0) return sectionName;
    const parts = rest.map((part) => (/^\d+$/.test(part) ? String(Number(part) + 1) : (content.texts.fieldNames[part] ?? part)));
    return `${sectionName} · ${parts.join(' · ')}`;
  };

  const save = async () => {
    setStatus('saving');
    try {
      await saveTextOverrides(overrides);
      setTexts(overrides);
      setStatus('saved');
    } catch {
      setStatus('error');
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className={CARD_CLASS}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h2 className={HEADING_CLASS}>{content.texts.heading}</h2>
            <p className={`mt-2 ${BODY_CLASS}`}>{content.texts.body}</p>
          </div>
          <Link to="/" target="_blank" rel="noopener" className={`${SECONDARY_BUTTON_CLASS} shrink-0 text-center`}>
            {content.texts.previewLabel}
          </Link>
        </div>
      </div>

      {SECTIONS.map(({ key, paths }) => (
        <section key={key} aria-labelledby={`${idBase}-${key}`} className={CARD_CLASS}>
          <h3 id={`${idBase}-${key}`} className="text-xl font-medium text-black dark:text-white">
            {content.texts.sections[key] ?? key}
          </h3>
          <div className="mt-6 flex flex-col gap-6">
            {paths.map((path) => {
              const label = fieldLabel(path);
              const inherited = inheritedText(draft, region, language, path);
              const typed = draft[region][language][path];
              const changed = overrides[region]?.[language]?.[path] !== undefined;
              const inputId = `${idBase}-${path}`;
              const hintId = `${inputId}-hint`;
              const isEmphasis = path.endsWith('headingEmphasis');
              const multiline = ORIGINALS.en[path].length > 80;
              const inputProps = {
                id: inputId,
                value: typed ?? inherited,
                placeholder: inherited,
                onChange: (event: { target: { value: string } }) => setValue(path, event.target.value),
                'aria-describedby': isEmphasis ? hintId : undefined,
                className: multiline ? `${INPUT_CLASS} min-h-28` : INPUT_CLASS,
              };
              return (
                <div key={path} className="flex flex-col gap-2">
                  <label htmlFor={inputId} className={LABEL_CLASS}>
                    {label}
                  </label>
                  {isEmphasis && (
                    <p id={hintId} className={HINT_CLASS}>
                      {content.texts.emphasisHint}
                    </p>
                  )}
                  {multiline ? <textarea {...inputProps} /> : <input {...inputProps} />}
                  {changed && (
                    <div className="flex flex-wrap items-center gap-3">
                      <span className={BADGE_CLASS}>{region === 'global' ? content.texts.changedBadge : content.texts.changedForRegion(regionName)}</span>
                      <button type="button" onClick={() => reset(path)} className="text-sm font-medium text-black underline hover:opacity-70 dark:text-white">
                        {region === 'global' ? content.texts.resetLabel : content.texts.useGlobalLabel}
                        <span className="sr-only"> — {label}</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ))}

      <div className={SAVE_BAR_CLASS}>
        <p role="status" className={STATUS_CLASS}>
          {status === 'saving' ? content.saving : status === 'saved' ? content.saved : dirty ? content.texts.unsavedChanges : ''}
        </p>
        <button type="button" onClick={save} disabled={!dirty || status === 'saving'} className={PRIMARY_BUTTON_CLASS}>
          {content.texts.saveLabel}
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
