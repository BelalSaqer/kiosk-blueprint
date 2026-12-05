// The kiosk status on the phone (the mockup's KStaff): a header in the
// secondary colour ("Kiosk status", "Staff only", a "Ready" pill: there is no network check), a row
// per section the design shows (art, name, what the design sets, a state
// pill), and the buttons stacked at the bottom. The same facts as the
// kiosk's status page; nothing here touches a device.

import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../design/kiosk_design.dart';
import '../../design/kiosk_look.dart';
import '../../design/palette.dart';
import '../../flow/kiosk_flow.dart';
import '../../widgets/kiosk_widgets.dart';
import '../kiosk_layout.dart';
import 'phone_parts.dart';

enum _State { ok, warn, off }

class PhoneStatus extends StatelessWidget {
  const PhoneStatus({super.key, required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final d = flow.design;
    const white = Color(0xFFFFFFFF);
    String adapter(String path) {
      final id = kx.s(path);
      return kx.catalog.adapters[id]?.pick(kx.isEnglish) ?? id;
    }

    final origin = switch (d.origin) {
      DesignOrigin.builtIn => kx.L('مدمج', 'built-in'),
      DesignOrigin.server => kx.L('من الخادم', 'from the server'),
      DesignOrigin.cache => kx.L('محفوظ على الجهاز', 'kept on this device'),
    };
    final ready = kx.L('جاهز', 'Ready'), off = kx.L('متوقف', 'Off');
    (String, String, String, String, _State) device(String art, String ar, String en, String key) {
      final on = kx.b('hardware.$key.enabled');
      return (
        art,
        kx.L(ar, en),
        on ? adapter('hardware.$key.adapter') : kx.L('معطّل في التصميم', 'Off in the design'),
        on ? ready : off,
        on ? _State.ok : _State.off,
      );
    }

    final printerOn = kx.b('hardware.printer.enabled');
    final rows = <String, (String, String, String, String, _State)>{
      'design': ('🎨', kx.L('التصميم', 'Design'), '${d.name} · $origin', kx.L('محمّل', 'Loaded'), _State.ok),
      'statusLight': device('💡', 'ضوء الحالة', 'Status light', 'statusLed'),
      'printer': (
        '🖨️',
        kx.L('الطابعة', 'Printer'),
        printerOn ? kx.L('الفاتورة تُعرض على الشاشة', 'The receipt is shown on the screen') : kx.L('لا توجد طابعة', 'No printer'),
        printerOn ? ready : off,
        printerOn ? _State.ok : _State.off,
      ),
      'presence': device('👋', 'حساس الحضور', 'Presence sensor', 'presenceSensor'),
      'scanner': device('🔎', 'الماسح', 'Scanner', 'scanner'),
      'camera': device('📷', 'الكاميرا', 'Camera', 'camera'),
      'payment': (
        '💳',
        kx.L('جهاز الدفع', 'Card reader'),
        !flow.cardEnabled
            ? kx.L('الدفع عند الكاشير', 'Customers pay at the cashier')
            : !flow.cardOn
            ? kx.L('يعمل على أندرويد فقط · الدفع عند الكاشير', 'Android only · customers pay at the cashier')
            : kx.L('دفع تجريبي', 'Demo payment'),
        flow.cardOn ? ready : (flow.cardEnabled ? kx.L('افحص', 'Check') : off),
        flow.cardOn ? _State.ok : (flow.cardEnabled ? _State.warn : _State.off),
      ),
      'cardPayments': ('⏳', kx.L('دفعات بانتظار الموظف', 'Payments waiting for staff'), kx.L('لا شيء', 'None'), ready, _State.ok),
      'log': (
        '📋',
        kx.L('السجل', 'Log'),
        '${kx.number(flow.log.length)} ${kx.L('حدث', 'events')}',
        flow.log.isEmpty ? kx.L('فارغ', 'Empty') : kx.L('أدناه', 'Below'),
        _State.off,
      ),
    };
    final shown = [
      'design',
      for (final key in rows.keys.skip(1))
        if (kx.b('supervisorScreens.sections.$key')) key,
    ];

    Widget row(String key) {
      final (art, name, detail, state, kind) = rows[key]!;
      final (Color bg, Color ink) = switch (kind) {
        _State.ok => (cmix(p.success, .14, white), p.success),
        _State.warn => (cmix(p.accent, .22, white), p.text),
        _State.off => (p.surface, p.textMuted),
      };
      return Container(
        key: ValueKey('status-$key'),
        padding: EdgeInsets.symmetric(horizontal: .55.em, vertical: .45.em),
        decoration: BoxDecoration(
          color: white,
          borderRadius: BorderRadius.circular(.6.em),
          border: Border.all(width: .04.em, color: p.border),
        ),
        child: Row(
          children: [
            Container(
              width: 1.6.em,
              height: 1.6.em,
              alignment: Alignment.center,
              decoration: BoxDecoration(color: p.surface, borderRadius: BorderRadius.circular(.45.em)),
              child: Emoji(art, .85.em),
            ),
            SizedBox(width: .45.em),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    name,
                    style: pf(kx, .5.em, w: FontWeight.w700, c: p.text, height: 1.2),
                  ),
                  Text(
                    detail,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: pf(kx, .4.em, c: p.textMuted),
                  ),
                ],
              ),
            ),
            SizedBox(width: .3.em),
            Container(
              padding: EdgeInsets.symmetric(horizontal: .3.em, vertical: .1.em),
              decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(999)),
              child: Text(
                state,
                style: pf(kx, .38.em, w: FontWeight.w700, c: ink, height: 1.2),
              ),
            ),
          ],
        ),
      );
    }

    final minH = math.max(1.7.em, kTap(context));
    return ColoredBox(
      color: p.surface,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(
            color: p.secondary,
            padding: EdgeInsets.symmetric(horizontal: .8.em, vertical: .6.em),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        kx.L('حالة الكشك', 'Kiosk status'),
                        style: pf(kx, .9.em, w: FontWeight.w900, c: white, height: 1.2),
                      ),
                      Text(kx.L('للموظفين فقط', 'Staff only'), style: pf(kx, .42.em, c: const Color(0xCCFFFFFF))),
                    ],
                  ),
                ),
                Container(
                  padding: EdgeInsets.symmetric(horizontal: .34.em, vertical: .17.em),
                  decoration: BoxDecoration(color: const Color(0x1FFFFFFF), borderRadius: BorderRadius.circular(999)),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Container(
                        width: .3.em,
                        height: .3.em,
                        decoration: BoxDecoration(shape: BoxShape.circle, color: p.success),
                      ),
                      SizedBox(width: .13.em),
                      Text(
                        kx.L('جاهز', 'Ready'),
                        style: pf(kx, .42.em, w: FontWeight.w700, c: white, height: 1.2),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          Expanded(
            child: ListView(
              key: const ValueKey('status-list'),
              padding: EdgeInsets.symmetric(horizontal: .8.em, vertical: .6.em),
              children: [
                for (final key in shown) ...[row(key), SizedBox(height: .4.em)],
                if (shown.contains('log') && flow.log.isNotEmpty)
                  Container(
                    padding: EdgeInsets.all(.5.em),
                    decoration: BoxDecoration(color: white, borderRadius: BorderRadius.circular(.6.em)),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        for (final line in flow.log.take(8))
                          Text(
                            line,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            textDirection: TextDirection.ltr,
                            style: pf(kx, .4.em, c: p.textMuted, font: KFont.latin),
                          ),
                      ],
                    ),
                  ),
              ],
            ),
          ),
          Padding(
            padding: EdgeInsets.fromLTRB(.8.em, .6.em, .8.em, .8.em),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (flow.statusViaGesture) ...[
                  PhoneButton(
                    key: const ValueKey('status-sign-in'),
                    label: kx.L('دخول الموظف', 'Staff sign-in'),
                    minHeight: minH,
                    onTap: flow.openStaffPin,
                  ),
                  SizedBox(height: .4.em),
                ],
                PhoneButton(
                  key: const ValueKey('status-back'),
                  label: flow.statusViaGesture ? kx.L('العودة إلى الكشك', 'Back to the kiosk') : kx.L('رجوع', 'Back'),
                  kind: flow.statusViaGesture ? PhoneButtonKind.outline : PhoneButtonKind.primary,
                  minHeight: minH,
                  onTap: flow.statusViaGesture ? flow.closeStaff : () => flow.openStaff(KScreen.staffMenu),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
