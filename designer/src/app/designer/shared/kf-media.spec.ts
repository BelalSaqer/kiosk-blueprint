import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PHONE_QUERY } from './kf-media';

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

  it('a phone on its side: landscape, 600–1023 wide, under 500 tall, never also the phone layout', () => {
    const q = mixinQuery('phone-landscape');
    expect(q).toContain('(orientation: landscape)');
    expect(q).toContain('(min-width: 600px)');
    expect(q).toContain('(max-width: 1023.98px)');
    expect(q).toContain('(max-height: 499.98px)');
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
