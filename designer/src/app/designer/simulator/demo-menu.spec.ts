import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEMO_ADDONS, DEMO_DRINKS, DEMO_PRODUCTS, DemoItem } from './sim-demo';

// The kiosk's Dart checks its menu against the same file (kiosk_app/test/demo_menu_test.dart), so the
// preview's Review demo sells what the kiosk sells, at the same prices.
type Item = Pick<DemoItem, 'id' | 'ar' | 'en' | 'price' | 'kcal' | 'category'>;
const menu = JSON.parse(readFileSync(new URL('../../../../../test-fixtures/demo-menu.json', import.meta.url), 'utf8')) as {
  restaurant: Item[];
  addOns: string[];
  cafe: Item[];
};
const pick = ({ id, ar, en, price, kcal, category }: DemoItem): Item => ({ id, ar, en, price, kcal, category });

describe('the demo menus match the kiosk’s (test-fixtures/demo-menu.json)', () => {
  it('the restaurant: items, order, names, prices, calories and categories', () =>
    expect(DEMO_PRODUCTS.map(pick)).toEqual(menu.restaurant));
  it('the add-ons the pop-up suggests', () => expect(DEMO_ADDONS).toEqual(menu.addOns));
  it('the café: drinks, order, names, prices, calories and categories', () => expect(DEMO_DRINKS.map(pick)).toEqual(menu.cafe));
});
