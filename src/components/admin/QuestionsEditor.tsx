import { useId, useMemo, useRef, useState } from 'react';
import { LANGUAGE_OPTIONS, type Language } from '../../context/language';
import { REGION_CODES, type Region } from '../../context/region';
import { useSiteConfig } from '../../context/siteConfig';
import { useAdminContent } from '../../data/adminContent';
import { defaultQuestions } from '../../data/defaultConfig';
import {
  cleanQuestion,
  emptyQuestion,
  makeUniqueId,
  resetQuestions,
  saveQuestions,
  validateQuestions,
  type QuestionProblem,
  type RegionalQuestions,
} from '../../lib/siteConfig';
import type { QuestionType, WizardQuestion } from '../../types/app';
import {
  BODY_CLASS,
  CARD_CLASS,
  DANGER_BUTTON_CLASS,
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

/** A question being edited; new ones get their real id (from the English title) when saved. */
interface DraftQuestion {
  key: string;
  isNew: boolean;
  question: WizardQuestion;
}

/** Global always has a list; a region has its own list or `null` (it uses Global's). */
type Drafts = Record<Region, DraftQuestion[] | null>;

let nextKey = 0;
const toDraftList = (questions: WizardQuestion[]): DraftQuestion[] =>
  questions.map((question) => ({ key: `q${nextKey++}`, isNew: false, question }));

function toDrafts(stored: RegionalQuestions): Drafts {
  return Object.fromEntries(
    REGION_CODES.map((region) => {
      const list = stored[region] ?? (region === 'global' ? defaultQuestions : null);
      return [region, list && toDraftList(list)];
    }),
  ) as Drafts;
}

/** The list as it would be saved: real ids for new questions, trimmed texts, no blank suggestions. */
function finalize(drafts: DraftQuestion[]): WizardQuestion[] {
  const taken = new Set(drafts.filter((draft) => !draft.isNew).map((draft) => draft.question.id));
  return drafts.map(({ isNew, question }) => {
    if (!isNew) return cleanQuestion(question);
    const id = makeUniqueId(question.title.en || question.title.es, taken);
    taken.add(id);
    return cleanQuestion({ ...question, id });
  });
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const CLEAN_DEFAULTS = defaultQuestions.map(cleanQuestion);

/**
 * What saving would do for a region: save a list, delete the saved one, or
 * nothing. Global goes back to "no document" when it equals the defaults, and
 * a region when it stops having its own list.
 */
function plannedChange(region: Region, list: WizardQuestion[] | null, stored: RegionalQuestions): 'save' | 'delete' | null {
  const saved = stored[region];
  if (region === 'global' && list && same(list, CLEAN_DEFAULTS)) return saved ? 'delete' : null;
  if (!list) return saved ? 'delete' : null;
  return saved && same(list, saved.map(cleanQuestion)) ? null : 'save';
}

type Status = 'idle' | 'saving' | 'saved' | 'error';

interface QuestionCardProps {
  draft: DraftQuestion;
  language: Language;
  position: number;
  total: number;
  problems: QuestionProblem[];
  onChange: (question: WizardQuestion) => void;
  onMove: (offset: -1 | 1) => void;
  onDelete: () => void;
}

function QuestionCard({ draft, language, position, total, problems, onChange, onMove, onDelete }: QuestionCardProps) {
  const content = useAdminContent();
  const text = content.questions;
  const { question } = draft;
  const languageName = content.languageNames[language];
  const idBase = useId();
  const headingId = `${idBase}-heading`;

  const set = (patch: Partial<WizardQuestion>) => onChange({ ...question, ...patch });
  /** One text of the question, in the language picked in the tabs. */
  const field = (key: 'title' | 'description' | 'placeholder' | 'addLabel' | 'planLabel', label: string, options: { multiline?: boolean; hint?: string } = {}) => {
    const id = `${idBase}-${key}`;
    const props = {
      id,
      value: question[key][language],
      onChange: (event: { target: { value: string } }) => set({ [key]: { ...question[key], [language]: event.target.value } }),
      placeholder: key === 'planLabel' ? question.title[language] : undefined,
      'aria-describedby': options.hint ? `${id}-hint` : undefined,
      className: options.multiline ? `${INPUT_CLASS} min-h-24` : INPUT_CLASS,
    };
    return (
      <div className="min-w-0">
        <label htmlFor={id} className={LABEL_CLASS}>
          {label} ({languageName})
        </label>
        {options.hint && (
          <p id={`${id}-hint`} className={HINT_CLASS}>
            {options.hint}
          </p>
        )}
        {options.multiline ? <textarea {...props} /> : <input {...props} />}
      </div>
    );
  };

  const optionsId = `${idBase}-options`;
  const optionCounts = LANGUAGES.map((code) => `${content.languageNames[code]} ${question.options[code].filter((option) => option.trim()).length}`).join(' · ');
  const problemCodes = Array.from(new Set(problems.map((problem) => problem.code)));
  const problemLanguages = (code: string) =>
    problems
      .filter((problem) => problem.code === code && problem.language)
      .map((problem) => content.languageNames[problem.language!])
      .join(', ');

  return (
    <section aria-labelledby={headingId} className={`${CARD_CLASS} flex flex-col gap-6`}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h3 id={headingId} className="break-words text-xl font-medium text-black dark:text-white">
            {text.questionHeading(position, question.title[language] || question.title.en || question.title.es)}
          </h3>
          <p className={HINT_CLASS}>{draft.isNew ? text.newIdHint : text.idLabel(question.id)}</p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <button type="button" onClick={() => onMove(-1)} disabled={position === 1} aria-label={text.moveUpLabel(position)} className={SECONDARY_BUTTON_CLASS}>
            <span aria-hidden="true">↑</span>
          </button>
          <button type="button" onClick={() => onMove(1)} disabled={position === total} aria-label={text.moveDownLabel(position)} className={SECONDARY_BUTTON_CLASS}>
            <span aria-hidden="true">↓</span>
          </button>
          <button type="button" onClick={onDelete} aria-label={text.deleteLabel(position)} className={DANGER_BUTTON_CLASS}>
            {content.resources.deleteButton}
          </button>
        </div>
      </div>

      <div className="max-w-md">
        <label htmlFor={`${idBase}-type`} className={LABEL_CLASS}>
          {text.typeLabel}
        </label>
        <select id={`${idBase}-type`} value={question.type} onChange={(event) => set({ type: event.target.value as QuestionType })} className={INPUT_CLASS}>
          {(['list', 'text'] as const).map((type) => (
            <option key={type} value={type}>
              {text.types[type]}
            </option>
          ))}
        </select>
      </div>

      {field('title', text.titleLabel)}
      {field('description', text.descriptionLabel, { multiline: true })}
      {field('placeholder', text.placeholderLabel)}
      {question.type === 'list' && field('addLabel', text.addAnswerLabel)}
      {field('planLabel', text.planLabelLabel, { hint: text.planLabelHint })}
      {question.type === 'list' && (
        <div className="min-w-0">
          <label htmlFor={optionsId} className={LABEL_CLASS}>
            {text.optionsLabel} ({languageName})
          </label>
          <p id={`${optionsId}-hint`} className={HINT_CLASS}>
            {text.optionsHint} {text.optionCounts(optionCounts)}
          </p>
          <textarea
            id={optionsId}
            aria-describedby={`${optionsId}-hint`}
            value={question.options[language].join('\n')}
            onChange={(event) => set({ options: { ...question.options, [language]: event.target.value.split('\n') } })}
            className={`${INPUT_CLASS} min-h-32`}
          />
        </div>
      )}

      {problemCodes.length > 0 && (
        <ul className={`${ERROR_CLASS} list-disc pl-8`}>
          {problemCodes.map((code) => (
            <li key={code}>
              {text.problems[code]} {problemLanguages(code)}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * Add, edit, reorder and delete the wizard questions. Global's list is the
 * base; a region uses it until the admin customizes that region's list. The
 * texts shown are in the language picked in the tabs. Edits in every tab are
 * kept until one save publishes them all.
 */
export function QuestionsEditor({ scope }: { scope: AdminScope }) {
  const content = useAdminContent();
  const text = content.questions;
  const { language, region } = scope;
  const regionName = content.scope.regionNames[region];
  const { stored, setQuestions } = useSiteConfig();
  const [drafts, setDrafts] = useState<Drafts>(() => toDrafts(stored.questions));
  const [syncedQuestions, setSyncedQuestions] = useState(stored.questions);
  const [showProblems, setShowProblems] = useState(false);
  const [status, setStatus] = useState<Status>('idle');
  const listRef = useRef<HTMLDivElement>(null);

  const finalized = useMemo(
    () => Object.fromEntries(REGION_CODES.map((code) => [code, drafts[code] && finalize(drafts[code])])) as Record<Region, WizardQuestion[] | null>,
    [drafts],
  );
  const problems = useMemo(
    () => Object.fromEntries(REGION_CODES.map((code) => [code, finalized[code] ? validateQuestions(finalized[code]) : []])) as Record<Region, QuestionProblem[]>,
    [finalized],
  );
  const changes = REGION_CODES.map((code) => ({ region: code, change: plannedChange(code, finalized[code], stored.questions) })).filter(
    (item) => item.change !== null,
  );
  const dirty = changes.length > 0 || REGION_CODES.some((code) => drafts[code]?.some((draft) => draft.isNew));
  const regionsWithProblems = REGION_CODES.filter((code) => problems[code].length > 0);

  // The saved questions can arrive from Firestore after this page opened; show them unless the admin is mid-edit.
  if (syncedQuestions !== stored.questions) {
    setSyncedQuestions(stored.questions);
    if (!dirty) setDrafts(toDrafts(stored.questions));
  }

  const current = drafts[region];

  const editCurrent = (update: (prev: DraftQuestion[]) => DraftQuestion[]) => {
    setStatus('idle');
    setDrafts((prev) => ({ ...prev, [region]: update(prev[region] ?? []) }));
  };

  const change = (key: string, question: WizardQuestion) => editCurrent((prev) => prev.map((draft) => (draft.key === key ? { ...draft, question } : draft)));

  const move = (index: number, offset: -1 | 1) =>
    editCurrent((prev) => {
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(index + offset, 0, item);
      return next;
    });

  const remove = (draft: DraftQuestion, position: number) => {
    const title = draft.question.title[language] || draft.question.title.en || text.questionHeading(position, '');
    if (!window.confirm(text.deleteConfirm(title))) return;
    editCurrent((prev) => prev.filter((item) => item.key !== draft.key));
  };

  const add = (type: QuestionType) => {
    editCurrent((prev) => [...prev, { key: `q${nextKey++}`, isNew: true, question: emptyQuestion(type, '') }]);
    // Move to the new, empty question so its title can be typed straight away.
    window.setTimeout(() => {
      listRef.current?.querySelector<HTMLElement>('section:last-of-type input')?.focus();
    });
  };

  /** A region starts its own list from a copy of Global's (including unsaved Global edits). */
  const customize = () => {
    setStatus('idle');
    setDrafts((prev) => ({ ...prev, [region]: toDraftList(finalize(prev.global ?? [])) }));
  };

  const useGlobal = () => {
    if (!window.confirm(text.useGlobalConfirm(regionName))) return;
    setStatus('idle');
    setDrafts((prev) => ({ ...prev, [region]: null }));
  };

  const restoreDefaults = () => {
    if (!window.confirm(text.resetConfirm)) return;
    setStatus('idle');
    setDrafts((prev) => ({ ...prev, global: toDraftList(defaultQuestions) }));
  };

  const save = async () => {
    setShowProblems(true);
    if (regionsWithProblems.length > 0) return;
    setStatus('saving');
    try {
      for (const { region: target, change: planned } of changes) {
        const list = finalized[target];
        if (planned === 'save' && list) {
          await saveQuestions(list, target);
          setQuestions(target, list);
        } else {
          await resetQuestions(target);
          setQuestions(target, null);
        }
      }
      setDrafts((prev) =>
        Object.fromEntries(REGION_CODES.map((code) => [code, prev[code] && toDraftList(finalized[code] ?? [])])) as Drafts,
      );
      setShowProblems(false);
      setStatus('saved');
    } catch {
      setStatus('error');
    }
  };

  const statusText = status === 'saving' ? content.saving : status === 'saved' ? content.saved : dirty ? text.unsavedChanges : '';

  return (
    <div className="flex flex-col gap-6">
      <div className={CARD_CLASS}>
        <h2 className={HEADING_CLASS}>{text.heading}</h2>
        <p className={`mt-2 ${BODY_CLASS}`}>{text.body}</p>
        <p className={HINT_CLASS}>{text.helpHint}</p>
      </div>

      {current === null ? (
        <div className={`${CARD_CLASS} flex flex-col items-start gap-4`}>
          <p className="text-xl font-medium text-black dark:text-white">{text.usesGlobal(regionName)}</p>
          <p className={BODY_CLASS}>{text.usesGlobalBody(regionName)}</p>
          <button type="button" onClick={customize} className={PRIMARY_BUTTON_CLASS}>
            {text.customizeLabel(regionName)}
          </button>
        </div>
      ) : (
        <>
          <div ref={listRef} className="flex flex-col gap-6">
            {current.map((draft, index) => (
              <QuestionCard
                key={draft.key}
                draft={draft}
                language={language}
                position={index + 1}
                total={current.length}
                problems={showProblems ? problems[region].filter((problem) => problem.index === index) : []}
                onChange={(question) => change(draft.key, question)}
                onMove={(offset) => move(index, offset)}
                onDelete={() => remove(draft, index + 1)}
              />
            ))}
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <button type="button" onClick={() => add('list')} className={SECONDARY_BUTTON_CLASS}>
              {text.addListLabel}
            </button>
            <button type="button" onClick={() => add('text')} className={SECONDARY_BUTTON_CLASS}>
              {text.addTextLabel}
            </button>
            {region === 'global' ? (
              <button type="button" onClick={restoreDefaults} className={`${DANGER_BUTTON_CLASS} sm:ml-auto`}>
                {text.resetLabel}
              </button>
            ) : (
              <button type="button" onClick={useGlobal} className={`${DANGER_BUTTON_CLASS} sm:ml-auto`}>
                {text.useGlobalLabel(regionName)}
              </button>
            )}
          </div>
        </>
      )}

      {showProblems && regionsWithProblems.length > 0 && (
        <div role="alert" className={ERROR_CLASS}>
          <p className="font-medium">{text.problemsHeading}</p>
          <ul className="mt-2 list-disc pl-5">
            {regionsWithProblems.map((code) => {
              const listProblem = problems[code].find((problem) => problem.index === -1);
              return <li key={code}>{listProblem ? `${content.scope.regionNames[code]}: ${text.problems.none}` : text.regionProblems(content.scope.regionNames[code])}</li>;
            })}
          </ul>
        </div>
      )}

      <div className={SAVE_BAR_CLASS}>
        <p role="status" className={STATUS_CLASS}>
          {statusText}
        </p>
        <button type="button" onClick={save} disabled={!dirty || status === 'saving'} className={PRIMARY_BUTTON_CLASS}>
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
