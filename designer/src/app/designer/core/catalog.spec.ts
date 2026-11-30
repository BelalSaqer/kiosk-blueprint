import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { getPath, isVisible, setPath } from './catalog';
import { KfObject, KfProperty } from './models';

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
    expect(kiosk.equals(designer), 'kiosk_app/assets/catalog.json differs from designer/public/catalog.json: copy the designer one over it').toBe(true);
  });

  it('the built designer in server/wwwroot carries the same file', () => {
    const wwwroot = copy('../../../../../server/wwwroot/catalog.json');
    expect(wwwroot.equals(designer), 'server/wwwroot/catalog.json differs from designer/public/catalog.json: run npm run build').toBe(true);
  });
});
