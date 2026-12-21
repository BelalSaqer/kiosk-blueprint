import { describe, expect, it } from 'vitest';
import { newSimState } from './sim-context';
import { DemoLine, FIXED_CAFE_CART, demoStart } from './sim-demo';
import {
  SimReads,
  previewCart,
  previewCategory,
  printKey,
  printStep,
  welcomeMediaIds,
  welcomeMediaKey,
  welcomeMediaNow,
  welcomeSlide,
} from './sim-screens';

/** A preview context with [values] as the design's settings. */
function ctx(values: Record<string, unknown>, more: Partial<SimReads> = {}): SimReads {
  const kinds: Record<string, 'image' | 'video'> = { a: 'image', b: 'video', c: 'image' };
  return {
    play: false,
    demo: demoStart('restaurant', 'welcome'),
    en: false,
    tick: 0,
    v: (p: string) => values[p],
    s: (p: string, d = '') => (typeof values[p] === 'string' ? (values[p] as string) : d),
    b: (p: string) => values[p] === true,
    seconds: (p: string, d: number) => (typeof values[p] === 'number' ? (values[p] as number) : d),
    state: newSimState(),
    media: { kind: (id: string) => kinds[id] ?? 'image' },
    ...more,
  } as unknown as SimReads;
}

const media = (...ids: string[]) => ids.map((mediaId) => ({ mediaId }));

describe('the welcome media both previews show', () => {
  it('a tap opens the media list when the mode plays media, else the mode', () => {
    for (const m of ['images', 'video', 'mixed']) expect(welcomeMediaKey(m)).toBe('userScreens.welcome.media');
    for (const m of ['posters', 'none', '']) expect(welcomeMediaKey(m)).toBe('userScreens.welcome.mediaMode');
  });

  it('plays only what the mode plays, and the English list in English when it has media', () => {
    const values = { 'userScreens.welcome.media': media('a', 'b', 'c'), 'userScreens.welcome.mediaEn': media('c') };
    expect(welcomeMediaIds(ctx(values), 'images')).toEqual(['a', 'c']);
    expect(welcomeMediaIds(ctx(values), 'video')).toEqual(['b']);
    expect(welcomeMediaIds(ctx(values), 'mixed')).toEqual(['a', 'b', 'c']);
    expect(welcomeMediaIds(ctx(values), 'posters')).toEqual([]);
    expect(welcomeMediaIds(ctx(values, { en: true }), 'mixed')).toEqual(['c']);
    expect(welcomeMediaIds(ctx({ ...values, 'userScreens.welcome.mediaEn': [] }, { en: true }), 'mixed')).toEqual(['a', 'b', 'c']);
  });

  it('each slide stays the design’s seconds, then the next, round again', () => {
    const values = { 'userScreens.welcome.media': media('a', 'c'), 'userScreens.welcome.slideSeconds': 4 };
    expect(welcomeSlide(ctx(values, { tick: 7 }))).toBe(1);
    expect(welcomeMediaNow(ctx(values, { tick: 3 }), 'images')).toBe('a');
    expect(welcomeMediaNow(ctx(values, { tick: 4 }), 'images')).toBe('c');
    expect(welcomeMediaNow(ctx(values, { tick: 8 }), 'images')).toBe('a');
    expect(welcomeMediaNow(ctx(values), 'none')).toBeNull();
    expect(welcomeSlide(ctx({}, { tick: 13 }))).toBe(2); // 6 seconds without a setting
  });
});

describe('the receipt step on the confirmation', () => {
  it('none without a printer; failed when out of paper or broken; ask or printed by the print mode', () => {
    expect(printStep(ctx({}))).toBe('none');
    const on = { 'hardware.printer.enabled': true };
    expect(printStep(ctx(on))).toBe('printed');
    expect(printStep(ctx({ ...on, 'hardware.printer.autoPrint': 'onRequest' }))).toBe('ask');
    const out = ctx({ ...on, 'hardware.printer.autoPrint': 'onRequest' });
    out.state.paperOut = true;
    expect(printStep(out)).toBe('failed');
    const broken = ctx(on);
    broken.state.printerError = true;
    expect(printStep(broken)).toBe('failed');
  });

  it('a tap opens the print mode while it asks, else the printer switch', () => {
    expect(printKey(ctx({ 'hardware.printer.enabled': true, 'hardware.printer.autoPrint': 'onRequest' }))).toBe(
      'hardware.printer.autoPrint',
    );
    expect(printKey(ctx({ 'hardware.printer.enabled': true }))).toBe('hardware.printer.enabled');
    expect(printKey(ctx({}))).toBe('hardware.printer.enabled');
  });
});

describe('the cart and category a screen shows', () => {
  it('pick mode: the fixed cart and the first category; play mode: the demo’s', () => {
    const demo = { ...demoStart('cafe', 'menu'), category: 2, cart: [] as DemoLine[] };
    expect(previewCart(ctx({}), FIXED_CAFE_CART)).toBe(FIXED_CAFE_CART);
    expect(previewCategory(ctx({}))).toBe(0);
    expect(previewCart(ctx({}, { play: true, demo }), FIXED_CAFE_CART)).toBe(demo.cart);
    expect(previewCategory(ctx({}, { play: true, demo }))).toBe(2);
  });
});
