import { describe, expect, it } from 'vitest';
import { KfCatalog } from './models';
import { changedScreens, phoneTabOnStep } from './phone-tab';

describe("the phone's Edit · Preview tab", () => {
  it('goes back to Edit when the step changes', () => {
    expect(phoneTabOnStep('preview', 'colors', 'welcome')).toBe('edit');
    expect(phoneTabOnStep('edit', 'colors', 'welcome')).toBe('edit');
  });

  it('keeps the tab while the step stays the same', () => {
    expect(phoneTabOnStep('preview', 'colors', 'colors')).toBe('preview');
    expect(phoneTabOnStep('edit', 'review', 'review')).toBe('edit');
  });

  it('keeps the tab on the first step shown (nothing to reset yet)', () => {
    expect(phoneTabOnStep('edit', null, 'brand')).toBe('edit');
    expect(phoneTabOnStep('preview', null, 'brand')).toBe('preview');
  });
});

describe('the screens a change shows on', () => {
  const catalog = {
    properties: [
      { path: 'a.name', screens: ['welcome', 'menu'] },
      { path: 'a.list', screens: ['cart', 'menu'] },
      { path: 'a.host', screens: [] },
    ],
  } as unknown as KfCatalog;
  const draft = { a: { name: { en: 'X' }, list: [1], host: 'h' } };

  it('lists the screens of the settings that differ, once each', () => {
    expect(changedScreens(catalog, draft, { a: { name: { en: 'Y' }, list: [1], host: 'h' } })).toEqual(['welcome', 'menu']);
    expect(changedScreens(catalog, draft, { a: { name: { en: 'Y' }, list: [2], host: 'h' } })).toEqual(['welcome', 'menu', 'cart']);
  });

  it('lists none for the same values, or a setting no screen shows', () => {
    expect(changedScreens(catalog, draft, structuredClone(draft))).toEqual([]);
    expect(changedScreens(catalog, draft, { a: { ...draft.a, host: 'other' } })).toEqual([]);
  });
});
