// What choosing a café drink does today, before it moves out of the flow: the steps
// (a hot drink has no ice and ends on a confirmation), what each choice changes, the
// price, adding and editing a cart line, and the cart's own buttons.

import 'package:flutter_test/flutter_test.dart';
import 'package:kiosk_app/demo/menu_data.dart';
import 'package:kiosk_app/design/catalog.dart';
import 'package:kiosk_app/flow/kiosk_flow.dart';

import 'support/flow_harness.dart';

final _cold = cafeDrinks.firstWhere((d) => d.id == 'brown-sugar');
final _hot = cafeDrinks.firstWhere((d) => d.id == 'hot-milk-tea');

Future<KioskFlow> cafe() async {
  final flow = await startFlow(preset: Preset.cafe);
  flow.start(OrderType.takeAway);
  return flow;
}

void main() {
  testWidgets('a cold drink: size, sugar, ice, extras; a hot one: size, sugar, confirm', (tester) async {
    final flow = await cafe();
    flow.openDrink(_cold);
    expect(flow.screen, KScreen.customise);
    expect(flow.customise!.steps, ['size', 'sugar', 'ice', 'extras']);
    flow.customiseClose();
    flow.openDrink(_hot);
    expect(flow.customise!.steps, ['size', 'sugar', 'confirm']);
  });

  testWidgets('it starts with no size, the usual sugar and ice, and no extras', (tester) async {
    final flow = await cafe();
    flow.openDrink(_cold);
    final c = flow.customise!;
    expect((c.step, c.size, c.sugar, c.ice), (0, null, cafeDefaultSugar, cafeDefaultIce));
    expect(c.extras, isEmpty);
    expect((cafeDefaultSugar, cafeDefaultIce), (4, 2));
  });

  testWidgets('no going on without a size; the other steps always go on', (tester) async {
    final flow = await cafe();
    flow.openDrink(_cold);
    expect(flow.canContinue, isFalse);
    flow.customiseNext();
    expect(flow.customise!.step, 0);
    flow.pickChoice(1);
    expect(flow.canContinue, isTrue);
    flow.customiseNext();
    expect((flow.customise!.current, flow.canContinue), ('sugar', true));
  });

  testWidgets('a cold drink, all the way: the line, its options and its price', (tester) async {
    final flow = await cafe();
    flow.openDrink(_cold);
    flow.pickChoice(2); // size
    flow.customiseNext();
    flow.pickChoice(1); // sugar
    flow.customiseNext();
    flow.pickChoice(0); // ice
    flow.customiseNext();
    flow.pickChoice(0); // extras: on, on, then off again
    flow.pickChoice(2);
    flow.pickChoice(3);
    flow.pickChoice(3);
    expect(flow.customise!.last, isTrue);
    final price = _cold.price + cafeSizes[2].price + cafeExtras[0].price + cafeExtras[2].price;
    expect(flow.customise!.unitPrice, price);
    flow.customiseNext();
    expect((flow.screen, flow.customise), (KScreen.menu, null));
    final line = flow.cart.lines.single;
    expect((line.unitPrice, line.qty, line.art, line.key), (price, 1, '☕', 'brown-sugar|2|1|0|0,2'));
    expect(
      [for (final o in line.options) o.en],
      [cafeSizes[2].name.en, cafeSugar[1].name.en, cafeIce[0].name.en, cafeExtras[0].name.en, cafeExtras[2].name.en],
    );
  });

  testWidgets('a hot drink: no ice and no extras in the line, whatever was picked', (tester) async {
    final flow = await cafe();
    flow.openDrink(_hot);
    flow.customise!.extras.add(1); // as if picked before
    flow.pickChoice(0);
    flow.customiseNext();
    flow.customiseNext();
    expect(flow.customise!.current, 'confirm');
    flow.customiseNext();
    final line = flow.cart.lines.single;
    expect((line.unitPrice, line.key, line.cafe!.ice), (_hot.price + cafeSizes[0].price, 'hot-milk-tea|0|4|null|', null));
    expect(line.options.length, 2);
  });

  testWidgets('the same drink chosen the same way twice is one line of two', (tester) async {
    final flow = await cafe();
    for (var i = 0; i < 2; i++) {
      flow.openDrink(_hot);
      flow.pickChoice(1);
      flow.customiseNext();
      flow.customiseNext();
      flow.customiseNext();
    }
    expect((flow.cart.lines.length, flow.cart.count), (1, 2));
  });

  testWidgets('back goes one step back; from the first step it closes, to the menu', (tester) async {
    final flow = await cafe();
    flow.openDrink(_cold);
    flow.pickChoice(0);
    flow.customiseNext();
    flow.customiseBack();
    expect(flow.customise!.step, 0);
    flow.customiseBack();
    expect((flow.screen, flow.customise, flow.cart.isEmpty), (KScreen.menu, null, true));
  });

  testWidgets('editing a line starts from its choices and puts the line back in its place, to the cart', (tester) async {
    final flow = await cafe();
    for (final d in [_cold, _hot]) {
      flow.openDrink(d);
      flow.pickChoice(0);
      while (flow.customise != null) {
        flow.customiseNext();
      }
    }
    flow.openCart();
    flow.editLine(0);
    final c = flow.customise!;
    expect((flow.screen, c.editIndex, c.size, c.sugar, c.ice), (KScreen.customise, 0, 0, cafeDefaultSugar, cafeDefaultIce));
    c.step = 1;
    flow.pickChoice(0); // no sugar
    while (flow.customise != null) {
      flow.customiseNext();
    }
    expect(flow.screen, KScreen.cart);
    expect([for (final l in flow.cart.lines) l.key], ['brown-sugar|0|0|2|', 'hot-milk-tea|0|4|null|']);
  });

  testWidgets('closing an edit goes back to the cart and changes nothing', (tester) async {
    final flow = await cafe();
    flow.openDrink(_hot);
    flow.pickChoice(0);
    flow.customiseNext();
    flow.customiseNext();
    flow.customiseNext();
    flow.openCart();
    flow.editLine(0);
    flow.pickChoice(2);
    flow.customiseClose();
    expect((flow.screen, flow.cart.lines.single.key), (KScreen.cart, 'hot-milk-tea|0|4|null|'));
  });

  testWidgets('a restaurant line has nothing to edit', (tester) async {
    final flow = await startFlow();
    flow.start(OrderType.takeAway);
    flow.addProduct(productById('fries'));
    flow.openCart();
    flow.editLine(0);
    expect((flow.screen, flow.customise), (KScreen.cart, null));
  });

  group('the cart', () {
    testWidgets('an empty cart does not open', (tester) async {
      final flow = await startFlow();
      flow.start(OrderType.takeAway);
      flow.openCart();
      expect(flow.screen, KScreen.menu);
    });

    testWidgets('quantities change; the last line removed goes back to the menu', (tester) async {
      final flow = await startFlow();
      flow.start(OrderType.takeAway);
      flow.addProduct(productById('fries'));
      flow.openCart();
      flow.changeQty(0, 2);
      expect(flow.cart.count, 3);
      flow.changeQty(0, -1);
      expect(flow.cart.count, 2);
      flow.removeLine(0);
      expect((flow.cart.isEmpty, flow.screen), (true, KScreen.menu));
    });
  });
}
