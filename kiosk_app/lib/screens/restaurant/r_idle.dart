// "Still there?": the restaurant's idle warning (live on every layout, the phone included).

import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../design/kiosk_look.dart';
import '../../widgets/kiosk_widgets.dart';
import '../../flow/kiosk_flow.dart';
import '../kiosk_layout.dart';
import 'r_parts.dart';
import '../../design/kiosk_type.dart';

/// "Still there?" (a sheet along the bottom on a phone, a dialog in wide).
class RIdle extends StatelessWidget {
  const RIdle({super.key, required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final f = KFrameScope.of(context);
    final tap = f.layout == KLayout.kiosk ? null : kTap(context);
    final btnH = tap == null ? null : math.max(.62 * 2.6.em, tap);
    final startOverButton = RBtn(
      key: const ValueKey('idle-start-over'),
      label: kx.t('userScreens.menu.startOver'),
      kind: RBtnKind.line,
      height: btnH,
      onTap: flow.startOver,
    );
    final continueButton = RBtn(
      key: const ValueKey('idle-continue'),
      label: kx.t('userScreens.idle.continueButton'),
      height: btnH,
      onTap: flow.stillHere,
    );
    final body = Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(
          kx.t('userScreens.idle.title'),
          textAlign: TextAlign.center,
          style: kx.f(KType.subtitle.em, w: FontWeight.w800, c: p.secondary),
        ),
        SizedBox(height: .5.em),
        Text(
          '${kx.L('سيتم مسح طلبك خلال', 'Your order will be cleared in')} ${kx.number(flow.idleLeft)} ${kx.L('ثانية.', 'seconds.')}',
          textAlign: TextAlign.center,
          style: kx.f(KType.body.em, c: p.textMuted),
        ),
        SizedBox(height: 1.em),
        if (f.compact)
          // A phone: one button per row, so neither label is cut.
          Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              continueButton,
              SizedBox(height: .35.em),
              startOverButton,
            ],
          )
        else
          Row(
            children: [
              Expanded(child: startOverButton),
              SizedBox(width: .45.em),
              Expanded(flex: 2, child: continueButton),
            ],
          ),
      ],
    );
    if (f.compact || f.wide) {
      return kOverlay(
        f: f,
        child: Container(
          padding: f.compact ? EdgeInsets.fromLTRB(.8.em, 1.em, .8.em, 1.em) : EdgeInsets.fromLTRB(1.2.em, 1.3.em, 1.2.em, 1.em),
          decoration: BoxDecoration(
            color: p.surface,
            borderRadius: f.wide ? BorderRadius.circular(1.em) : BorderRadius.vertical(top: Radius.circular(1.em)),
          ),
          child: body,
        ),
      );
    }
    return Positioned(
      top: 15.em,
      left: 2.25.em,
      right: 2.25.em,
      child: Container(
        padding: EdgeInsets.fromLTRB(1.2.em, 1.3.em, 1.2.em, 1.em),
        decoration: BoxDecoration(color: p.surface, borderRadius: BorderRadius.circular(1.em)),
        child: body,
      ),
    );
  }
}
