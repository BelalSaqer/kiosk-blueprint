import { getPath, isVisible } from './catalog';
import { noBrackets } from './fields';
import { KfAssetRule, KfCatalog, KfIssue, KfJson, KfMediaInfo, KfObject, KfProperty } from './models';
import { boundsText, localDigits, localNumber } from './numbers';

const HEX = /^#[0-9A-Fa-f]{6}$/;

/** An amount in an Arabic message, as the UI writes it (Arabic-Indic digits). */
const num = (n: number): string => localNumber(n, true);

type Report = (path: string, code: string, en: string, ar: string) => void;

/** What every rule reads, and how it reports: an error, or a warning (advice). */
interface Check {
  catalog: KfCatalog;
  config: KfObject;
  media: Map<string, KfMediaInfo>;
  err: Report;
  warn: Report;
}

/**
 * Checks a design against the catalog: every value's type and limits, the
 * media it uses (kind, size, resolution, orientation, length), readability
 * of text on its grounds, and the choices that depend on each other. An
 * error is something the kiosk cannot show as set; a warning is advice.
 */
export function validateDesign(catalog: KfCatalog, config: KfObject, media: Map<string, KfMediaInfo>): KfIssue[] {
  const issues: KfIssue[] = [];
  const c: Check = {
    catalog,
    config,
    media,
    err: (path, code, en, ar) => issues.push({ path, severity: 'error', code, en, ar }),
    warn: (path, code, en, ar) => issues.push({ path, severity: 'warning', code, en, ar }),
  };
  for (const p of catalog.properties) checkField(p, c);
  for (const rule of CROSS_RULES) rule(c);
  return issues;
}

// ── One setting ────────────────────────────────────────────────────────────

/** A shown setting: required when missing, else its type's rule. */
function checkField(p: KfProperty, c: Check) {
  if (!isVisible(c.config, p)) return;
  const v = getPath(c.config, p.path);
  if (v === undefined || v === null) {
    if (p.required) c.err(p.path, 'required', `${p.label.en} is required.`, `${p.label.ar} مطلوب.`);
    return;
  }
  FIELD_RULES[p.type]?.(p, v, c);
}

const FIELD_RULES: Partial<Record<KfProperty['type'], (p: KfProperty, v: KfJson, c: Check) => void>> = {
  color: checkColor,
  text: checkText,
  i18n: checkWords,
  int: checkInt,
  bool: checkBool,
  enum: checkEnum,
  enumList: checkEnumList,
  asset: checkAssets,
  assetList: checkAssets,
  ledSignal: checkLedSignal,
  ledPriority: checkLedPriority,
};

function checkColor(p: KfProperty, v: KfJson, c: Check) {
  if (typeof v !== 'string' || !HEX.test(v))
    c.err(p.path, 'color', `${p.label.en} must be a colour like #1A2B3C.`, `${p.label.ar} يجب أن يكون لونًا مثل #1A2B3C.`);
}

function checkText(p: KfProperty, v: KfJson, c: Check) {
  const name = p.label.en,
    nameAr = p.label.ar;
  if (typeof v !== 'string') {
    c.err(p.path, 'type', `${name} must be text.`, `${nameAr} يجب أن يكون نصًا.`);
    return;
  }
  if (p.maxLength !== undefined && v.length > p.maxLength)
    c.err(p.path, 'length', `${name} is longer than ${p.maxLength} characters.`, `${nameAr} أطول من ${num(p.maxLength)} حرفًا.`);
  if (p.required && !v.trim()) c.err(p.path, 'required', `${name} is required.`, `${nameAr} مطلوب.`);
}

function checkWords(p: KfProperty, v: KfJson, c: Check) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) {
    c.err(p.path, 'type', `${p.label.en} must have Arabic and English text.`, `${p.label.ar} يجب أن يكون بالعربي والإنجليزي.`);
    return;
  }
  const langsV = getPath(c.config, 'localization.languages');
  const languages = Array.isArray(langsV) ? langsV.map((x) => (typeof x === 'string' ? x : '')) : ['ar', 'en'];
  for (const lang of ['ar', 'en'] as const) {
    const raw = (v as KfObject)[lang];
    const text = typeof raw === 'string' ? raw : '';
    const limit = p.maxLength;
    if (limit !== undefined && text.length > limit)
      c.err(
        `${p.path}.${lang}`,
        'length',
        `${p.label.en} (${lang}) is longer than ${limit} characters.`,
        `${p.label.ar} (${lang === 'ar' ? 'عربي' : 'إنجليزي'}) أطول من ${num(limit)} حرفًا.`,
      );
    if (p.required && languages.includes(lang) && !text.trim())
      c.err(
        `${p.path}.${lang}`,
        'required',
        `${p.label.en} is needed in ${lang === 'ar' ? 'Arabic' : 'English'}: the kiosk offers that language.`,
        `${p.label.ar} مطلوب ${lang === 'ar' ? 'بالعربي' : 'بالإنجليزي'}: الكشك يعرض هذه اللغة.`,
      );
    // Text running beyond the space the kiosk gives it is cut off on screen.
    if (limit !== undefined && text.length > limit * NEAR_LIMIT && text.length <= limit)
      c.warn(
        `${p.path}.${lang}`,
        'overflow',
        `${p.label.en} (${lang}) is close to its limit and may wrap on the kiosk; check it in the simulator.`,
        `${p.label.ar} قريب من الحد وقد يلتف على الكشك؛ راجعه في المحاكي.`,
      );
  }
}
/** A text past this share of its limit gets the "may wrap" warning. */
const NEAR_LIMIT = 0.85;

function checkInt(p: KfProperty, v: KfJson, c: Check) {
  if (typeof v !== 'number' || !Number.isInteger(v)) {
    c.err(p.path, 'type', `${p.label.en} must be a whole number.`, `${p.label.ar} يجب أن يكون رقمًا صحيحًا.`);
    return;
  }
  if ((p.min !== undefined && v < p.min) || (p.max !== undefined && v > p.max))
    c.err(
      p.path,
      'range',
      `${p.label.en} must be ${boundsText(p.min, p.max, false)}.`,
      `${p.label.ar} يجب أن يكون ${boundsText(p.min, p.max, true)}.`,
    );
}

function checkBool(p: KfProperty, v: KfJson, c: Check) {
  if (typeof v !== 'boolean') c.err(p.path, 'type', `${p.label.en} must be on or off.`, `${p.label.ar} يجب أن يكون تشغيل أو إيقاف.`);
}

function checkEnum(p: KfProperty, v: KfJson, c: Check) {
  if (typeof v !== 'string' || !p.options?.some((o) => o.value === v))
    c.err(p.path, 'option', `${p.label.en}: "${v}" is not one of the choices.`, `${p.label.ar}: «${v}» ليس من الخيارات.`);
}

function checkEnumList(p: KfProperty, v: KfJson, c: Check) {
  const name = p.label.en,
    nameAr = p.label.ar;
  if (!Array.isArray(v)) {
    c.err(p.path, 'type', `${name} must be a list.`, `${nameAr} يجب أن يكون قائمة.`);
    return;
  }
  for (const item of v)
    if (typeof item !== 'string' || !p.options?.some((o) => o.value === item))
      c.err(p.path, 'option', `${name}: "${item}" is not one of the choices.`, `${nameAr}: «${item}» ليس من الخيارات.`);
  if (p.min !== undefined && v.length < p.min)
    c.err(p.path, 'count', `${name}: choose at least ${p.min}.`, `${nameAr}: اختر ${num(p.min)} على الأقل.`);
  if (new Set(v.map((x) => JSON.stringify(x))).size !== v.length)
    c.err(p.path, 'duplicate', `${name}: a choice is listed twice.`, `${nameAr}: خيار مكرر.`);
}

function checkLedSignal(p: KfProperty, v: KfJson, c: Check) {
  const o = v && typeof v === 'object' && !Array.isArray(v) ? (v as KfObject) : null;
  const color = o?.['color'];
  const pattern = o?.['pattern'];
  if (typeof color !== 'string' || !(HEX.test(color) || color === 'off'))
    c.err(p.path, 'led', `${p.label.en}: choose a colour.`, `${p.label.ar}: اختر لونًا.`);
  else if (pattern !== 'solid' && pattern !== 'blink' && pattern !== 'pulse')
    c.err(p.path, 'led', `${p.label.en}: the pattern must be solid, blink or pulse.`, `${p.label.ar}: النمط ثابت أو وميض أو نبض.`);
}

function checkLedPriority(p: KfProperty, v: KfJson, c: Check) {
  if (!Array.isArray(v)) {
    c.err(p.path, 'type', `${p.label.en} must be a list.`, `${p.label.ar} يجب أن يكون قائمة.`);
    return;
  }
  const names = v.map((x) => (typeof x === 'string' ? x : ''));
  const all = c.catalog.ledConditions;
  if (names.some((x) => !all.includes(x)) || new Set(names).size !== names.length || all.some((x) => !names.includes(x)))
    c.err(p.path, 'ledPriority', "The light's order must list every condition once.", 'ترتيب الضوء يجب أن يذكر كل حالة مرة واحدة.');
}

// ── Pictures and videos ────────────────────────────────────────────────────

type AssetRule = Required<Pick<KfAssetRule, 'kind' | 'maxMb' | 'maxItems' | 'aspectTolerance'>> & KfAssetRule;
const ASSET_DEFAULTS = { kind: 'image', maxMb: 10, maxItems: 1, aspectTolerance: 0.03 } as const;
/** How close to equal a square picture's sides must be. */
const SQUARE_TOLERANCE = 0.05;

/** A size or a file's place in Arabic: Arabic-Indic digits, with no thousands mark (١٠٨٠×١٩٢٠). */
const ar = (n: number): string => localDigits(n, true);

/** How a message names a file: its place in a list ("File 2 in …"), or the setting itself for a single file. */
interface FileRef {
  en: string;
  ar: string;
}
function fileRef(p: KfProperty, i: number | null): FileRef {
  const en = noBrackets(p.label.en),
    arName = noBrackets(p.label.ar);
  return i === null ? { en, ar: arName } : { en: `File ${i + 1} in ${en}`, ar: `الملف ${ar(i + 1)} في ${arName}` };
}

/** A file setting: the list itself, then each file. */
function checkAssets(p: KfProperty, v: KfJson, c: Check) {
  const rule: AssetRule = { ...ASSET_DEFAULTS, ...(p.asset ?? {}) };
  if (p.type === 'assetList' && !Array.isArray(v)) {
    c.err(p.path, 'type', `${p.label.en} must be a list of files.`, `${p.label.ar} يجب أن يكون قائمة ملفات.`);
    return;
  }
  const items: KfJson[] = p.type === 'asset' ? [v] : (v as KfJson[]);
  if (items.length > rule.maxItems)
    c.err(
      p.path,
      'count',
      `${noBrackets(p.label.en)}: at most ${rule.maxItems} files.`,
      `${noBrackets(p.label.ar)}: ${num(rule.maxItems)} ملفات كحد أقصى.`,
    );
  if (p.required && !items.length) c.err(p.path, 'required', `${p.label.en} is required.`, `${p.label.ar} مطلوب.`);
  items.forEach((item, i) =>
    checkAssetItem(rule, item, p.type === 'asset' ? p.path : `${p.path}.${i}`, fileRef(p, p.type === 'asset' ? null : i), c),
  );
}

/** One file: uploaded and known, then its kind and size, then (when it has a size in pixels) its shape. A video plays to its end, so its length isn't limited. */
function checkAssetItem(rule: AssetRule, item: KfJson, path: string, f: FileRef, c: Check) {
  const id =
    item && typeof item === 'object' && !Array.isArray(item) && typeof item['mediaId'] === 'string' ? item['mediaId'].toLowerCase() : null;
  if (!id) {
    c.err(path, 'asset', `${f.en} is not an uploaded file.`, `${f.ar} ليس ملفًا مرفوعًا.`);
    return;
  }
  const m = c.media.get(id);
  if (!m) {
    c.err(path, 'missing', `${f.en} is missing; upload it again.`, `${f.ar} غير موجود؛ ارفعه مرة أخرى.`);
    return;
  }
  if (rule.kind !== 'media' && m.kind !== rule.kind)
    c.err(
      path,
      'kind',
      `${f.en} must be ${rule.kind === 'video' ? 'a video' : 'a picture'}.`,
      `${f.ar} يجب أن يكون ${rule.kind === 'video' ? 'فيديو' : 'صورة'}.`,
    );
  if (m.size > rule.maxMb * 1024 * 1024)
    c.err(path, 'size', `${f.en} is over ${rule.maxMb} MB.`, `${f.ar} أكبر من ${num(rule.maxMb)} ميجا.`);
  if (m.width === null || m.height === null) {
    // MKV, AVI and some MOV files don't open in the browser, so their size is unknown: a note, not a fault.
    if (m.kind === 'video') {
      if (rule.kind !== 'image')
        c.warn(
          path,
          'format',
          `The browser could not open ${lowerFirst(f.en)} to check its size; play it on the kiosk to make sure it works.`,
          `لم يتمكن المتصفح من فتح ${f.ar}؛ شغّله على الكشك للتأكد أنه يعمل.`,
        );
    } else c.err(path, 'format', `${f.en} is not a picture or video the kiosk can show.`, `${f.ar} ليس صورة أو فيديو يعرضه الكشك.`);
    return;
  }
  checkAssetShape(rule, m.width, m.height, path, f, c);
}

const lowerFirst = (s: string): string => (s.startsWith('File ') ? 'file ' + s.slice(5) : s);

/** A file's size in pixels: not too small, not needlessly big, the right orientation, and the screen's proportions. */
function checkAssetShape(rule: AssetRule, w: number, h: number, path: string, f: FileRef, c: Check) {
  if ((rule.minWidth !== undefined && w < rule.minWidth) || (rule.minHeight !== undefined && h < rule.minHeight))
    c.err(
      path,
      'resolution',
      `${f.en} is ${w}×${h}; at least ${rule.minWidth}×${rule.minHeight} is needed.`,
      `${f.ar} مقاسه ${ar(w)}×${ar(h)}، والمطلوب ${ar(rule.minWidth ?? 0)}×${ar(rule.minHeight ?? 0)} على الأقل.`,
    );
  if ((rule.maxWidth !== undefined && w > rule.maxWidth) || (rule.maxHeight !== undefined && h > rule.maxHeight))
    c.warn(
      path,
      'resolution',
      `${f.en} is ${w}×${h}; above ${rule.maxWidth}×${rule.maxHeight} it costs memory and start-up time on the kiosk.`,
      `${f.ar} مقاسه ${ar(w)}×${ar(h)}، أكبر من ${ar(rule.maxWidth ?? 0)}×${ar(rule.maxHeight ?? 0)}، فيستهلك ذاكرة الكشك ويبطئ تشغيله.`,
    );
  const orientationOk =
    rule.orientation === 'portrait'
      ? h > w
      : rule.orientation === 'landscape'
        ? w > h
        : rule.orientation === 'square'
          ? Math.abs(w - h) <= Math.max(w, h) * SQUARE_TOLERANCE
          : true;
  if (!orientationOk)
    c.err(
      path,
      'orientation',
      `${f.en} must be ${rule.orientation}.`,
      `${f.ar} يجب أن يكون ${rule.orientation === 'portrait' ? 'طوليًا' : rule.orientation === 'landscape' ? 'عرضيًا' : 'مربعًا'}.`,
    );
  if (rule.aspect !== undefined && Math.abs(w / h - rule.aspect) > rule.aspectTolerance) {
    const s = shapeOf(w, h, rule.aspect);
    const rw = rule.recommendedWidth,
      rh = rule.recommendedHeight;
    c.warn(
      path,
      'aspect',
      `${f.en} is ${s.en} (${w}×${h}); the screen is portrait, so part of it will be cropped.${rw && rh ? ` Recommended size: ${rw}×${rh}.` : ''}`,
      `${f.ar} ${s.ar} (${ar(w)}×${ar(h)})، والشاشة طولية، فسيُقص جزء منه.${rw && rh ? ` المقاس المقترح: ${ar(rw)}×${ar(rh)}.` : ''}`,
    );
  }
}

/** A file's shape against the screen's: square, landscape, taller than the screen, or (portrait) wider than it. */
function shapeOf(w: number, h: number, aspect: number): FileRef {
  const r = w / h;
  if (Math.abs(r - 1) <= 0.1) return { en: 'square', ar: 'مربع' };
  if (r > 1) return { en: 'landscape', ar: 'أفقي' };
  if (r < aspect) return { en: 'taller than the screen', ar: 'أطول من الشاشة' };
  return { en: 'wider than the screen', ar: 'أعرض من الشاشة' };
}

// ── Settings that depend on each other ─────────────────────────────────────

/** A Saudi VAT number: 15 digits, starting and ending with 3. */
export function isSaudiVat(v: string | null | undefined): boolean {
  return !!v && /^3[0-9]{13}3$/.test(v);
}

/** The text and ground colours checked for readability. */
export const CONTRAST_PAIRS: readonly { fg: string; bg: string; what: string; whatAr: string }[] = [
  { fg: 'branding.colors.text', bg: 'branding.colors.background', what: 'The text colour', whatAr: 'لون النص' },
  {
    fg: 'branding.colors.text',
    bg: 'branding.colors.surface',
    what: 'The text colour on the light surfaces',
    whatAr: 'لون النص على الأسطح الفاتحة',
  },
  { fg: 'branding.colors.onPrimary', bg: 'branding.colors.primary', what: 'Text on the primary colour', whatAr: 'النص على اللون الأساسي' },
  {
    fg: 'branding.colors.onPrimary',
    bg: 'branding.colors.secondary',
    what: 'Text on the secondary colour',
    whatAr: 'النص على اللون الثانوي',
  },
];
/** WCAG contrast: below 3 the text is hard to read, below 4.5 it may be from a distance. */
const CONTRAST_HARD = 3,
  CONTRAST_FAR = 4.5;

const str = (c: KfObject, path: string) => {
  const v = getPath(c, path);
  return typeof v === 'string' ? v : null;
};
const on = (c: KfObject, path: string) => getPath(c, path) === true;
const isTaxInvoice = (c: KfObject) => str(c, 'receipts.documentType') === 'simplified-tax-invoice';

/** The rules across settings, in the order their issues are listed. */
const CROSS_RULES: readonly ((c: Check) => void)[] = [
  checkContrast,
  checkLanguages,
  checkWelcomeMedia,
  checkPrinting,
  checkVat,
  checkTaxInvoice,
  checkNetworkPrinter,
  checkStatusLight,
];

/** Readable text: WCAG contrast at kiosk distance, in plain words, no ratios. */
function checkContrast({ config, err, warn }: Check) {
  for (const { fg, bg, what, whatAr } of CONTRAST_PAIRS) {
    const f = str(config, fg),
      b = str(config, bg);
    if (!f || !b || !HEX.test(f) || !HEX.test(b)) continue;
    const r = contrastRatio(f, b);
    if (r < CONTRAST_HARD)
      err(fg, 'contrast', `${what}: the text is hard to read on these colours.`, `${whatAr}: الكتابة صعبة القراءة على هذه الألوان.`);
    else if (r < CONTRAST_FAR)
      warn(fg, 'contrast', `${what}: the text may be hard to read from a distance.`, `${whatAr}: قد تصعب قراءة الكتابة من بعيد.`);
  }
}

function checkLanguages({ config, err }: Check) {
  const langsV = getPath(config, 'localization.languages');
  const langs = Array.isArray(langsV) ? langsV : [];
  const d = str(config, 'localization.defaultLanguage');
  // "device" is Arabic or English as the device is; with one kiosk language the kiosk shows that one.
  if (d && d !== 'device' && !langs.includes(d))
    err(
      'localization.defaultLanguage',
      'language',
      "The default language must be one of the kiosk's languages.",
      'اللغة الافتراضية يجب أن تكون من لغات الكشك.',
    );
}

/** The welcome screen's media follow its mode. */
function checkWelcomeMedia({ config, err }: Check) {
  const mode = str(config, 'userScreens.welcome.mediaMode');
  const welcome = getPath(config, 'userScreens.welcome.media');
  if ((mode === 'images' || mode === 'video' || mode === 'mixed') && (!Array.isArray(welcome) || !welcome.length))
    err('userScreens.welcome.media', 'required', "Upload the welcome screen's pictures or videos.", 'ارفع صور أو فيديوهات شاشة الترحيب.');
}

function checkPrinting({ config, err, warn }: Check) {
  if (!on(config, 'hardware.printer.enabled') && str(config, 'hardware.printer.autoPrint') === 'always')
    err(
      'hardware.printer.autoPrint',
      'printer',
      'Automatic printing needs the printer to be enabled.',
      'الطباعة التلقائية تحتاج تفعيل الطابعة.',
    );
  if (isTaxInvoice(config) && !on(config, 'hardware.printer.enabled'))
    warn(
      'receipts.documentType',
      'receipt',
      'No printer: the customer gets no printed invoice.',
      'لا طابعة: لن يحصل العميل على فاتورة مطبوعة.',
    );
}

/** Only a tax invoice carries the VAT number; an order receipt leaves it out. */
function checkVat({ config, err }: Check) {
  const vat = str(config, 'receipts.seller.vatNumber');
  if (isTaxInvoice(config) && vat && !isSaudiVat(vat))
    err(
      'receipts.seller.vatNumber',
      'vat',
      'A Saudi VAT number has 15 digits and starts and ends with 3.',
      'الرقم الضريبي السعودي ١٥ رقمًا يبدأ وينتهي بـ ٣.',
    );
}

/**
 * A tax invoice carries what the law asks for; until it is complete the
 * kiosk prints an order receipt instead. One warning under each missing
 * field (not on the group, which would show it under the first field).
 */
function checkTaxInvoice({ config, warn }: Check) {
  if (!isTaxInvoice(config)) return;
  const blank = (k: string) => !(str(config, k) ?? '').trim();
  const missing: [string, string, string][] = [];
  if (blank('receipts.seller.name.ar') && blank('receipts.seller.name.en'))
    missing.push(['receipts.seller.name', "seller's name", 'اسم البائع']);
  if (blank('receipts.seller.address.ar') && blank('receipts.seller.address.en'))
    missing.push(['receipts.seller.address', 'address', 'العنوان']);
  if (blank('receipts.seller.vatNumber')) missing.push(['receipts.seller.vatNumber', 'VAT number', 'الرقم الضريبي']);
  for (const [path, en, ar] of missing)
    warn(
      path,
      'invoiceDetails',
      `A simplified tax invoice needs the ${en}. Until then the kiosk prints an order receipt, never an incomplete tax invoice.`,
      `الفاتورة الضريبية المبسطة تحتاج ${ar}. وحتى ذلك يطبع الكشك إيصال طلب، لا فاتورة ضريبية ناقصة.`,
    );
}

function checkNetworkPrinter({ config, warn }: Check) {
  if (
    on(config, 'hardware.printer.enabled') &&
    str(config, 'hardware.printer.adapter') === 'network-escpos' &&
    !(str(config, 'hardware.printer.networkHost') ?? '').trim()
  )
    warn('hardware.printer.networkHost', 'printerHost', "Enter the network printer's address.", 'أدخل عنوان طابعة الشبكة.');
}

/** A light that cannot blink shows blinking or pulsing states solid. */
function checkStatusLight({ catalog, config, warn }: Check) {
  if (!on(config, 'hardware.statusLed.enabled') || on(config, 'hardware.statusLed.blink')) return;
  for (const cond of catalog.ledConditions) {
    const pat = str(config, `ledStates.signals.${cond}.pattern`);
    if (pat === 'blink' || pat === 'pulse')
      warn(
        `ledStates.signals.${cond}`,
        'ledPattern',
        `The light is set as unable to blink: "${cond}" will show solid.`,
        `الضوء مضبوط بلا وميض: «${cond}» سيظهر ثابتًا.`,
      );
  }
}

/** WCAG 2 contrast ratio between two "#RRGGBB" colours. */
export function contrastRatio(a: string, b: string): number {
  const lum = (hex: string) => {
    const ch = (i: number) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * ch(1) + 0.7152 * ch(3) + 0.0722 * ch(5);
  };
  const l1 = lum(a),
    l2 = lum(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}
