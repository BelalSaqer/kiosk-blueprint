import 'package:flutter/widgets.dart';

import '../../design/kiosk_design.dart';
import '../../design/kiosk_look.dart';
import '../../design/kiosk_type.dart';
import '../../design/palette.dart';
import '../../flow/kiosk_flow.dart';
import '../../widgets/kiosk_widgets.dart';
import '../kiosk_layout.dart';
import '../phone/phone_status.dart';
import 'staff_parts.dart';

/// The kiosk status screen, with the sections the design shows. Nothing
/// here touches a device: each section says what the design sets.
class KioskStatus extends StatelessWidget {
  const KioskStatus({super.key, required this.flow});
  final KioskFlow flow;

  static const sections = [
    ('statusLight', 'ضوء الحالة', 'Status light'),
    ('printer', 'الطابعة', 'Printer'),
    ('presence', 'حساس الحضور', 'Presence sensor'),
    ('scanner', 'الماسح', 'Scanner'),
    ('camera', 'الكاميرا', 'Camera'),
    ('payment', 'جهاز الدفع', 'Card reader'),
    ('cardPayments', 'دفعات بانتظار الموظف', 'Card payments waiting for staff'),
    ('log', 'السجل', 'Log'),
  ];

  @override
  Widget build(BuildContext context) {
    // On a phone: the mockup's status rows (the same facts).
    if (KFrameScope.of(context).compact) return PhoneStatus(flow: flow);
    final kx = KxScope.of(context);
    final d = flow.design;
    String adapter(String path) {
      final id = kx.s(path);
      return kx.catalog.adapters[id]?.pick(kx.isEnglish) ?? id;
    }

    String onOff(String enabledPath, String adapterPath) =>
        kx.b(enabledPath) ? '${kx.L('مفعّل في التصميم', 'On in the design')} · ${adapter(adapterPath)}' : kx.L('معطّل', 'Disabled');
    String condition(String c) => kx.catalog.prop('ledStates.signals.$c')?.label.pick(kx.isEnglish) ?? c;
    Color signal(String c) {
      final v = kx.v('ledStates.signals.$c');
      final hex = v is Map && v['color'] is String ? v['color'] as String : '#00FF00';
      return parseHex(hex) != null ? hexColor(hex) : const Color(0xFF00FF00);
    }

    final priority = <String>[...?(kx.v('ledStates.priority') as List?)?.whereType<String>()];
    for (final c in kx.catalog.ledConditions) {
      if (!priority.contains(c)) priority.add(c);
    }
    final origin = switch (d.origin) {
      DesignOrigin.builtIn => kx.L('مدمج', 'built-in'),
      DesignOrigin.server => kx.L('من الخادم', 'from the server'),
      DesignOrigin.cache => kx.L('محفوظ على الجهاز', 'kept on this device'),
    };
    final t = d.loadedAt;
    String two(int x) => x.toString().padLeft(2, '0');
    final paper = switch (kx.s('hardware.printer.headDots', 'auto')) {
      '384' => '58 mm',
      '512' => '80 mm',
      _ => kx.L('تلقائي', 'auto'),
    };

    Widget section(String key) => switch (key) {
      'statusLight' => Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          OpsLine(
            kx.b('hardware.statusLed.enabled')
                ? '${condition('idle')} · ${adapter('hardware.statusLed.adapter')}'
                : kx.L('معطّل', 'Disabled'),
            lamp: kx.b('hardware.statusLed.enabled') ? signal('idle') : const Color(0xFF555555),
          ),
          SizedBox(height: KGap.s.em),
          Wrap(
            spacing: KGap.l.em,
            runSpacing: KGap.xs.em,
            children: [
              for (var i = 0; i < priority.length; i++)
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text('${i + 1}', style: Ops.t(kx, KType.small.em, c: Ops.muted)),
                    SizedBox(width: KGap.s.em),
                    Container(
                      width: .4.em,
                      height: .4.em,
                      decoration: BoxDecoration(shape: BoxShape.circle, color: signal(priority[i])),
                    ),
                    SizedBox(width: KGap.s.em),
                    Text(condition(priority[i]), style: Ops.t(kx, KType.small.em, c: Ops.body)),
                  ],
                ),
            ],
          ),
        ],
      ),
      'printer' => Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          OpsLine(
            kx.b('hardware.printer.enabled')
                ? kx.L('الفاتورة تُعرض على الشاشة (لا تُطبع)', 'The receipt is shown on the screen (not printed)')
                : kx.L('لا توجد طابعة', 'No printer'),
          ),
          if (kx.b('hardware.printer.enabled'))
            OpsLine(
              '${adapter('hardware.printer.adapter')} · $paper · ${kx.s('hardware.printer.autoPrint', 'always') == 'onRequest' ? kx.L('عند الطلب', 'on request') : kx.L('دائماً', 'always')}',
            ),
        ],
      ),
      'presence' => OpsLine(onOff('hardware.presenceSensor.enabled', 'hardware.presenceSensor.adapter')),
      'scanner' => OpsLine(onOff('hardware.scanner.enabled', 'hardware.scanner.adapter')),
      'camera' => OpsLine(onOff('hardware.camera.enabled', 'hardware.camera.adapter')),
      'payment' => OpsLine(
        !flow.cardEnabled
            ? kx.L('معطّل · الدفع عند الكاشير', 'Off · customers pay at the cashier')
            : !flow.cardOn
            ? kx.L(
                'قارئ البطاقات المدمج يعمل على أندرويد فقط · الدفع عند الكاشير',
                'The built-in card reader runs on Android only · customers pay at the cashier',
              )
            : flow.provider == 'built-in-reader'
            ? kx.L('قارئ البطاقات المدمج · دفع تجريبي', 'Built-in card reader · demo payment')
            : kx.L('جهاز الدفع أ · دفع تجريبي', 'Card terminal A · demo payment'),
      ),
      'cardPayments' => OpsLine('0 ${kx.L('دفعة نتيجتها مجهولة', 'payments with an unknown result')}'),
      _ => Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (flow.log.isEmpty) OpsLine(kx.L('لا شيء بعد', 'Nothing yet')),
          for (final line in flow.log.take(8)) OpsLine(line, mono: true),
        ],
      ),
    };

    final cards = [
      OpsCard(
        title: kx.L('التصميم', 'Design'),
        children: [
          OpsLine('${d.name} · $origin'),
          OpsLine(
            '${kx.L('البداية', 'Started from')}: ${KioskDesign.builtInName(d.basePreset).pick(kx.isEnglish)} · '
            '${kx.L('التخطيط', 'Layout')}: ${d.isCafe ? kx.L('كافيه', 'café') : kx.L('مطعم', 'restaurant')} · '
            '${kx.L('اللغات', 'Languages')}: ${flow.languages.join(', ')}',
          ),
          OpsLine(
            '${kx.L('عُرض منذ', 'Shown since')} ${two(t.hour)}:${two(t.minute)} · ${d.media.length} ${kx.L('ملف وسائط', 'media files')}',
          ),
        ],
      ),
      for (final (key, ar, en) in sections)
        if (kx.b('supervisorScreens.sections.$key')) OpsCard(title: kx.L(ar, en), children: [section(key)]),
    ];
    return OpsPage(
      title: kx.L('حالة الكشك', 'Kiosk status'),
      subtitle: kx.b('supervisorScreens.diagnosticsGesture')
          ? kx.L('تُفتح بالضغط المطوّل على الشعار', 'Opened by a long press on the logo')
          : kx.L('الضغط المطوّل على الشعار لا يفتحها', 'A long press on the logo does not open it'),
      actions: flow.statusViaGesture
          ? [
              OpsButton(key: const ValueKey('status-sign-in'), label: kx.L('دخول الموظف', 'Staff sign-in'), onTap: flow.openStaffPin),
              OpsButton(
                key: const ValueKey('status-back'),
                label: kx.L('العودة إلى الكشك', 'Back to the kiosk'),
                main: true,
                onTap: flow.closeStaff,
              ),
            ]
          : [
              OpsButton(
                key: const ValueKey('status-back'),
                label: kx.L('رجوع', 'Back'),
                main: true,
                onTap: () => flow.openStaff(KScreen.staffMenu),
              ),
            ],
      children: [
        OpsStrip('✓ ${kx.L('الكشك جاهز', 'The kiosk is ready')}'),
        // Outside the kiosk the cards go in a grid (one column on a phone).
        if (KFrameScope.of(context).layout == KLayout.kiosk) ...cards else OpsGrid(children: cards),
      ],
    );
  }
}
