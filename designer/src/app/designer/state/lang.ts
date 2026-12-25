import { Injectable, signal } from '@angular/core';
import { langFromSearch, startLang } from '../core/start-lang';

/** The choice made with the switch, kept in localStorage. */
const LANG_KEY = 'kiosk-designer.lang';
/** The language the address asked for (?lang=), kept in sessionStorage: the router drops the query, and a reload is the same visit. */
const VISIT_KEY = 'kiosk-designer.visit-lang';

/** Runs a storage call; null when the browser refuses storage (private mode). */
function tryStorage<T>(use: () => T): T | null {
  try {
    return use();
  } catch {
    return null;
  }
}

/** The designer's language: Arabic (right to left) or English. */
@Injectable({ providedIn: 'root' })
export class Lang {
  readonly arabic = signal(Lang.readArabic());

  private static readArabic(): boolean {
    const asked = langFromSearch(location.search);
    if (asked) tryStorage(() => sessionStorage.setItem(VISIT_KEY, asked));
    return (
      startLang({
        search: location.search,
        visit: tryStorage(() => sessionStorage.getItem(VISIT_KEY)),
        saved: tryStorage(() => localStorage.getItem(LANG_KEY)),
        browser: navigator.languages,
      }) === 'ar'
    );
  }

  constructor() {
    this.apply();
  }

  setArabic(ar: boolean) {
    tryStorage(() => localStorage.setItem(LANG_KEY, ar ? 'ar' : 'en'));
    tryStorage(() => sessionStorage.removeItem(VISIT_KEY));
    this.arabic.set(ar);
    this.apply();
  }

  t(ar: string, en: string) {
    return this.arabic() ? ar : en;
  }

  private apply() {
    document.documentElement.lang = this.arabic() ? 'ar' : 'en';
    document.documentElement.dir = this.arabic() ? 'rtl' : 'ltr';
    document.title = this.t('مصمم الكشك', 'Kiosk designer');
  }
}

/** An error's message, or a plain fallback. */
export function errorText(e: unknown, fallback = 'Something went wrong.'): string {
  return e instanceof Error && e.message ? e.message : typeof e === 'string' && e ? e : fallback;
}
