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
