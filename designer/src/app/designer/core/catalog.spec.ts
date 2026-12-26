import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { catalogSeconds, getPath, isVisible, pickWords, safeColor, setPath } from './catalog';
import { KfCatalog, KfObject, KfProperty } from './models';

/** A setting with only what isVisible reads. */
const shownWhen = (visibleWhen?: string) => ({ visibleWhen }) as KfProperty;

describe('getPath', () => {
  it('reads a nested value', () => {
    expect(getPath({ a: { b: { c: 1 } } }, 'a.b.c')).toBe(1);
  });

  it('gives undefined for a path that is not there', () => {
    expect(getPath({ a: { b: 1 } }, 'a.x.c')).toBeUndefined();
  });
});

describe('pickWords', () => {
  it('gives the shown language, else the other one', () => {
    expect(pickWords({ ar: ' أ ', en: 'A' }, false)).toBe('أ');
    expect(pickWords({ ar: 'أ', en: ' ' }, true)).toBe('أ');
  });

  it('counts anything that is not a text as empty', () => {
    expect(pickWords({ ar: 7, en: 'A' }, false)).toBe('A');
    expect(pickWords({ ar: [], en: { a: 1 } }, true)).toBe('');
  });
});

describe('setPath', () => {
  it('makes the objects on the way', () => {
    const root: KfObject = {};
    setPath(root, 'a.b.c', 'x');
    expect(root).toEqual({ a: { b: { c: 'x' } } });
  });

  it('removes the key when the value is undefined', () => {
    const root: KfObject = { a: { b: 1, c: 2 } };
    setPath(root, 'a.b', undefined);
    expect(root).toEqual({ a: { c: 2 } });
  });
});

describe('isVisible', () => {
  const config = { mode: 'video', printer: { enabled: true } };

  it('shows a setting with no condition', () => {
    expect(isVisible(config, shownWhen())).toBe(true);
  });

  it('matches any of the values after "="', () => {
    expect(isVisible(config, shownWhen('mode=images|video'))).toBe(true);
    expect(isVisible(config, shownWhen('mode=images|mixed'))).toBe(false);
  });

  it('negates with "!="', () => {
    expect(isVisible(config, shownWhen('mode!=video'))).toBe(false);
    expect(isVisible(config, shownWhen('mode!=images'))).toBe(true);
  });

  it('needs every condition joined by "&"', () => {
    expect(isVisible(config, shownWhen('mode=video & printer.enabled=true'))).toBe(true);
    expect(isVisible(config, shownWhen('mode=video & printer.enabled=false'))).toBe(false);
  });
});

describe('catalog.json, the shared contract', () => {
  // The designer's copy is the one edited. The kiosk ships its own copy, and the designer build
  // copies it into the server's wwwroot; all three must be the same file, byte for byte.
  const copy = (path: string) => readFileSync(new URL(path, import.meta.url));
  const designer = copy('../../../../public/catalog.json');

  it('the kiosk app ships the same file (kiosk_app/assets/catalog.json)', () => {
    const kiosk = copy('../../../../../kiosk_app/assets/catalog.json');
    expect(
      kiosk.equals(designer),
      'kiosk_app/assets/catalog.json differs from designer/public/catalog.json: copy the designer one over it',
    ).toBe(true);
  });

  it('the built designer in server/wwwroot carries the same file', () => {
    const wwwroot = copy('../../../../../server/wwwroot/catalog.json');
    expect(wwwroot.equals(designer), 'server/wwwroot/catalog.json differs from designer/public/catalog.json: run npm run build').toBe(true);
  });
});

describe("catalogSeconds (the kiosk's rule, for the simulator)", () => {
  const catalog = JSON.parse(readFileSync(new URL('../../../../public/catalog.json', import.meta.url), 'utf8')) as KfCatalog;
  const slide = (v: unknown) =>
    catalogSeconds(catalog, v === 'missing' ? {} : { userScreens: { welcome: { slideSeconds: v } } }, 'userScreens.welcome.slideSeconds');

  it("the catalog's default when the value is missing or not a number", () => {
    expect([slide('missing'), slide(null), slide('six')]).toEqual([6, 6, 6]);
  });
  it("a fraction cut to its whole part, then kept within the catalog's 3–30", () => {
    expect([slide(2), slide(3), slide(7.9), slide(30), slide(31), slide(601)]).toEqual([3, 3, 7, 30, 30, 30]);
  });
  it('the same for every number of seconds the kiosk reads', () => {
    const idle = catalogSeconds(catalog, { kioskBehavior: { idleSeconds: 5 } }, 'kioskBehavior.idleSeconds');
    expect(idle).toBe(15);
    expect(() => catalogSeconds(catalog, {}, 'no.such.setting')).toThrow();
  });
});

describe('a colour from a design file, before it becomes a style', () => {
  it('passes a real colour, and gives the fallback for anything else', () => {
    expect(safeColor(' #0aF9c2 ', 'grey')).toBe('#0aF9c2');
    for (const v of ['url(https://example.com/x)', '#FFFFFF url(//example.com)', 'red', '#FFF', '', null, 7])
      expect(safeColor(v, 'grey')).toBe('grey');
  });
});
