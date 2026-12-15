import { useEffect, useId, useRef, useState } from 'react';
import { useAdminContent } from '../../data/adminContent';
import {
  RESOURCE_REGIONS,
  deleteResource,
  emptyDraft,
  fetchAllResources,
  saveResource,
  sortDrafts,
  validateDraft,
  type ResourceDraft,
  type ResourceProblem,
} from '../../lib/adminResources';
import { toAppRegion, toDbRegion, type ResourceRegion } from '../../hooks/useResources';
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
  SECONDARY_BUTTON_CLASS,
  STATUS_CLASS,
  SUBCARD_CLASS,
} from './adminStyles';
import type { AdminScope } from './scope';

interface ResourceFormProps {
  draft: ResourceDraft;
  scope: AdminScope;
  onChange: (draft: ResourceDraft) => void;
  onSave: () => void;
  onCancel: () => void;
  problems: ResourceProblem[];
  saving: boolean;
}

function ResourceForm({ draft, scope, onChange, onSave, onCancel, problems, saving }: ResourceFormProps) {
  const content = useAdminContent();
  const { form } = content.resources;
  const { language } = scope;
  const languageName = content.languageNames[language];
  const headingRef = useRef<HTMLHeadingElement>(null);
  const ids = {
    region: useId(),
    order: useId(),
    name: useId(),
    description: useId(),
    url: useId(),
    phone: useId(),
    image: useId(),
  };
  const name = draft.name[language] || draft.name.en || draft.name.es;

  // Opening the form moves focus to it, so keyboard and screen-reader users land on what they asked to edit.
  useEffect(() => {
    headingRef.current?.focus();
  }, [draft.id]);

  const set = (patch: Partial<ResourceDraft>) => onChange({ ...draft, ...patch });

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSave();
      }}
      className={`${CARD_CLASS} flex flex-col gap-6`}
    >
      <h3 ref={headingRef} tabIndex={-1} className="text-xl font-medium text-black outline-none dark:text-white">
        {draft.id ? form.editHeading(name || content.resources.untitled) : form.newHeading}
      </h3>

      <div className="grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor={ids.region} className={LABEL_CLASS}>
            {form.regionLabel}
          </label>
          <select id={ids.region} value={draft.region} onChange={(event) => set({ region: event.target.value as ResourceRegion })} className={INPUT_CLASS}>
            {RESOURCE_REGIONS.map((region) => (
              <option key={region} value={region}>
                {content.resources.regions[region]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={ids.order} className={LABEL_CLASS}>
            {form.orderLabel}
          </label>
          <input
            id={ids.order}
            type="number"
            value={Number.isFinite(draft.order) ? draft.order : ''}
            onChange={(event) => set({ order: event.target.value === '' ? Number.NaN : Number(event.target.value) })}
            aria-describedby={`${ids.order}-hint`}
            className={INPUT_CLASS}
          />
          <p id={`${ids.order}-hint`} className={HINT_CLASS}>
            {form.orderHint}
          </p>
        </div>
        <label className="flex items-center gap-3 self-center text-sm font-medium text-black dark:text-white">
          <input type="checkbox" checked={draft.isActive} onChange={(event) => set({ isActive: event.target.checked })} className="h-5 w-5 accent-brand-purple" />
          {form.activeLabel}
        </label>
      </div>

      <p className={HINT_CLASS}>{form.translationHint(languageName)}</p>
      <div>
        <label htmlFor={ids.name} className={LABEL_CLASS}>
          {form.nameLabel} ({languageName})
        </label>
        <input
          id={ids.name}
          value={draft.name[language]}
          placeholder={draft.name[language === 'en' ? 'es' : 'en']}
          onChange={(event) => set({ name: { ...draft.name, [language]: event.target.value } })}
          className={INPUT_CLASS}
        />
      </div>
      <div>
        <label htmlFor={ids.description} className={LABEL_CLASS}>
          {form.descriptionLabel} ({languageName})
        </label>
        <textarea
          id={ids.description}
          value={draft.description[language]}
          placeholder={draft.description[language === 'en' ? 'es' : 'en']}
          onChange={(event) => set({ description: { ...draft.description, [language]: event.target.value } })}
          className={`${INPUT_CLASS} min-h-28`}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="min-w-0">
          <label htmlFor={ids.url} className={LABEL_CLASS}>
            {form.urlLabel}
          </label>
          <input id={ids.url} type="url" inputMode="url" value={draft.url} onChange={(event) => set({ url: event.target.value })} placeholder="https://" aria-describedby={`${ids.url}-hint`} className={INPUT_CLASS} />
          <p id={`${ids.url}-hint`} className={HINT_CLASS}>
            {form.urlHint}
          </p>
        </div>
        <div className="min-w-0">
          <label htmlFor={ids.phone} className={LABEL_CLASS}>
            {form.phoneLabel}
          </label>
          <input id={ids.phone} type="tel" value={draft.phone} onChange={(event) => set({ phone: event.target.value })} aria-describedby={`${ids.phone}-hint`} className={INPUT_CLASS} />
          <p id={`${ids.phone}-hint`} className={HINT_CLASS}>
            {form.phoneHint}
          </p>
        </div>
      </div>

      <div className="min-w-0">
        <label htmlFor={ids.image} className={LABEL_CLASS}>
          {form.imageUrlLabel}
        </label>
        <input id={ids.image} type="url" inputMode="url" value={draft.imageUrl} onChange={(event) => set({ imageUrl: event.target.value })} placeholder="https://" aria-describedby={`${ids.image}-hint`} className={INPUT_CLASS} />
        <p id={`${ids.image}-hint`} className={HINT_CLASS}>
          {form.imageUrlHint}
        </p>
      </div>

      {problems.length > 0 && (
        <ul role="alert" className={`${ERROR_CLASS} list-disc pl-8`}>
          {problems.map((problem) => (
            <li key={problem}>{content.resources.problems[problem]}</li>
          ))}
        </ul>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
        <button type="button" onClick={onCancel} className={SECONDARY_BUTTON_CLASS}>
          {form.cancelLabel}
        </button>
        <button type="submit" disabled={saving} className={PRIMARY_BUTTON_CLASS}>
          {saving ? content.saving : form.saveLabel}
        </button>
      </div>
    </form>
  );
}

/**
 * Add, edit and delete the crisis resources of the region picked in the tabs.
 * The form edits the name and description in the language picked in the tabs;
 * an open form stays open (with its changes) while the tabs change.
 */
export function ResourcesEditor({ scope }: { scope: AdminScope }) {
  const content = useAdminContent();
  const { language } = scope;
  const region = toDbRegion(scope.region);
  const regionName = content.scope.regionNames[scope.region];
  const [resources, setResources] = useState<ResourceDraft[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [editing, setEditing] = useState<ResourceDraft | null>(null);
  const [problems, setProblems] = useState<ResourceProblem[]>([]);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchAllResources()
      .then((list) => !cancelled && setResources(list))
      .catch(() => !cancelled && setLoadFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);

  const displayName = (draft: ResourceDraft) => draft.name[language] || draft.name.en || draft.name.es || content.resources.untitled;
  const visible = (resources ?? []).filter((item) => item.region === region);

  const open = (draft: ResourceDraft) => {
    setEditing(draft);
    setProblems([]);
    setMessage('');
    setSaveFailed(false);
  };

  const save = async () => {
    if (!editing || !resources) return;
    const found = validateDraft(editing);
    setProblems(found);
    if (found.length > 0) return;
    setSaving(true);
    setSaveFailed(false);
    try {
      const id = await saveResource(editing, resources.map((item) => item.id).filter((item): item is string => item !== null));
      const saved = { ...editing, id };
      setResources(sortDrafts([...resources.filter((item) => item.id !== id), saved]));
      setEditing(null);
      setMessage(saved.region === region ? content.saved : content.resources.movedTo(content.scope.regionNames[toAppRegion(saved.region)]));
    } catch {
      setSaveFailed(true);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (draft: ResourceDraft) => {
    if (!draft.id || !window.confirm(content.resources.deleteConfirm(displayName(draft)))) return;
    setSaveFailed(false);
    try {
      await deleteResource(draft.id);
      setResources((prev) => (prev ?? []).filter((item) => item.id !== draft.id));
      if (editing?.id === draft.id) setEditing(null);
      setMessage(content.resources.deleted);
    } catch {
      setSaveFailed(true);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className={CARD_CLASS}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h2 className={HEADING_CLASS}>{content.resources.heading}</h2>
            <p className={`mt-2 ${BODY_CLASS}`}>{content.resources.body}</p>
            <p className={HINT_CLASS}>{content.scope.resourcesHint(regionName)}</p>
          </div>
          <button type="button" onClick={() => open(emptyDraft(region))} disabled={!resources} className={`${PRIMARY_BUTTON_CLASS} shrink-0`}>
            {content.resources.addLabel}
          </button>
        </div>
      </div>

      <p role="status" className={STATUS_CLASS}>
        {message}
      </p>
      {saveFailed && (
        <p role="alert" className={ERROR_CLASS}>
          {content.saveError}
        </p>
      )}

      {editing && (
        <ResourceForm
          draft={editing}
          scope={scope}
          onChange={setEditing}
          onSave={save}
          onCancel={() => setEditing(null)}
          problems={problems}
          saving={saving}
        />
      )}

      {loadFailed ? (
        <p role="alert" className={ERROR_CLASS}>
          {content.loadError}
        </p>
      ) : !resources ? (
        <p className={STATUS_CLASS}>{content.resources.loading}</p>
      ) : visible.length === 0 ? (
        <p className={`${SUBCARD_CLASS} ${BODY_CLASS}`}>{content.resources.empty(regionName)}</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {visible.map((resource) => (
            <li
              key={resource.id}
              className={`${SUBCARD_CLASS} flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between ${
                editing?.id === resource.id ? 'border-brand-purple dark:border-brand-purple-light' : ''
              }`}
            >
              <div className="min-w-0">
                <p className="break-words text-lg font-medium text-black dark:text-white">{displayName(resource)}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-medium">
                  <span
                    className={`rounded-full px-3 py-1 ${
                      resource.isActive ? 'bg-brand-purple text-white' : 'bg-brand-gray text-black dark:bg-neutral-700 dark:text-white'
                    }`}
                  >
                    {resource.isActive ? content.resources.active : content.resources.inactive}
                  </span>
                  <span className="break-all text-black/60 dark:text-white/60">{resource.url || resource.phone}</span>
                </div>
              </div>
              <div className="flex shrink-0 gap-2">
                <button type="button" onClick={() => open(resource)} aria-label={content.resources.editLabel(displayName(resource))} className={SECONDARY_BUTTON_CLASS}>
                  {content.resources.editButton}
                </button>
                <button type="button" onClick={() => remove(resource)} aria-label={content.resources.deleteLabel(displayName(resource))} className={DANGER_BUTTON_CLASS}>
                  {content.resources.deleteButton}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
