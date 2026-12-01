import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { KfCatalog } from './models';
import { KfStepId, STEPS, mainOfStep } from './steps';
import { GUIDED_TIPS, initialTips, stepTips, tipsFor } from './tips';

const catalog = JSON.parse(readFileSync(new URL('../../../../public/catalog.json', import.meta.url), 'utf8')) as KfCatalog;

describe('tips', () => {
  const all = (step: KfStepId) => new Set(GUIDED_TIPS[step].map((t) => t.at));
  it('numbers the brand tips 1 to 3 in order', () =>
    expect(tipsFor('brand', all('brand')).map((t) => [t.at, t.n])).toEqual([
      ['branding.logo', 1],
      ['branding.brandName', 2],
      ['branding.layout', 3],
    ]));
  it('skips the seller tip on a receipt and numbers again', () => {
    const shown = new Set(['receipts.documentType', 'receipts.seller.vatNumber', 'receipts.showLogo']);
    expect(tipsFor('payment', shown).map((t) => [t.at, t.n])).toEqual([
      ['receipts.documentType', 1],
      ['receipts.seller.vatNumber', 2],
      ['receipts.showLogo', 3],
    ]);
  });
  it('gives the colours step two tips', () => expect(tipsFor('colors', all('colors')).length).toBe(2));
  it('leaves out the later cards while CATALOG_LATER is off', () => {
    const shown = new Set(mainOfStep(catalog, 'welcome').map((p) => p.path));
    expect(tipsFor('welcome', shown).map((t) => t.at)).toEqual([
      'userScreens.welcome.title',
      'userScreens.welcome.mediaMode',
      'userScreens.welcome.media',
    ]);
  });
  it('anchors path tips on settings each step shows', () => {
    for (const s of STEPS)
      for (const t of GUIDED_TIPS[s.id].filter((x) => x.at.includes('.')))
        expect(
          mainOfStep(catalog, s.id).map((p) => p.path),
          t.at,
        ).toContain(t.at);
  });
  it('has both languages for every tip', () => {
    for (const s of STEPS) for (const t of GUIDED_TIPS[s.id]) expect(!!t.words.ar && !!t.words.en, t.at).toBe(true);
  });
});

describe('initialTips', () => {
  it('starts on the first time ever', () => expect(initialTips(null, null)).toBe(true));
  it('follows the stored choice', () => {
    expect(initialTips('off', null)).toBe(false);
    expect(initialTips('on', false)).toBe(true);
  });
  it('without storage: on the first time in the page load, then as last toggled', () => {
    expect(initialTips(undefined, null)).toBe(true);
    expect(initialTips(undefined, false)).toBe(false);
  });
});

describe('stepTips', () => {
  it('shows the colours step its two tips, whatever settings are given', () =>
    expect(stepTips('colors', [], false).map((t) => t.at)).toEqual(['colors:rows', 'colors:banner']));
  it('numbers only the shown settings', () =>
    expect(stepTips('brand', ['branding.brandName'], false).map((t) => [t.at, t.n])).toEqual([['branding.brandName', 1]]));
  it('adds the later cards only when they show', () => {
    expect(stepTips('welcome', [], false).map((t) => t.at)).not.toContain('welcome:orderTypes');
    expect(stepTips('welcome', [], true).map((t) => t.at)).toContain('welcome:orderTypes');
    expect(stepTips('menu', [], true).map((t) => t.at)).not.toContain('menu:perRow');
  });
});

describe('the kiosk device step’s tips', () => {
  it('numbers its two tips, whatever settings are given', () =>
    expect(stepTips('device', [], false).map((x) => [x.at, x.n])).toEqual([
      ['device:intro', 1],
      ['device:parts', 2],
    ]));
});
