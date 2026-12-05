// A sheet or pop-up hides what is under it from screen readers too: the dimmed
// page behind it is not in the semantics tree while it is open, so TalkBack or
// VoiceOver cannot reach (or activate) the menu under an open sheet.

import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kiosk_app/demo/menu_data.dart';
import 'package:kiosk_app/design/catalog.dart';
import 'package:kiosk_app/flow/kiosk_flow.dart';

import 'support/flow_harness.dart';

/// Lets a screen change or a sheet finish coming in (the kiosk fades between screens).
Future<void> settleScreen(WidgetTester tester) async {
  for (var i = 0; i < 15; i++) {
    await tester.pump(const Duration(milliseconds: 100));
  }
}

void main() {
  for (final (name, size) in const [('the kiosk', Size(1080, 1920)), ('a phone', Size(390, 844))]) {
    testWidgets('$name: the menu under the add-ons sheet is hidden from screen readers, the sheet is not', (tester) async {
      final semantics = tester.ensureSemantics();
      final flow = await showKiosk(tester, Preset.restaurant);
      tester.view.physicalSize = size;
      flow.setLanguage(true);
      flow.start(OrderType.dineIn);
      await settleScreen(tester);
      final menuItem = find.semantics.byLabel(RegExp('Steak burger'));
      expect(menuItem, findsAtLeast(1), reason: 'the menu is readable before the sheet opens');

      flow.addProduct(productById('classic'));
      await settleScreen(tester);
      expect(flow.addOnsOpen, isTrue);
      expect(find.semantics.byLabel(RegExp('Steak burger')), findsNothing, reason: 'the menu under the sheet');
      expect(find.semantics.byLabel(RegExp('Add to order')), findsAtLeast(1), reason: "the sheet's own button");

      flow.skipAddOns();
      await settleScreen(tester);
      expect(find.semantics.byLabel(RegExp('Steak burger')), findsAtLeast(1), reason: 'readable again once it closes');
      semantics.dispose();
    });
  }
}
