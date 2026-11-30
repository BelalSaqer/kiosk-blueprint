import 'package:flutter/widgets.dart';

import '../../flow/kiosk_flow.dart';
import 'change_pin.dart';
import 'kiosk_status.dart';
import 'load_design.dart';
import 'staff_menu.dart';
import 'staff_pin.dart';

/// The staff screens, drawn over the customer's welcome screen.
class StaffScreens extends StatelessWidget {
  const StaffScreens({super.key, required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    if (flow.screen == KScreen.staffPin) return Stack(children: [StaffPin(flow: flow)]);
    final page = switch (flow.screen) {
      KScreen.staffMenu => StaffMenu(flow: flow),
      KScreen.status => KioskStatus(flow: flow),
      KScreen.loadDesign => LoadDesign(flow: flow),
      KScreen.builtIns => BuiltInDesigns(flow: flow),
      KScreen.changePin => ChangePin(flow: flow),
      _ => const SizedBox(),
    };
    return KeyedSubtree(key: ValueKey(flow.screen), child: page);
  }
}
