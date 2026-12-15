/**
 * Shared classes of the admin page. They follow the rest of the site: Manrope
 * (`font-body`), black-bordered rounded cards on `brand-gray`, `brand-purple`
 * pill buttons, `brand-orange` for problems (like the download error on the
 * completed plan page).
 */
export const CARD_CLASS = 'rounded-3xl border-2 border-black bg-white p-6 dark:border-neutral-600 dark:bg-neutral-800 sm:p-10';
export const SUBCARD_CLASS = 'rounded-3xl border-2 border-black/15 bg-white p-6 dark:border-neutral-600 dark:bg-neutral-800';
export const INPUT_CLASS =
  'mt-2 w-full min-w-0 rounded-2xl border-2 border-black bg-white p-3 text-base text-black placeholder:text-black/40 dark:border-neutral-600 dark:bg-neutral-900 dark:text-white dark:placeholder:text-white/40';
export const LABEL_CLASS = 'block text-sm font-medium text-black dark:text-white';
export const HINT_CLASS = 'mt-1 text-sm text-black/60 dark:text-white/60';
export const HEADING_CLASS = 'text-2xl font-medium text-black dark:text-white';
export const BODY_CLASS = 'text-base leading-[160%] text-black/70 dark:text-white/70';
export const PRIMARY_BUTTON_CLASS =
  'rounded-full bg-brand-purple px-6 py-3 text-sm font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40';
export const SECONDARY_BUTTON_CLASS =
  'rounded-full border-2 border-black px-5 py-2 text-sm font-medium text-black transition hover:opacity-70 disabled:cursor-not-allowed disabled:opacity-30 dark:border-neutral-500 dark:text-white';
export const DANGER_BUTTON_CLASS =
  'rounded-full border-2 border-brand-orange px-5 py-2 text-sm font-medium text-black transition hover:bg-brand-orange/10 dark:text-white';
export const ERROR_CLASS = 'rounded-2xl border-2 border-brand-orange bg-white p-4 text-sm text-black dark:bg-neutral-800 dark:text-white';
export const STATUS_CLASS = 'text-sm text-black/70 empty:hidden dark:text-white/70';
export const BADGE_CLASS =
  'rounded-full border border-brand-purple-dark px-3 py-1 text-xs font-medium text-brand-purple-dark dark:border-brand-purple-light dark:text-brand-purple-light';
export const SAVE_BAR_CLASS =
  'sticky bottom-4 z-10 flex flex-col gap-3 rounded-3xl border-2 border-black bg-white/95 p-4 shadow-lg backdrop-blur dark:border-neutral-600 dark:bg-neutral-800/95 sm:flex-row sm:items-center sm:justify-between';
