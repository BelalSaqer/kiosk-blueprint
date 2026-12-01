// The «جهاز الكشك» step: the kiosk's parts, each bound to a saved setting, and what the step says about them.

import { getPath } from './catalog';
import { KfWords } from './models';

export type KfDevicePartId = 'sensor' | 'camera' | 'light' | 'printer' | 'scanner' | 'payment';
/** The status light states the step can preview on the drawing. */
export type KfLedPreview = 'ready' | 'busy' | 'paymentProcessing' | 'paperOut';

export interface KfDevicePart {
  id: KfDevicePartId;
  /** The setting the part's switch writes (true / false). */
  path: string;
  icon: string;
  name: KfWords;
  /** The row's one-line description (shown with the tips). */
  line: KfWords;
}

export const DEVICE_PARTS: readonly KfDevicePart[] = [
  {
    id: 'sensor',
    path: 'hardware.presenceSensor.enabled',
    icon: 'presenceSensor',
    name: { ar: 'حساس الحضور', en: 'Presence sensor' },
    line: {
      ar: 'يرصد اقتراب الزبون (من نصف متر إلى متر ونصف تقريبًا) ويشغّل حركة الترحيب.',
      en: 'Notices a customer coming close (about half a metre to one and a half) and starts the welcome animation.',
    },
  },
  {
    id: 'camera',
    path: 'hardware.camera.enabled',
    icon: 'camera',
    name: { ar: 'الكاميرا', en: 'Camera' },
    line: {
      ar: 'تقدّر عمر الزبون تقريبًا لترتيب إعلانات الترحيب، ولا تحفظ صورًا. (أندرويد فقط)',
      en: 'Estimates the customer’s age roughly to order the welcome ads, and keeps no pictures. (Android only)',
    },
  },
  {
    id: 'light',
    path: 'hardware.statusLed.enabled',
    icon: 'statusLed',
    name: { ar: 'ضوء الحالة', en: 'Status light' },
    line: {
      ar: 'ضوء ملوّن أعلى الجهاز يبيّن للموظف حالة الكشك من بعيد.',
      en: 'A coloured light on top of the kiosk that shows staff its state from afar.',
    },
  },
  {
    id: 'printer',
    path: 'hardware.printer.enabled',
    icon: 'printer',
    name: { ar: 'طابعة الفواتير', en: 'Receipt printer' },
    line: { ar: 'طابعة حرارية ٣ إنش تطبع الفاتورة بعد الدفع.', en: 'A 3-inch thermal printer that prints the receipt after payment.' },
  },
  {
    id: 'scanner',
    path: 'hardware.scanner.enabled',
    icon: 'scanner',
    name: { ar: 'ماسح الباركود', en: 'Barcode scanner' },
    line: { ar: 'يقرأ الباركود ورمز QR، مثل الكوبونات.', en: 'Reads barcodes and QR codes, such as coupons.' },
  },
  {
    id: 'payment',
    path: 'hardware.payment.enabled',
    icon: 'payment',
    name: { ar: 'جهاز الدفع', en: 'Payment device' },
    line: {
      ar: 'الدفع بالبطاقة عبر جهاز الدفع أ، أو قارئ البطاقات المدمج على أندرويد.',
      en: 'Card payment through card terminal A, or the built-in card reader on Android.',
    },
  },
];

export const devicePart = (id: KfDevicePartId): KfDevicePart => DEVICE_PARTS.find((p) => p.id === id)!;

/** A choice the step offers under a part, written to a setting. */
export interface KfDeviceChoice {
  value: string;
  label: KfWords;
  short?: KfWords;
}

export const PRINT_WHEN: { path: string; title: KfWords; choices: readonly KfDeviceChoice[] } = {
  path: 'hardware.printer.autoPrint',
  title: { ar: 'متى تطبع؟', en: 'When does it print?' },
  choices: [
    { value: 'always', label: { ar: 'تلقائيًا بعد الدفع', en: 'Automatically after payment' } },
    { value: 'onRequest', label: { ar: 'عند طلب الزبون', en: 'When the customer asks' } },
  ],
};
export const PAYMENT_PROVIDER: { path: string; title: KfWords; choices: readonly KfDeviceChoice[] } = {
  path: 'hardware.payment.provider',
  title: { ar: 'نوع جهاز الدفع', en: 'Payment device type' },
  choices: [
    { value: 'terminal-a', label: { ar: 'جهاز الدفع أ', en: 'Card terminal A' } },
    {
      value: 'built-in-reader',
      label: { ar: 'قارئ البطاقات المدمج (أندرويد)', en: 'Built-in card reader (Android)' },
      short: { ar: 'القارئ المدمج', en: 'Built-in reader' },
    },
  ],
};
export const LED_CHIPS: readonly { id: KfLedPreview; label: KfWords }[] = [
  { id: 'ready', label: { ar: 'جاهز', en: 'Ready' } },
  { id: 'busy', label: { ar: 'طلب جارٍ', en: 'Order in progress' } },
  { id: 'paymentProcessing', label: { ar: 'الجهاز قيد الاستخدام', en: 'Device in use' } },
  { id: 'paperOut', label: { ar: 'نفد الورق', en: 'Out of paper' } },
];

/** Whether a part is on in the design (an unset switch counts as off). */
export const partOn = (draft: unknown, part: KfDevicePart): boolean => getPath(draft, part.path) === true;

/** The status under a part's name: «مطفأ», «يعمل», or «يعمل · جاهز» / «يعمل · جهاز الدفع أ» for the light and the payment device. */
export function partStatus(draft: unknown, part: KfDevicePart, led: KfLedPreview): KfWords {
  if (!partOn(draft, part)) return { ar: 'مطفأ', en: 'Off' };
  const on = { ar: 'يعمل', en: 'On' };
  let extra: KfWords | undefined;
  if (part.id === 'light') extra = LED_CHIPS.find((c) => c.id === led)?.label;
  if (part.id === 'payment') {
    const c = PAYMENT_PROVIDER.choices.find((x) => x.value === getPath(draft, PAYMENT_PROVIDER.path)) ?? PAYMENT_PROVIDER.choices[0];
    extra = c.short ?? c.label;
  }
  return extra ? { ar: `${on.ar} · ${extra.ar}`, en: `${on.en} · ${extra.en}` } : on;
}

/** The colour the drawing's light shows: the state's colour from the design, or grey while the light is off. */
export function ledColor(draft: unknown, led: KfLedPreview): string | null {
  if (getPath(draft, 'hardware.statusLed.enabled') !== true) return null;
  const c = getPath(draft, `ledStates.signals.${led}.color`);
  return typeof c === 'string' ? c : null;
}

/** Whether the receipt comes out of the drawing's printer slot: printer on, printing automatically, on the screens after payment. */
export function receiptOut(draft: unknown, screen: string): boolean {
  return (
    getPath(draft, 'hardware.printer.enabled') === true &&
    getPath(draft, 'hardware.printer.autoPrint') !== 'onRequest' &&
    (screen === 'confirmation' || screen === 'receipt')
  );
}
