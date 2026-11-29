import { describe, expect, it } from 'vitest';
import {
  DEMO_DRINKS, DEMO_PRODUCTS, DemoState, FIXED_CAFE_CART, FIXED_RESTAURANT_CART, reChoose, addLine, cartCount, cartTotal, changeQty, demoMenu, demoStart, demoStep, playHint, removeLine, 
} from './sim-demo';
import { SimCtx } from './sim-context';
import { KfObject } from '../core/models';

const walk = (s: DemoState, ...actions: string[]) => actions.reduce((x, a) => demoStep(x, a), s);
const lines = (s: DemoState) => s.cart.map((l) => `${l.id}×${l.qty}${l.note ? ' ' + l.note.en : ''}`);

describe('the demo menus', () => {
  it('start with the items the fixed screens show, in the same order', () => {
    expect(DEMO_PRODUCTS.slice(0, 6).map((p) => [p.en, p.price])).toEqual([
      ['Classic burger', 24], ['Double burger', 31], ['Chicken burger', 22], ['Steak burger', 29], ['Medium fries', 9], ['Soft drink', 7]]);
    expect(DEMO_DRINKS.slice(0, 2).map((p) => [p.en, p.price])).toEqual([['Brown Sugar Milk Tea with Pearls', 26], ['Black Milk Tea with Pearls', 22]]);
  });
  it('have the kiosk\'s 12 products and 15 drinks', () => {
    expect(DEMO_PRODUCTS.length).toBe(12);
    expect(DEMO_DRINKS.length).toBe(15);
  });
  it('group by category', () => {
    expect(demoMenu('restaurant', 1).map((p) => p.id)).toEqual(['fries', 'rings', 'salad']);
    expect(demoMenu('cafe', 4).map((p) => p.id)).toEqual(['hot-milk-tea', 'hot-ginger']);
  });
});

describe('the cart', () => {
  const [classic, double] = DEMO_PRODUCTS;
  it('adds to a line with the same item and choice', () => {
    const c = addLine(addLine(addLine([], classic), classic), double);
    expect(c.map((l) => [l.id, l.qty])).toEqual([['classic', 2], ['double', 1]]);
  });
  it('keeps a drink with another sugar on its own line', () => {
    const tea = DEMO_DRINKS[0];
    const c = addLine(addLine([], tea, { ar: 'كامل', en: 'Full' }), tea, { ar: 'ربع', en: 'Quarter' });
    expect(c.length).toBe(2);
  });
  it('counts and totals: 2 × 24 + 31 = 79', () => {
    const c = addLine(addLine(addLine([], classic), classic), double);
    expect(cartCount(c)).toBe(3);
    expect(cartTotal(c)).toBe(79);
  });
  it('removes a line at 0, or on 🗑', () => {
    const c = addLine(addLine([], classic), double);
    expect(changeQty(c, 1, -1).map((l) => l.id)).toEqual(['classic']);
    expect(changeQty(c, 0, 1)[0].qty).toBe(2);
    expect(removeLine(c, 0).map((l) => l.id)).toEqual(['double']);
  });
});

describe('a restaurant walk', () => {
  const start = demoStart('restaurant', 'welcome');
  it('order type → menu → a meal opens the add-ons → add fries → cart → pay → confirmation → receipt → welcome', () => {
    const steps: [string, string][] = [['start', 'menu'], ['add:classic', 'addOns'], ['pick:fries', 'addOns'], ['addons:add', 'menu'], ['cart', 'cart'],
      ['checkout', 'payment'], ['pay', 'confirmation'], ['print', 'receipt'], ['home', 'welcome']];
    let s = start;
    for (const [action, screen] of steps) { s = demoStep(s, action); expect(s.screen, action).toBe(screen); }
    expect(s.cart).toEqual([]);
  });
  it('a side stays on the menu; skipping the add-ons adds nothing', () => {
    expect(walk(start, 'start', 'cat:1', 'add:fries').screen).toBe('menu');
    expect(lines(walk(start, 'start', 'add:double', 'pick:drink', 'addons:skip'))).toEqual(['double×1']);
  });
  it('ticking an add-on twice unticks it', () => expect(walk(start, 'start', 'add:classic', 'pick:fries', 'pick:fries').picked).toEqual([]));
  it('can\'t check out an empty cart', () => expect(walk(start, 'start', 'cart', 'checkout').screen).toBe('cart'));
});

describe('a café walk', () => {
  const start = demoStart('cafe', 'welcome');
  it('a drink opens the sugar step; its choice goes on the line', () => {
    const s = walk(start, 'start', 'drink:taro', 'sugar:1', 'customise:done');
    expect(s.screen).toBe('menu');
    expect(lines(s)).toEqual(['taro×1 Quarter']);
  });
  it('✕ closes the sheet without adding', () => expect(walk(start, 'start', 'drink:taro', 'customise:close').cart).toEqual([]));
  it('cart − to 0 removes the drink', () => expect(walk(start, 'start', 'drink:taro', 'customise:done', 'cart', 'qty:0:-1').cart).toEqual([]));
});

describe('the demo a chip jumps to', () => {
  it('starts empty on welcome and menu', () => {
    for (const sc of ['welcome', 'menu']) expect(demoStart('restaurant', sc).cart).toEqual([]);
  });
  it('opens the add-ons on a meal, or the sugar step on a drink', () => {
    expect(lines(demoStart('restaurant', 'addOns'))).toEqual(['classic×1']);
    expect(demoStart('cafe', 'addOns').drink).toBe('brown-sugar');
  });
  it('has two lines from the cart on', () => {
    for (const sc of ['cart', 'payment', 'confirmation', 'receipt']) {
      expect(lines(demoStart('restaurant', sc)), sc).toEqual(['classic×2', 'double×1']);
      expect(lines(demoStart('cafe', sc)), sc).toEqual(['brown-sugar×1 Full', 'black-milk×1 Half']);
    }
  });
});

describe('playHint', () => {
  it('uses the kiosk\'s own button words', () => {
    expect(playHint('restaurant', 'welcome', true)).toBe('اضغط «تناول هنا» أو «سفري»');
    expect(playHint('restaurant', 'welcome', false)).toBe('Tap "Dine in" or "Take away"');
    expect(playHint('cafe', 'welcome', false)).toBe('Tap "Dine In" or "Take Away"');
  });
  it('says what to do on each screen of the walk', () => {
    expect(playHint('restaurant', 'menu', true)).toBe('اضغط صنف عشان تضيفه');
    expect(playHint('cafe', 'menu', true)).toBe('اضغط مشروب عشان تختاره');
    expect(playHint('cafe', 'addOns', true)).toBe('اختر نسبة السكر وكمّل');
    for (const sc of ['cart', 'payment', 'confirmation', 'receipt']) expect(playHint('restaurant', sc, true)).not.toBe(playHint('restaurant', 'idle', true));
  });
});

describe('the fixed screens add up', () => {
  it('restaurant: 2 × 24 + 31 + 22 = 101, 4 items', () => {
    expect(cartTotal(FIXED_RESTAURANT_CART)).toBe(101);
    expect(cartCount(FIXED_RESTAURANT_CART)).toBe(4);
  });
  it('café: 33 + 30 = 63, 2 drinks', () => {
    expect(cartTotal(FIXED_CAFE_CART)).toBe(63);
    expect(cartCount(FIXED_CAFE_CART)).toBe(2);
  });
});

describe('«تعديل» in the demo cart', () => {
  it('restaurant: opens the meal\'s add-ons, adds the ticked ones, and goes back to the cart without a second meal', () => {
    const s = walk(demoStart('restaurant', 'cart'), 'edit:0', 'pick:fries', 'addons:add');
    expect(s.screen).toBe('cart');
    expect(lines(s)).toEqual(['classic×2', 'double×1', 'fries×1']);
  });
  it('restaurant: skipping goes back to the cart unchanged', () => {
    expect(walk(demoStart('restaurant', 'cart'), 'edit:1', 'addons:skip').screen).toBe('cart');
  });
  it('café: opens the sugar step on that drink, with its sugar', () => {
    const s = walk(demoStart('cafe', 'cart'), 'edit:1');
    expect([s.screen, s.drink, s.sugar]).toEqual(['addOns', 'black-milk', 2]);
  });
  it('café: «كمّل» changes that line\'s sugar instead of adding a drink', () => {
    const s = walk(demoStart('cafe', 'cart'), 'edit:1', 'sugar:0', 'customise:done');
    expect([s.screen, ...lines(s)]).toEqual(['cart', 'brown-sugar×1 Full', 'black-milk×1 None']);
  });
  it('café: ✕ goes back to the cart unchanged', () => {
    const s = walk(demoStart('cafe', 'cart'), 'edit:0', 'sugar:1', 'customise:close');
    expect([s.screen, ...lines(s)]).toEqual(['cart', 'brown-sugar×1 Full', 'black-milk×1 Half']);
  });
  it('joins a line that already has the new choice', () => {
    const c = reChoose(FIXED_CAFE_CART.map((l) => ({ ...l, id: 'x', note: l === FIXED_CAFE_CART[0] ? { ar: 'أ', en: 'A' } : { ar: 'ب', en: 'B' } })), 1, { ar: 'أ', en: 'A' });
    expect(c.map((l) => [l.note?.en, l.qty])).toEqual([['A', 2]]);
  });
});

describe('the payment device', () => {
  const ctx = (hardware: Record<string, unknown>) => { const c = new SimCtx(); c.draft = { hardware } as KfObject; return c; };
  it('card payment stays on for a design without the setting', () => {
    expect(ctx({}).cardOn()).toBe(true);
    expect(ctx({ payment: { enabled: false } }).cardOn()).toBe(false);
  });
  it('the card line follows the provider', () => {
    expect(ctx({ payment: { enabled: true, provider: 'terminal-a' } }).cardHint()).toBe('قرّب البطاقة من جهاز الدفع');
    expect(ctx({ payment: { enabled: true, provider: 'built-in-reader' } }).cardHint()).toBe('قرّب البطاقة من الجهاز');
  });
  it('without the card, the hint asks for the cashier and «pay» still confirms the order', () => {
    expect(playHint('restaurant', 'payment', true, false)).toBe('اضغط «ادفع عند الكاشير»');
    expect(playHint('restaurant', 'payment', true)).not.toBe(playHint('restaurant', 'payment', true, false));
    expect(walk(demoStart('cafe', 'payment'), 'pay').screen).toBe('confirmation');
  });
});
