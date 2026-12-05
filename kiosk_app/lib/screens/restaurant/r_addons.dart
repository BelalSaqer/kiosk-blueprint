// The restaurant's add-ons pop-up (outside the phone): a sheet, or a dialog in wide.

import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../demo/menu_data.dart';
import '../../design/kiosk_look.dart';
import '../../widgets/kiosk_widgets.dart';
import '../../flow/kiosk_flow.dart';
import 'r_menu.dart';
import '../kiosk_layout.dart';
import 'r_parts.dart';
import '../../design/kiosk_type.dart';

/// The suggested add-ons: a sheet from below that closes by itself.
class RAddOns extends StatelessWidget {
  const RAddOns({super.key, required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final f = KFrameScope.of(context);
    if (f.layout != KLayout.kiosk) return _flexible(context, f);
    final kx = KxScope.of(context);
    final p = kx.p;
    final ringFs = .85.em;
    return Positioned(
      left: 0,
      right: 0,
      bottom: 0,
      height: 22.em,
      child: Container(
        padding: EdgeInsets.fromLTRB(1.05.em, .55.em, 1.05.em, 1.1.em),
        decoration: BoxDecoration(
          color: p.background,
          borderRadius: BorderRadius.vertical(top: Radius.circular(1.4.em)),
        ),
        child: Stack(
          clipBehavior: Clip.none,
          children: [
            Column(
              children: [
                Container(
                  width: 1.75.em,
                  height: .12.em,
                  decoration: BoxDecoration(color: p.border, borderRadius: BorderRadius.circular(99)),
                ),
                SizedBox(height: .4.em + .9 * .4.em),
                Emoji('🔥', .9.em),
                SizedBox(height: .4.em),
                Text(
                  kx.t('userScreens.addOns.title'),
                  textAlign: TextAlign.center,
                  style: kx.f(KType.title.em, w: FontWeight.w800),
                ),
                SizedBox(height: .8.em),
                Row(
                  children: [
                    for (var i = 0; i < restaurantAddOnIds.length; i++) ...[
                      if (i > 0) SizedBox(width: .6.em),
                      Expanded(
                        child: AspectRatio(
                          aspectRatio: 316 / 456,
                          child: RTile(
                            key: ValueKey('addon-${restaurantAddOnIds[i]}'),
                            product: productById(restaurantAddOnIds[i]),
                            picked: flow.addOnsPicked.contains(restaurantAddOnIds[i]),
                            addOn: true,
                            onTap: () => flow.toggleAddOn(restaurantAddOnIds[i]),
                          ),
                        ),
                      ),
                    ],
                  ],
                ),
                const Spacer(),
                Row(
                  children: [
                    Expanded(
                      child: RBtn(
                        key: const ValueKey('addons-add'),
                        label: kx.t('userScreens.addOns.addButton'),
                        onTap: flow.confirmAddOns,
                      ),
                    ),
                    SizedBox(width: .45.em),
                    Expanded(
                      child: RBtn(
                        key: const ValueKey('addons-skip'),
                        label: kx.t('userScreens.addOns.skipButton'),
                        kind: RBtnKind.line,
                        onTap: flow.skipAddOns,
                      ),
                    ),
                  ],
                ),
              ],
            ),
            PositionedDirectional(
              top: .9 * ringFs - .55.em,
              end: 1 * ringFs - 1.05.em,
              child: CountRing(
                flow.addOnsLeft,
                ring: p.accent,
                text: p.secondary,
                style: kx.f(ringFs, w: FontWeight.w800, font: KFont.latin),
                size: ringFs,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

extension on RAddOns {
  /// Outside the kiosk: on a tablet in portrait a sheet of three cards; in
  /// wide a dialog of three cards with the buttons side by side (a phone has
  /// PhoneAddOns).
  Widget _flexible(BuildContext context, KFrame f) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final tap = kTap(context);
    final ringFs = .85.em;
    final btnH = math.max(.62 * 2.6.em, tap);
    Widget card(String id) => RTile(
      key: ValueKey('addon-$id'),
      product: productById(id),
      picked: flow.addOnsPicked.contains(id),
      addOn: true,
      onTap: () => flow.toggleAddOn(id),
    );
    final cards = Row(
      children: [
        for (var i = 0; i < restaurantAddOnIds.length; i++) ...[
          if (i > 0) SizedBox(width: .6.em),
          Expanded(
            child: AspectRatio(aspectRatio: 316 / 456, child: card(restaurantAddOnIds[i])),
          ),
        ],
      ],
    );
    final add = RBtn(
      key: const ValueKey('addons-add'),
      label: kx.t('userScreens.addOns.addButton'),
      height: btnH,
      onTap: flow.confirmAddOns,
    );
    final skip = RBtn(
      key: const ValueKey('addons-skip'),
      label: kx.t('userScreens.addOns.skipButton'),
      kind: RBtnKind.line,
      height: btnH,
      onTap: flow.skipAddOns,
    );
    final head = <Widget>[
      if (!f.wide) ...[
        Container(
          width: 1.75.em,
          height: .12.em,
          decoration: BoxDecoration(color: p.border, borderRadius: BorderRadius.circular(99)),
        ),
        SizedBox(height: .5.em),
      ],
      Emoji('🔥', .9.em),
      SizedBox(height: .3.em),
      Padding(
        padding: EdgeInsets.symmetric(horizontal: 1.2 * ringFs),
        child: Text(
          kx.t('userScreens.addOns.title'),
          textAlign: TextAlign.center,
          style: kx.f(KType.title.em, w: FontWeight.w800),
        ),
      ),
      SizedBox(height: .6.em),
    ];
    final Widget body;
    if (f.wide) {
      body = Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          ...head,
          cards,
          SizedBox(height: .8.em),
          Row(
            children: [
              Expanded(child: add),
              SizedBox(width: .45.em),
              Expanded(child: skip),
            ],
          ),
        ],
      );
    } else {
      body = Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          ...head,
          Expanded(child: Center(child: cards)),
          SizedBox(height: .6.em),
          Row(
            children: [
              Expanded(child: add),
              SizedBox(width: .45.em),
              Expanded(child: skip),
            ],
          ),
        ],
      );
    }
    return kOverlay(
      f: f,
      height: f.wide ? null : f.canvas.height * .58,
      child: Container(
        padding: EdgeInsets.fromLTRB(1.05.em, .55.em, 1.05.em, 1.1.em),
        decoration: BoxDecoration(
          color: p.background,
          borderRadius: f.wide ? BorderRadius.circular(.9.em) : BorderRadius.vertical(top: Radius.circular(1.4.em)),
          boxShadow: f.wide ? [drop(.5.em, 1.5.em, const Color(0x40000000))] : null,
        ),
        child: Stack(
          children: [
            body,
            PositionedDirectional(
              top: .3.em,
              end: 0,
              child: CountRing(
                flow.addOnsLeft,
                ring: p.accent,
                text: p.secondary,
                style: kx.f(ringFs, w: FontWeight.w800, font: KFont.latin),
                size: ringFs,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
