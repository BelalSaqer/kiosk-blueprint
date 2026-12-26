import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PHONE_LANDSCAPE_QUERY, PHONE_QUERY } from './kf-media';

// The breakpoints live in styles/designer/_breakpoints.scss (CSS variables can't go in media
// queries); the TypeScript that follows a breakpoint must say the same thing.
const scss = readFileSync(new URL('../styles/designer/_breakpoints.scss', import.meta.url), 'utf8');

/** The media query of a breakpoint mixin, as written after its @media. */
function mixinQuery(name: string): string {
  const m = new RegExp(`@mixin ${name} \\{\\s*@media ([^{]+)\\{`).exec(scss);
  if (!m) throw new Error(`no @mixin ${name} in _breakpoints.scss`);
  return m[1].trim();
}

describe('the breakpoints', () => {
  it('PHONE_QUERY is the phone mixin', () => {
    expect(PHONE_QUERY).toBe(mixinQuery('phone'));
  });

  it('a phone on its side: landscape, 600–1023 wide, under 760 tall, never also the phone layout', () => {
    const q = mixinQuery('phone-landscape');
    expect(PHONE_LANDSCAPE_QUERY).toBe(q);
    expect(q).toContain('(orientation: landscape)');
    expect(q).toContain('(min-width: 600px)');
    expect(q).toContain('(max-width: 1023.98px)');
    expect(q).toContain('(max-height: 759.98px)');
  });

  it('phone-sheets is exactly phone or phone-landscape', () => {
    expect(mixinQuery('phone-sheets')).toBe(`${mixinQuery('phone')}, ${mixinQuery('phone-landscape')}`);
  });

  it('the phone-landscape partial is loaded last, after the phone one', () => {
    const order = readFileSync(new URL('../styles/designer.styles.scss', import.meta.url), 'utf8')
      .split(/\r?\n/)
      .filter((l) => l.startsWith('@use '));
    expect(order.at(-1)).toBe("@use 'designer/phone-landscape';");
    expect(order.at(-2)).toBe("@use 'designer/phone';");
  });
});

// A phone on its side is short: ~300 px under the browser's bars, ~150 with Android's keyboard
// (the page resizes to what it leaves). The editor must never shrink to nothing there.
describe('phone-landscape scrolling', () => {
  const landscape = readFileSync(new URL('../styles/designer/_phone-landscape.scss', import.meta.url), 'utf8');

  it('the editor row keeps a minimum height and the shell scrolls when it does not fit', () => {
    expect(landscape).toMatch(/\.kg-shell \{\s*overflow-y: auto;\s*overscroll-behavior: contain;/);
    const rows = [...landscape.matchAll(/grid-template-rows: (auto [^;]+);/g)].map((m) => m[1]);
    expect(rows).toEqual(['auto auto auto minmax(120px, 1fr) auto', 'auto auto auto minmax(120px, 1fr)']);
  });

  it('heights follow the visible window (dvh), never vh', () => {
    expect(landscape).not.toMatch(/\d(vh)\b/);
  });
});

describe('the preview’s tools', () => {
  const partial = (name: string) => readFileSync(new URL(`../styles/designer/_${name}.scss`, import.meta.url), 'utf8');

  it('the list of kiosk screens opens towards the middle of the window', () => {
    expect(partial('kit')).toMatch(/\.kg-screen-pick \.kf-sheet-anchored \.kf-sheet \{\s*inset-inline: 0 auto;/);
  });

  it('a large preview fills the window, whatever height the small one has on that page', () => {
    expect(partial('guided-panels')).toMatch(/\.kg-preview-full \{\s*position: fixed;\s*inset: 0;[^}]*?height: auto !important;/);
  });
});
