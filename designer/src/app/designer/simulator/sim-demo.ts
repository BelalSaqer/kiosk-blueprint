// The simulator's play mode: a customer's walk through the kiosk with a small
// local cart. Pure: every tap is an action that gives the next state.
// Items and prices are the kiosk's demo menus (kiosk_app/lib/demo/menu_data.dart).
// Every amount is a whole number of halalas (2400 is 24.00 SAR), as in the kiosk
// (lib/order/money.dart): sums of prices are exact, and an amount turns into riyals
// only when it is written (money below).

import { KfWords } from '../core/models';

export type DemoLayout = 'restaurant' | 'cafe';

/** price is in halalas. */
export interface DemoItem {
  id: string;
  ar: string;
  en: string;
  price: number;
  category: number;
  kcal: number;
  art: string;
}

/** The restaurant kiosk's menu, in its order (the simulator's fixed screens use the first six). */
export const DEMO_PRODUCTS: DemoItem[] = [
  { id: 'classic', ar: 'برجر كلاسيك', en: 'Classic burger', price: 2400, kcal: 660, art: '🍔', category: 0 },
  { id: 'double', ar: 'دبل برجر', en: 'Double burger', price: 3100, kcal: 900, art: '🍔', category: 0 },
  { id: 'chicken', ar: 'برجر دجاج', en: 'Chicken burger', price: 2200, kcal: 590, art: '🍗', category: 0 },
  { id: 'steak', ar: 'برجر ستيك', en: 'Steak burger', price: 2900, kcal: 820, art: '🥩', category: 0 },
  { id: 'fries', ar: 'بطاطس وسط', en: 'Medium fries', price: 900, kcal: 340, art: '🍟', category: 1 },
  { id: 'drink', ar: 'مشروب غازي', en: 'Soft drink', price: 700, kcal: 190, art: '🥤', category: 2 },
  { id: 'sundae', ar: 'صنداي', en: 'Sundae', price: 600, kcal: 330, art: '🍦', category: 3 },
  { id: 'rings', ar: 'حلقات بصل', en: 'Onion rings', price: 1100, kcal: 410, art: '🧅', category: 1 },
  { id: 'salad', ar: 'سلطة خضراء', en: 'Garden salad', price: 1400, kcal: 180, art: '🥗', category: 1 },
  { id: 'juice', ar: 'عصير برتقال', en: 'Orange juice', price: 900, kcal: 150, art: '🍊', category: 2 },
  { id: 'water', ar: 'مياه', en: 'Water', price: 300, kcal: 0, art: '💧', category: 2 },
  { id: 'cookie', ar: 'كوكيز', en: 'Cookie', price: 500, kcal: 220, art: '🍪', category: 3 },
];

/** The add-ons the pop-up suggests after a meal is added. */
export const DEMO_ADDONS = ['fries', 'drink', 'sundae'];

/** The café kiosk's drinks, in its order (the simulator's fixed screens use the first six). */
export const DEMO_DRINKS: DemoItem[] = [
  {
    id: 'brown-sugar',
    ar: 'شاي بالحليب والسكر البني مع اللؤلؤ',
    en: 'Brown Sugar Milk Tea with Pearls',
    price: 2600,
    category: 0,
    kcal: 180,
    art: '🧋',
  },
  { id: 'black-milk', ar: 'شاي أسود بالحليب مع اللؤلؤ', en: 'Black Milk Tea with Pearls', price: 2200, category: 0, kcal: 220, art: '🧋' },
  {
    id: 'creme-brulee',
    ar: 'كريم بروليه بالسكر البني واللؤلؤ',
    en: 'Creme Brulee Brown Sugar Milk Tea',
    price: 2900,
    category: 0,
    kcal: 260,
    art: '🍮',
  },
  { id: 'pistachio', ar: 'فستق بالحليب مع اللؤلؤ', en: 'Pistachio Milk Tea with Pearls', price: 2800, category: 0, kcal: 300, art: '🥜' },
  { id: 'taro', ar: 'تارو بالحليب مع رغوة الحليب', en: 'Taro Milk Tea with Milk Foam', price: 2700, category: 0, kcal: 340, art: '🍠' },
  {
    id: 'matcha',
    ar: 'ماتشا بالحليب مع رغوة الحليب',
    en: 'Matcha Milk Tea with Milk Foam',
    price: 2700,
    category: 0,
    kcal: 380,
    art: '🍵',
  },
  { id: 'mango', ar: 'شاي المانجو الأخضر', en: 'Mango Green Tea', price: 2100, category: 1, kcal: 150, art: '🥭' },
  { id: 'passion', ar: 'شاي الباشن فروت', en: 'Passion Fruit Green Tea', price: 2100, category: 1, kcal: 140, art: '🍹' },
  { id: 'strawberry', ar: 'شاي الفراولة', en: 'Strawberry Tea', price: 2200, category: 1, kcal: 160, art: '🍓' },
  { id: 'cookie-frappe', ar: 'فرابيه كوكيز', en: 'Cookie Frappé', price: 2700, category: 2, kcal: 420, art: '🍪' },
  { id: 'mango-frappe', ar: 'فرابيه مانجو', en: 'Mango Frappé', price: 2500, category: 2, kcal: 330, art: '🥤' },
  { id: 'jasmine', ar: 'شاي الياسمين الأخضر', en: 'Jasmine Green Tea', price: 1600, category: 3, kcal: 10, art: '🍵' },
  { id: 'oolong', ar: 'شاي أولونغ', en: 'Oolong Tea', price: 1600, category: 3, kcal: 10, art: '🫖' },
  { id: 'hot-milk-tea', ar: 'شاي بالحليب ساخن', en: 'Hot Milk Tea', price: 2000, category: 4, kcal: 210, art: '☕' },
  { id: 'hot-ginger', ar: 'شاي الزنجبيل ساخن', en: 'Hot Ginger Tea', price: 1800, category: 4, kcal: 90, art: '🍋' },
];

/** The café's sugar step (the one customise step the simulator draws). */
export const DEMO_SUGAR: KfWords[] = [
  { ar: 'بدون', en: 'None' },
  { ar: 'ربع', en: 'Quarter' },
  { ar: 'متوسط', en: 'Half' },
  { ar: 'ثلاثة أرباع', en: 'Three quarters' },
  { ar: 'كامل', en: 'Full' },
];
const FULL_SUGAR = DEMO_SUGAR.length - 1;

/** unit is in halalas. */
export interface DemoLine {
  id: string;
  ar: string;
  en: string;
  unit: number;
  qty: number;
  art: string;
  note: KfWords | null;
}

export interface DemoState {
  layout: DemoLayout;
  screen: string;
  cart: DemoLine[];
  /** The menu's category. */
  category: number;
  /** Restaurant: the add-ons ticked in the pop-up. */
  picked: string[];
  /** Café: the drink being customised, and its sugar. */
  drink: string | null;
  sugar: number;
  /** «تعديل»: the cart line being edited (its add-ons or its sugar), else null. */
  editing: number | null;
}

const itemsOf = (layout: DemoLayout) => (layout === 'cafe' ? DEMO_DRINKS : DEMO_PRODUCTS);
export const demoItem = (layout: DemoLayout, id: string | null) => itemsOf(layout).find((x) => x.id === id) ?? null;
/** The items of a menu category. */
export const demoMenu = (layout: DemoLayout, category: number) => itemsOf(layout).filter((x) => x.category === category);

/** Adds one of an item; the same item with the same choice adds to its line. */
export function addLine(cart: readonly DemoLine[], item: DemoItem, note: KfWords | null = null): DemoLine[] {
  const i = cart.findIndex((l) => l.id === item.id && l.note?.en === note?.en);
  if (i >= 0) return cart.map((l, k) => (k === i ? { ...l, qty: l.qty + 1 } : l));
  return [...cart, { id: item.id, ar: item.ar, en: item.en, unit: item.price, qty: 1, art: item.art, note }];
}
/** − / +: a line that reaches 0 goes. */
export function changeQty(cart: readonly DemoLine[], index: number, delta: number): DemoLine[] {
  return cart.flatMap((l, k) => (k !== index ? [l] : l.qty + delta > 0 ? [{ ...l, qty: l.qty + delta }] : []));
}
export const removeLine = (cart: readonly DemoLine[], index: number): DemoLine[] => cart.filter((_, k) => k !== index);
/** «تعديل» on a drink: its line takes the new choice, joining a line that already has it. */
export function reChoose(cart: readonly DemoLine[], index: number, note: KfWords | null): DemoLine[] {
  const line = cart[index];
  if (!line) return [...cart];
  const twin = cart.findIndex((l, k) => k !== index && l.id === line.id && l.note?.en === note?.en);
  if (twin < 0) return cart.map((l, k) => (k === index ? { ...l, note } : l));
  return cart.flatMap((l, k) => (k === index ? [] : k === twin ? [{ ...l, qty: l.qty + line.qty }] : [l]));
}
export const cartCount = (cart: readonly DemoLine[]) => cart.reduce((n, l) => n + l.qty, 0);
export const cartTotal = (cart: readonly DemoLine[]) => cart.reduce((s, l) => s + l.unit * l.qty, 0);

/** An amount in halalas with two decimals, Latin digits: 9400 → "94.00" (money in the kiosk). */
export function money(halalas: number): string {
  const h = Math.abs(halalas);
  return `${halalas < 0 ? '-' : ''}${Math.trunc(h / 100)}.${String(h % 100).padStart(2, '0')}`;
}
/**
 * VAT inside a price that includes it: total × 15 ÷ 115, rounded to the nearest halala, in whole
 * numbers (vatIncluded in the kiosk). Never exactly half a halala: 30 × total is a multiple of 10 and 115 is not.
 */
export const vatIncluded = (total: number) => Math.floor((total * 30 + 115) / 230);

const sugarNote = (i: number): KfWords => DEMO_SUGAR[i];

/** The fixed screens' carts (pick mode); every number they show is worked out from these lines. */
export const FIXED_RESTAURANT_CART: DemoLine[] = DEMO_PRODUCTS.slice(0, 3).map((p, i) => ({
  id: p.id,
  ar: p.ar,
  en: p.en,
  unit: p.price,
  qty: i === 0 ? 2 : 1,
  art: p.art,
  note: { ar: 'وسط، بدون بصل', en: 'Medium, no onion' },
}));
export const FIXED_CAFE_CART: DemoLine[] = [
  {
    id: DEMO_DRINKS[0].id,
    ar: DEMO_DRINKS[0].ar,
    en: DEMO_DRINKS[0].en,
    unit: 3300,
    qty: 1,
    art: DEMO_DRINKS[0].art,
    note: { ar: 'كبير جدًا · كامل · لؤلؤ', en: 'Extra large · Full · Pearls' },
  },
  {
    id: DEMO_DRINKS[1].id,
    ar: DEMO_DRINKS[1].ar,
    en: DEMO_DRINKS[1].en,
    unit: 3000,
    qty: 1,
    art: DEMO_DRINKS[1].art,
    note: { ar: 'كبير جدًا · كامل', en: 'Extra large · Full' },
  },
];

/** A demo cart that makes sense on a screen a chip jumps to. */
export function demoStart(layout: DemoLayout, screen: string): DemoState {
  const s: DemoState = { layout, screen, cart: [], category: 0, picked: [], drink: null, sugar: FULL_SUGAR, editing: null };
  const first = itemsOf(layout)[0],
    second = itemsOf(layout)[1];
  if (screen === 'addOns') {
    if (layout === 'cafe') s.drink = first.id;
    else s.cart = addLine([], first);
  } else if (['cart', 'payment', 'paymentFailed', 'confirmation', 'receipt', 'idle'].includes(screen)) {
    s.cart =
      layout === 'cafe'
        ? addLine(addLine([], first, sugarNote(FULL_SUGAR)), second, sugarNote(2))
        : addLine(addLine(addLine([], first), first), second);
  }
  return s;
}

/**
 * The next state after a tap. Actions: start, home, cat:<n>, add:<id> (restaurant),
 * pick:<id>, addons:add, addons:skip, drink:<id> (café), sugar:<n>, customise:done,
 * customise:close, cart, menu, qty:<i>:<±1>, remove:<i>, checkout, pay, print.
 */
export function demoStep(s: DemoState, action: string): DemoState {
  const [verb, a, b] = action.split(':');
  const to = (screen: string, more: Partial<DemoState> = {}): DemoState => ({ ...s, ...more, screen });
  switch (verb) {
    case 'start':
      return to('menu', { category: 0 });
    case 'home':
      return demoStart(s.layout, 'welcome');
    case 'cat':
      return to(s.screen, { category: Number(a) || 0 });
    case 'add': {
      const item = demoItem(s.layout, a);
      if (!item) return s;
      const cart = addLine(s.cart, item);
      // A meal opens the add-ons pop-up, as on the kiosk.
      return item.category === 0 ? to('addOns', { cart, picked: [] }) : to(s.screen, { cart });
    }
    case 'pick':
      return to(s.screen, { picked: s.picked.includes(a) ? s.picked.filter((x) => x !== a) : [...s.picked, a] });
    case 'edit': {
      const line = s.cart[Number(a)];
      if (!line) return s;
      if (s.layout === 'cafe') {
        const sugar = DEMO_SUGAR.findIndex((x) => x.en === line.note?.en);
        return to('addOns', { drink: line.id, sugar: sugar >= 0 ? sugar : FULL_SUGAR, editing: Number(a) });
      }
      return to('addOns', { picked: [], editing: Number(a) });
    }
    case 'addons': {
      const back = s.editing !== null ? 'cart' : 'menu';
      if (a !== 'add') return to(back, { picked: [], editing: null });
      let cart = s.cart;
      for (const id of DEMO_ADDONS) {
        const item = demoItem(s.layout, id);
        if (item && s.picked.includes(id)) cart = addLine(cart, item);
      }
      return to(back, { cart, picked: [], editing: null });
    }
    case 'drink':
      return demoItem(s.layout, a) ? to('addOns', { drink: a, sugar: FULL_SUGAR }) : s;
    case 'sugar':
      return to(s.screen, { sugar: Math.max(0, Math.min(FULL_SUGAR, Number(a) || 0)) });
    case 'customise': {
      const item = demoItem(s.layout, s.drink);
      const back = s.editing !== null ? 'cart' : 'menu';
      if (a !== 'done' || !item) return to(back, { drink: null, editing: null });
      if (s.editing === null) return to('menu', { cart: addLine(s.cart, item, sugarNote(s.sugar)), drink: null });
      return to('cart', { cart: reChoose(s.cart, s.editing, sugarNote(s.sugar)), drink: null, editing: null });
    }
    case 'cart':
      return to('cart');
    case 'menu':
      return to('menu');
    case 'qty':
      return to(s.screen, { cart: changeQty(s.cart, Number(a), Number(b)) });
    case 'remove':
      return to(s.screen, { cart: removeLine(s.cart, Number(a)) });
    case 'checkout':
      return s.cart.length ? to('payment') : s;
    case 'pay':
      return to('confirmation');
    case 'print':
      return to('receipt');
    default:
      return s;
  }
}

/** The pill under the device: what to try on the screen shown, with the kiosk's own button words. */
export function playHint(layout: DemoLayout, screen: string, arabic: boolean, card = true): string {
  const t = (ar: string, en: string) => (arabic ? ar : en);
  switch (screen) {
    case 'welcome':
      return layout === 'cafe'
        ? t('اضغط «تناول هنا» أو «سفري»', 'Tap "Dine In" or "Take Away"')
        : t('اضغط «تناول هنا» أو «سفري»', 'Tap "Dine in" or "Take away"');
    case 'menu':
      return layout === 'cafe'
        ? t('اضغط مشروب عشان تختاره', 'Tap a drink to choose it')
        : t('اضغط صنف عشان تضيفه', 'Tap an item to add it');
    case 'addOns':
      return layout === 'cafe'
        ? t('اختر نسبة السكر وكمّل', 'Pick the sugar level, then carry on')
        : t('اختر الإضافات اللي تبيها وكمّل', 'Pick the add-ons you want, then carry on');
    case 'cart':
      return t('غيّر الكميات أو كمّل للدفع', 'Change the quantities, or go on to pay');
    case 'payment':
      return card
        ? t('اختر «ادفع بالبطاقة التجريبية»', 'Choose "Pay with the demo card"')
        : t('اضغط «ادفع عند الكاشير»', 'Tap "Pay at the cashier"');
    case 'confirmation':
      return t('اضغط «العودة للبداية» عشان تبدأ من جديد', 'Tap "Back to the start" to begin again');
    case 'receipt':
      return t('اضغط الفاتورة عشان ترجع للبداية', 'Tap the receipt to start again');
    default:
      return t('جرّب الكشك كأنك زبون', 'Try the kiosk as a customer');
  }
}
