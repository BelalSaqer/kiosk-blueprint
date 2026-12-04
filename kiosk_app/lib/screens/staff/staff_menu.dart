import 'dart:io';

import 'package:flutter/widgets.dart';

import '../../design/kiosk_design.dart';
import '../../design/kiosk_look.dart';
import '../../widgets/kiosk_widgets.dart';
import '../../flow/kiosk_flow.dart';
import '../kiosk_layout.dart';
import 'staff_parts.dart';
import '../../design/kiosk_type.dart';

/// What a signed-in staff member can do.
class StaffMenu extends StatelessWidget {
  const StaffMenu({super.key, required this.flow});
  final KioskFlow flow;

  static bool get desktop => Platform.isWindows || Platform.isLinux || Platform.isMacOS;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final d = flow.design;
    final origin = switch (d.origin) {
      DesignOrigin.builtIn => kx.L('تصميم مدمج', 'built-in'),
      DesignOrigin.server => kx.L('من الخادم', 'from the server'),
      DesignOrigin.cache => kx.L('محفوظ على الجهاز', 'kept on this device'),
    };
    final tiles = <(String, String, String, VoidCallback)>[
      ('menu-status', '🩺', kx.L('حالة الكشك', 'Kiosk status'), () => flow.openStaff(KScreen.status)),
      ('menu-load', '⬇', kx.L('تحميل تصميم من الخادم', 'Load a design from the server'), () => flow.openStaff(KScreen.loadDesign)),
      ('menu-builtin', '🎨', kx.L('تصميم بداية مدمج', 'Use a built-in starting design'), () => flow.openStaff(KScreen.builtIns)),
      ('menu-pin', '🔑', kx.L('تغيير الرقم السري', 'Change PIN'), () => flow.openStaff(KScreen.changePin)),
      if (desktop) ('menu-close', '⏻', kx.L('إغلاق التطبيق', 'Close the app'), () => exit(0)),
      ('menu-back', '↩', kx.L('العودة إلى الكشك', 'Back to the kiosk'), flow.closeStaff),
    ];
    final f = KFrameScope.of(context);
    // The tiles: two across on the kiosk; elsewhere [opsColumns] across the page.
    Widget grid(double? tileW) => Wrap(
      spacing: KGap.xl.em,
      runSpacing: KGap.xl.em,
      children: [
        for (final (key, icon, label, onTap) in tiles)
          Tap(
            key: ValueKey(key),
            onTap: onTap,
            child: Container(
              width: tileW ?? (27.em - 2.4.em - KGap.xl.em) / 2,
              height: 5.em,
              padding: EdgeInsets.symmetric(horizontal: .5.em),
              decoration: BoxDecoration(
                color: Ops.white,
                borderRadius: BorderRadius.circular(.6.em),
                boxShadow: [drop(.05.em, .2.em, const Color(0x14000000))],
              ),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Text(icon, style: Ops.t(kx, KType.heading.em, height: 1.1)),
                  SizedBox(height: KGap.m.em),
                  Text(
                    label,
                    textAlign: TextAlign.center,
                    maxLines: 2,
                    style: Ops.t(kx, KType.body.em, w: FontWeight.w700),
                  ),
                ],
              ),
            ),
          ),
      ],
    );
    return OpsPage(
      title: kx.L('قائمة الموظف', 'Staff menu'),
      subtitle: '${kx.L('التصميم المعروض', 'Showing')}: ${d.name} · $origin',
      children: [
        if (f.layout == KLayout.kiosk)
          grid(null)
        else
          LayoutBuilder(
            builder: (context, box) {
              final n = opsColumns(f, box.maxWidth / kEm);
              return grid((box.maxWidth - (n - 1) * KGap.xl.em) / n);
            },
          ),
        SizedBox(height: KGap.m.em),
        Text(
          kx.L(
            'هذا التطبيق عرض تجريبي: الدفع تجريبي ولا يتصل بأي جهاز.',
            'This app is a demo: the payment is a demo and no device is connected.',
          ),
          style: Ops.t(kx, KType.small.em, c: Ops.muted),
        ),
      ],
    );
  }
}
