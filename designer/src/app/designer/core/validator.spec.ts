import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { setPath } from './catalog';
import { normalize } from './design';
import { noBrackets } from './fields';
import { KfAssetRule, KfCatalog, KfJson, KfMediaInfo, KfObject, KfPreset, KfProperty } from './models';
import { validateDesign } from './validator';

const catalog = JSON.parse(readFileSync(new URL('../../../../public/catalog.json', import.meta.url), 'utf8')) as KfCatalog;

/** Every issue on one line, so a change in any message, path, code or order shows. */
const lines = (cat: KfCatalog, design: KfObject, media = MEDIA) =>
  validateDesign(cat, design, media).map((i) => `${i.severity} ${i.code} ${i.path} | ${i.en} | ${i.ar}`);

const info = (
  id: string,
  kind: 'image' | 'video',
  width: number | null,
  height: number | null,
  size = 1000,
  durationSeconds: number | null = null,
): KfMediaInfo => ({
  id,
  fileName: id,
  contentType: kind === 'video' ? 'video/mp4' : 'image/png',
  size,
  kind,
  width,
  height,
  durationSeconds,
});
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
const each = (design: KfObject, props: KfProperty[], value: (p: KfProperty) => KfJson | undefined) => {
  for (const p of props) setPath(design, p.path, value(p));
  return design;
};
const edit = (pairs: [string, KfJson | undefined][], preset: KfPreset = 'demo') => {
  const d = base(preset);
  for (const [k, v] of pairs) setPath(d, k, v);
  return d;
};
/** The welcome media show only with a media mode that plays them, so the asset cases turn it on. */
const withMedia = () => edit([['userScreens.welcome.mediaMode', 'mixed']]);
const assets = (item: KfJson, times = 1) =>
  each(withMedia(), [...of('asset'), ...of('assetList')], (p) => (p.type === 'asset' ? item : Array.from({ length: times }, () => item)));
const withRule = (rule: Partial<KfAssetRule>): KfCatalog => ({
  ...catalog,
  properties: catalog.properties.map((p) => (p.path === 'branding.logo' ? { ...p, asset: { ...p.asset, ...rule } as KfAssetRule } : p)),
});

const CASES: [string, () => string[]][] = [
  ['restaurant preset', () => lines(catalog, base('demo'))],
  ['café preset', () => lines(catalog, base('cafe'))],
  ['neutral preset', () => lines(catalog, base('neutral'))],
  [
    'every required value missing',
    () =>
      lines(
        catalog,
        each(
          base(),
          catalog.properties.filter((p) => p.required),
          () => null,
        ),
      ),
  ],
  [
    'every colour wrong',
    () =>
      lines(
        catalog,
        each(base(), of('color'), () => 'red'),
      ),
  ],
  [
    'every text too long or blank',
    () =>
      lines(
        catalog,
        each(base(), of('text'), (p) => (p.required ? '  ' : 'x'.repeat((p.maxLength ?? 10) + 5))),
      ),
  ],
  [
    'every text not text',
    () =>
      lines(
        catalog,
        each(base(), of('text'), () => 7),
      ),
  ],
  [
    'every i18n blank',
    () =>
      lines(
        catalog,
        each(base(), of('i18n'), () => ({ ar: '', en: ' ' })),
      ),
  ],
  [
    'every i18n near and over its limit',
    () =>
      lines(
        catalog,
        each(base(), of('i18n'), (p) => ({
          ar: 'ع'.repeat(Math.ceil((p.maxLength ?? 20) * 0.9)),
          en: 'e'.repeat((p.maxLength ?? 20) + 1),
        })),
      ),
  ],
  [
    'every i18n not an object',
    () =>
      lines(
        catalog,
        each(base(), of('i18n'), () => 'plain'),
      ),
  ],
  [
    'every int out of range or not whole',
    () =>
      lines(
        catalog,
        each(base(), of('int'), (p) => (p.min !== undefined ? p.min - 1 : 2.5)),
      ),
  ],
  [
    'every bool not a bool',
    () =>
      lines(
        catalog,
        each(base(), of('bool'), () => 'yes'),
      ),
  ],
  [
    'every enum not a choice',
    () =>
      lines(
        catalog,
        each(base(), of('enum'), () => 'nope'),
      ),
  ],
  [
    'every enum list bad',
    () =>
      lines(
        catalog,
        each(base(), of('enumList'), () => ['ar', 'ar', 'fr', 3]),
      ),
  ],
  [
    'every enum list empty or not a list',
    () => [
      ...lines(
        catalog,
        each(base(), of('enumList'), () => []),
      ),
      ...lines(
        catalog,
        each(base(), of('enumList'), () => 'ar'),
      ),
    ],
  ],
  [
    'every light state bad',
    () => [
      ...lines(
        catalog,
        each(base(), of('ledSignal'), () => ({ color: 'blue', pattern: 'solid' })),
      ),
      ...lines(
        catalog,
        each(base(), of('ledSignal'), () => ({ color: '#FF0000', pattern: 'strobe' })),
      ),
    ],
  ],
  [
    'light order bad',
    () => [
      ...lines(
        catalog,
        each(base(), of('ledPriority'), () => ['ready', 'ready']),
      ),
      ...lines(
        catalog,
        each(base(), of('ledPriority'), () => 'ready'),
      ),
    ],
  ],
  ...['good', 'wide', 'square', 'tiny', 'huge', 'flat', 'clip', 'long', 'mkv', 'missing'].map((id): [string, () => string[]] => [
    `every asset is "${id}"`,
    () => lines(catalog, assets({ mediaId: id.toUpperCase() })),
  ]),
  [
    'every asset not a file',
    () => [
      ...lines(catalog, assets(5)),
      ...lines(
        catalog,
        each(withMedia(), of('assetList'), () => ({ mediaId: 'good' })),
      ),
    ],
  ],
  ['too many files', () => lines(catalog, assets({ mediaId: 'good' }, 9))],
  [
    'logo shape rules',
    () =>
      ['portrait', 'landscape', 'square'].flatMap((o) =>
        ['good', 'wide', 'square'].flatMap((id) =>
          lines(withRule({ orientation: o as KfAssetRule['orientation'], aspect: 0.5625 }), edit([['branding.logo', { mediaId: id }]])),
        ),
      ),
  ],
  [
    'cross checks: contrast',
    () => [
      ...lines(
        catalog,
        edit([
          ['branding.colors.text', '#FFFFFF'],
          ['branding.colors.background', '#FFFFFF'],
        ]),
      ),
      ...lines(
        catalog,
        edit([
          ['branding.colors.text', '#777777'],
          ['branding.colors.background', '#FFFFFF'],
          ['branding.colors.onPrimary', '#777777'],
        ]),
      ),
    ],
  ],
  [
    'cross checks: languages and welcome media',
    () =>
      lines(
        catalog,
        edit([
          ['localization.languages', ['ar']],
          ['localization.defaultLanguage', 'en'],
          ['userScreens.welcome.mediaMode', 'images'],
          ['userScreens.welcome.media', []],
        ]),
      ),
  ],
  [
    'cross checks: the device language suits a kiosk with one language',
    () =>
      ['ar', 'en'].flatMap((lang) =>
        lines(
          catalog,
          edit([
            ['localization.languages', [lang]],
            ['localization.defaultLanguage', 'device'],
          ]),
        ),
      ),
  ],
  [
    'cross checks: printing',
    () =>
      lines(
        catalog,
        edit([
          ['hardware.printer.enabled', false],
          ['hardware.printer.autoPrint', 'always'],
          ['receipts.documentType', 'simplified-tax-invoice'],
        ]),
      ),
  ],
  [
    'cross checks: tax invoice and VAT',
    () => [
      ...lines(
        catalog,
        edit([
          ['receipts.documentType', 'simplified-tax-invoice'],
          ['receipts.seller.name', { ar: '', en: '' }],
          ['receipts.seller.address', { ar: ' ', en: '' }],
          ['receipts.seller.vatNumber', ''],
        ]),
      ),
      ...lines(catalog, edit([['receipts.seller.vatNumber', '12345']])),
    ],
  ],
  [
    'cross checks: network printer and light',
    () =>
      lines(
        catalog,
        edit([
          ['hardware.printer.enabled', true],
          ['hardware.printer.adapter', 'network-escpos'],
          ['hardware.printer.networkHost', ' '],
          ['hardware.statusLed.enabled', true],
          ['hardware.statusLed.blink', false],
          ...catalog.ledConditions.map((c): [string, KfJson] => [`ledStates.signals.${c}.pattern`, 'blink']),
        ]),
      ),
  ],
];

/** An issue as "severity code path": what a reader checks first (the words are checked below, and in the sweeps). */
const brief = (line: string) => line.split(' | ')[0];

/**
 * The cases that sweep the whole catalog (every setting of a type at once) stay snapshots: their
 * value is "nothing changed in any setting", and written out they would be hundreds of lines to
 * update with every setting added to the catalog. Every other case is spelt out below.
 */
const SWEEPS = [
  'every required value missing',
  'every colour wrong',
  'every i18n blank',
  'every i18n near and over its limit',
  'every i18n not an object',
  'every bool not a bool',
  'every light state bad',
];

/** What every preset gives before any edit: a simplified tax invoice with no seller yet (only warnings). */
const PRESET_BASELINE = [
  'warning invoiceDetails receipts.seller.name',
  'warning invoiceDetails receipts.seller.address',
  'warning invoiceDetails receipts.seller.vatNumber',
];

/** Each targeted case's issues, in order. */
const EXPECTED: Record<string, string[]> = {
  'café preset': [...PRESET_BASELINE],
  'cross checks: contrast': [
    'error contrast branding.colors.text',
    'error contrast branding.colors.text',
    ...PRESET_BASELINE,
    'warning contrast branding.colors.text',
    'warning contrast branding.colors.text',
    'error contrast branding.colors.onPrimary',
    'warning contrast branding.colors.onPrimary',
    ...PRESET_BASELINE,
  ],
  'cross checks: languages and welcome media': [
    'error language localization.defaultLanguage',
    'error required userScreens.welcome.media',
    ...PRESET_BASELINE,
  ],
  'cross checks: the device language suits a kiosk with one language': [...PRESET_BASELINE, ...PRESET_BASELINE],
  'cross checks: network printer and light': [
    ...PRESET_BASELINE,
    'warning printerHost hardware.printer.networkHost',
    'warning ledPattern ledStates.signals.criticalError',
    'warning ledPattern ledStates.signals.hardwareFailure',
    'warning ledPattern ledStates.signals.deviceUnavailable',
    'warning ledPattern ledStates.signals.backOfficeUnreachable',
    'warning ledPattern ledStates.signals.printerError',
    'warning ledPattern ledStates.signals.paperOut',
    'warning ledPattern ledStates.signals.offline',
    'warning ledPattern ledStates.signals.paymentProcessing',
    'warning ledPattern ledStates.signals.busy',
    'warning ledPattern ledStates.signals.ready',
    'warning ledPattern ledStates.signals.idle',
  ],
  'cross checks: printing': ['error printer hardware.printer.autoPrint', 'warning receipt receipts.documentType', ...PRESET_BASELINE],
  'cross checks: tax invoice and VAT': [
    'warning invoiceDetails receipts.seller.name',
    'warning invoiceDetails receipts.seller.address',
    'warning invoiceDetails receipts.seller.vatNumber',
    'error vat receipts.seller.vatNumber',
    'warning invoiceDetails receipts.seller.name',
    'warning invoiceDetails receipts.seller.address',
  ],
  'every asset is "clip"': [
    'error kind branding.logo',
    'error kind branding.logoPrint',
    'warning resolution branding.logoPrint',
    ...PRESET_BASELINE,
  ],
  'every asset is "flat"': [
    'error format branding.logo',
    'error format branding.logoPrint',
    'error format userScreens.welcome.media.0',
    'error format userScreens.welcome.mediaEn.0',
    ...PRESET_BASELINE,
  ],
  'every asset is "good"': ['warning resolution branding.logoPrint', ...PRESET_BASELINE],
  'every asset is "huge"': [
    'error size branding.logo',
    'warning resolution branding.logo',
    'error size branding.logoPrint',
    'warning resolution branding.logoPrint',
    'error size userScreens.welcome.media.0',
    'warning resolution userScreens.welcome.media.0',
    'warning aspect userScreens.welcome.media.0',
    'error size userScreens.welcome.mediaEn.0',
    'warning resolution userScreens.welcome.mediaEn.0',
    'warning aspect userScreens.welcome.mediaEn.0',
    ...PRESET_BASELINE,
  ],
  'every asset is "long"': [
    'error kind branding.logo',
    'error kind branding.logoPrint',
    'warning resolution branding.logoPrint',
    ...PRESET_BASELINE,
  ],
  'every asset is "missing"': [
    'error missing branding.logo',
    'error missing branding.logoPrint',
    'error missing userScreens.welcome.media.0',
    'error missing userScreens.welcome.mediaEn.0',
    ...PRESET_BASELINE,
  ],
  'every asset is "mkv"': [
    'error kind branding.logo',
    'error kind branding.logoPrint',
    'warning format userScreens.welcome.media.0',
    'warning format userScreens.welcome.mediaEn.0',
    ...PRESET_BASELINE,
  ],
  'every asset is "square"': [
    'warning resolution branding.logoPrint',
    'warning aspect userScreens.welcome.media.0',
    'warning aspect userScreens.welcome.mediaEn.0',
    ...PRESET_BASELINE,
  ],
  'every asset is "tiny"': [
    'error resolution branding.logo',
    'error resolution branding.logoPrint',
    'error resolution userScreens.welcome.media.0',
    'warning aspect userScreens.welcome.media.0',
    'error resolution userScreens.welcome.mediaEn.0',
    'warning aspect userScreens.welcome.mediaEn.0',
    ...PRESET_BASELINE,
  ],
  'every asset is "wide"': [
    'warning resolution branding.logoPrint',
    'warning aspect userScreens.welcome.media.0',
    'warning aspect userScreens.welcome.mediaEn.0',
    ...PRESET_BASELINE,
  ],
  'every asset not a file': [
    'error asset branding.logo',
    'error asset branding.logoPrint',
    'error asset userScreens.welcome.media.0',
    'error asset userScreens.welcome.mediaEn.0',
    ...PRESET_BASELINE,
    'error type userScreens.welcome.media',
    'error type userScreens.welcome.mediaEn',
    'error required userScreens.welcome.media',
    ...PRESET_BASELINE,
  ],
  'every enum list bad': [
    'error option localization.languages',
    'error option localization.languages',
    'error duplicate localization.languages',
    ...PRESET_BASELINE,
  ],
  'every enum list empty or not a list': [
    'error count localization.languages',
    ...PRESET_BASELINE,
    'error type localization.languages',
    ...PRESET_BASELINE,
  ],
  'every enum not a choice': [
    'error option branding.layout',
    'error option branding.fonts.latin',
    'error option branding.fonts.arabic',
    'error option userScreens.welcome.mediaMode',
    'error option localization.defaultLanguage',
    'error option hardware.printer.adapter',
    'error option hardware.printer.headDots',
    'error option hardware.printer.autoPrint',
    'error option hardware.statusLed.adapter',
    'error option hardware.presenceSensor.adapter',
    'error option hardware.scanner.adapter',
    'error option hardware.payment.provider',
    'error option receipts.documentType',
    'error language localization.defaultLanguage',
  ],
  'every int out of range or not whole': [
    'error range userScreens.welcome.slideSeconds',
    'error range userScreens.menu.bandSeconds',
    'error range userScreens.menu.addOnsSeconds',
    'error range kioskBehavior.idleSeconds',
    'error range kioskBehavior.idleWarningSeconds',
    'error range kioskBehavior.confirmationReturnSeconds',
    'error range kioskBehavior.confirmationLingerSeconds',
    'error range kioskBehavior.languageResetSeconds',
    ...PRESET_BASELINE,
  ],
  'every text not text': [
    'error type receipts.seller.vatNumber',
    'error type receipts.seller.crNumber',
    'error type receipts.seller.phone',
    ...PRESET_BASELINE,
  ],
  'every text too long or blank': [
    'error length receipts.seller.vatNumber',
    'error length receipts.seller.crNumber',
    'error length receipts.seller.phone',
    'error vat receipts.seller.vatNumber',
    'warning invoiceDetails receipts.seller.name',
    'warning invoiceDetails receipts.seller.address',
  ],
  'light order bad': ['error ledPriority ledStates.priority', ...PRESET_BASELINE, 'error type ledStates.priority', ...PRESET_BASELINE],
  'logo shape rules': [
    ...PRESET_BASELINE,
    'error orientation branding.logo',
    'warning aspect branding.logo',
    ...PRESET_BASELINE,
    'error orientation branding.logo',
    'warning aspect branding.logo',
    ...PRESET_BASELINE,
    'error orientation branding.logo',
    ...PRESET_BASELINE,
    'warning aspect branding.logo',
    ...PRESET_BASELINE,
    'error orientation branding.logo',
    'warning aspect branding.logo',
    ...PRESET_BASELINE,
    'error orientation branding.logo',
    ...PRESET_BASELINE,
    'error orientation branding.logo',
    'warning aspect branding.logo',
    ...PRESET_BASELINE,
    'warning aspect branding.logo',
    ...PRESET_BASELINE,
  ],
  'neutral preset': [...PRESET_BASELINE],
  'restaurant preset': [...PRESET_BASELINE],
  'too many files': [
    'warning resolution branding.logoPrint',
    'error count userScreens.welcome.media',
    'error count userScreens.welcome.mediaEn',
    ...PRESET_BASELINE,
  ],
};

describe('validateDesign, rule by rule', () => {
  it('reaches every rule', () => {
    const codes = new Set(CASES.flatMap(([, run]) => run()).map((l) => l.split(' ')[1]));
    expect([...codes].sort()).toEqual([
      'aspect',
      'asset',
      'color',
      'contrast',
      'count',
      'duplicate',
      'format',
      'invoiceDetails',
      'kind',
      'language',
      'led',
      'ledPattern',
      'ledPriority',
      'length',
      'missing',
      'option',
      'orientation',
      'overflow',
      'printer',
      'printerHost',
      'range',
      'receipt',
      'required',
      'resolution',
      'size',
      'type',
      'vat',
    ]);
  });
  for (const [name, run] of CASES) {
    if (SWEEPS.includes(name)) it(name, () => expect(run()).toMatchSnapshot());
    else it(name, () => expect(run().map(brief)).toEqual(EXPECTED[name]));
  }

  it('has an expectation or a snapshot for every case, and nothing for a case that is gone', () => {
    const names = CASES.map(([n]) => n);
    expect(names.filter((n) => !SWEEPS.includes(n) && !(n in EXPECTED))).toEqual([]);
    expect([...SWEEPS, ...Object.keys(EXPECTED)].filter((n) => !names.includes(n))).toEqual([]);
  });

  // The whole message, in both languages, for one issue of three kinds.
  it('says a contrast problem in words a client reads', () => {
    expect(CASES.find(([n]) => n === 'cross checks: contrast')![1]()).toContain(
      'error contrast branding.colors.text | The text colour: the text is hard to read on these colours. | لون النص: الكتابة صعبة القراءة على هذه الألوان.',
    );
  });
  it('says a wrong VAT number in words a client reads', () => {
    expect(CASES.find(([n]) => n === 'cross checks: tax invoice and VAT')![1]()).toContain(
      'error vat receipts.seller.vatNumber | A Saudi VAT number has 15 digits and starts and ends with 3. | الرقم الضريبي السعودي ١٥ رقمًا يبدأ وينتهي بـ ٣.',
    );
  });
  it('says a file over its limit in words a client reads, the number in Arabic digits in Arabic', () => {
    expect(CASES.find(([n]) => n === 'every asset is "huge"')![1]()).toContain(
      'error size branding.logo | Logo is over 5 MB. | الشعار أكبر من ٥ ميجا.',
    );
  });

  // Numbers in Arabic messages, as the UI writes them.
  const issue = (name: string, code: string, path: string) =>
    CASES.find(([n]) => n === name)![1]().find((l) => l.startsWith(`error ${code} ${path} |`));
  it('says a number out of range with the bounds in Arabic digits in Arabic', () => {
    expect(issue('every int out of range or not whole', 'range', 'kioskBehavior.idleSeconds')).toBe(
      'error range kioskBehavior.idleSeconds' +
        ' | Seconds without a touch before "Still there?" must be between 15 and 600. | ثواني بلا لمس قبل «هل ما زلت معنا؟» يجب أن يكون بين ١٥ و٦٠٠.',
    );
  });
  it('says a text over its limit with the limit in Arabic digits in Arabic', () => {
    // "(١٥ رقماً)" is the setting's name from the catalog; the limit is the message's.
    expect(issue('every text too long or blank', 'length', 'receipts.seller.vatNumber')).toBe(
      'error length receipts.seller.vatNumber' +
        ' | VAT number (15 digits) is longer than 15 characters. | الرقم الضريبي (١٥ رقماً) أطول من ١٥ حرفًا.',
    );
  });
  it('says how many choices are needed in Arabic digits in Arabic', () => {
    expect(issue('every enum list empty or not a list', 'count', 'localization.languages')).toBe(
      'error count localization.languages' + ' | Kiosk languages: choose at least 1. | لغات الكشك: اختر ١ على الأقل.',
    );
  });
  // A number setting with one bound only (none in today's catalog) says "at most" or "at least", never "undefined".
  const oneBound = (min: number | undefined, max: number | undefined, value: number) =>
    lines(
      { ...catalog, properties: catalog.properties.map((p) => (p.path === 'kioskBehavior.idleSeconds' ? { ...p, min, max } : p)) },
      edit([['kioskBehavior.idleSeconds', value]]),
    ).filter((l) => l.startsWith('error range'));
  it('says "at most" for a number over its only bound', () => {
    expect(oneBound(undefined, 600, 601)).toEqual([
      'error range kioskBehavior.idleSeconds' +
        ' | Seconds without a touch before "Still there?" must be at most 600. | ثواني بلا لمس قبل «هل ما زلت معنا؟» يجب أن يكون ٦٠٠ كحد أقصى.',
    ]);
  });
  it('says "at least" for a number under its only bound', () => {
    expect(oneBound(15, undefined, 14)).toEqual([
      'error range kioskBehavior.idleSeconds' +
        ' | Seconds without a touch before "Still there?" must be at least 15. | ثواني بلا لمس قبل «هل ما زلت معنا؟» يجب أن يكون ١٥ على الأقل.',
    ]);
  });
  it('takes any whole number when the setting has no bound', () => {
    expect(oneBound(undefined, undefined, 99999)).toEqual([]);
  });

  it('writes every number in every Arabic message in Arabic-Indic digits', () => {
    // The message's own words only: the setting names come from the catalog (data, as written there),
    // and what the client typed («…») and colour codes keep their Latin digits.
    const names = catalog.properties.flatMap((p) => [p.label.ar, noBrackets(p.label.ar)]).sort((a, b) => b.length - a.length);
    const words = (ar: string) =>
      names
        .reduce((s, n) => s.split(n).join(''), ar)
        .replace(/«[^»]*»/g, '')
        .replace(/#[0-9A-Fa-f]{6}/g, '');
    const latin = CASES.flatMap(([, run]) => run())
      .map((l) => l.split(' | ')[2])
      .filter((ar) => /[0-9]/.test(words(ar)));
    expect([...new Set(latin)]).toEqual([]);
  });
});

describe('the welcome media notes', () => {
  const media = new Map<string, KfMediaInfo>([
    ...MEDIA,
    ['tall', info('tall', 'image', 1080, 3000)],
    ['wide34', info('wide34', 'image', 1080, 1440)],
  ]);
  const note = (id: string) => {
    const d = withMedia();
    setPath(d, 'userScreens.welcome.media', [{ mediaId: 'good' }, { mediaId: id }]);
    return validateDesign(catalog, d, media).find((i) => i.code === 'aspect' && i.path === 'userScreens.welcome.media.1');
  };
  it('names the file by its place and the shape it has, in Arabic-Indic digits', () => {
    expect(note('tall')?.ar).toBe(
      'الملف ٢ في صور وفيديوهات الترحيب أطول من الشاشة (١٠٨٠×٣٠٠٠)، والشاشة طولية، فسيُقص جزء منه. المقاس المقترح: ١٠٨٠×١٩٢٠.',
    );
    expect(note('wide34')?.en).toBe(
      'File 2 in Welcome pictures and videos is wider than the screen (1080×1440); the screen is portrait, so part of it will be cropped. Recommended size: 1080×1920.',
    );
    expect(note('wide34')?.severity).toBe('warning');
  });
  it('leaves a 9:16 file alone', () => expect(note('good')).toBeUndefined());
});
