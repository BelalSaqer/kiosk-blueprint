// The designer's preview checks its demo menu against the same file
// (designer/src/app/designer/simulator/demo-menu.spec.ts), so the preview's Review demo sells
// what the kiosk sells, at the same prices.

import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:kiosk_app/demo/menu_data.dart';

void main() {
  final menu = jsonDecode(File('../test-fixtures/demo-menu.json').readAsStringSync()) as Map<String, Object?>;
  List<Map<String, Object?>> listOf(String key) => (menu[key] as List).cast<Map<String, Object?>>();

  group("the demo menus match the designer's (test-fixtures/demo-menu.json)", () {
    test('the restaurant: items, order, names, prices, calories and categories', () {
      expect([
        for (final p in restaurantProducts)
          {'id': p.id, 'ar': p.name.ar, 'en': p.name.en, 'price': p.price, 'kcal': p.kcal, 'category': p.category},
      ], listOf('restaurant'));
    });

    test('the add-ons the pop-up suggests', () => expect(restaurantAddOnIds, menu['addOns']));

    test('the café: drinks, order, names, prices, calories and categories', () {
      expect([
        for (final d in cafeDrinks)
          {'id': d.id, 'ar': d.name.ar, 'en': d.name.en, 'price': d.price, 'kcal': d.kcal, 'category': d.category},
      ], listOf('cafe'));
    });
  });
}
