import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { getPath, paletteOf, setPath } from './catalog';
import { KfCatalog, KfObject } from './models';
import { FOUR_PATHS, KfPalette, applyBrandColor, applyContrastFix, applyPalette, fourColors, fourKeyOf, paletteColors, planContrastFix, setFourColor, setTextColor, textColors } from './palettes';
import { normalize } from './design';
import { contrastRatio, validateDesign } from './validator';

const catalog = JSON.parse(readFileSync(new URL('../../../../public/catalog.json', import.meta.url), 'utf8')) as KfCatalog;
const fresh = (preset: 'neutral' | 'demo' = 'neutral'): KfObject => normalize(catalog, {}, preset);
/** Sample palettes (the app's ready palettes before the four-colour step), as test data. */
const PALETTES: readonly KfPalette[] = [
  { id: 'harbour', label: { ar: 'مرفأ', en: 'Harbour' }, primary: '#0F6B6B', dark: '#17323A', background: '#F5F2EC', accent: '#E3A23B' },
  { id: 'warmCoffee', label: { ar: 'قهوة دافئة', en: 'Warm coffee' }, primary: '#6F4E37', dark: '#2B1D14', background: '#F6EFE6', accent: '#C8A27C' },
  { id: 'freshGreen', label: { ar: 'أخضر طازج', en: 'Fresh green' }, primary: '#1F7A3A', dark: '#123B22', background: '#F3F8F2', accent: '#F2B134' },
  { id: 'calmBlue', label: { ar: 'أزرق هادئ', en: 'Calm blue' }, primary: '#1E5AA8', dark: '#0F2A4A', background: '#F2F6FB', accent: '#F28C28' },
];
const colorKeys = catalog.properties.filter((p) => p.group === 'colors').map((p) => p.path.split('.').pop()!);

describe.each(PALETTES.map((p) => [p.label.en, p] as const))('%s', (_name, palette) => {
  const draft = fresh();
  applyPalette(draft, palette);

  it('gives the validator no colour or contrast issue', () => {
    const issues = validateDesign(catalog, draft, new Map()).filter((i) => i.code === 'contrast' || i.path.startsWith('branding.'));
    expect(issues).toEqual([]);
  });

  it('keeps the secondary text readable on both grounds', () => {
    const c = paletteColors(palette);
    expect(contrastRatio(c['textMuted'], c['surface'])).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(c['textMuted'], c['background'])).toBeGreaterThanOrEqual(4.5);
  });

  it('covers every catalog colour with a hex value', () => {
    const c = paletteColors(palette);
    expect(Object.keys(c).sort()).toEqual([...colorKeys].sort());
    expect(Object.values(c).filter((v) => !/^#[0-9A-F]{6}$/.test(v))).toEqual([]);
  });
});

describe('the four colours', () => {
  it('reads back the four of every ready palette', () => {
    for (const p of PALETTES) {
      const draft = fresh();
      applyPalette(draft, p);
      expect(fourColors(draft)).toEqual({ primary: p.primary, dark: p.dark, background: p.background, accent: p.accent });
    }
  });

  it('changes one colour and keeps the other three', () => {
    const draft = fresh();
    applyPalette(draft, PALETTES[0]);
    expect(setFourColor(draft, 'dark', '#112233')).toBe(true);
    expect(fourColors(draft)).toEqual({ primary: PALETTES[0].primary, dark: '#112233', background: PALETTES[0].background, accent: PALETTES[0].accent });
    expect(getPath(draft, 'branding.colors.text')).toBe('#112233');
  });

  it('takes a code without # and in small letters, and stores it in capitals', () => {
    const draft = fresh();
    expect(setFourColor(draft, 'primary', '0f6b6b')).toBe(true);
    expect(getPath(draft, FOUR_PATHS.primary)).toBe('#0F6B6B');
    expect(setFourColor(draft, 'accent', ' #e3a23b ')).toBe(true);
    expect(getPath(draft, FOUR_PATHS.accent)).toBe('#E3A23B');
  });

  it('writes nothing for a code that is not a colour', () => {
    const draft = fresh();
    applyPalette(draft, PALETTES[1]);
    const before = JSON.stringify(draft);
    for (const bad of ['#12', 'zzz', '', '#GGGGGG', '#1234567']) {
      expect(setFourColor(draft, 'primary', bad)).toBe(false);
      expect(JSON.stringify(draft)).toBe(before);
    }
  });

  it('works the shades out again', () => {
    const draft = fresh();
    applyPalette(draft, PALETTES[0]);
    setFourColor(draft, 'primary', '#1E5AA8');
    expect(getPath(draft, 'branding.advancedColors.primaryDeep')).toBe(paletteOf({ branding: { colors: { primary: '#1E5AA8' } } })['primaryDeep']);
  });

  it('shows the four of a design with its own colours', () => {
    const draft = fresh();
    const colors = (draft['branding'] as KfObject)['colors'] as KfObject;
    Object.assign(colors, { primary: '#123456', secondary: '#0a0b0c', surface: '#FAFAFA', accent: '#abcdef' });
    expect(fourColors(draft)).toEqual({ primary: '#123456', dark: '#0A0B0C', background: '#FAFAFA', accent: '#ABCDEF' });
  });

  it('falls back to what the kiosk shows when a colour is missing', () => {
    expect(fourColors({})).toEqual({ primary: '#0F6B6B', dark: '#17323A', background: '#F5F2EC', accent: '#E3A23B' });
  });

  it('finds the row a colour is worked out from', () => {
    expect(fourKeyOf('branding.colors.onPrimary')).toBe('primary');
    expect(fourKeyOf('branding.colors.text')).toBe('dark');
    expect(fourKeyOf('branding.colors.background')).toBe('background');
    expect(fourKeyOf('branding.colors.highlightAccent')).toBe('accent');
    expect(fourKeyOf('branding.advancedColors.menuGround')).toBe('background');
    expect(fourKeyOf('branding.colors.success')).toBeNull();
    expect(fourKeyOf('userScreens.welcome.title')).toBeNull();
  });

  it('gives every catalog colour a row, but success', () => {
    const colours = catalog.properties.filter((p) => p.type === 'color' && p.path.startsWith('branding.'));
    expect(colours.filter((p) => fourKeyOf(p.path) === null).map((p) => p.path)).toEqual(['branding.colors.success']);
  });
});

describe('applyPalette', () => {
  it('works out the shades from the new colours', () => {
    const draft = fresh('demo');
    applyPalette(draft, PALETTES[3]);
    const blue = fresh();
    applyPalette(blue, PALETTES[3]);
    expect(getPath(draft, 'branding.advancedColors.primaryDeep')).toBe(getPath(blue, 'branding.advancedColors.primaryDeep'));
    expect(getPath(draft, 'branding.advancedColors.primaryDeep')).not.toBe('#0B5151');
  });

  it('keeps its shades through saving and loading a Restaurant design', () => {
    const draft = fresh('demo');
    applyPalette(draft, PALETTES[2]);
    const loaded = normalize(catalog, JSON.parse(JSON.stringify(draft)) as KfObject, 'demo');
    expect(paletteOf(loaded)).toEqual(paletteOf(draft));
    expect(getPath(loaded, 'branding.advancedColors.primaryDeep')).not.toBe('#0B5151');
  });
});


describe('applyBrandColor', () => {
  it('moves the primary and its shades, and leaves the rest', () => {
    const draft = fresh('demo');
    const accentSoft = getPath(draft, 'branding.advancedColors.accentSoft');
    applyBrandColor(draft, '#000000');
    expect(getPath(draft, 'branding.colors.primary')).toBe('#000000');
    expect(getPath(draft, 'branding.advancedColors.primaryDeep')).toBe('#000000');
    expect(getPath(draft, 'branding.advancedColors.primaryShade')).toBe('#000000');
    expect(getPath(draft, 'branding.advancedColors.accentSoft')).toBe(accentSoft);
  });

  it('writes the hex in capitals', () => {
    const draft = fresh();
    applyBrandColor(draft, '#abcdef');
    expect(getPath(draft, 'branding.colors.primary')).toBe('#ABCDEF');
  });
});

describe('planContrastFix', () => {
  const withColors = (colors: KfObject): KfObject => {
    const draft = fresh();
    applyPalette(draft, PALETTES[0]);
    const branding = draft['branding'] as KfObject;
    branding['colors'] = { ...(branding['colors'] as KfObject), ...colors };
    return draft;
  };
  const contrastIssues = (draft: KfObject) => validateDesign(catalog, draft, new Map()).filter((i) => i.code === 'contrast');

  it('fixes a faint text colour alone, on both its grounds', () => {
    const draft = withColors({ text: '#CCCCCC' });
    const fix = planContrastFix(draft, 'branding.colors.text')!;
    expect(fix.kind).toBe('text');
    expect(fix.steps.map((s) => s.path)).toEqual(['branding.colors.text']);
    applyContrastFix(draft, fix);
    const text = getPath(draft, 'branding.colors.text') as string;
    expect(contrastRatio(text, getPath(draft, 'branding.colors.background') as string)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(text, getPath(draft, 'branding.colors.surface') as string)).toBeGreaterThanOrEqual(4.5);
    expect(contrastIssues(draft)).toEqual([]);
  });

  it('touches no other colour', () => {
    const draft = withColors({ text: '#CCCCCC' });
    const before = { ...(getPath(draft, 'branding.colors') as KfObject) };
    applyContrastFix(draft, planContrastFix(draft, 'branding.colors.text')!);
    expect({ ...(getPath(draft, 'branding.colors') as KfObject), text: before['text'] }).toEqual(before);
  });

  it('lightens a text colour on dark grounds', () => {
    const draft = withColors({ background: '#111111', surface: '#222222', text: '#444444' });
    const to = planContrastFix(draft, 'branding.colors.text')!.steps[0].to;
    expect(contrastRatio(to, '#222222')).toBeGreaterThanOrEqual(4.5);
    expect(parseInt(to.slice(1, 3), 16)).toBeGreaterThan(0x44);
  });

  it('darkens the brand colour when no text colour can work', () => {
    const draft = withColors({ primary: '#F2C94C', secondary: '#17323A' });
    const fix = planContrastFix(draft, 'branding.colors.onPrimary')!;
    expect(fix.kind).toBe('ground');
    expect(fix.steps).toHaveLength(1);
    expect(fix.steps[0]).toMatchObject({ path: 'branding.colors.primary', from: '#F2C94C' });
    applyContrastFix(draft, fix);
    expect(getPath(draft, 'branding.colors.onPrimary')).toBe('#FFFFFF');
    expect(contrastRatio('#FFFFFF', getPath(draft, 'branding.colors.primary') as string)).toBeGreaterThanOrEqual(4.5);
    expect(contrastIssues(draft)).toEqual([]);
  });

  it('moves the shades with the brand colour', () => {
    const draft = withColors({ primary: '#F2C94C', secondary: '#17323A' });
    applyContrastFix(draft, planContrastFix(draft, 'branding.colors.onPrimary')!);
    const primary = getPath(draft, 'branding.colors.primary') as string;
    expect(getPath(draft, 'branding.advancedColors.primaryDeep')).toBe(paletteOf({ branding: { colors: { primary } } })['primaryDeep']);
  });

  it('changes as little as it can', () => {
    const draft = withColors({ primary: '#F2C94C', secondary: '#17323A' });
    const to = planContrastFix(draft, 'branding.colors.onPrimary')!.steps[0].to;
    expect(contrastRatio('#FFFFFF', to)).toBeLessThan(5);
  });

  it('offers nothing for a colour that has no pairs', () => {
    expect(planContrastFix(withColors({}), 'branding.colors.accent')).toBeNull();
  });

  it('offers nothing when the text is not a colour', () => {
    expect(planContrastFix(withColors({ text: 'nope' }), 'branding.colors.text')).toBeNull();
  });

  it('offers nothing when the contrast is already good', () => {
    expect(planContrastFix(withColors({ text: '#111111' }), 'branding.colors.text')).toBeNull();
  });

  it('skips a ground that is not a colour', () => {
    const fix = planContrastFix(withColors({ text: '#CCCCCC', surface: 'nope' }), 'branding.colors.text')!;
    expect(fix.kind).toBe('text');
    expect(contrastRatio(fix.steps[0].to, getPath(withColors({}), 'branding.colors.background') as string)).toBeGreaterThanOrEqual(4.5);
  });

  it('settles for 3:1 when two grounds leave no room for 4.5:1', () => {
    const fix = planContrastFix(withColors({ text: '#EEEEEE', background: '#FFFFFF', surface: '#222222' }), 'branding.colors.text')!;
    const to = fix.steps[0].to;
    expect(fix.kind).toBe('text');
    expect(Math.min(contrastRatio(to, '#FFFFFF'), contrastRatio(to, '#222222'))).toBeGreaterThanOrEqual(3);
    expect(Math.min(contrastRatio(to, '#FFFFFF'), contrastRatio(to, '#222222'))).toBeLessThan(4.5);
  });

  it('leaves the shades alone when the ground is not the brand colour', () => {
    const draft = withColors({});
    const shade = getPath(draft, 'branding.advancedColors.primaryDeep');
    applyContrastFix(draft, { kind: 'ground', steps: [{ path: 'branding.colors.surface', from: '#F5F2EC', to: '#EEEEEE' }] });
    expect(getPath(draft, 'branding.colors.surface')).toBe('#EEEEEE');
    expect(getPath(draft, 'branding.advancedColors.primaryDeep')).toBe(shade);
  });
});


describe('colours chosen by hand', () => {
  /** «Demo Café»'s case: text colours picked by hand, not worked out. */
  const handPicked = () => {
    const draft = fresh();
    applyPalette(draft, { id: 'x', label: { ar: '', en: '' }, primary: '#E9AE8B', dark: '#F37021', background: '#F2DCC0', accent: '#C0392B' });
    setTextColor(draft, 'onPrimary', '#2E2E2E');
    setTextColor(draft, 'text', '#70340F');
    return draft;
  };

  it('keeps a hand-picked onPrimary and text when the brand colour changes', () => {
    const draft = handPicked();
    setFourColor(draft, 'primary', '#123456');
    expect(getPath(draft, 'branding.colors.onPrimary')).toBe('#2E2E2E');
    expect(getPath(draft, 'branding.colors.text')).toBe('#70340F');
    expect(getPath(draft, 'branding.colors.primary')).toBe('#123456');
  });

  it('keeps a hand-picked text when the dark colour changes', () => {
    const draft = handPicked();
    setFourColor(draft, 'dark', '#202020');
    expect(getPath(draft, 'branding.colors.text')).toBe('#70340F');
    expect(getPath(draft, 'branding.colors.secondary')).toBe('#202020');
  });

  it('gives back the same design when each colour is changed and set back', () => {
    for (const key of ['primary', 'dark', 'background', 'accent'] as const) {
      const draft = handPicked();
      const start = structuredClone(draft);
      const was = fourColors(draft)[key];
      setFourColor(draft, key, '#3366CC');
      setFourColor(draft, key, was);
      expect(draft).toEqual(start);
    }
  });

  it('keeps a hand-picked advanced colour, and the others still follow', () => {
    const draft = fresh();
    applyPalette(draft, PALETTES[0]);
    setPath(draft, 'branding.advancedColors.primaryDeep', '#010203');
    setFourColor(draft, 'primary', '#1E5AA8');
    expect(getPath(draft, 'branding.advancedColors.primaryDeep')).toBe('#010203');
    expect(getPath(draft, 'branding.advancedColors.primaryShade')).toBe(paletteOf({ branding: { colors: { primary: '#1E5AA8' } } })['primaryShade']);
  });

  it('colours left as worked out still follow the four', () => {
    const draft = fresh();
    applyPalette(draft, PALETTES[0]);
    setFourColor(draft, 'dark', '#112233');
    expect(getPath(draft, 'branding.colors.text')).toBe('#112233');
    expect(getPath(draft, 'branding.colors.onPrimary')).toBe('#FFFFFF');
  });

  it('a ready palette still sets every colour', () => {
    const draft = handPicked();
    applyPalette(draft, PALETTES[1]);
    expect(getPath(draft, 'branding.colors.onPrimary')).toBe('#FFFFFF');
    expect(getPath(draft, 'branding.colors.text')).toBe(PALETTES[1].dark);
  });

  it('sets a text colour alone, and only a whole colour', () => {
    const draft = fresh();
    applyPalette(draft, PALETTES[0]);
    const start = structuredClone(draft);
    expect(setTextColor(draft, 'text', '#12345')).toBe(false);
    expect(draft).toEqual(start);
    expect(setTextColor(draft, 'onPrimary', '2e2e2e')).toBe(true);
    expect(textColors(draft).onPrimary).toBe('#2E2E2E');
    setPath(start, 'branding.colors.onPrimary', '#2E2E2E');
    expect(draft).toEqual(start);
  });
});
