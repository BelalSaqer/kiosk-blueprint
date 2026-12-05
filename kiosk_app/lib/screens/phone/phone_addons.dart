// The phone's add-ons sheet (the mockup's KCustomise): from 6 % of the height,
// the handle, 🔥, "Complete your order?", that the item is already in the order,
// a row per add-on (art strip, name, calories, price, + / ✓) and the two
// buttons stacked at the bottom. No countdown: nothing runs out on a phone
// (KioskFlow.tableOrdering), so the sheet waits for the guest.

import 'package:flutter/widgets.dart';

import '../../demo/menu_data.dart';
import '../../design/kiosk_look.dart';
import '../../design/palette.dart';
import '../../flow/kiosk_flow.dart';
import '../../widgets/kiosk_widgets.dart';
import '../kiosk_layout.dart';
import 'phone_icons.dart';
import 'phone_parts.dart';

class PhoneAddOns extends StatelessWidget {
  const PhoneAddOns({super.key, required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final f = KFrameScope.of(context);
    final withWhat = flow.addOnsFor?.name.pick(kx.isEnglish);
    final landscape = f.phoneLandscape;
    final head = [
      Center(child: Emoji('🔥', .9.em)),
      SizedBox(height: .5.em),
      Text(
        kx.t('userScreens.addOns.title'),
        textAlign: TextAlign.center,
        maxLines: 2,
        style: pf(kx, 1.em, w: FontWeight.w900, c: p.text, height: 1.2),
      ),
      if (withWhat != null) ...[
        SizedBox(height: .5.em),
        Text(
          // The item is in the order already: "No, thanks" keeps it.
          kx.L('$withWhat في طلبك. تضيف معه شيئًا؟', '$withWhat is in your order. Add something with it?'),
          textAlign: TextAlign.center,
          maxLines: 2,
          style: pf(kx, .45.em, c: p.textMuted),
        ),
      ],
      SizedBox(height: .5.em),
    ];
    final rows = [
      for (final id in restaurantAddOnIds) ...[_Row(flow: flow, product: productById(id)), SizedBox(height: .45.em)],
    ];
    final add = PhoneButton(
      key: const ValueKey('addons-add'),
      label: kx.t('userScreens.addOns.addButton'),
      kind: PhoneButtonKind.secondary,
      minHeight: 1.6.em,
      onTap: flow.confirmAddOns,
    );
    final skip = PhoneButton(
      key: const ValueKey('addons-skip'),
      label: kx.t('userScreens.addOns.skipButton'),
      kind: PhoneButtonKind.outline,
      minHeight: 1.6.em,
      onTap: flow.skipAddOns,
    );
    final handle = Center(
      child: Container(
        width: 2.em,
        height: .18.em,
        decoration: BoxDecoration(color: p.border, borderRadius: BorderRadius.circular(999)),
      ),
    );
    return Positioned(
      top: f.canvas.height * .06,
      left: 0,
      right: 0,
      bottom: 0,
      child: phoneSheetFrame(
        context,
        maxWidth: 24.em,
        PhoneSheetEntrance(
          child: Container(
            padding: landscape ? EdgeInsets.fromLTRB(.9.em, .4.em, .9.em, .6.em) : EdgeInsets.fromLTRB(.9.em, .4.em, .9.em, 1.em),
            decoration: BoxDecoration(
              color: p.background,
              borderRadius: BorderRadius.vertical(top: Radius.circular(1.em)),
              boxShadow: [drop(-.2.em, 1.em, cmix(p.secondary, .25))],
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: landscape
                  // Sideways: the heading scrolls with the rows; the two buttons side by side, always on screen.
                  ? [
                      handle,
                      SizedBox(height: .3.em),
                      Expanded(
                        child: ListView(key: const ValueKey('addons-list'), padding: EdgeInsets.zero, children: [...head, ...rows]),
                      ),
                      SizedBox(height: .2.em),
                      Row(
                        children: [
                          Expanded(child: skip),
                          SizedBox(width: .4.em),
                          Expanded(child: add),
                        ],
                      ),
                    ]
                  : [
                      handle,
                      SizedBox(height: .5.em),
                      ...head,
                      Expanded(
                        child: ListView(key: const ValueKey('addons-list'), padding: EdgeInsets.zero, children: rows),
                      ),
                      SizedBox(height: .5.em),
                      add,
                      SizedBox(height: .4.em),
                      skip,
                    ],
            ),
          ),
        ),
      ),
    );
  }
}

/// An add-on: the art strip, name and calories, "+ ⃁ 9.00" and its + (✓ once picked).
/// The whole row toggles it.
class _Row extends StatelessWidget {
  const _Row({required this.flow, required this.product});
  final KioskFlow flow;
  final Product product;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final tap = kTap(context);
    final picked = flow.addOnsPicked.contains(product.id);
    return Tap(
      key: ValueKey('addon-${product.id}'),
      onTap: () => flow.toggleAddOn(product.id),
      child: Container(
        clipBehavior: Clip.antiAlias,
        decoration: BoxDecoration(
          color: p.background,
          borderRadius: BorderRadius.circular(.55.em),
          border: Border.all(width: picked ? .08.em : .04.em, color: picked ? p.primary : p.border),
        ),
        child: IntrinsicHeight(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Container(width: 3.2.em, alignment: Alignment.center, color: p.surface, child: Emoji(product.art, 1.4.em)),
              Expanded(
                child: Padding(
                  padding: EdgeInsets.all(.4.em),
                  child: Row(
                    children: [
                      Expanded(
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              product.name.pick(kx.isEnglish),
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              style: pf(kx, .55.em, w: FontWeight.w700, c: p.text, height: 1.2),
                            ),
                            if (kx.b('userScreens.menu.showCalories')) ...[SizedBox(height: .12.em), KcalChip(product.kcal)],
                          ],
                        ),
                      ),
                      SizedBox(width: .2.em),
                      // "+ ⃁ 9.00": the plus before the sign, as the mockup.
                      Row(
                        mainAxisSize: MainAxisSize.min,
                        textDirection: TextDirection.ltr,
                        children: [
                          Text(
                            '+ ',
                            style: pf(kx, .5.em, w: FontWeight.w800, c: p.primary, font: KFont.latin, height: 1.2),
                          ),
                          phonePrice(kx, product.price, .5.em),
                        ],
                      ),
                      SizedBox(width: .3.em),
                      Container(
                        width: tap,
                        height: tap,
                        alignment: Alignment.center,
                        decoration: BoxDecoration(color: p.primary, borderRadius: BorderRadius.circular(.4.em)),
                        child: PhoneIcon(picked ? PhoneIcons.check : PhoneIcons.plus, size: tap * .55, color: p.onPrimary),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
