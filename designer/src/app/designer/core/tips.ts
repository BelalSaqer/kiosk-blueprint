// The 💡 lamp's tips: one per main field of a step, numbered in the order shown.

import { KfWords } from './models';
import { KfStepId } from './steps';

/** The tips (the 💡 lamp), in the order a step shows them; an anchor is a setting's path or a part of a step. */
export const GUIDED_TIPS: Record<KfStepId, { at: string; words: KfWords }[]> = {
  brand: [
    {
      at: 'branding.logo',
      words: {
        ar: 'يظهر الشعار في الكشك وعلى الفاتورة. الخلفية الشفافة أفضل.',
        en: 'The logo shows on the kiosk and on the receipt. A transparent background is best.',
      },
    },
    { at: 'branding.brandName', words: { ar: 'الاسم بالعربي مطلوب.', en: 'The Arabic name is required.' } },
    { at: 'branding.layout', words: { ar: 'يُرتَّب الكشك حسب نوع المحل.', en: 'The kiosk is arranged by the type of place.' } },
  ],
  colors: [
    {
      at: 'colors:rows',
      words: { ar: 'اضغط على اللون لتغييره، وتحته مكان ظهوره.', en: 'Tap a colour to change it; under it is where it shows.' },
    },
    { at: 'colors:banner', words: { ar: 'هنا يظهر تنبيه إذا صعبت قراءة الكتابة.', en: 'A note shows here if text becomes hard to read.' } },
  ],
  welcome: [
    { at: 'userScreens.welcome.title', words: { ar: 'أول عبارة يقرؤها الزبون.', en: 'The first line a customer reads.' } },
    {
      at: 'welcome:orderTypes',
      words: { ar: 'طرق الطلب المتاحة. يمكن اختيار أكثر من طريقة.', en: 'The ways to order. You can choose more than one.' },
    },
    {
      at: 'userScreens.welcome.mediaMode',
      words: {
        ar: 'ما يظهر أعلى الشاشة. عند اختيار صور أو فيديو يظهر مكان الرفع.',
        en: 'What shows at the top of the screen. With pictures or video, a place to upload them appears.',
      },
    },
    {
      at: 'userScreens.welcome.media',
      words: {
        ar: 'اترك أسفل الصورة أو الفيديو (نحو ٢٠٠ بكسل) بلا كتابة، فهناك يظهر «اطلب هنا». الفيديو يُعرض حتى نهايته بدون صوت، والصورة ٦ ثوانٍ افتراضيًا.',
        en: 'Keep the bottom of the picture or video (about 200 px) free of text: "Order here" shows there. A video plays to its end without sound; a picture stays 6 seconds by default.',
      },
    },
  ],
  menu: [
    { at: 'userScreens.menu.sloganPrimary', words: { ar: 'تظهر أعلى المنيو.', en: 'Shows above the menu.' } },
    {
      at: 'userScreens.menu.showCalories',
      words: { ar: 'إظهار السعرات تحت كل صنف أو إخفاؤها.', en: 'Show or hide the calories under each item.' },
    },
  ],
  payment: [
    {
      at: 'receipts.documentType',
      words: { ar: 'الورقة التي يستلمها الزبون بعد الدفع.', en: 'The paper the customer gets after paying.' },
    },
    {
      at: 'receipts.seller.vatNumber',
      words: {
        ar: 'الرقم الضريبي مطلوب للفاتورة الضريبية، والسجل التجاري اختياري.',
        en: 'The VAT number is required for a tax invoice; the commercial registration is optional.',
      },
    },
    {
      at: 'receipts.seller.name',
      words: { ar: 'اسم البائع والعنوان للفاتورة الضريبية فقط.', en: "The seller's name and address are for a tax invoice only." },
    },
    { at: 'receipts.showLogo', words: { ar: 'طباعة الشعار أعلى الفاتورة.', en: 'Print the logo at the top of the receipt.' } },
  ],
  device: [
    {
      at: 'device:intro',
      words: {
        ar: 'هذا جهاز الكشك في المطعم، وعلى شاشته تصميمك. جرّب الطلب منه كأنك زبون.',
        en: 'This is the kiosk in the restaurant, with your design on its screen. Try ordering from it as a customer.',
      },
    },
    {
      at: 'device:parts',
      words: {
        ar: 'اضغط أي جزء في الجهاز أو مفتاحه هنا لتشغيله أو إيقافه، وشاهد أثره على الطلب. يُحفظ التغيير مع التصميم.',
        en: 'Tap any part of the kiosk, or its switch here, to turn it on or off and see the effect on the order. The change is saved with the design.',
      },
    },
  ],
  review: [],
};

/** A step's tips for what it shows now, numbered from 1 in that order. */
export function tipsFor(step: KfStepId, shown: ReadonlySet<string>): { at: string; words: KfWords; n: number }[] {
  return GUIDED_TIPS[step].filter((t) => shown.has(t.at)).map((t, i) => ({ ...t, n: i + 1 }));
}

/**
 * Whether the tips start on. stored: what localStorage holds (null: never chosen,
 * undefined: storage failed); memory: the choice made earlier in this page load.
 */
export function initialTips(stored: string | null | undefined, memory: boolean | null): boolean {
  if (stored === undefined) return memory ?? true;
  return stored !== 'off';
}

/** The tips a step shows for what it shows now: its shown settings (the colours step: its rows and banner), and the later cards. */
export function stepTips(step: KfStepId, shownPaths: readonly string[], later: boolean): { at: string; words: KfWords; n: number }[] {
  const shown = new Set<string>(
    step === 'colors' ? ['colors:rows', 'colors:banner'] : step === 'device' ? ['device:intro', 'device:parts'] : shownPaths,
  );
  if (later) shown.add('welcome:orderTypes');
  return tipsFor(step, shown);
}
