import type { Language } from '../../context/language';
import type { Region } from '../../context/region';

/** The language and region picked in the admin page's tabs: what the editors show and change. */
export interface AdminScope {
  language: Language;
  region: Region;
}

/** The id of a tab in a TabList, so a panel can name the tabs that label it. */
export const tabId = (idBase: string, value: string) => `${idBase}-tab-${value}`;
