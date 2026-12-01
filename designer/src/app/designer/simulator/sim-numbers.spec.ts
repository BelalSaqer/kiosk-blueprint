import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { KfCatalog, KfObject } from '../core/models';
import { SimCtx } from './sim-context';

const catalog = JSON.parse(readFileSync(new URL('../../../../public/catalog.json', import.meta.url), 'utf8')) as KfCatalog;
/** The preview's screens, as source text. */
const screens = readdirSync(new URL('.', import.meta.url))
  .filter((f) => /^sim-.*\.component\.ts$/.test(f))
  .map((f) => [f, readFileSync(new URL(f, import.meta.url), 'utf8')] as const);

describe("the preview reads the design's numbers as the kiosk does", () => {
  it("seconds within the catalog's limits (the kiosk's catalogSeconds)", () => {
    const c = new SimCtx();
    c.catalog = catalog;
    c.draft = { kioskBehavior: { idleSeconds: 10, idleWarningSeconds: 7.5, confirmationReturnSeconds: 999 } } as KfObject;
    expect(c.seconds('kioskBehavior.idleSeconds', 30)).toBe(15);
    expect(c.seconds('kioskBehavior.idleWarningSeconds', 10)).toBe(7);
    expect(c.seconds('kioskBehavior.confirmationReturnSeconds', 10)).toBe(60);
  });

  it("no screen reads a seconds setting around the catalog's limits", () => {
    // Every "…Seconds" setting goes through c.seconds(…), never c.n(…) or c.v(…) directly.
    const raw = screens.flatMap(([f, src]) => [...src.matchAll(/c\.(?:n|v)\('[^']*Seconds'/g)].map((m) => `${f}: ${m[0]}`));
    expect(raw).toEqual([]);
  });

  it('every cart badge on a tile goes through c.num', () => {
    const plain = screens.flatMap(([f, src]) =>
      [...src.matchAll(/\{\{([^}]*inCart\([^}]*)\}\}/g)].filter((m) => !m[1].includes('c.num(')).map((m) => `${f}: ${m[0]}`),
    );
    expect(plain).toEqual([]);
  });

  it('every kcal shown goes through c.num (Arabic-Indic digits in Arabic)', () => {
    const plain = screens.flatMap(([f, src]) =>
      [...src.matchAll(/\{\{([^}]*)\}\}\s*kcal/g)].filter((m) => !m[1].includes('c.num(')).map((m) => `${f}: ${m[0]}`),
    );
    expect(plain).toEqual([]);
  });
});
