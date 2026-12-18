/** The designer's two languages. */
export type KfLang = 'ar' | 'en';

/** What the starting language is decided from; null where there is nothing (or storage failed). */
export interface KfLangSources {
  /** The page's query string, as location.search gives it. */
  search: string;
  /** The language an address asked for earlier in this visit. */
  visit: string | null;
  /** The choice saved by the ع / EN switch. */
  saved: string | null;
  /** The browser's languages, the preferred one first. */
  browser: readonly string[];
}

const asLang = (v: string | null): KfLang | null => (v === 'ar' || v === 'en' ? v : null);

/** The language an address asks for (?lang=ar or ?lang=en), or null. */
export function langFromSearch(search: string): KfLang | null {
  return asLang(new URLSearchParams(search).get('lang'));
}

/**
 * The language the designer opens in: the address's, for this visit; then the saved choice;
 * then the browser's preferred language, where anything but Arabic means English.
 */
export function startLang(from: KfLangSources): KfLang {
  const asked = langFromSearch(from.search) ?? asLang(from.visit) ?? asLang(from.saved);
  return asked ?? (/^ar(-|$)/i.test(from.browser[0] ?? '') ? 'ar' : 'en');
}
