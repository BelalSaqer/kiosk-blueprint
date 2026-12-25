import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { Lang, errorText } from './lang';

/** A fresh Lang, as a new page load would make it, at the given address. */
function lang(search = '') {
  history.replaceState(null, '', `/${search}`);
  TestBed.resetTestingModule();
  return TestBed.inject(Lang);
}

describe('Lang (the designer’s language)', () => {
  afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    history.replaceState(null, '', '/');
  });

  it('follows the browser when nothing was chosen (jsdom says en-US)', () => {
    expect(lang().arabic()).toBe(false);
    expect([document.documentElement.lang, document.documentElement.dir]).toEqual(['en', 'ltr']);
  });

  it('switches the page to Arabic, right to left, and remembers the choice', () => {
    lang().setArabic(true);
    expect([document.documentElement.lang, document.documentElement.dir]).toEqual(['ar', 'rtl']);
    expect(lang().arabic()).toBe(true);
    expect(lang().t('عربي', 'English')).toBe('عربي');
    expect(document.title).toBe('مصمم الكشك');
    lang().setArabic(false);
    expect(document.title).toBe('Kiosk designer');
  });

  it('takes ?lang for this visit, also after a reload without it, until the switch is used', () => {
    expect(lang('?lang=ar').arabic()).toBe(true);
    expect(lang().arabic()).toBe(true);
    const l = lang();
    l.setArabic(false);
    expect(lang().arabic()).toBe(false);
  });

  it('keeps working when the browser refuses storage', () => {
    const real = Storage.prototype.getItem;
    Storage.prototype.getItem = () => {
      throw new Error('denied');
    };
    try {
      expect(lang().arabic()).toBe(false);
    } finally {
      Storage.prototype.getItem = real;
    }
  });
});

describe('errorText', () => {
  it('gives an error’s message, a thrown text, or the fallback', () => {
    expect(errorText(new Error('Broken'))).toBe('Broken');
    expect(errorText('Plain words')).toBe('Plain words');
    expect(errorText(new Error(''))).toBe('Something went wrong.');
    expect(errorText(42, 'Fallback')).toBe('Fallback');
  });
});
