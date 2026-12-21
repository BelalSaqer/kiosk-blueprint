import 'package:material_ui/material_ui.dart';

import '../../design/catalog.dart';
import '../../design/design_source.dart';
import '../../design/kiosk_design.dart';
import '../../design/kiosk_look.dart';
import '../../design/kiosk_type.dart';
import '../../design/palette.dart';
import '../../flow/kiosk_flow.dart';
import '../../platform/host.dart';
import '../../widgets/kiosk_widgets.dart';
import '../kiosk_layout.dart';
import 'staff_parts.dart';

/// Loads a design from the designer server: its address, its list, then
/// the chosen design is downloaded, kept on this device and shown.
class LoadDesign extends StatefulWidget {
  const LoadDesign({super.key, required this.flow});
  final KioskFlow flow;

  @override
  State<LoadDesign> createState() => _LoadDesignState();
}

class _LoadDesignState extends State<LoadDesign> {
  late final TextEditingController _url = TextEditingController(text: widget.flow.settings.serverUrl);
  List<DesignRow>? _rows;
  String? _error;
  String? _busy;
  DesignServer? _server;

  @override
  void dispose() {
    _url.dispose();
    _server?.close();
    super.dispose();
  }

  Future<void> _list() async {
    final kx = KxScope.of(context);
    setState(() {
      _busy = kx.L('جارٍ الاتصال بالخادم…', 'Asking the server…');
      _error = null;
      _rows = null;
    });
    _server?.close();
    final server = _server = DesignServer(_url.text, client: widget.flow.library.newClient());
    try {
      final rows = await server.list();
      widget.flow.settings.serverUrl = server.base;
      await widget.flow.library.keepSettings();
      if (!mounted) return;
      setState(() {
        _rows = rows;
        _busy = null;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = '$e';
        _busy = null;
      });
    }
  }

  Future<void> _download(DesignRow row) async {
    final kx = KxScope.of(context);
    final server = _server;
    if (server == null) return;
    setState(() {
      _busy = '${kx.L('جارٍ تحميل', 'Downloading')} «${row.name}»…';
      _error = null;
    });
    try {
      final design = await widget.flow.library.download(server, row);
      if (!mounted) return;
      widget.flow.applyDesign(design);
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = '$e';
        _busy = null;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final rows = _rows;
    // In a browser there is no design server to reach: say so, and offer the built-in designs.
    if (!host.serverDesigns) {
      return OpsPage(
        title: kx.L('تحميل تصميم', 'Load a design'),
        subtitle: kx.L('من خادم مصمم الكشك', 'From the kiosk designer server'),
        actions: [OpsButton(label: kx.L('رجوع', 'Back'), main: true, onTap: () => widget.flow.openStaff(KScreen.staffMenu))],
        children: [
          OpsStrip(
            kx.L(
              'تحميل تصميم من الخادم غير متاح في العرض التجريبي على الويب. استخدم تصميم بداية مدمجاً بدلاً منه.',
              "Loading a design from a server isn't available in the web demo. Use a built-in starting design instead.",
            ),
            kind: 'note',
          ),
          OpsButton(
            key: const ValueKey('load-builtins'),
            label: kx.L('تصميم بداية مدمج', 'Use a built-in starting design'),
            onTap: () => widget.flow.openStaff(KScreen.builtIns),
          ),
        ],
      );
    }
    return OpsPage(
      title: kx.L('تحميل تصميم', 'Load a design'),
      subtitle: kx.L('من خادم مصمم الكشك', 'From the kiosk designer server'),
      actions: [OpsButton(label: kx.L('رجوع', 'Back'), main: true, onTap: () => widget.flow.openStaff(KScreen.staffMenu))],
      children: [
        OpsCard(
          title: kx.L('عنوان الخادم', 'Server address'),
          children: [
            Directionality(
              textDirection: TextDirection.ltr,
              child: TextField(
                key: const ValueKey('server-url'),
                controller: _url,
                keyboardType: TextInputType.url,
                autocorrect: false,
                style: Ops.t(kx, KType.body.em),
                onSubmitted: (_) => _list(),
                decoration: InputDecoration(
                  hintText: 'http://192.168.1.20:5100',
                  isDense: true,
                  contentPadding: EdgeInsets.symmetric(horizontal: .4.em, vertical: .35.em),
                  border: OutlineInputBorder(borderRadius: BorderRadius.circular(.4.em)),
                ),
              ),
            ),
            SizedBox(height: KGap.l.em),
            OpsButton(label: kx.L('عرض التصاميم', 'Show designs'), main: true, onTap: _busy == null ? _list : null),
          ],
        ),
        if (_busy != null) OpsStrip('⏳ $_busy', kind: 'note'),
        if (_error != null) OpsStrip('⚠ $_error', kind: 'bad'),
        if (rows != null && rows.isEmpty) OpsStrip(kx.L('لا توجد تصاميم على الخادم', 'The server has no designs'), kind: 'note'),
        if (rows != null && KFrameScope.of(context).layout == KLayout.kiosk)
          for (final r in rows) _DesignRowCard(row: r, onTap: _busy == null ? () => _download(r) : null)
        else if (rows != null && rows.isNotEmpty)
          OpsGrid(
            children: [for (final r in rows) _DesignRowCard(row: r, onTap: _busy == null ? () => _download(r) : null)],
          ),
      ],
    );
  }
}

class _DesignRowCard extends StatelessWidget {
  const _DesignRowCard({required this.row, required this.onTap});
  final DesignRow row;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final u = row.updatedAtUtc?.toLocal();
    String two(int x) => x.toString().padLeft(2, '0');
    final when = u == null ? '' : ' · ${u.year}-${two(u.month)}-${two(u.day)} ${two(u.hour)}:${two(u.minute)}';
    return Tap(
      onTap: onTap,
      child: Container(
        padding: EdgeInsets.symmetric(horizontal: .8.em, vertical: .5.em),
        decoration: BoxDecoration(color: Ops.white, borderRadius: BorderRadius.circular(.7.em)),
        child: Row(
          children: [
            Swatches(
              colors: [
                for (final c in row.colors)
                  if (parseHex(c) != null) hexColor(c),
              ],
            ),
            SizedBox(width: KGap.l.em),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    row.name,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: Ops.t(kx, KType.body.em, w: FontWeight.w700),
                  ),
                  if ((row.description ?? '').isNotEmpty)
                    Text(
                      row.description!,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: Ops.t(kx, KType.small.em, c: Ops.body),
                    ),
                  Text(
                    '${KioskDesign.builtInName(row.basePreset).pick(kx.isEnglish)}$when',
                    style: Ops.t(kx, KType.small.em, c: Ops.muted),
                  ),
                ],
              ),
            ),
            Text('⬇', style: Ops.t(kx, KType.bodyLarge.em)),
          ],
        ),
      ),
    );
  }
}

/// A design's colours as overlapping dots.
class Swatches extends StatelessWidget {
  const Swatches({super.key, required this.colors});
  final List<Color> colors;

  @override
  Widget build(BuildContext context) {
    final size = 1.1.em;
    final shown = colors.isEmpty ? const [Color(0xFFDDDDDD)] : colors.take(4).toList();
    return SizedBox(
      width: size + (shown.length - 1) * size * .55,
      height: size,
      child: Stack(
        children: [
          for (var i = 0; i < shown.length; i++)
            PositionedDirectional(
              start: i * size * .55,
              child: Container(
                width: size,
                height: size,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: shown[i],
                  border: Border.all(width: 2, color: Ops.white),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

/// The built-in starting designs: Neutral, Restaurant and Café.
class BuiltInDesigns extends StatelessWidget {
  const BuiltInDesigns({super.key, required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final current = flow.design;
    final kiosk = KFrameScope.of(context).layout == KLayout.kiosk;
    final presets = [
      for (final preset in const [Preset.restaurant, Preset.cafe, Preset.neutral])
        Builder(
          builder: (context) {
            final d = KioskDesign.builtIn(flow.catalog, preset);
            final p = d.palette;
            final on = current.origin == DesignOrigin.builtIn && current.basePreset == preset;
            return Tap(
              key: ValueKey('builtin-$preset'),
              onTap: () async {
                final next = await flow.library.useBuiltIn(preset);
                flow.applyDesign(next);
              },
              child: Container(
                padding: EdgeInsets.symmetric(horizontal: .8.em, vertical: .7.em),
                decoration: BoxDecoration(
                  color: Ops.white,
                  borderRadius: BorderRadius.circular(.7.em),
                  border: on ? Border.all(width: 3, color: Ops.ink) : null,
                ),
                child: Row(
                  children: [
                    Swatches(colors: [p.primary, p.secondary, p.accent, p.background]),
                    SizedBox(width: KGap.l.em),
                    Expanded(
                      child: Text(
                        KioskDesign.builtInName(preset).pick(kx.isEnglish),
                        style: Ops.t(kx, KType.bodyLarge.em, w: FontWeight.w700),
                      ),
                    ),
                    if (on) Text(kx.L('معروض الآن', 'Showing now'), style: Ops.t(kx, KType.small.em, c: Ops.muted)),
                  ],
                ),
              ),
            );
          },
        ),
    ];
    return OpsPage(
      title: kx.L('تصميم بداية مدمج', 'Built-in starting design'),
      subtitle: kx.L('محسوب من قيم الكتالوج، بلا شعار ولا وسائط.', 'Worked out from the catalog\'s values, with no logo or media.'),
      actions: [OpsButton(label: kx.L('رجوع', 'Back'), main: true, onTap: () => flow.openStaff(KScreen.staffMenu))],
      // Outside the kiosk the designs go in a grid (one column on a phone).
      children: kiosk ? presets : [OpsGrid(children: presets)],
    );
  }
}
