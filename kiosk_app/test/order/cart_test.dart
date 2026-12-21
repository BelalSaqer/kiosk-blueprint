// The cart's counts (the amounts are in money_test.dart).

import 'package:flutter_test/flutter_test.dart';
import 'package:kiosk_app/design/catalog.dart' show Words;
import 'package:kiosk_app/order/cart.dart';

CartLine _cup(String key, String drinkId, {int qty = 1}) => CartLine(
  key: key,
  name: Words(key, key),
  art: '',
  unitPrice: 1000,
  qty: qty,
  cafe: CafeChoices(drinkId: drinkId),
);

void main() {
  test('a drink\'s count adds up every line of it, whatever its choices; other lines are left out', () {
    final cart = Cart()
      ..add(_cup('latte-small', 'latte', qty: 2))
      ..add(_cup('latte-large', 'latte'))
      ..add(_cup('mocha-small', 'mocha'))
      ..add(CartLine(key: 'fries', name: const Words('fries', 'fries'), art: '', unitPrice: 900));
    expect(cart.drinkCount('latte'), 3);
    expect(cart.drinkCount('mocha'), 1);
    expect(cart.drinkCount('tea'), 0);
    expect(cart.count, 5);
  });
}
