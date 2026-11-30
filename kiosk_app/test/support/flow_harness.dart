// A KioskFlow on its own, without the screens, for tests that pin what the flow does.
//
// Build it inside testWidgets: its one-second timer then runs on the test's
// fake clock, and `tester.pump(Duration(seconds: n))` moves it on exactly.
// Every flow built here is disposed when its test ends, so no timer is left
// running into the next test.

import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:kiosk_app/design/catalog.dart';
import 'package:kiosk_app/design/design_source.dart';
import 'package:kiosk_app/design/json_path.dart';
import 'package:kiosk_app/design/kiosk_design.dart';
import 'package:kiosk_app/screens/kiosk_flow.dart';

/// The catalog the kiosk ships with, as text.
final catalogJson = File('assets/catalog.json').readAsStringSync();

/// A catalog read from [json] (the shipped one by default).
Catalog loadCatalog([String? json]) => Catalog.fromJson(jsonDecode(json ?? catalogJson) as Map<String, Object?>);

/// A flow showing a built-in design, with its settings in memory.
///
/// [edits] change the design's settings before the flow starts (a path to a
/// value; null removes nothing, it sets null). The flow is disposed when the test ends.
Future<KioskFlow> startFlow({String preset = Preset.restaurant, Catalog? catalog, Map<String, Object?> edits = const {}}) async {
  final c = catalog ?? loadCatalog();
  final store = MemoryStore();
  final settings = KioskSettings(store);
  await settings.load();
  final library = DesignLibrary(catalog: c, store: store, settings: settings);
  final design = KioskDesign.builtIn(c, preset);
  edits.forEach((path, value) => setPath(design.config, path, value));
  final flow = KioskFlow(design: design, catalog: c, settings: settings, library: library);
  addTearDown(flow.dispose);
  return flow;
}

/// Changes one of the shown design's settings while the flow runs (it reads them as it goes).
void setSetting(KioskFlow flow, String path, Object? value) => setPath(flow.design.config, path, value);

/// Moves the fake clock on by [seconds] whole seconds, one tick at a time.
Future<void> seconds(WidgetTester tester, int seconds) async {
  for (var i = 0; i < seconds; i++) {
    await tester.pump(const Duration(seconds: 1));
  }
}

/// The log lines without their time ("12:00:01  Staff signed in" → "Staff signed in").
List<String> logText(KioskFlow flow) => [for (final l in flow.log) l.replaceFirst(RegExp(r'^\d\d:\d\d:\d\d  '), '')];
