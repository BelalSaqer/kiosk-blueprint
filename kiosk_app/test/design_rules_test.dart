// The cases the designer's TypeScript must answer alike (designer/src/app/designer/core/design-rules.spec.ts
// reads the same file), so a design looks the same on the kiosk and in the preview.

import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:kiosk_app/design/catalog.dart';
import 'package:kiosk_app/design/json_path.dart';
import 'package:kiosk_app/design/palette.dart';
import 'package:kiosk_app/order/receipt_kind.dart';

import 'support/flow_harness.dart';

void main() {
  final rules = jsonDecode(File('../test-fixtures/design-rules.json').readAsStringSync()) as Map<String, Object?>;
  final catalog = loadCatalog();

  group('the rules shared with the designer (test-fixtures/design-rules.json)', () {
    for (final c in (rules['palette'] as List).cast<Map<String, Object?>>()) {
      test('palette: ${c['name']}', () {
        final p = paletteOf(c['config'] as Map<String, Object?>);
        (c['expect'] as Map<String, Object?>).forEach((k, v) => expect(p[k], v, reason: k));
      });
    }

    for (final c in (rules['normalize'] as List).cast<Map<String, Object?>>()) {
      test('normalize: ${c['name']}', () {
        final n = normalize(catalog, c['draft'] as Map<String, Object?>, c['preset'] as String);
        expect(n['schemaVersion'], catalog.schemaVersion);
        (c['expect'] as Map<String, Object?>).forEach((path, v) => expect(getPath(n, path), v, reason: path));
      });
    }

    for (final c in (rules['receipt'] as List).cast<Map<String, Object?>>()) {
      test('receipt: ${c['name']}', () {
        final config = c['config'] as Map<String, Object?>;
        expect(wantsTaxInvoice(config), c['wants']);
        expect(receiptKind(config) == ReceiptKind.simplifiedTaxInvoice, c['taxInvoice']);
      });
    }
  });
}
