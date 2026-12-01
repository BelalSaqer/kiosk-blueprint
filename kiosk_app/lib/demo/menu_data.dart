// The demo menus the kiosk shows (the simulator's sample items, with emoji
// art), prices in halalas (2400 is 24.00 SAR) including VAT. Nothing here comes from a real menu.

import '../design/catalog.dart' show Words;

class MenuCategory {
  const MenuCategory(this.name, this.art);
  final Words name;
  final String art;
}

/// A restaurant item.
class Product {
  const Product(this.id, this.name, this.price, this.kcal, this.art, this.category);
  final String id;
  final Words name;
  final int price;
  final int kcal;
  final String art;
  final int category;
}

const restaurantCategories = [
  MenuCategory(Words('برجر', 'Burgers'), '🍔'),
  MenuCategory(Words('أطباق جانبية', 'Sides'), '🍟'),
  MenuCategory(Words('المشروبات', 'Drinks'), '🥤'),
  MenuCategory(Words('الحلى', 'Desserts'), '🍦'),
];

const restaurantProducts = [
  Product('classic', Words('برجر كلاسيك', 'Classic burger'), 2400, 660, '🍔', 0),
  Product('double', Words('دبل برجر', 'Double burger'), 3100, 900, '🍔', 0),
  Product('chicken', Words('برجر دجاج', 'Chicken burger'), 2200, 590, '🍗', 0),
  Product('steak', Words('برجر ستيك', 'Steak burger'), 2900, 820, '🥩', 0),
  Product('fries', Words('بطاطس وسط', 'Medium fries'), 900, 340, '🍟', 1),
  Product('drink', Words('مشروب غازي', 'Soft drink'), 700, 190, '🥤', 2),
  Product('sundae', Words('صنداي', 'Sundae'), 600, 330, '🍦', 3),
  Product('rings', Words('حلقات بصل', 'Onion rings'), 1100, 410, '🧅', 1),
  Product('salad', Words('سلطة خضراء', 'Garden salad'), 1400, 180, '🥗', 1),
  Product('juice', Words('عصير برتقال', 'Orange juice'), 900, 150, '🍊', 2),
  Product('water', Words('مياه', 'Water'), 300, 0, '💧', 2),
  Product('cookie', Words('كوكيز', 'Cookie'), 500, 220, '🍪', 3),
];

/// The add-ons the pop-up suggests after a meal is added: fries, a drink, a sundae.
const restaurantAddOnIds = ['fries', 'drink', 'sundae'];

/// The meals the menu's band and the welcome posters show, in turn.
const restaurantFeatured = ['classic', 'double', 'chicken', 'steak'];

Product productById(String id) => restaurantProducts.firstWhere((p) => p.id == id);

List<Product> productsIn(int category) => [
  for (final p in restaurantProducts)
    if (p.category == category) p,
];

// ── Café ──────────────────────────────────────────────────────────────────

class Drink {
  const Drink(this.id, this.name, this.price, this.category, {this.kcal = 220});
  final String id;
  final Words name;
  final int price;
  final int category;
  final int kcal;
}

const cafeCategories = [
  MenuCategory(Words('شاي بالحليب', 'Milk Tea'), '🧋'),
  MenuCategory(Words('شاي بالفواكه', 'Fruit Tea'), '🍹'),
  MenuCategory(Words('فرابيه', 'Frappé'), '🥤'),
  MenuCategory(Words('الشاي الأصلي', 'Brewed Tea'), '🍵'),
  MenuCategory(Words('ساخن', 'Hot'), '☕'),
];

/// The hot drinks' category: no ice and no extras.
const cafeHotCategory = 4;

const cafeDrinks = [
  Drink('brown-sugar', Words('شاي بالحليب والسكر البني مع اللؤلؤ', 'Brown Sugar Milk Tea with Pearls'), 2600, 0, kcal: 180),
  Drink('black-milk', Words('شاي أسود بالحليب مع اللؤلؤ', 'Black Milk Tea with Pearls'), 2200, 0, kcal: 220),
  Drink('creme-brulee', Words('كريم بروليه بالسكر البني واللؤلؤ', 'Creme Brulee Brown Sugar Milk Tea'), 2900, 0, kcal: 260),
  Drink('pistachio', Words('فستق بالحليب مع اللؤلؤ', 'Pistachio Milk Tea with Pearls'), 2800, 0, kcal: 300),
  Drink('taro', Words('تارو بالحليب مع رغوة الحليب', 'Taro Milk Tea with Milk Foam'), 2700, 0, kcal: 340),
  Drink('matcha', Words('ماتشا بالحليب مع رغوة الحليب', 'Matcha Milk Tea with Milk Foam'), 2700, 0, kcal: 380),
  Drink('mango', Words('شاي المانجو الأخضر', 'Mango Green Tea'), 2100, 1, kcal: 150),
  Drink('passion', Words('شاي الباشن فروت', 'Passion Fruit Green Tea'), 2100, 1, kcal: 140),
  Drink('strawberry', Words('شاي الفراولة', 'Strawberry Tea'), 2200, 1, kcal: 160),
  Drink('cookie-frappe', Words('فرابيه كوكيز', 'Cookie Frappé'), 2700, 2, kcal: 420),
  Drink('mango-frappe', Words('فرابيه مانجو', 'Mango Frappé'), 2500, 2, kcal: 330),
  Drink('jasmine', Words('شاي الياسمين الأخضر', 'Jasmine Green Tea'), 1600, 3, kcal: 10),
  Drink('oolong', Words('شاي أولونغ', 'Oolong Tea'), 1600, 3, kcal: 10),
  Drink('hot-milk-tea', Words('شاي بالحليب ساخن', 'Hot Milk Tea'), 2000, 4, kcal: 210),
  Drink('hot-ginger', Words('شاي الزنجبيل ساخن', 'Hot Ginger Tea'), 1800, 4, kcal: 90),
];

List<Drink> drinksIn(int category) => [
  for (final d in cafeDrinks)
    if (d.category == category) d,
];

/// One choice in a step: its name, the price it adds and its level (sugar, ice, size).
class Choice {
  const Choice(this.name, {this.price = 0, this.level = 0});
  final Words name;
  final int price;
  final int level;
}

const cafeSizes = [
  Choice(Words('وسط', 'Medium'), level: 34),
  Choice(Words('كبير', 'Large'), price: 300, level: 67),
  Choice(Words('كبير جداً', 'Extra large'), price: 500, level: 100),
];

/// The sugar step as a café menu's modifiers give it.
const cafeSugar = [
  Choice(Words('بدون', 'None'), level: 0),
  Choice(Words('ربع', 'Quarter'), level: 25),
  Choice(Words('متوسط', 'Half'), level: 50),
  Choice(Words('ثلاثة أرباع', 'Three quarters'), level: 75),
  Choice(Words('كامل', 'Full'), level: 100),
];

const cafeIce = [
  Choice(Words('بدون ثلج', 'No ice'), level: 0),
  Choice(Words('ثلج قليل', 'Less ice'), level: 34),
  Choice(Words('ثلج عادي', 'Normal ice'), level: 67),
  Choice(Words('ثلج كامل', 'Full ice'), level: 100),
];

const cafeExtras = [
  Choice(Words('لؤلؤ', 'Pearls'), price: 300),
  Choice(Words('بودينغ', 'Pudding'), price: 300),
  Choice(Words('رغوة الحليب', 'Milk foam'), price: 400),
  Choice(Words('جيلي العشب', 'Grass jelly'), price: 300),
  Choice(Words('جيلي جوز الهند', 'Coconut jelly'), price: 300),
];

/// The choices a drink starts with: no size yet, full sugar, normal ice.
const cafeDefaultSugar = 4;
const cafeDefaultIce = 2;
