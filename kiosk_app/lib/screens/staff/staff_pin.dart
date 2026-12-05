import 'package:flutter/widgets.dart';

import '../../design/design_source.dart';
import '../../design/kiosk_look.dart';
import '../../design/kiosk_type.dart';
import '../../flow/kiosk_flow.dart';
import '../../platform/host.dart';
import '../../widgets/kiosk_widgets.dart';
import '../kiosk_layout.dart';
import 'staff_parts.dart';

/// Staff sign-in: the PIN on a card over the dimmed welcome screen.
class StaffPin extends StatelessWidget {
  const StaffPin({super.key, required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final f = KFrameScope.of(context);
    // The kiosk's card is 20 em; a phone's fills the width; elsewhere at most 14 em, the PIN pad centred in it.
    final kiosk = f.layout == KLayout.kiosk;
    final landscape = f.phoneLandscape;
    final head = [
      if (kx.logo != null) ...[
        SizedBox(
          height: 1.5.em,
          child: MediaImage(kx.logo, fallback: const SizedBox()),
        ),
        SizedBox(height: KGap.m.em),
      ],
      Emoji('🔒', 1.6.em),
      SizedBox(height: KGap.l.em),
      Text(kx.L('دخول الموظف', 'Staff sign-in'), style: Ops.t(kx, KType.title.em, w: FontWeight.w700)),
      SizedBox(height: KGap.m.em),
      Text(kx.L('رقم المشرف السري', 'Supervisor PIN'), style: Ops.t(kx, KType.body.em, c: Ops.muted)),
      // The web demo (no design server) with the PIN unchanged: say it, so a visitor can reach the staff
      // screens (and the café). A kiosk never shows it.
      if (!host.serverDesigns && flow.settings.pin == KioskSettings.defaultPin)
        Text(
          '${kx.L('للعرض التجريبي', 'Demo PIN')}: ${kx.number(int.parse(KioskSettings.defaultPin))}',
          key: const ValueKey('pin-demo-hint'),
          style: Ops.t(kx, KType.body.em, w: FontWeight.w700),
        ),
      SizedBox(height: KGap.l.em),
      PinDots(filled: flow.pinEntry.length),
      SizedBox(height: KGap.l.em),
      if (flow.pinLockLeft > 0) ...[
        OpsStrip(
          key: const ValueKey('pin-locked'),
          kx.L('محاولات خاطئة كثيرة. حاول بعد ${kx.number(flow.pinLockLeft)} ث', 'Too many wrong PINs. Try again in ${flow.pinLockLeft} s'),
          kind: 'bad',
        ),
        SizedBox(height: KGap.l.em),
      ] else if (flow.pinWrong) ...[
        OpsStrip(kx.L('الرقم غير صحيح', 'Wrong PIN'), kind: 'bad'),
        SizedBox(height: KGap.l.em),
      ],
    ];
    final cancel = SizedBox(
      width: double.infinity,
      child: OpsButton(key: const ValueKey('pin-cancel'), label: kx.L('إلغاء', 'Cancel'), onTap: flow.closeStaff),
    );
    final card = Container(
      width: kiosk ? 20.em : (landscape ? 23.em : (f.compact ? f.canvas.width - 1.2.em : 14.em)),
      padding: EdgeInsets.all(kiosk ? 1.4.em : (f.compact ? .8.em : 1.em)),
      decoration: BoxDecoration(color: Ops.white, borderRadius: BorderRadius.circular(1.2.em)),
      child: landscape
          // A phone on its side: what to do and Cancel beside the PIN pad.
          ? Row(
              children: [
                Expanded(
                  child: Column(mainAxisSize: MainAxisSize.min, children: [...head, cancel]),
                ),
                SizedBox(width: KGap.xl.em),
                PinPad(onKey: flow.pinKey),
              ],
            )
          : Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                ...head,
                PinPad(onKey: flow.pinKey),
                SizedBox(height: KGap.xl.em),
                cancel,
              ],
            ),
    );
    return Positioned.fill(
      child: Container(
        color: const Color(0xBF111827),
        alignment: Alignment.center,
        child: landscape
            ? SingleChildScrollView(
                padding: EdgeInsets.symmetric(vertical: .3.em),
                child: card,
              )
            : card,
      ),
    );
  }
}
