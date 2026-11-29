import { getPath, mix, paletteOf, parseHex, setPath, shade } from './catalog';
import { KfObject, KfWords } from './models';
import { CONTRAST_PAIRS, contrastRatio } from './validator';

/** A ready colour set: the four colours that make a design's identity. */
export interface KfPalette {
  id: string;
  label: KfWords;
  primary: string;
  /** Dark surfaces, headings and text. */
  dark: string;
  background: string;
  accent: string;
}


const ADVANCED = ['primaryDeep', 'primaryShade', 'accentSoft', 'secondaryDeep', 'surface2', 'surface3', 'menuGround', 'textFaint', 'edge',
  'decoration', 'glow', 'shadow', 'secondaryLift', 'secondaryLift2'];

/** The catalog's eleven main colours for a palette. */
export function paletteColors(p: KfPalette): Record<string, string> {
  return {
    primary: p.primary, onPrimary: '#FFFFFF', secondary: p.dark, accent: p.accent,
    background: mix(p.background, '#FFFFFF', 0.75), surface: p.background, text: p.dark,
    textMuted: mix(p.dark, p.background, 0.3), border: shade(p.background, -0.1), success: '#2C7A51', highlightAccent: p.accent,
  };
}

/**
 * Works these advanced colours out again and stores them. They are written,
 * not cleared: on loading, a missing setting takes its preset's value.
 */
function rederive(draft: KfObject, keys: readonly string[]) {
  for (const k of keys) setPath(draft, `branding.advancedColors.${k}`, undefined);
  const worked = paletteOf(draft);
  for (const k of keys) setPath(draft, `branding.advancedColors.${k}`, worked[k]);
}

/** Puts a palette on a design: its eleven colours, and every shade worked out from them. */
export function applyPalette(draft: KfObject, p: KfPalette) {
  for (const [k, v] of Object.entries(paletteColors(p))) setPath(draft, `branding.colors.${k}`, v);
  rederive(draft, ADVANCED);
}

/** The four colours the client edits; every other colour is worked out from them. */
export type FourKey = 'primary' | 'dark' | 'background' | 'accent';

/** Where each of the four is stored. */
export const FOUR_PATHS: Record<FourKey, string> = {
  primary: 'branding.colors.primary', dark: 'branding.colors.secondary',
  background: 'branding.colors.surface', accent: 'branding.colors.accent',
};

/** A design's four colours, upper case; a missing or broken one is what the kiosk would show. */
export function fourColors(draft: KfObject): Record<FourKey, string> {
  const shown = paletteOf(draft);
  const read = (path: string, fallback: string) => { const v = getPath(draft, path); return (parseHex(v) ? (v as string) : fallback).toUpperCase(); };
  return {
    primary: read(FOUR_PATHS.primary, shown['primary']), dark: read(FOUR_PATHS.dark, shown['secondary']),
    background: read(FOUR_PATHS.background, shown['surface']), accent: read(FOUR_PATHS.accent, shown['accent']),
  };
}

/** A stored colour, upper case; null when missing or broken. */
const color = (draft: KfObject, path: string) => { const v = getPath(draft, path); return parseHex(v) ? (v as string).toUpperCase() : null; };

/** A typed or picked colour as #RRGGBB in capitals; null for anything else. */
function wholeColor(hex: string): string | null {
  const t = (hex ?? '').trim();
  const code = (t.startsWith('#') ? t : `#${t}`).toUpperCase();
  return /^#[0-9A-F]{6}$/.test(code) ? code : null;
}

/** The advanced colours as worked out from the main ones alone. */
function workedAdvanced(draft: KfObject): Record<string, string> {
  const copy = structuredClone(draft);
  for (const k of ADVANCED) setPath(copy, `branding.advancedColors.${k}`, undefined);
  return paletteOf(copy);
}

/**
 * Changes one of the four. A colour still at the value worked out from the
 * old four follows the new four; one chosen by hand keeps its value, so
 * nothing changes behind the user's back, and changing a colour back gives
 * the design it had. Only a whole colour (#RRGGBB or RRGGBB) is written.
 */
export function setFourColor(draft: KfObject, key: FourKey, hex: string): boolean {
  const code = wholeColor(hex);
  if (!code) return false;
  const before = fourColors(draft);
  const after = { ...before, [key]: code };
  const asPalette = (f: Record<FourKey, string>): KfPalette => ({ id: 'custom', label: { ar: '', en: '' }, ...f });
  const follows = (path: string, was: string) => { const v = color(draft, path); return v === null || v === was.toUpperCase(); };

  const wasMain = paletteColors(asPalette(before)), nowMain = paletteColors(asPalette(after));
  const wasAdvanced = workedAdvanced(draft);
  const followingAdvanced = ADVANCED.filter((k) => follows(`branding.advancedColors.${k}`, wasAdvanced[k]));
  for (const k of Object.keys(nowMain))
    if (follows(`branding.colors.${k}`, wasMain[k])) setPath(draft, `branding.colors.${k}`, nowMain[k]);
  setPath(draft, FOUR_PATHS[key], code);
  const nowAdvanced = workedAdvanced(draft);
  for (const k of followingAdvanced) setPath(draft, `branding.advancedColors.${k}`, nowAdvanced[k]);
  return true;
}

/** The two text colours the client may set by hand; nothing is worked out from them. */
export type TextColorKey = 'text' | 'onPrimary';

/** Where each text colour is stored. */
export const TEXT_COLOR_PATHS: Record<TextColorKey, string> = {
  text: 'branding.colors.text', onPrimary: 'branding.colors.onPrimary',
};

/** A text colour as the kiosk shows it, upper case. */
export function textColors(draft: KfObject): Record<TextColorKey, string> {
  const shown = paletteOf(draft);
  return { text: shown['text'].toUpperCase(), onPrimary: shown['onPrimary'].toUpperCase() };
}

/** Sets one text colour, nothing else. Only a whole colour is written. */
export function setTextColor(draft: KfObject, key: TextColorKey, hex: string): boolean {
  const code = wholeColor(hex);
  if (!code) return false;
  setPath(draft, TEXT_COLOR_PATHS[key], code);
  return true;
}

/** Which of the four a colour is worked out from (as paletteColors and paletteOf derive them); null for one none of them makes. */
export function fourKeyOf(path: string): FourKey | null {
  const k = path.split('.').pop() ?? '';
  if (!/^branding\.(colors|advancedColors)\./.test(path)) return null;
  for (const [key, list] of Object.entries(FOUR_FAMILY) as [FourKey, string[]][]) if (list.includes(k)) return key;
  return null;
}
const FOUR_FAMILY: Record<FourKey, string[]> = {
  primary: ['primary', 'onPrimary', 'primaryDeep', 'primaryShade'],
  dark: ['secondary', 'text', 'textMuted', 'secondaryDeep', 'textFaint', 'shadow', 'secondaryLift', 'secondaryLift2'],
  background: ['surface', 'background', 'border', 'surface2', 'surface3', 'menuGround', 'edge', 'glow'],
  accent: ['accent', 'highlightAccent', 'accentSoft', 'decoration'],
};

/** Sets the brand colour, and the two shades that follow it. */
export function applyBrandColor(draft: KfObject, hex: string) {
  setPath(draft, 'branding.colors.primary', hex.toUpperCase());
  rederive(draft, ['primaryDeep', 'primaryShade']);
}

/** A contrast fix: which colours change, so the button can say so before anything moves. */
export interface KfContrastFix { kind: 'text' | 'ground'; steps: { path: string; from: string; to: string }[]; }


/** A text colour's pairs, with both of their colours known. */
function pairsOf(draft: KfObject, fg: string): { bg: string; ground: string }[] {
  return CONTRAST_PAIRS.filter((p) => p.fg === fg).flatMap((p) => { const ground = color(draft, p.bg); return ground ? [{ bg: p.bg, ground }] : []; });
}

/** The nearest text colour reaching the target on all its grounds, moving towards black or white. */
function nearestText(from: string, grounds: string[], target: number): string | null {
  // 1.001: adding 0.02 fifty times can land just past 1.
  for (let t = 0.02; t <= 1.001; t += 0.02)
    for (const end of ['#000000', '#FFFFFF']) {
      const next = mix(from, end, t);
      if (grounds.every((g) => contrastRatio(next, g) >= target)) return next;
    }
  return null;
}

/** The nearest darker shade of a ground the text reaches the target on. */
function nearestGround(text: string, ground: string, target: number): string | null {
  // 1.001: adding 0.02 fifty times can land just past 1.
  for (let t = 0.02; t <= 1.001; t += 0.02) {
    const next = shade(ground, -t);
    if (contrastRatio(text, next) >= target) return next;
  }
  return null;
}

/**
 * How to fix a text colour's contrast without touching anything yet: the text
 * colour alone when one exists; else its failing grounds, darkened as little
 * as possible. 4.5:1 reads well; 3:1 is the validator's error line.
 */
export function planContrastFix(draft: KfObject, fg: string): KfContrastFix | null {
  const from = color(draft, fg);
  const pairs = pairsOf(draft, fg);
  if (!from || !pairs.length) return null;
  const lowest = Math.min(...pairs.map((p) => contrastRatio(from, p.ground)));
  const targets = [4.5, 3].filter((t) => t > lowest);
  for (const target of targets) {
    const to = nearestText(from, pairs.map((p) => p.ground), target);
    if (to) return { kind: 'text', steps: [{ path: fg, from, to }] };
  }
  for (const target of targets) {
    const steps = pairs.filter((p) => contrastRatio(from, p.ground) < target)
      .map((p) => ({ path: p.bg, from: p.ground, to: nearestGround(from, p.ground, target) }));
    if (steps.every((s) => s.to)) return { kind: 'ground', steps: steps as KfContrastFix['steps'] };
  }
  return null;
}

/** Applies a planned fix. A new brand colour takes its shades with it. */
export function applyContrastFix(draft: KfObject, fix: KfContrastFix) {
  for (const s of fix.steps) {
    if (s.path === 'branding.colors.primary') applyBrandColor(draft, s.to);
    else setPath(draft, s.path, s.to);
  }
}
