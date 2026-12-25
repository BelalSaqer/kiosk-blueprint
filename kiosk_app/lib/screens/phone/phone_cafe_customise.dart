// The café's drink steps on the phone (the mockup's KCafeCustomise): back, the
// step and close across the top, a progress bar, the drink with what is chosen
// so far, the step's title, one row per choice, and at the bottom the total
// with "Continue" (or "Add to order" on the last step).

import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../demo/menu_data.dart';
import '../../design/kiosk_look.dart';
import '../../flow/kiosk_flow.dart';
import '../../widgets/kiosk_widgets.dart';
import '../common/drink_art.dart';
import '../kiosk_layout.dart';
import 'phone_icons.dart';
import 'phone_parts.dart';

class PhoneCafeCustomise extends StatelessWidget {
  const PhoneCafeCustomise({super.key, required this.flow, required this.title});
  final KioskFlow flow;

  /// The step's title (the kiosk's words for it).
  final String title;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final c = flow.customise;
    if (c == null) return const SizedBox.expand();
    final tap = kTap(context);
    final step = c.current;
    final (List<Choice> choices, Set<int> picked) = switch (step) {
      'size' => (cafeSizes, {?c.size}),
      'sugar' => (cafeSugar, {c.sugar}),
      'ice' => (cafeIce, {c.ice}),
      'extras' => (cafeExtras, c.extras),
      _ => (const <Choice>[], const <int>{}),
    };
    // What is chosen in the steps already passed (the later ones aren't asked yet).
    final passed = c.steps.take(c.step).toSet();
    final summary = [
      if (passed.contains('size') && c.size != null) cafeSizes[c.size!].name,
      if (passed.contains('sugar')) cafeSugar[c.sugar].name,
      if (passed.contains('ice')) cafeIce[c.ice].name,
      if (passed.contains('extras'))
        for (final i in c.extras) cafeExtras[i].name,
    ].map((o) => o.pick(kx.isEnglish)).join(' · ');
    Widget round(String key, PhoneIcons icon, VoidCallback onTap) => Tap(
      key: ValueKey(key),
      onTap: onTap,
      child: Container(
        width: tap,
        height: tap,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: const Color(0xFFFFFFFF),
          border: Border.all(width: .04.em, color: p.border),
        ),
        child: PhoneIcon(icon, size: tap * .45, color: p.text),
      ),
    );

    final landscape = kPhoneLandscape(context);
    final art = landscape ? 3.2.em : 3.2 * 1.8.em;
    final drinkRow = Padding(
      padding: EdgeInsets.all(landscape ? .2.em : .6.em),
      child: Row(
        children: [
          Container(
            // The mockup's 3.2em on the art's 1.8em font (sideways, smaller).
            width: art,
            height: art,
            alignment: Alignment.center,
            decoration: BoxDecoration(shape: BoxShape.circle, color: p.surface),
            child: Emoji(drinkArt(c.drink), landscape ? 1.6.em : 1.8.em),
          ),
          SizedBox(width: .6.em),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  c.drink.name.pick(kx.isEnglish),
                  maxLines: 3,
                  overflow: TextOverflow.ellipsis,
                  style: pf(kx, .75.em, w: FontWeight.w800, c: p.text, height: 1.15),
                ),
                if (summary.isNotEmpty) ...[
                  SizedBox(height: .15.em),
                  Text(
                    summary,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: kx.f(.5.em, c: p.textMuted, font: KFont.display, italic: true, stepTitles: false),
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
    final heading = Text(
      title,
      maxLines: 2,
      style: pf(kx, 1.15.em, w: FontWeight.w800, c: p.text, height: 1.2),
    );
    final list = ListView(
      key: const ValueKey('customise-list'),
      padding: EdgeInsets.zero,
      children: [
        if (choices.isEmpty)
          // The last step of a hot drink: what is chosen, to confirm.
          Container(
            padding: EdgeInsets.all(.6.em),
            decoration: BoxDecoration(color: p.surface, borderRadius: BorderRadius.circular(.7.em)),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                for (final o in c.options)
                  Padding(
                    padding: EdgeInsets.symmetric(vertical: .1.em),
                    child: Text(o.pick(kx.isEnglish), style: pf(kx, .55.em, c: p.text)),
                  ),
              ],
            ),
          ),
        for (var i = 0; i < choices.length; i++) ...[
          if (i > 0) SizedBox(height: .45.em),
          _Row(
            key: ValueKey('opt-$i'),
            choice: choices[i],
            on: picked.contains(i),
            step: step,
            index: i,
            art: step == 'size' ? drinkArt(c.drink) : null,
            onTap: () => flow.pickChoice(i),
          ),
        ],
      ],
    );
    final foot = [
      if (!flow.canContinue)
        Padding(
          padding: EdgeInsets.only(bottom: .3.em),
          child: Text(
            kx.t('userScreens.customise.pickOne'),
            textAlign: TextAlign.center,
            style: pf(kx, .45.em, c: p.textMuted),
          ),
        ),
      Container(
        padding: EdgeInsets.only(top: .5.em),
        decoration: BoxDecoration(
          border: Border(
            top: BorderSide(width: .04.em, color: p.border),
          ),
        ),
        child: Row(
          children: [
            Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(kx.L('الإجمالي', 'Total'), style: pf(kx, .4.em, c: p.textMuted)),
                phonePrice(kx, c.unitPrice, 1.em, c: p.text),
              ],
            ),
            SizedBox(width: .6.em),
            Expanded(
              child: PhoneButton(
                key: const ValueKey('customise-continue'),
                label: c.last ? kx.L('أضف إلى الطلب', 'Add to order') : kx.t('userScreens.customise.continue'),
                onTap: flow.canContinue ? flow.customiseNext : null,
              ),
            ),
          ],
        ),
      ),
    ];

    // The steps come in over the menu (250 ms): until then they take no taps, so a
    // quick second tap on the drink's + can't pick a choice.
    return PhoneTapGuard(
      duration: const Duration(milliseconds: 250),
      child: ColoredBox(
        color: p.background,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: EdgeInsets.symmetric(horizontal: .8.em, vertical: landscape ? .25.em : .6.em),
              child: Row(
                children: [
                  round('customise-back', PhoneIcons.back, flow.customiseBack),
                  Expanded(
                    child: Text(
                      fillStep(kx.t('userScreens.customise.stepOf'), c.step + 1, c.steps.length, arabic: !kx.isEnglish),
                      key: const ValueKey('customise-step'),
                      textAlign: TextAlign.center,
                      style: pf(kx, .45.em, c: p.textMuted),
                    ),
                  ),
                  round('customise-close', PhoneIcons.close, flow.customiseClose),
                ],
              ),
            ),
            Padding(
              padding: EdgeInsets.symmetric(horizontal: .8.em),
              child: Row(
                children: [
                  for (var i = 0; i < c.steps.length; i++) ...[
                    if (i > 0) SizedBox(width: .2.em),
                    Expanded(
                      child: Container(
                        height: .14.em,
                        decoration: BoxDecoration(color: i <= c.step ? p.primary : p.border, borderRadius: BorderRadius.circular(1.em)),
                      ),
                    ),
                  ],
                ],
              ),
            ),
            Expanded(
              child: Padding(
                padding: landscape ? EdgeInsets.fromLTRB(.8.em, .4.em, .8.em, .4.em) : EdgeInsets.fromLTRB(.8.em, .7.em, .8.em, .7.em),
                child: landscape
                    // Sideways: the drink and the step's title on the start side; the
                    // choices scroll on the end side above the total and "Continue".
                    ? Row(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          SizedBox(
                            width: 11.em,
                            child: SingleChildScrollView(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.stretch,
                                children: [
                                  drinkRow,
                                  SizedBox(height: .5.em),
                                  heading,
                                ],
                              ),
                            ),
                          ),
                          SizedBox(width: .8.em),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                Expanded(child: list),
                                SizedBox(height: .3.em),
                                ...foot,
                              ],
                            ),
                          ),
                        ],
                      )
                    : Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          drinkRow,
                          SizedBox(height: .8.em),
                          heading,
                          SizedBox(height: .5.em),
                          Expanded(child: list),
                          ...foot,
                        ],
                      ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// A choice: the art (sizes grow), its name, and at the end what it adds
/// ("Included" / "+ ⃁ 3.00") or its level (sugar, ice). Picked: the primary edge.
class _Row extends StatelessWidget {
  const _Row({super.key, required this.choice, required this.on, required this.step, required this.index, required this.onTap, this.art});
  final Choice choice;
  final bool on;
  final String step;
  final int index;
  final String? art;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final level = step == 'sugar' || step == 'ice';
    final Widget end = level
        ? Container(
            width: 2.6.em,
            height: .14.em,
            alignment: AlignmentDirectional.centerStart,
            decoration: BoxDecoration(color: p.border, borderRadius: BorderRadius.circular(1.em)),
            child: FractionallySizedBox(
              widthFactor: choice.level / 100,
              child: Container(
                decoration: BoxDecoration(color: on ? p.primary : p.textMuted, borderRadius: BorderRadius.circular(1.em)),
              ),
            ),
          )
        : choice.price > 0
        ? Row(
            mainAxisSize: MainAxisSize.min,
            textDirection: TextDirection.ltr,
            children: [
              Text(
                '+ ',
                style: pf(kx, .45.em, c: p.textMuted, font: KFont.latin, height: 1.2),
              ),
              phonePrice(kx, choice.price, .45.em, c: p.textMuted, w: FontWeight.w400),
            ],
          )
        : Text(kx.L('مشمول', 'Included'), style: pf(kx, .45.em, c: p.textMuted));
    return Tap(
      onTap: onTap,
      child: Container(
        constraints: BoxConstraints(minHeight: math.max(2.2.em, kTap(context))),
        padding: EdgeInsets.symmetric(horizontal: .6.em, vertical: .3.em),
        decoration: BoxDecoration(
          color: on ? p.surface : const Color(0xFFFFFFFF),
          borderRadius: BorderRadius.circular(.7.em),
          border: Border.all(width: .08.em, color: on ? p.primary : p.border),
        ),
        child: Row(
          children: [
            if (art != null) ...[
              SizedBox(
                width: 1.3.em,
                child: Center(child: Emoji(art!, (.8 + .2 * index).em)),
              ),
              SizedBox(width: .35.em),
            ] else ...[
              Container(
                width: .8.em,
                height: .8.em,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  shape: step == 'extras' ? BoxShape.rectangle : BoxShape.circle,
                  borderRadius: step == 'extras' ? BorderRadius.circular(.2.em) : null,
                  color: on ? p.primary : null,
                  border: on ? null : Border.all(width: .06.em, color: p.border),
                ),
                child: on ? PhoneIcon(PhoneIcons.check, size: .55.em, color: p.onPrimary) : null,
              ),
              SizedBox(width: .45.em),
            ],
            Expanded(
              child: Text(
                choice.name.pick(kx.isEnglish),
                style: pf(kx, .55.em, w: FontWeight.w700, c: p.text, height: 1.2),
              ),
            ),
            SizedBox(width: .35.em),
            end,
          ],
        ),
      ),
    );
  }
}
