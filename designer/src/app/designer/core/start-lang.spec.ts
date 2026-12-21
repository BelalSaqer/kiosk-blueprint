import { describe, expect, it } from 'vitest';
import { KfLangSources, deviceLang, langFromSearch, startLang } from './start-lang';

/** A first visit in an English browser, with what a test changes. */
const start = (from: Partial<KfLangSources> = {}) => startLang({ search: '', visit: null, saved: null, browser: ['en-US', 'en'], ...from });

describe('startLang', () => {
  it('keeps the saved choice, whatever the browser speaks', () => {
    expect(start({ saved: 'ar' })).toBe('ar');
    expect(start({ saved: 'en', browser: ['ar-SA'] })).toBe('en');
  });

  it('is Arabic in an Arabic browser, with or without a region', () => {
    expect(start({ browser: ['ar'] })).toBe('ar');
    expect(start({ browser: ['ar-SA', 'en'] })).toBe('ar');
  });

  it('is English in an English browser', () => expect(start()).toBe('en'));

  it('is English in a browser of another language', () => {
    expect(start({ browser: ['fr-FR', 'fr'] })).toBe('en');
    // Aragonese and Mapudungun: they only share letters with "ar".
    expect(start({ browser: ['arg'] })).toBe('en');
    expect(start({ browser: ['arn-CL'] })).toBe('en');
  });

  it("follows the browser's first language only", () => expect(start({ browser: ['en-GB', 'ar'] })).toBe('en'));

  it('is English when the browser names no language', () => expect(start({ browser: [] })).toBe('en'));

  it('lets ?lang win over the browser and over the saved choice', () => {
    expect(start({ search: '?lang=ar' })).toBe('ar');
    expect(start({ search: '?lang=en', browser: ['ar'] })).toBe('en');
    expect(start({ search: '?lang=en', saved: 'ar' })).toBe('en');
  });

  it('keeps the language asked for during the visit, until the address asks for another', () => {
    expect(start({ visit: 'ar', saved: 'en' })).toBe('ar');
    expect(start({ visit: 'ar', search: '?lang=en' })).toBe('en');
  });

  it('ignores a value that is not one of the two languages', () => {
    expect(start({ search: '?lang=fr', saved: 'ar' })).toBe('ar');
    expect(start({ visit: 'x', saved: 'y', browser: ['ar'] })).toBe('ar');
  });
});

describe('deviceLang', () => {
  it('is Arabic for a first language of ar or ar-*, else English', () => {
    expect([['ar'], ['ar-EG', 'en'], ['AR-sa']].map(deviceLang)).toEqual(['ar', 'ar', 'ar']);
    expect([['en-GB', 'ar'], ['de'], ['arn'], []].map(deviceLang)).toEqual(['en', 'en', 'en', 'en']);
  });
});

describe('langFromSearch', () => {
  it('finds lang among other parameters, and gives null without it', () => {
    expect(langFromSearch('?utm_source=portfolio&lang=en')).toBe('en');
    expect(langFromSearch('')).toBeNull();
    expect(langFromSearch('?lang=')).toBeNull();
  });
});
