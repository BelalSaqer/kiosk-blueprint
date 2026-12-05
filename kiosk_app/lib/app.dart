import 'dart:convert';

import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import 'design/catalog.dart';
import 'design/design_source.dart';
import 'design/kiosk_look.dart';
import 'flow/kiosk_flow.dart';
import 'platform/host.dart';
import 'screens/kiosk_shell.dart';

/// The kiosk app: reads the catalog and its own settings, picks the design
/// (the last one chosen, else Restaurant), then shows the kiosk.
class KioskApp extends StatefulWidget {
  const KioskApp({super.key, this.store, this.catalogJson, this.onlineFonts = true});

  /// Where settings and the cached design are kept (the platform's store by default).
  final LocalStore? store;

  /// The catalog's JSON (assets/catalog.json by default).
  final String? catalogJson;

  /// Fonts from Google Fonts; off in tests.
  final bool onlineFonts;

  @override
  State<KioskApp> createState() => _KioskAppState();
}

class _KioskAppState extends State<KioskApp> {
  late final Future<KioskFlow> _boot;
  KioskFlow? _flow;

  @override
  void initState() {
    super.initState();
    KioskFonts.online = widget.onlineFonts;
    _boot = _start();
  }

  Future<KioskFlow> _start() async {
    final raw = widget.catalogJson ?? await rootBundle.loadString('assets/catalog.json');
    final catalog = Catalog.fromJson(jsonDecode(raw) as Map<String, Object?>);
    final store = widget.store ?? host.createStore();
    final settings = KioskSettings(store);
    await settings.load();
    final library = DesignLibrary(catalog: catalog, store: store, settings: settings);
    final design = await library.startup();
    return _flow = KioskFlow(design: design, catalog: catalog, settings: settings, library: library);
  }

  @override
  void dispose() {
    _flow?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      debugShowCheckedModeBanner: false,
      title: 'Kiosk',
      theme: ThemeData(useMaterial3: true, colorSchemeSeed: const Color(0xFF444444)),
      home: Scaffold(
        backgroundColor: Colors.black,
        body: FutureBuilder<KioskFlow>(
          future: _boot,
          builder: (context, snap) {
            if (snap.hasError) {
              return Center(
                child: Padding(
                  padding: const EdgeInsets.all(24),
                  child: Text('The kiosk could not start: ${snap.error}', style: const TextStyle(color: Colors.white)),
                ),
              );
            }
            final flow = snap.data;
            if (flow == null) return const Center(child: CircularProgressIndicator());
            return KioskShell(flow: flow);
          },
        ),
      ),
    );
  }
}
