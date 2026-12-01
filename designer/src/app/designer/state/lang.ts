import { Injectable, signal } from '@angular/core';

const LANG_KEY = 'kiosk-designer.lang';

/** The designer's language: Arabic (right to left) or English. */
@Injectable({ providedIn: 'root' })
export class Lang {
  readonly arabic = signal(Lang.readArabic());

  private static readArabic(): boolean {
    try {
      return localStorage.getItem(LANG_KEY) !== 'en';
    } catch {
      return true;
    }
  }

  constructor() {
    this.apply();
  }

  setArabic(ar: boolean) {
    try {
      localStorage.setItem(LANG_KEY, ar ? 'ar' : 'en');
    } catch {
      /* private mode */
    }
    this.arabic.set(ar);
    this.apply();
  }

  t(ar: string, en: string) {
    return this.arabic() ? ar : en;
  }

  private apply() {
    document.documentElement.lang = this.arabic() ? 'ar' : 'en';
    document.documentElement.dir = this.arabic() ? 'rtl' : 'ltr';
  }
}

/** An error's message, or a plain fallback. */
export function errorText(e: unknown, fallback = 'Something went wrong.'): string {
  return e instanceof Error && e.message ? e.message : typeof e === 'string' && e ? e : fallback;
}
