import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { setPath } from './catalog';
import { normalize } from './design';
import { KfAssetRule, KfCatalog, KfJson, KfMediaInfo, KfObject, KfPreset, KfProperty } from './models';
import { validateDesign } from './validator';

const catalog = JSON.parse(readFileSync(new URL('../../../../public/catalog.json', import.meta.url), 'utf8')) as KfCatalog;

/** Every issue on one line, so a change in any message, path, code or order shows. */
const lines = (cat: KfCatalog, design: KfObject, media = MEDIA) =>
  validateDesign(cat, design, media).map((i) => `${i.severity} ${i.code} ${i.path} | ${i.en} | ${i.ar}`);

const info = (id: string, kind: 'image' | 'video', width: number | null, height: number | null, size = 1000, durationSeconds: number | null = null): KfMediaInfo =>
  ({ id, fileName: id, contentType: kind === 'video' ? 'video/mp4' : 'image/png', size, kind, width, height, durationSeconds });
const MEDIA = new Map<string, KfMediaInfo>([
  ['good', info('good', 'image', 1080, 1920)],
  ['wide', info('wide', 'image', 1920, 1080)],
  ['square', info('square', 'image', 1000, 1000)],
  ['tiny', info('tiny', 'image', 50, 40)],
  ['huge', info('huge', 'image', 9000, 9000, 900 * 1024 * 1024)],
  ['flat', info('flat', 'image', null, null)],
  ['clip', info('clip', 'video', 1080, 1920, 5000, 30)],
  ['long', info('long', 'video', 1080, 1920, 5000, 400)],
  // A video the browser could not open (MKV, AVI): no size.
  ['mkv', info('mkv', 'video', null, null, 5000)],
]);

const base = (preset: KfPreset = 'demo') => normalize(catalog, {}, preset);
const of = (type: string) => catalog.properties.filter((p) => p.type === type);
const each = (design: KfObject, props: KfProperty[], value: (p: KfProperty) => KfJson | undefined) => { for (const p of props) setPath(design, p.path, value(p)); return design; };
const edit = (pairs: [string, KfJson | undefined][], preset: KfPreset = 'demo') => { const d = base(preset); for (const [k, v] of pairs) setPath(d, k, v); return d; };
/** The welcome media show only with a media mode that plays them, so the asset cases turn it on. */
const withMedia = () => edit([['userScreens.welcome.mediaMode', 'mixed']]);
const assets = (item: KfJson, times = 1) => each(withMedia(), [...of('asset'), ...of('assetList')], (p) => (p.type === 'asset' ? item : Array.from({ length: times }, () => item)));
const withRule = (rule: Partial<KfAssetRule>): KfCatalog =>
  ({ ...catalog, properties: catalog.properties.map((p) => (p.path === 'branding.logo' ? { ...p, asset: { ...p.asset, ...rule } as KfAssetRule } : p)) });

const CASES: [string, () => string[]][] = [
  ['restaurant preset', () => lines(catalog, base('demo'))],
  ['café preset', () => lines(catalog, base('cafe'))],
  ['neutral preset', () => lines(catalog, base('neutral'))],
  ['every required value missing', () => lines(catalog, each(base(), catalog.properties.filter((p) => p.required), () => null))],
  ['every colour wrong', () => lines(catalog, each(base(), of('color'), () => 'red'))],
  ['every text too long or blank', () => lines(catalog, each(base(), of('text'), (p) => (p.required ? '  ' : 'x'.repeat((p.maxLength ?? 10) + 5))))],
  ['every text not text', () => lines(catalog, each(base(), of('text'), () => 7))],
  ['every i18n blank', () => lines(catalog, each(base(), of('i18n'), () => ({ ar: '', en: ' ' })))],
  ['every i18n near and over its limit', () => lines(catalog, each(base(), of('i18n'), (p) => ({ ar: 'ع'.repeat(Math.ceil((p.maxLength ?? 20) * 0.9)), en: 'e'.repeat((p.maxLength ?? 20) + 1) })))],
  ['every i18n not an object', () => lines(catalog, each(base(), of('i18n'), () => 'plain'))],
  ['every int out of range or not whole', () => lines(catalog, each(base(), of('int'), (p) => (p.min !== undefined ? p.min - 1 : 2.5)))],
  ['every bool not a bool', () => lines(catalog, each(base(), of('bool'), () => 'yes'))],
  ['every enum not a choice', () => lines(catalog, each(base(), of('enum'), () => 'nope'))],
  ['every enum list bad', () => lines(catalog, each(base(), of('enumList'), () => ['ar', 'ar', 'fr', 3]))],
  ['every enum list empty or not a list', () => [...lines(catalog, each(base(), of('enumList'), () => [])), ...lines(catalog, each(base(), of('enumList'), () => 'ar'))]],
  ['every light state bad', () => [...lines(catalog, each(base(), of('ledSignal'), () => ({ color: 'blue', pattern: 'solid' }))), ...lines(catalog, each(base(), of('ledSignal'), () => ({ color: '#FF0000', pattern: 'strobe' })))]],
  ['light order bad', () => [...lines(catalog, each(base(), of('ledPriority'), () => ['ready', 'ready'])), ...lines(catalog, each(base(), of('ledPriority'), () => 'ready'))]],
  ...['good', 'wide', 'square', 'tiny', 'huge', 'flat', 'clip', 'long', 'mkv', 'missing'].map((id): [string, () => string[]] => [`every asset is "${id}"`, () => lines(catalog, assets({ mediaId: id.toUpperCase() }))]),
  ['every asset not a file', () => [...lines(catalog, assets(5)), ...lines(catalog, each(withMedia(), of('assetList'), () => ({ mediaId: 'good' })))]],
  ['too many files', () => lines(catalog, assets({ mediaId: 'good' }, 9))],
  ['logo shape rules', () => ['portrait', 'landscape', 'square'].flatMap((o) => ['good', 'wide', 'square'].flatMap((id) =>
    lines(withRule({ orientation: o as KfAssetRule['orientation'], aspect: 0.5625 }), edit([['branding.logo', { mediaId: id }]]))))],
  ['cross checks: contrast', () => [...lines(catalog, edit([['branding.colors.text', '#FFFFFF'], ['branding.colors.background', '#FFFFFF']])),
    ...lines(catalog, edit([['branding.colors.text', '#777777'], ['branding.colors.background', '#FFFFFF'], ['branding.colors.onPrimary', '#777777']]))]],
  ['cross checks: languages and welcome media', () => lines(catalog, edit([['localization.languages', ['ar']], ['localization.defaultLanguage', 'en'], ['userScreens.welcome.mediaMode', 'images'], ['userScreens.welcome.media', []]]))],
  ['cross checks: printing', () => lines(catalog, edit([['hardware.printer.enabled', false], ['hardware.printer.autoPrint', 'always'], ['receipts.documentType', 'simplified-tax-invoice']]))],
  ['cross checks: tax invoice and VAT', () => [
    ...lines(catalog, edit([['receipts.documentType', 'simplified-tax-invoice'], ['receipts.seller.name', { ar: '', en: '' }], ['receipts.seller.address', { ar: ' ', en: '' }], ['receipts.seller.vatNumber', '']])),
    ...lines(catalog, edit([['receipts.seller.vatNumber', '12345']]))]],
  ['cross checks: network printer and light', () => lines(catalog, edit([['hardware.printer.enabled', true], ['hardware.printer.adapter', 'network-escpos'], ['hardware.printer.networkHost', ' '],
    ['hardware.statusLed.enabled', true], ['hardware.statusLed.blink', false], ...catalog.ledConditions.map((c): [string, KfJson] => [`ledStates.signals.${c}.pattern`, 'blink'])]))],
];

describe('validateDesign, rule by rule', () => {
  it('reaches every rule', () => {
    const codes = new Set(CASES.flatMap(([, run]) => run()).map((l) => l.split(' ')[1]));
    expect([...codes].sort()).toEqual(['aspect', 'asset', 'color', 'contrast', 'count', 'duplicate', 'format', 'invoiceDetails', 'kind', 'language', 'led', 'ledPattern', 'ledPriority',
      'length', 'missing', 'option', 'orientation', 'overflow', 'printer', 'printerHost', 'range', 'receipt', 'required', 'resolution', 'size', 'type', 'vat']);
  });
  for (const [name, run] of CASES) it(name, () => expect(run()).toMatchSnapshot());
});

describe('the welcome media notes', () => {
  const media = new Map<string, KfMediaInfo>([...MEDIA, ['tall', info('tall', 'image', 1080, 3000)], ['wide34', info('wide34', 'image', 1080, 1440)]]);
  const note = (id: string) => {
    const d = withMedia();
    setPath(d, 'userScreens.welcome.media', [{ mediaId: 'good' }, { mediaId: id }]);
    return validateDesign(catalog, d, media).find((i) => i.code === 'aspect' && i.path === 'userScreens.welcome.media.1');
  };
  it('names the file by its place and the shape it has, in Arabic-Indic digits', () => {
    expect(note('tall')?.ar).toBe('الملف ٢ في صور وفيديوهات الترحيب أطول من الشاشة (١٠٨٠×٣٠٠٠)، والشاشة طولية، فسيُقص جزء منه. المقاس المقترح: ١٠٨٠×١٩٢٠.');
    expect(note('wide34')?.en).toBe('File 2 in Welcome pictures and videos is wider than the screen (1080×1440); the screen is portrait, so part of it will be cropped. Recommended size: 1080×1920.');
    expect(note('wide34')?.severity).toBe('warning');
  });
  it('leaves a 9:16 file alone', () => expect(note('good')).toBeUndefined());
});
