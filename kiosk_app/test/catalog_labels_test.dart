// Before the catalog's Arabic texts get Arabic-Indic digits (phase 5, all three copies):
// the kiosk must only show those texts, never read anything from them. Here the kiosk
// runs on the shipped catalog and on one whose Arabic texts have Arabic-Indic digits,
// and everything it decides comes out the same; only the words on screen differ.

import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:kiosk_app/demo/menu_data.dart';
import 'package:kiosk_app/design/catalog.dart';
import 'package:kiosk_app/design/kiosk_design.dart';
import 'package:kiosk_app/design/kiosk_look.dart';
import 'package:kiosk_app/screens/common/receipt_preview.dart';
import 'package:kiosk_app/screens/kiosk_flow.dart';

import 'support/flow_harness.dart';

const _arabicDigits = '٠١٢٣٤٥٦٧٨٩';

/// The catalog's JSON with every Arabic text ("ar") written in Arabic-Indic digits, and how many changed.
(String, int) withArabicDigits(String json) {
  var changed = 0;
  Object? walk(Object? o, [String? key]) {
    if (o is Map) return {for (final e in o.entries) e.key: walk(e.value, '${e.key}')};
    if (o is List) return [for (final x in o) walk(x)];
    if (o is String && key == 'ar' && RegExp('[0-9]').hasMatch(o)) {
      changed++;
      return o.replaceAllMapped(RegExp('[0-9]'), (m) => _arabicDigits[int.parse(m[0]!)]);
    }
    return o;
  }

  final out = jsonEncode(walk(jsonDecode(json)));
  return (out, changed);
}

void main() {
  final shipped = loadCatalog();
  final (swappedJson, changed) = withArabicDigits(catalogJson);
  final swapped = loadCatalog(swappedJson);

  test('14 Arabic texts have Latin digits today: labels, help and option names', () {
    expect(changed, 14);
  });

  test('the settings and their values are the same; only labels differ', () {
    expect(swapped.properties.map((p) => p.path), shipped.properties.map((p) => p.path));
    for (final (a, b) in [for (var i = 0; i < shipped.properties.length; i++) (shipped.properties[i], swapped.properties[i])]) {
      expect((b.type, b.section, b.group, b.screens.join(',')), (a.type, a.section, a.group, a.screens.join(',')), reason: a.path);
      expect(jsonEncode([b.defaultValue, b.demo, b.cafe]), jsonEncode([a.defaultValue, a.demo, a.cafe]), reason: a.path);
      expect(b.label.en, a.label.en, reason: a.path);
    }
    expect(swapped.ledConditions, shipped.ledConditions);
    expect(swapped.properties.where((p) => p.label.ar != shipped.prop(p.path)!.label.ar).map((p) => p.path),
        ['branding.advancedColors.surface2', 'branding.advancedColors.surface3', 'branding.advancedColors.secondaryLift',
          'branding.advancedColors.secondaryLift2', 'receipts.seller.vatNumber']);
  });

  test('every built-in design comes out the same', () {
    for (final preset in Preset.all) {
      expect(jsonEncode(KioskDesign.builtIn(swapped, preset).config), jsonEncode(KioskDesign.builtIn(shipped, preset).config), reason: preset);
    }
  });

  testWidgets('the flow decides the same: languages, seconds, devices, the order and the receipt', (tester) async {
    Future<List<Object?>> run(Catalog c, String preset) async {
      final flow = await startFlow(catalog: c, preset: preset);
      final first = [flow.languages, flow.en, flow.idleSeconds, flow.idleWarningSeconds, flow.provider, flow.cardEnabled, flow.printerOn, flow.printMode];
      flow.start(OrderType.takeAway);
      if (preset == Preset.cafe) {
        flow.openDrink(cafeDrinks[0]);
        flow.pickChoice(1);
        while (flow.customise != null) {
          flow.customiseNext();
        }
      } else {
        flow.addProduct(productById('classic'));
      }
      final addOns = flow.addOnsLeft;
      flow.skipAddOns();
      flow.checkout();
      flow.payAtCashier();
      final r = ReceiptPaper(kx: Kx(design: flow.design, catalog: c, en: true), order: flow.paid!);
      return [...first, addOns, flow.paid!.total, flow.confirmLeft, flow.receiptOpen, r.wantsTax, r.taxInvoice];
    }

    for (final preset in Preset.all) {
      expect(await run(swapped, preset), await run(shipped, preset), reason: preset);
    }
  });

  test('the status screen shows a label as the catalog writes it', () {
    final idle = swapped.prop('ledStates.signals.idle')!.label;
    expect(idle.pick(false), shipped.prop('ledStates.signals.idle')!.label.pick(false));
    expect(swapped.prop('receipts.seller.vatNumber')!.label.pick(false), 'الرقم الضريبي (١٥ رقماً)');
  });
}
