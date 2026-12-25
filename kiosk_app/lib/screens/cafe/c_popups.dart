// The café's pop-ups: the modal frame (live on phones too), the card payment, "not completed" and "Still there?".

import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../design/kiosk_look.dart';
import '../../design/kiosk_type.dart';
import '../../design/palette.dart';
import '../../flow/kiosk_flow.dart';
import '../../widgets/kiosk_widgets.dart';
import '../kiosk_layout.dart';
import 'c_parts.dart';

const _white = Color(0xFFFFFFFF);

/// A café pop-up box (`.kc-modal`): centred over the screen on the kiosk and a
/// tablet in portrait, a sheet along the bottom on a phone, a dialog at most
/// 20 em wide in wide.
class CModal extends StatelessWidget {
  const CModal({super.key, required this.children});
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final f = KFrameScope.of(context);
    if (f.compact || f.wide) {
      return kOverlay(
        f: f,
        maxWidth: 20.em,
        child: Container(
          padding: f.compact ? EdgeInsets.fromLTRB(.8.em, 1.1.em, .8.em, 1.em) : EdgeInsets.symmetric(horizontal: 1.2.em, vertical: 1.4.em),
          decoration: BoxDecoration(
            gradient: down(_white, kx.p.background),
            borderRadius: f.wide ? BorderRadius.circular(1.2.em) : BorderRadius.vertical(top: Radius.circular(1.2.em)),
            boxShadow: [drop(.6.em, 1.6.em, const Color(0x40000000))],
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              for (var i = 0; i < children.length; i++) ...[if (i > 0) SizedBox(height: .45.em), children[i]],
            ],
          ),
        ),
      );
    }
    return Positioned(
      left: 2.4.em,
      right: 2.4.em,
      top: 0,
      bottom: 0,
      child: Center(
        child: Container(
          padding: EdgeInsets.symmetric(horizontal: 1.2.em, vertical: 1.4.em),
          decoration: BoxDecoration(
            gradient: down(_white, kx.p.background),
            borderRadius: BorderRadius.circular(1.2.em),
            boxShadow: [drop(.6.em, 1.6.em, const Color(0x40000000))],
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              for (var i = 0; i < children.length; i++) ...[if (i > 0) SizedBox(height: .45.em), children[i]],
            ],
          ),
        ),
      ),
    );
  }
}

/// "Present your card" (demo): "Pay with the demo card" approves, or cancel.
class CPayModal extends StatelessWidget {
  const CPayModal({super.key, required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final processing = flow.pay == PayStage.processing;
    final btnH = KFrameScope.of(context).layout == KLayout.kiosk ? null : math.max(2.6 * .7.em, kTap(context));
    return CModal(
      children: [
        Container(
          width: 3.em,
          height: 3.em,
          alignment: Alignment.center,
          decoration: BoxDecoration(shape: BoxShape.circle, color: cmix(p.primary, .1, _white)),
          child: RotatedBox(
            quarterTurns: 1,
            child: Text(
              ')))',
              style: kx.f(KType.subtitle.em, w: FontWeight.w800, c: p.primary, font: KFont.latin, height: 1),
            ),
          ),
        ),
        Text(
          processing ? kx.L('جارٍ إتمام الدفع…', 'Completing the payment…') : kx.t('userScreens.payment.paying'),
          textAlign: TextAlign.center,
          style: kx.f(KType.bodyLarge.em, w: FontWeight.w800),
        ),
        Text(
          processing ? kx.L('لا تسحب البطاقة', 'Keep your card on the reader') : kx.t('userScreens.payment.presentCard'),
          textAlign: TextAlign.center,
          style: kx.f(KType.small.em, c: p.textMuted),
        ),
        Padding(
          padding: EdgeInsets.only(top: .3.em),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              CPrice(flow.cart.total, size: 1.1.em),
              SizedBox(width: 1.em),
              CountRing(
                flow.payLeft,
                ring: p.accent,
                text: p.secondary,
                style: kx.f(KType.subtitle.em, w: FontWeight.w800, font: KFont.latin),
                size: .85.em,
              ),
            ],
          ),
        ),
        KeepSpace(
          visible: !processing,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                kx.L('عرض تجريبي: لا تُخصم أي بطاقة.', 'Demo: no card is charged.'),
                textAlign: TextAlign.center,
                style: kx.f(KType.caption.em, c: p.textMuted),
              ),
              SizedBox(height: .45.em),
              CBtn(
                key: const ValueKey('demo-card'),
                label: kx.L('ادفع بالبطاقة التجريبية', 'Pay with the demo card'),
                height: btnH,
                onTap: flow.presentCard,
              ),
              SizedBox(height: .45.em),
              CBtn(
                key: const ValueKey('pay-cancel'),
                label: kx.L('إلغاء', 'Cancel'),
                kind: CBtnKind.cream,
                height: btnH,
                onTap: flow.cancelCardWait,
              ),
            ],
          ),
        ),
      ],
    );
  }
}

/// "Payment not completed".
class CPayFailed extends StatelessWidget {
  const CPayFailed({super.key, required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final btnH = KFrameScope.of(context).layout == KLayout.kiosk ? null : math.max(2.6 * .7.em, kTap(context));
    return CModal(
      children: [
        Container(
          width: 2.2.em,
          height: 2.2.em,
          alignment: Alignment.center,
          decoration: BoxDecoration(shape: BoxShape.circle, color: cmix(p.primary, .12, _white)),
          child: Text(
            '✕',
            style: kx.f(KType.subtitle.em, w: FontWeight.w800, c: p.primary, height: 1),
          ),
        ),
        Text(
          kx.L('لم تتم عملية الدفع', 'Payment not completed'),
          textAlign: TextAlign.center,
          style: kx.f(KType.bodyLarge.em, w: FontWeight.w800),
        ),
        SizedBox(
          width: double.infinity,
          child: CBtn(key: const ValueKey('pay-retry'), label: kx.L('حاول مرة أخرى', 'Try again'), height: btnH, onTap: flow.retryPayment),
        ),
        SizedBox(
          width: double.infinity,
          child: CBtn(
            key: const ValueKey('pay-back-to-order'),
            label: kx.L('الرجوع إلى طلبي', 'Back to my order'),
            kind: CBtnKind.cream,
            height: btnH,
            onTap: flow.backToOrder,
          ),
        ),
      ],
    );
  }
}

/// "Still there?" (a sheet along the bottom on a phone, a dialog in wide).
class CIdle extends StatelessWidget {
  const CIdle({super.key, required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final f = KFrameScope.of(context);
    final tap = f.layout == KLayout.kiosk ? null : kTap(context);
    final btnH = tap == null ? null : math.max(2.6 * .7.em, tap);
    final continueButton = CBtn(
      key: const ValueKey('idle-continue'),
      label: kx.t('userScreens.idle.continueButton'),
      height: btnH,
      onTap: flow.stillHere,
    );
    final startOverButton = CBtn(
      key: const ValueKey('idle-start-over'),
      label: kx.t('userScreens.menu.startOver'),
      kind: CBtnKind.cream,
      height: btnH,
      onTap: flow.startOver,
    );
    final children = [
      Text(
        kx.t('userScreens.idle.title'),
        textAlign: TextAlign.center,
        style: kx.f(KType.subtitle.em, w: FontWeight.w800),
      ),
      Text(
        '${kx.L('سيتم مسح طلبك خلال', 'Your order will be cleared in')} ${kx.number(flow.idleLeft)} ${kx.L('ثانية.', 'seconds.')}',
        textAlign: TextAlign.center,
        style: kx.f(KType.small.em, c: p.textMuted),
      ),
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
            Expanded(flex: 3, child: continueButton),
            SizedBox(width: .5.em),
            Expanded(flex: 2, child: startOverButton),
          ],
        ),
    ];
    return CModal(children: children);
  }
}
