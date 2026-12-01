import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { KfCatalog } from './models';
import { KF_ICONS } from '../shared/kf-icon.component';
import {
  GUIDED_FIELDS,
  LED_COLOURS,
  dropdownOptions,
  fieldTitle,
  isRadioCards,
  issueLabel,
  noBrackets,
  optionIcon,
  optionWords,
  radioHint,
} from './fields';

const catalog = JSON.parse(readFileSync(new URL('../../../../public/catalog.json', import.meta.url), 'utf8')) as KfCatalog;

describe('issueLabel', () => {
  const prop = (path: string) => catalog.properties.find((p) => p.path === path)!;
  it('names the status light before a light state', () =>
    expect(issueLabel(prop('ledStates.signals.criticalError')).ar).toBe('ضوء الحالة: خطأ حرج'));
  it('uses the guided label, without brackets', () => {
    expect(issueLabel(prop('branding.brandName')).ar).toBe('اسم المطعم');
    expect(issueLabel(prop('hardware.camera.adapter')).ar).not.toMatch(/[()]/);
  });
});

describe('the guided wording', () => {
  it('names only real settings, options and icons', () => {
    for (const [path, f] of Object.entries(GUIDED_FIELDS)) {
      const p = catalog.properties.find((x) => x.path === path);
      expect(p, path).toBeTruthy();
      const values = (p!.options ?? []).map((o) => o.value);
      for (const v of Object.keys(f.dropdown ?? {})) expect(values, path + ' ' + v).toContain(v);
      for (const [v, icon] of Object.entries(f.icons ?? {})) {
        expect(values, path + ' ' + v).toContain(v);
        expect(KF_ICONS[icon], icon).toBeTruthy();
      }
    }
  });

  it('gives the welcome media a title and a line for every option', () => {
    const p = catalog.properties.find((x) => x.path === 'userScreens.welcome.mediaMode')!;
    const dd = GUIDED_FIELDS['userScreens.welcome.mediaMode'].dropdown!;
    expect(Object.keys(dd).sort()).toEqual((p.options ?? []).map((o) => o.value).sort());
    expect(Object.values(dd).every((o) => o.title.ar && o.title.en && o.hint.ar && o.hint.en)).toBe(true);
  });
});

describe('radio cards', () => {
  it('have a line for every option the catalog offers', () => {
    const paths = catalog.properties.filter((p) => isRadioCards(p.path));
    expect(paths.map((p) => p.path).sort()).toEqual(['branding.layout', 'hardware.printer.adapter', 'receipts.documentType']);
    for (const p of paths) for (const o of p.options ?? []) expect(radioHint(p.path, o.value), o.value).toBeTruthy();
  });
  it('are only for the listed settings', () => expect(isRadioCards('localization.defaultLanguage')).toBe(false));
  it('have no line for an unknown setting or option', () => {
    expect(radioHint('no.such.setting', 'cafe')).toBeUndefined();
    expect(radioHint('branding.layout', 'no-such-option')).toBeUndefined();
  });
});

describe('fieldTitle', () => {
  const prop = (path: string) => catalog.properties.find((p) => p.path === path)!;
  it('prefers the guided label', () => expect(fieldTitle(prop('branding.brandName')).ar).toBe('اسم المطعم'));
  it('falls back to the catalog label, without its bracketed aside', () => {
    expect(fieldTitle(prop('hardware.camera.enabled')).ar).toBe('الكاميرا');
    expect(noBrackets('كاميرا الجمهور (أندرويد)')).toBe('كاميرا الجمهور');
    expect(noBrackets('Plain')).toBe('Plain');
  });
});

describe('guided options', () => {
  const prop = (path: string) => catalog.properties.find((p) => p.path === path)!;
  it('gives the common choices a picture, and others none', () => {
    expect(optionIcon('cafe')).toBe('🧋');
    expect(optionIcon('nothing-here')).toBe('');
  });
  it('names an option by its guided name, else its catalog label without brackets', () => {
    const adapter = prop('hardware.printer.adapter');
    expect(
      optionWords(
        adapter.path,
        adapter.options!.find((o) => o.value === 'network-escpos')!,
      ).en,
    ).toBe('Network printer');
    expect(optionWords('no.such.path', { value: 'x', label: { ar: 'نص (ملاحظة)', en: 'Text (note)' } })).toEqual({ ar: 'نص', en: 'Text' });
  });
  it('lists a dropdown only for a guided dropdown choice', () => {
    const mode = prop('userScreens.welcome.mediaMode');
    expect(dropdownOptions(mode)?.map((o) => o.value)).toEqual(mode.options!.map((o) => o.value));
    expect(dropdownOptions(prop('branding.layout'))).toBeNull();
  });
});

describe('the status light colours', () => {
  const signals = catalog.properties.filter((p) => p.path.startsWith('ledStates.signals.'));
  const colour = (state: string) =>
    (catalog.properties.find((p) => p.path === `ledStates.signals.${state}`)!.default as { color: string }).color;
  it('gives the device step states their colours', () => {
    expect(['ready', 'busy', 'paymentProcessing', 'paperOut'].map(colour)).toEqual(['#00FF00', '#FF8000', '#0000FF', '#FF0000']);
  });
  it('never blinks while the light cannot blink, in any preset', () => {
    const blink = catalog.properties.find((p) => p.path === 'hardware.statusLed.blink')!;
    for (const k of ['default', 'demo', 'cafe'] as const) {
      const canBlink = (blink[k] ?? blink.default) === true;
      if (canBlink) continue;
      for (const p of signals) {
        const v = (p[k] ?? p.default) as { pattern?: string } | undefined;
        expect(v?.pattern, `${p.path} ${k}`).toBe('solid');
      }
    }
  });
  it('uses only colours All settings offers, in every preset', () => {
    const choices = LED_COLOURS.map((r) => r.c);
    for (const p of signals)
      for (const k of ['default', 'demo', 'cafe'] as const) {
        const v = p[k] as { color?: string } | undefined;
        if (v?.color) expect(choices, `${p.path} ${k}`).toContain(v.color.toUpperCase());
      }
  });
});
