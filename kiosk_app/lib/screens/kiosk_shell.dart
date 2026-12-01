import 'package:material_ui/material_ui.dart';

import '../design/kiosk_look.dart';
import '../widgets/kiosk_widgets.dart';
import 'cafe/cafe_screens.dart';
import 'common/receipt_preview.dart';
import '../flow/kiosk_flow.dart';
import 'restaurant/restaurant_screens.dart';
import 'staff/staff_screens.dart';
import '../design/kiosk_type.dart';

/// The kiosk's canvas: 1080×1920 design pixels scaled to fit the window
/// (letterboxed on a landscape screen), in the customer's language and
/// direction, with the layout the design picks.
class KioskShell extends StatelessWidget {
  const KioskShell({super.key, required this.flow});
  final KioskFlow flow;

  static const canvas = Size(1080, 1920);

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: flow,
      builder: (context, _) {
        final kx = Kx(design: flow.design, catalog: flow.catalog, isEnglish: flow.isEnglish);
        Tap.sound = flow.tapSound;
        final appName = kx.t('branding.appName');
        final media = MediaQuery.of(context);
        return Title(
          title: appName.isEmpty ? 'Kiosk' : appName,
          color: kx.p.primary,
          child: ColoredBox(
            color: const Color(0xFF000000),
            child: Center(
              child: FittedBox(
                fit: BoxFit.contain,
                child: SizedBox.fromSize(
                  size: canvas,
                  child: KxScope(
                    kx: kx,
                    child: Directionality(
                      textDirection: kx.dir,
                      child: MediaQuery(
                        data: media.copyWith(textScaler: TextScaler.noScaling, size: canvas),
                        child: Material(
                          type: MaterialType.transparency,
                          child: DefaultTextStyle(
                            style: kx.f(KType.body.em),
                            child: Listener(
                              behavior: HitTestBehavior.translucent,
                              onPointerDown: (_) => flow.touch(),
                              child: ClipRect(
                                child: ColoredBox(
                                  color: kx.p.background,
                                  child: Stack(
                                    children: [
                                      Positioned.fill(
                                        child: kx.isCafe ? CafeScreens(flow: flow) : RestaurantScreens(flow: flow),
                                      ),
                                      if (staffScreens.contains(flow.screen)) Positioned.fill(child: StaffScreens(flow: flow)),
                                      if (flow.screen == KScreen.confirmation && flow.receiptOpen)
                                        Positioned.fill(child: ReceiptPreview(flow: flow)),
                                    ],
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        );
      },
    );
  }
}
