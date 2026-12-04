// The café drinks' art on the phone, by drink id (the mockup's where it gives
// one). The kiosk draws its cups; the demo menu and the design files carry no
// drink art, so nothing here changes what a design holds or how it loads.

import '../../demo/menu_data.dart';
import '../../order/cart.dart';

const phoneDrinkArt = {
  'brown-sugar': '🧋',
  'black-milk': '🧋',
  'creme-brulee': '🍮',
  'pistachio': '🥜',
  'taro': '🍠',
  'matcha': '🍵',
  'mango': '🥭',
  'passion': '🍹',
  'strawberry': '🍓',
  'cookie-frappe': '🍪',
  'mango-frappe': '🥤',
  'jasmine': '🍵',
  'oolong': '🫖',
  'hot-milk-tea': '☕',
  'hot-ginger': '🍋',
};

/// A drink's art: its own, else its category's.
String drinkArt(Drink d) => phoneDrinkArt[d.id] ?? (d.category < cafeCategories.length ? cafeCategories[d.category].art : '🧋');

/// A cart line's art: a café drink's own (the kiosk's lines carry a cup marker), else the line's.
String lineArt(CartLine l) {
  final id = l.cafe?.drinkId;
  if (id == null) return l.art;
  for (final d in cafeDrinks) {
    if (d.id == id) return drinkArt(d);
  }
  return l.art;
}
