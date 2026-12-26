import 'dart:math' as math;

import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../design/kiosk_look.dart';
import '../design/kiosk_type.dart';
import '../flow/kiosk_flow.dart';
import '../widgets/kiosk_widgets.dart';
import 'cafe/cafe_screens.dart';
import 'common/receipt_preview.dart';
import 'kiosk_layout.dart';
import 'restaurant/restaurant_screens.dart';
import 'staff/staff_screens.dart';

/// The kiosk's canvas: the frame's design pixels (1080×1920 on a portrait
/// kiosk, see [kFrameFor]) scaled to fit the window, in the customer's
/// language and direction, with the layout the design picks. The screens
/// read the frame from [KFrameScope].
class KioskShell extends StatefulWidget {
  const KioskShell({super.key, required this.flow});
  final KioskFlow flow;

  @override
  State<KioskShell> createState() => _KioskShellState();
}

class _KioskShellState extends State<KioskShell> {
  KioskFlow get flow => widget.flow;

  /// A phone is table ordering (see KioskFlow.tableOrdering). Set here, not in build: this runs
  /// before the first build and again whenever the window's size changes.
  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    flow.tableOrdering = kFrameFor(MediaQuery.sizeOf(context)).compact;
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: flow,
      builder: (context, _) {
        Tap.sound = flow.tapSound;
        final media = MediaQuery.of(context);
        final frame = kFrameFor(media.size);
        final canvas = frame.canvas;
        final scale = math.min(media.size.width / canvas.width, media.size.height / canvas.height);
        final kx = Kx(design: flow.design, catalog: flow.catalog, isEnglish: flow.isEnglish, compact: frame.compact);
        final appName = kx.t('branding.appName');
        final page = Title(
          title: appName.isEmpty ? 'Kiosk' : appName,
          color: kx.p.primary,
          child: ColoredBox(
            color: const Color(0xFF000000),
            // The whole window: without expand the canvas would stay at its own size on a bigger one.
            child: SizedBox.expand(
              child: FittedBox(
                child: SizedBox.fromSize(
                  size: canvas,
                  child: KFrameScope(
                    frame: frame,
                    scale: scale,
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
                              child: KioskActivity(
                                onActivity: flow.touch,
                                child: ClipRect(
                                  child: ColoredBox(
                                    color: kx.p.background,
                                    child: Stack(
                                      children: [
                                        Positioned.fill(
                                          child: ExcludeFocus(
                                            excluding:
                                                staffScreens.contains(flow.screen) ||
                                                (flow.screen == KScreen.confirmation && flow.receiptOpen),
                                            child: kx.isCafe ? CafeScreens(flow: flow) : RestaurantScreens(flow: flow),
                                          ),
                                        ),
                                        // The customer screen stays under these two: hidden from screen readers (BlockSemantics) and the keyboard (ExcludeFocus) too.
                                        if (staffScreens.contains(flow.screen))
                                          Positioned.fill(
                                            child: BlockSemantics(child: StaffScreens(flow: flow)),
                                          ),
                                        if (flow.screen == KScreen.confirmation && flow.receiptOpen)
                                          Positioned.fill(
                                            child: BlockSemantics(child: ReceiptPreview(flow: flow)),
                                          ),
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
          ),
        );
        if (!frame.compact) return page;
        // The phone's back button (Android's, or the browser's: Flutter web
        // keeps one history entry and sends its back here) never leaves the app.
        return PopScope(
          canPop: false,
          onPopInvokedWithResult: (didPop, _) {
            if (!didPop) flow.backPressed();
          },
          child: page,
        );
      },
    );
  }
}

/// Tells when someone uses the kiosk, by touch, mouse or keyboard (it goes back to the start when nobody does).
/// Enter or Space held down presses a button once: its repeats stop here. A text field still gets them.
class KioskActivity extends StatelessWidget {
  const KioskActivity({super.key, required this.onActivity, required this.child});
  final VoidCallback onActivity;
  final Widget child;

  @override
  Widget build(BuildContext context) => Focus(
    canRequestFocus: false,
    skipTraversal: true,
    includeSemantics: false,
    onKeyEvent: (_, event) {
      onActivity();
      final presses = event.logicalKey == LogicalKeyboardKey.enter || event.logicalKey == LogicalKeyboardKey.space;
      final typing = primaryFocus?.context?.findAncestorWidgetOfExactType<EditableText>() != null;
      return event is KeyRepeatEvent && presses && !typing ? KeyEventResult.handled : KeyEventResult.ignored;
    },
    child: Listener(behavior: HitTestBehavior.translucent, onPointerDown: (_) => onActivity(), child: child),
  );
}
