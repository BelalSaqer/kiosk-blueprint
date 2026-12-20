// The guided looks of a setting: its label, icons, radio-card lines and option names, and its title in lists.

import { KfOption, KfProperty, KfWords } from './models';

/** The choices drawn as radio cards, with the line under each option. */
const RADIO_CARDS: Record<string, Record<string, KfWords>> = {
  'branding.layout': { restaurant: { ar: 'وجبات', en: 'Meals' }, cafe: { ar: 'مشروبات وحلويات', en: 'Drinks and sweets' } },
  'receipts.documentType': {
    'simplified-tax-invoice': { ar: 'رقم ضريبي ورمز QR', en: 'VAT number and QR code' },
    'order-receipt': { ar: 'رقم الطلب والأصناف', en: 'Order number and items' },
  },
  'hardware.printer.adapter': {
    'windows-auto': { ar: 'منفذ COM أو طابعة ويندوز · يُكتشف تلقائيًا', en: 'A COM port or a Windows printer · found by itself' },
    'android-usb': { ar: 'طابعة متصلة بجهاز أندرويد عبر USB', en: 'A printer plugged into the Android device by USB' },
    'network-escpos': { ar: 'طابعة على الشبكة بعنوانها', en: 'A network printer, by its address' },
  },
};

export function isRadioCards(path: string): boolean {
  return path in RADIO_CARDS;
}

/** How a setting reads in the guided steps, where the screens word it differently from the catalog. */
export interface KfGuidedField {
  label?: KfWords;
  hint?: KfWords;
  /** Marked «(اختياري)» after the label. */
  optional?: true;
  /** The screen shows no label (the cards say it); it stays for screen readers. */
  hideLabel?: true;
  /** A line icon (kf-ic) per option of a radio card choice. */
  icons?: Record<string, string>;
  /** Drawn as a dropdown: each option's title and the line under it. */
  dropdown?: Record<string, { title: KfWords; hint: KfWords }>;
  /** A line icon (kf-ic) at the start of a switch row. */
  icon?: string;
  /** Shorter option names than the catalog's (radio cards and chips). */
  names?: Record<string, KfWords>;
}

export const GUIDED_FIELDS: Record<string, KfGuidedField> = {
  // All settings › Devices
  'hardware.printer.enabled': { label: { ar: 'طابعة الفواتير', en: 'Receipt printer' }, icon: 'printer' },
  'hardware.statusLed.enabled': { label: { ar: 'ضوء الحالة', en: 'Status light' }, icon: 'statusLed' },
  'hardware.presenceSensor.enabled': { label: { ar: 'حساس الحضور', en: 'Presence sensor' }, icon: 'presenceSensor' },
  'hardware.camera.enabled': { label: { ar: 'الكاميرا', en: 'Camera' }, icon: 'camera' },
  'hardware.scanner.enabled': { label: { ar: 'الماسح', en: 'Scanner' }, icon: 'scanner' },
  'hardware.printer.adapter': {
    label: { ar: 'نوع الطابعة والاتصال', en: 'Printer type and connection' },
    names: {
      'windows-auto': { ar: 'ويندوز', en: 'Windows' },
      'android-usb': { ar: 'أندرويد USB', en: 'Android USB' },
      'network-escpos': { ar: 'طابعة شبكة', en: 'Network printer' },
    },
  },
  // All settings › Supervisor screens
  'supervisorScreens.diagnosticsGesture': {
    label: { ar: 'ضغط مطوّل على الشعار لفتح الحالة', en: 'Long press on the logo to open the status' },
  },
  'branding.logo': { label: { ar: 'شعار المطعم', en: 'Restaurant logo' } },
  'branding.brandName': { label: { ar: 'اسم المطعم', en: 'Restaurant name' } },
  'branding.tagline': { label: { ar: 'السطر تحت الاسم', en: 'Line under the name' } },
  'branding.layout': { label: { ar: 'نوع المحل', en: 'Type of place' }, icons: { restaurant: 'menu', cafe: 'cup' } },
  'localization.defaultLanguage': {
    dropdown: {
      ar: {
        title: { ar: 'العربية', en: 'Arabic' },
        hint: { ar: 'يبدأ كل زبون جديد بالعربية.', en: 'Every new customer starts in Arabic.' },
      },
      en: {
        title: { ar: 'الإنجليزية', en: 'English' },
        hint: { ar: 'يبدأ كل زبون جديد بالإنجليزية.', en: 'Every new customer starts in English.' },
      },
      // The catalog's help for this setting, as the line under its option.
      device: {
        title: { ar: 'لغة الجهاز', en: 'Device language' },
        hint: {
          ar: 'العربية إذا كان الجهاز (أو المتصفح) بالعربية، وإلا فالإنجليزية.',
          en: 'Arabic when the device (or the browser) is in Arabic, otherwise English.',
        },
      },
    },
  },
  'userScreens.welcome.title': { label: { ar: 'عنوان نوع الطلب', en: 'Order type title' } },
  'userScreens.welcome.mediaMode': {
    label: { ar: 'أعلى شاشة الترحيب', en: 'Top of the welcome screen' },
    dropdown: {
      posters: {
        title: { ar: 'صور الأصناف', en: 'Item pictures' },
        hint: { ar: 'تُعرض صور الأصناف تلقائيًا.', en: 'The item pictures show automatically.' },
      },
      images: { title: { ar: 'صور', en: 'Pictures' }, hint: { ar: 'صور تُعرض بالتناوب.', en: 'Pictures shown in turn.' } },
      video: { title: { ar: 'فيديو', en: 'Video' }, hint: { ar: 'فيديو بدون صوت.', en: 'A video without sound.' } },
      mixed: {
        title: { ar: 'صور وفيديوهات', en: 'Pictures and videos' },
        hint: { ar: 'صور وفيديوهات معًا.', en: 'Pictures and videos together.' },
      },
      none: { title: { ar: 'بدون', en: 'Nothing' }, hint: { ar: 'لون الخلفية فقط.', en: 'Just the background colour.' } },
    },
  },
  'userScreens.menu.sloganPrimary': { label: { ar: 'عبارة شريط المنيو', en: 'Menu band line' } },
  'userScreens.menu.sloganSecondary': { label: { ar: 'العبارة الثانية', en: 'Second line' } },
  'userScreens.menu.showCalories': { label: { ar: 'إظهار السعرات', en: 'Show calories' } },
  'receipts.documentType': {
    label: { ar: 'نوع الفاتورة', en: 'Receipt type' },
    hideLabel: true,
    icons: { 'simplified-tax-invoice': 'qr', 'order-receipt': 'receipt' },
  },
  'receipts.seller.vatNumber': { label: { ar: 'الرقم الضريبي', en: 'VAT number' } },
  'receipts.seller.crNumber': { label: { ar: 'السجل التجاري', en: 'Commercial registration' }, optional: true },
  'receipts.seller.name': { label: { ar: 'اسم البائع', en: "Seller's name" } },
  'receipts.showLogo': {
    label: { ar: 'الشعار أعلى الفاتورة', en: 'Logo at the top of the receipt' },
    hint: { ar: 'يُطبع أعلى الورقة', en: 'Printed at the top of the paper' },
  },
};

export function guidedField(path: string): KfGuidedField | undefined {
  return GUIDED_FIELDS[path];
}

export function radioHint(path: string, value: string): KfWords | undefined {
  return RADIO_CARDS[path]?.[value];
}

/** A label without its bracketed aside: «كاميرا الجمهور (أندرويد)» → «كاميرا الجمهور». */
export const noBrackets = (text: string): string => text.replace(/\s*[(（][^)）]*[)）]\s*$/, '').trim();

/** How the guided editor names a setting: the guided label, else the catalog's, without brackets. */
export function fieldTitle(prop: KfProperty): KfWords {
  const w = guidedField(prop.path)?.label ?? prop.label;
  return { ar: noBrackets(w.ar), en: noBrackets(w.en) };
}

/**
 * A setting's title in the check panel and Review: its field title, and for the
 * status light's states a prefix, so «خطأ حرج» doesn't read like a real fault.
 */
export function issueLabel(prop: KfProperty): KfWords {
  const { ar, en } = fieldTitle(prop);
  return prop.section === 'hardware' && prop.group === 'led' ? { ar: `ضوء الحالة: ${ar}`, en: `Status light: ${en}` } : { ar, en };
}

/** A picture for the common choices, beside their words. */
const OPTION_ICON: Record<string, string> = {
  restaurant: '🍔',
  cafe: '🧋',
  posters: '🖼',
  images: '🏞',
  video: '🎞',
  mixed: '🎞',
  none: '⬜',
  always: '⚡',
  onRequest: '👆',
  never: '🚫',
  ar: 'ع',
  en: 'EN',
  device: '🌐',
  tax: '🧾',
  order: '🎟',
  taxInvoice: '🧾',
  orderReceipt: '🎟',
  solid: '●',
  blink: '◌',
  pulse: '◎',
};
export function optionIcon(value: string): string {
  return OPTION_ICON[value] ?? '';
}

/** An option's name in the guided looks: the guided name, else the catalog's without brackets. */
export function optionWords(path: string, o: KfOption): KfWords {
  return guidedField(path)?.names?.[o.value] ?? { ar: noBrackets(o.label.ar), en: noBrackets(o.label.en) };
}

/** A choice drawn as the guided dropdown: each option's title and the line under it; null when it isn't one. */
export function dropdownOptions(prop: KfProperty): { value: string; title: KfWords; hint: KfWords }[] | null {
  const map = guidedField(prop.path)?.dropdown;
  if (!map || prop.type !== 'enum') return null;
  return (prop.options ?? []).map((o) => ({
    value: o.value,
    title: map[o.value]?.title ?? o.label,
    hint: map[o.value]?.hint ?? { ar: '', en: '' },
  }));
}

/** The status light's colour choices in All settings: every colour the catalog's states use (any other is picked freely). */
export const LED_COLOURS: readonly { c: string; name: KfWords }[] = [
  { c: '#FF0000', name: { ar: 'أحمر', en: 'Red' } },
  { c: '#FF8000', name: { ar: 'كهرماني', en: 'Amber' } },
  { c: '#00FF00', name: { ar: 'أخضر', en: 'Green' } },
  { c: '#0000FF', name: { ar: 'أزرق', en: 'Blue' } },
];
