import { useRef } from 'react';
import type { KeyboardEvent } from 'react';
import { tabId } from './scope';

interface TabListProps<T extends string> {
  /** Accessible name of the group, e.g. "Language". */
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  /** Prefix for the tab ids, so the panel can point at the selected tab. */
  idBase: string;
  /** The id of the panel these tabs control. */
  panelId: string;
  /** Shows the visible label next to the tabs (the scope tabs); section tabs don't need it. */
  showLabel?: boolean;
}

/**
 * Pill-shaped tabs in the site's style (WAI-ARIA tabs pattern): one tab in the
 * tab order, arrow keys / Home / End move between tabs and select them.
 */
export function TabList<T extends string>({ label, options, value, onChange, idBase, panelId, showLabel = false }: TabListProps<T>) {
  const refs = useRef<Partial<Record<T, HTMLButtonElement | null>>>({});

  const onKeyDown = (event: KeyboardEvent) => {
    const index = options.findIndex((option) => option.value === value);
    const last = options.length - 1;
    const nextIndex =
      event.key === 'ArrowRight' ? (index + 1) % options.length
      : event.key === 'ArrowLeft' ? (index - 1 + options.length) % options.length
      : event.key === 'Home' ? 0
      : event.key === 'End' ? last
      : -1;
    if (nextIndex === -1) return;
    event.preventDefault();
    const next = options[nextIndex].value;
    onChange(next);
    refs.current[next]?.focus();
  };

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
      {showLabel && (
        <span aria-hidden="true" className="w-24 shrink-0 text-sm font-medium text-black dark:text-white">
          {label}
        </span>
      )}
      <div role="tablist" aria-label={label} className="flex flex-wrap gap-2">
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <button
              key={option.value}
              ref={(element) => {
                refs.current[option.value] = element;
              }}
              id={tabId(idBase, option.value)}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={panelId}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(option.value)}
              onKeyDown={onKeyDown}
              className={`rounded-full border-2 px-5 py-2 text-sm font-medium transition ${
                selected
                  ? 'border-brand-purple bg-brand-purple text-white'
                  : 'border-black text-black hover:bg-brand-gray dark:border-neutral-500 dark:text-white dark:hover:bg-neutral-700'
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
