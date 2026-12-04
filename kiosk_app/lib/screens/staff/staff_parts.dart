import 'package:flutter/widgets.dart';

import '../../design/kiosk_look.dart';
import '../kiosk_layout.dart';
import '../../widgets/kiosk_widgets.dart';
import '../../design/kiosk_type.dart';

/// The staff screens' plain operator look (not the design's colours).
class Ops {
  static const ground = Color(0xFFF3F4F6);
  static const ink = Color(0xFF111827);
  static const muted = Color(0xFF6B7280);
  static const body = Color(0xFF374151);
  static const key = Color(0xFFE5E7EB);
  static const white = Color(0xFFFFFFFF);
  static const good = Color(0xFFDCFCE7);
  static const goodInk = Color(0xFF166534);
  static const bad = Color(0xFFFEE2E2);
  static const badInk = Color(0xFF991B1B);
  static const note = Color(0xFFFEF3C7);
  static const noteInk = Color(0xFF92400E);

  static TextStyle t(Kx kx, double size, {FontWeight w = FontWeight.w400, Color c = ink, double? height}) =>
      kx.f(size, w: w, c: c, font: KFont.plain, height: height);
}

/// A staff page (`.kx-ops`): the design's logo, a title, the content, and buttons at the bottom.
class OpsPage extends StatelessWidget {
  const OpsPage({super.key, required this.title, this.subtitle, required this.children, this.actions = const [], this.scroll = true});
  final String title;
  final String? subtitle;
  final List<Widget> children;
  final List<Widget> actions;
  final bool scroll;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final f = KFrameScope.of(context);
    final content = Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (var i = 0; i < children.length; i++) ...[if (i > 0) SizedBox(height: KGap.xl.em), children[i]],
      ],
    );
    return Container(
      color: Ops.ground,
      padding: EdgeInsets.all(f.compact ? .8.em : 1.2.em),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (kx.logo != null)
            Align(
              alignment: AlignmentDirectional.centerStart,
              child: SizedBox(
                height: 1.5.em,
                child: MediaImage(kx.logo, fallback: const SizedBox()),
              ),
            ),
          SizedBox(height: KGap.m.em),
          Text(title, style: Ops.t(kx, KType.title.em, w: FontWeight.w700)),
          if (subtitle != null) Text(subtitle!, style: Ops.t(kx, KType.body.em, c: Ops.muted)),
          SizedBox(height: KGap.xl.em),
          Expanded(child: scroll ? SingleChildScrollView(child: content) : content),
          if (actions.isNotEmpty) ...[
            SizedBox(height: KGap.xl.em),
            // A phone: one button per row.
            if (f.compact)
              Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  for (var i = 0; i < actions.length; i++) ...[if (i > 0) SizedBox(height: KGap.l.em), actions[i]],
                ],
              )
            else
              Row(
                children: [
                  for (var i = 0; i < actions.length; i++) ...[if (i > 0) SizedBox(width: KGap.l.em), Expanded(child: actions[i])],
                ],
              ),
          ],
        ],
      ),
    );
  }
}

/// How many columns a staff grid [widthEm] wide has: 1 on a phone; on a tablet
/// in portrait 2 from 24 em, else 1; 2 on the kiosk; in wide 2, or 3 from 40 em.
int opsColumns(KFrame f, double widthEm) => switch (f.layout) {
  KLayout.compact => 1,
  KLayout.medium => widthEm >= 24 ? 2 : 1,
  KLayout.kiosk => 2,
  KLayout.wide => widthEm >= 40 ? 3 : 2,
};

/// Staff cards in [opsColumns] columns, in rows from the start.
class OpsGrid extends StatelessWidget {
  const OpsGrid({super.key, required this.children});
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final f = KFrameScope.of(context);
    final gap = KGap.xl.em;
    return LayoutBuilder(
      builder: (context, box) {
        final n = opsColumns(f, box.maxWidth / kEm);
        final w = (box.maxWidth - (n - 1) * gap) / n;
        return Wrap(
          spacing: gap,
          runSpacing: gap,
          children: [for (final c in children) SizedBox(width: w, child: c)],
        );
      },
    );
  }
}

/// A white card with a bold title (`.kx-ops-card`).
class OpsCard extends StatelessWidget {
  const OpsCard({super.key, required this.title, required this.children});
  final String title;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    return Container(
      padding: EdgeInsets.symmetric(horizontal: .8.em, vertical: .55.em),
      decoration: BoxDecoration(
        color: Ops.white,
        borderRadius: BorderRadius.circular(.7.em),
        boxShadow: [drop(.05.em, .2.em, const Color(0x14000000))],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(title, style: Ops.t(kx, KType.bodyLarge.em, w: FontWeight.w700)),
          SizedBox(height: KGap.s.em),
          ...children,
        ],
      ),
    );
  }
}

/// A line of text on a card (`.kx-ops-row`).
class OpsLine extends StatelessWidget {
  const OpsLine(this.text, {super.key, this.lamp, this.mono = false});
  final String text;
  final Color? lamp;
  final bool mono;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final fs = .58.em;
    final style = mono
        ? TextStyle(fontSize: fs * .9, color: Ops.body, height: 1.35, fontFamily: 'Consolas', fontFamilyFallback: const ['monospace'])
        : Ops.t(kx, fs, c: Ops.body);
    return Padding(
      padding: EdgeInsets.symmetric(vertical: .08.em),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          if (lamp != null) ...[
            Container(
              width: .9 * fs,
              height: .9 * fs,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: lamp,
                border: Border.all(width: .1 * fs, color: Ops.ink),
              ),
            ),
            SizedBox(width: .3 * fs),
          ],
          Expanded(child: Text(text, style: style)),
        ],
      ),
    );
  }
}

/// A staff button: grey, or dark for the main action.
class OpsButton extends StatelessWidget {
  const OpsButton({super.key, required this.label, required this.onTap, this.main = false});
  final String label;
  final VoidCallback? onTap;
  final bool main;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    return Opacity(
      opacity: onTap == null ? .5 : 1,
      child: Tap(
        onTap: onTap,
        child: Container(
          height: 2.em,
          alignment: Alignment.center,
          padding: EdgeInsets.symmetric(horizontal: .5.em),
          decoration: BoxDecoration(color: main ? Ops.ink : Ops.key, borderRadius: BorderRadius.circular(.5.em)),
          child: Text(
            label,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: Ops.t(kx, KType.body.em, w: FontWeight.w700, c: main ? Ops.white : Ops.ink),
          ),
        ),
      ),
    );
  }
}

/// A coloured message strip (`.kx-ready`).
class OpsStrip extends StatelessWidget {
  const OpsStrip(this.text, {super.key, this.kind = 'good'});
  final String text;

  /// good, bad or note.
  final String kind;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final (bg, ink) = switch (kind) {
      'bad' => (Ops.bad, Ops.badInk),
      'note' => (Ops.note, Ops.noteInk),
      _ => (Ops.good, Ops.goodInk),
    };
    final fs = .65.em;
    return Container(
      padding: EdgeInsets.symmetric(horizontal: .8 * fs, vertical: .5 * fs),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(.6 * fs)),
      child: Text(text, style: Ops.t(kx, fs, c: ink)),
    );
  }
}

/// The PIN pad (`.kx-pad`): 1–9, ⌫, 0, ✓.
class PinPad extends StatelessWidget {
  const PinPad({super.key, required this.onKey});
  final ValueChanged<String> onKey;

  static const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', '✓'];

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    return Directionality(
      textDirection: TextDirection.ltr,
      child: SizedBox(
        width: 3 * 3.6.em + 2 * KGap.l.em,
        child: Wrap(
          spacing: KGap.l.em,
          runSpacing: KGap.l.em,
          children: [
            for (final k in keys)
              Tap(
                key: ValueKey('pin-$k'),
                onTap: () => onKey(k),
                child: Container(
                  width: 3.6.em,
                  height: 2.6.em,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(color: k == '✓' ? Ops.ink : Ops.ground, borderRadius: BorderRadius.circular(.7.em)),
                  child: Text(
                    k,
                    style: Ops.t(kx, KType.subtitle.em, w: FontWeight.w700, c: k == '✓' ? Ops.white : Ops.ink, height: 1),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

/// The PIN's dots (`.kx-pin-dots`).
class PinDots extends StatelessWidget {
  const PinDots({super.key, required this.filled, this.slots = 4});
  final int filled;
  final int slots;

  @override
  Widget build(BuildContext context) {
    final n = filled > slots ? filled : slots;
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        for (var i = 0; i < n; i++)
          Container(
            margin: EdgeInsets.symmetric(horizontal: .25.em),
            width: .8.em,
            height: .8.em,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: i < filled ? Ops.ink : null,
              border: i < filled ? null : Border.all(width: .12 * .8.em, color: const Color(0xFF9CA3AF)),
            ),
          ),
      ],
    );
  }
}
