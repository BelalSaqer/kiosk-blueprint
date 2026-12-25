// The catalog's Arabic texts write their numbers in Arabic-Indic digits (all three copies),
// except format names (H.264) and the printer's port, a technical value. The kiosk must only
// show those texts, never read anything from them: here it runs on the shipped catalog and on
// one whose Arabic texts use Latin digits again, and everything it decides comes out the same;
// only the words on screen differ.

import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:kiosk_app/demo/menu_data.dart';
import 'package:kiosk_app/design/catalog.dart';
import 'package:kiosk_app/design/kiosk_design.dart';
import 'package:kiosk_app/design/kiosk_look.dart';
import 'package:kiosk_app/flow/kiosk_flow.dart';
import 'package:kiosk_app/order/receipt_kind.dart';
import 'package:kiosk_app/screens/common/receipt_preview.dart';

import 'support/flow_harness.dart';

/// The catalog's JSON with every Arabic text ("ar") written in Latin digits, and how many changed.
(String, int) withLatinDigits(String json) {
  var changed = 0;
  Object? walk(Object? o, [String? key]) {
    if (o is Map) return {for (final e in o.entries) e.key: walk(e.value, '${e.key}')};
    if (o is List) return [for (final x in o) walk(x)];
    if (o is String && key == 'ar' && RegExp('[٠-٩]').hasMatch(o)) {
      changed++;
      return o.replaceAllMapped(RegExp('[٠-٩]'), (m) => '${m[0]!.codeUnitAt(0) - 0x660}');
    }
    return o;
  }

  final out = jsonEncode(walk(jsonDecode(json)));
  return (out, changed);
}

/// The catalog's Arabic texts that hold Latin digits.
List<String> latinInArabic(String json) {
  final found = <String>[];
  void walk(Object? o, [String? key]) {
    if (o is Map) {
      for (final e in o.entries) {
        walk(e.value, '${e.key}');
      }
    } else if (o is List) {
      o.forEach(walk);
    } else if (o is String && key == 'ar' && RegExp('[0-9]').hasMatch(o)) {
      found.add(o);
    }
  }

  walk(jsonDecode(json));
  return found;
}

void main() {
  final shipped = loadCatalog();
  final (latinJson, changed) = withLatinDigits(catalogJson);
  final latin = loadCatalog(latinJson);

  test('13 Arabic texts use Arabic-Indic digits; only a format name and the printer\'s port stay Latin', () {
    expect(changed, 13);
    expect(latinInArabic(catalogJson), [
      'MP4 بترميز H.264 حتى ١٠٠ ميجا، أو صور JPG/PNG. تُنزَّل للجهاز وتُعرض منه بلا إنترنت؛ إذا تعذّر تشغيل فيديو يظهر التالي.',
      'طابعة شبكة ESC/POS (منفذ 9100)',
    ]);
  });

  test('the settings and their values are the same; only labels differ', () {
    expect(latin.properties.map((p) => p.path), shipped.properties.map((p) => p.path));
    for (final (a, b) in [for (var i = 0; i < shipped.properties.length; i++) (shipped.properties[i], latin.properties[i])]) {
      expect((b.type, b.section, b.group, b.screens.join(',')), (a.type, a.section, a.group, a.screens.join(',')), reason: a.path);
      expect(
        jsonEncode([b.defaultValue, b.demo, b.cafe, b.min, b.max]),
        jsonEncode([a.defaultValue, a.demo, a.cafe, a.min, a.max]),
        reason: a.path,
      );
      expect(b.label.en, a.label.en, reason: a.path);
    }
    expect(latin.ledConditions, shipped.ledConditions);
    expect(latin.properties.where((p) => p.label.ar != shipped.prop(p.path)!.label.ar).map((p) => p.path), [
      'branding.advancedColors.surface2',
      'branding.advancedColors.surface3',
      'branding.advancedColors.secondaryLift',
      'branding.advancedColors.secondaryLift2',
      'receipts.seller.vatNumber',
    ]);
  });

  test('every built-in design comes out the same', () {
    for (final preset in Preset.all) {
      expect(
        jsonEncode(KioskDesign.builtIn(latin, preset).config),
        jsonEncode(KioskDesign.builtIn(shipped, preset).config),
        reason: preset,
      );
    }
  });

  testWidgets('the flow decides the same: languages, seconds, devices, the order and the receipt', (tester) async {
    Future<List<Object?>> run(Catalog c, String preset) async {
      final flow = await startFlow(catalog: c, preset: preset);
      final first = [
        flow.languages,
        flow.isEnglish,
        flow.idleSeconds,
        flow.idleWarningSeconds,
        flow.provider,
        flow.cardEnabled,
        flow.printerOn,
        flow.printMode,
      ];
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
      final r = ReceiptPaper(
        kx: Kx(design: flow.design, catalog: c, isEnglish: true),
        order: flow.paid!,
      );
      return [...first, addOns, flow.paid!.total, flow.confirmLeft, flow.receiptOpen, wantsTaxInvoice(r.kx.config), r.taxInvoice];
    }

    for (final preset in Preset.all) {
      expect(await run(latin, preset), await run(shipped, preset), reason: preset);
    }
  });

  test('the status screen shows a label as the catalog writes it', () {
    final idle = latin.prop('ledStates.signals.idle')!.label;
    expect(idle.pick(false), shipped.prop('ledStates.signals.idle')!.label.pick(false));
    expect(shipped.prop('receipts.seller.vatNumber')!.label.pick(false), 'الرقم الضريبي (١٥ رقماً)');
    expect(latin.prop('receipts.seller.vatNumber')!.label.pick(false), 'الرقم الضريبي (15 رقماً)');
  });
}
