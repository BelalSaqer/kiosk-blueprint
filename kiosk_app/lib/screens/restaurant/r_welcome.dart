import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../demo/menu_data.dart';
import '../../design/kiosk_look.dart';
import '../../design/palette.dart';
import '../../widgets/kiosk_widgets.dart';
import '../common/welcome_media.dart';
import '../../flow/kiosk_flow.dart';
import '../kiosk_layout.dart';
import '../phone/phone_welcome.dart';
import 'r_parts.dart';
import '../../design/kiosk_type.dart';

/// Welcome and order type: the campaign above, the order-type sheet on its
/// curve, the tools bar at the bottom.
class RWelcome extends StatelessWidget {
  const RWelcome({super.key, required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    if (KFrameScope.of(context).compact) return PhoneWelcome(flow: flow);
    if (KFrameScope.of(context).layout != KLayout.kiosk) return _RWelcomeFlex(flow: flow);
    final kx = KxScope.of(context);
    final p = kx.p;
    final subtitle = kx.t('userScreens.welcome.subtitle');
    return Stack(
      children: [
        Positioned.fill(child: ColoredBox(color: p.surface2)),
        Positioned(
          top: 0,
          left: 0,
          right: 0,
          height: 31.4.em,
          child: ClipRect(child: _Promo(flow: flow)),
        ),
        if (kx.b('supervisorScreens.staffButton'))
          PositionedDirectional(
            top: 1.4 * .8.em,
            start: 1.4 * .8.em,
            child: Tap(
              key: const ValueKey('staff-button'),
              onTap: flow.openStaffPin,
              child: Container(
                width: 1.95 * .8.em,
                height: 1.95 * .8.em,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: const Color(0x29FFFFFF),
                  border: Border.all(width: 1.2, color: const Color(0x47FFFFFF)),
                ),
                child: Text(backward(kx), style: kx.f(KType.bodyLarge.em, c: const Color(0xBFFFFFFF), height: 1)),
              ),
            ),
          ),
        // The order-type sheet on its curve.
        Positioned(
          top: 29.4.em,
          bottom: 2.6.em,
          left: 0,
          right: 0,
          child: Container(
            decoration: BoxDecoration(
              color: p.surface2,
              borderRadius: BorderRadius.vertical(top: Radius.elliptical(13.5.em, 2.em)),
              boxShadow: [drop(-.4.em, 1.5.em, cmix(p.shadow, .16))],
            ),
            padding: EdgeInsets.only(top: 2.6.em),
            child: Column(
              children: [
                Flexible(
                  child: Padding(
                    padding: EdgeInsets.symmetric(horizontal: 1.4.em),
                    child: Text(
                      kx.t('userScreens.welcome.title'),
                      textAlign: TextAlign.center,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: kx.f(KType.title.em, w: FontWeight.w800, c: p.secondary, height: 1.2),
                    ),
                  ),
                ),
                if (subtitle.isNotEmpty)
                  Flexible(
                    child: Padding(
                      padding: EdgeInsets.only(top: .525 * .45.em),
                      child: Text(
                        subtitle,
                        textAlign: TextAlign.center,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: kx.f(KType.small.em, c: p.textMuted),
                      ),
                    ),
                  ),
                SizedBox(height: .65.em),
                Padding(
                  padding: EdgeInsets.symmetric(horizontal: 1.4.em),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      _TypeCard(
                        key: const ValueKey('type-dineIn'),
                        art: '🍽',
                        title: kx.L('تناول هنا', 'Dine in'),
                        line: kx.t('userScreens.welcome.dineInLine'),
                        onTap: () => flow.start(OrderType.dineIn),
                      ),
                      SizedBox(width: .7.em),
                      _TypeCard(
                        key: const ValueKey('type-takeAway'),
                        art: '🛍',
                        title: kx.L('سفري', 'Take away'),
                        line: kx.t('userScreens.welcome.pickUpLine'),
                        onTap: () => flow.start(OrderType.takeAway),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
        // The logo on the sheet's curve; a long press opens the kiosk status.
        Positioned(
          top: (29.4 - 1.9).em,
          left: 0,
          right: 0,
          child: Center(
            child: GestureDetector(
              key: const ValueKey('logo'),
              onLongPress: kx.b('supervisorScreens.diagnosticsGesture') ? flow.openStatusByGesture : null,
              child: SizedBox(
                width: 3.75.em,
                height: 3.75.em,
                child: MediaImage(
                  kx.logo,
                  fallback: Container(
                    alignment: Alignment.center,
                    padding: EdgeInsets.all(.55 * .6.em),
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: p.background,
                      boxShadow: [drop(.2 * .55.em, .6 * .55.em, cmix(p.shadow, .2))],
                    ),
                    child: brandWord(kx, .55.em),
                  ),
                ),
              ),
            ),
          ),
        ),
        // The tools bar: the language switch, accessibility, the sensors.
        Positioned(
          bottom: 0,
          left: 0,
          right: 0,
          height: 2.6.em,
          child: Container(
            decoration: BoxDecoration(
              color: p.background,
              border: Border(top: BorderSide(color: p.border, width: 1.2)),
            ),
            child: Stack(
              alignment: Alignment.center,
              children: [
                if (kx.b('userScreens.welcome.showLanguageSwitch') && flow.canSwitchLanguage) _LangSwitch(flow: flow),
                PositionedDirectional(
                  end: .8 * .75.em,
                  child: Container(
                    width: 1.55 * .75.em,
                    height: 1.55 * .75.em,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(shape: BoxShape.circle, gradient: kbRed(kx)),
                    child: Text('♿', style: kx.f(.75.em * .8, c: const Color(0xFFFFFFFF), height: 1)),
                  ),
                ),
                PositionedDirectional(
                  start: .8 * .7.em,
                  child: Row(
                    children: [
                      if (kx.b('hardware.presenceSensor.enabled')) Emoji('👋', .7.em),
                      if (kx.b('hardware.presenceSensor.enabled') && kx.b('hardware.camera.enabled')) SizedBox(width: .3 * .7.em),
                      if (kx.b('hardware.camera.enabled')) Emoji('📷', .7.em),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

/// The welcome outside the portrait kiosk.
///
/// - compact and medium: the campaign on the top 46 %, the order-type sheet on
///   its curve below it, the tools bar at the bottom; a phone's cards are full
///   width, one above the other.
/// - wide: the campaign on the start 56 %, and at the end a panel with the
///   question, the two cards, and the language switch and tools.
class _RWelcomeFlex extends StatelessWidget {
  const _RWelcomeFlex({required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final f = KFrameScope.of(context);
    final tap = kTap(context);
    final subtitle = kx.t('userScreens.welcome.subtitle');

    final staffButton = kx.b('supervisorScreens.staffButton')
        ? PositionedDirectional(
            top: .6.em,
            start: .6.em,
            child: Tap(
              key: const ValueKey('staff-button'),
              onTap: flow.openStaffPin,
              child: tapBox(
                tap,
                Container(
                  width: 1.95 * .8.em,
                  height: 1.95 * .8.em,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: const Color(0x29FFFFFF),
                    border: Border.all(width: 1.2, color: const Color(0x47FFFFFF)),
                  ),
                  child: Text(backward(kx), style: kx.f(KType.bodyLarge.em, c: const Color(0xBFFFFFFF), height: 1)),
                ),
              ),
            ),
          )
        : null;
    final promo = Stack(
      fit: StackFit.expand,
      children: [
        ClipRect(child: _Promo(flow: flow)),
        ?staffButton,
      ],
    );
    final logo = GestureDetector(
      key: const ValueKey('logo'),
      onLongPress: kx.b('supervisorScreens.diagnosticsGesture') ? flow.openStatusByGesture : null,
      child: SizedBox(
        width: 3.75.em,
        height: 3.75.em,
        child: MediaImage(
          kx.logo,
          fallback: Container(
            alignment: Alignment.center,
            padding: EdgeInsets.all(.55 * .6.em),
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: p.background,
              boxShadow: [drop(.2 * .55.em, .6 * .55.em, cmix(p.shadow, .2))],
            ),
            child: brandWord(kx, .55.em),
          ),
        ),
      ),
    );
    final question = [
      Text(
        kx.t('userScreens.welcome.title'),
        textAlign: TextAlign.center,
        maxLines: 2,
        overflow: TextOverflow.ellipsis,
        style: kx.f(KType.title.em, w: FontWeight.w800, c: p.secondary, height: 1.2),
      ),
      if (subtitle.isNotEmpty)
        Padding(
          padding: EdgeInsets.only(top: .525 * .45.em),
          child: Text(
            subtitle,
            textAlign: TextAlign.center,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: kx.f(KType.small.em, c: p.textMuted),
          ),
        ),
    ];
    _TypeCard card(OrderType type, {bool row = false, double? width}) => type == OrderType.dineIn
        ? _TypeCard(
            key: const ValueKey('type-dineIn'),
            art: '🍽',
            title: kx.L('تناول هنا', 'Dine in'),
            line: kx.t('userScreens.welcome.dineInLine'),
            onTap: () => flow.start(OrderType.dineIn),
            row: row,
            width: width,
            fluid: true,
          )
        : _TypeCard(
            key: const ValueKey('type-takeAway'),
            art: '🛍',
            title: kx.L('سفري', 'Take away'),
            line: kx.t('userScreens.welcome.pickUpLine'),
            onTap: () => flow.start(OrderType.takeAway),
            row: row,
            width: width,
            fluid: true,
          );
    final Widget cards = f.compact
        ? Column(
            children: [
              card(OrderType.dineIn, row: true),
              SizedBox(height: .5.em),
              card(OrderType.takeAway, row: true),
            ],
          )
        // The pair the same height, whichever needs a second line.
        : IntrinsicHeight(
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Flexible(child: card(OrderType.dineIn)),
                SizedBox(width: .7.em),
                Flexible(child: card(OrderType.takeAway)),
              ],
            ),
          );
    final langSwitch = kx.b('userScreens.welcome.showLanguageSwitch') && flow.canSwitchLanguage ? _LangSwitch(flow: flow, tap: tap) : null;
    final access = Container(
      width: 1.55 * .75.em,
      height: 1.55 * .75.em,
      alignment: Alignment.center,
      decoration: BoxDecoration(shape: BoxShape.circle, gradient: kbRed(kx)),
      child: Text('♿', style: kx.f(.75.em * .8, c: const Color(0xFFFFFFFF), height: 1)),
    );
    final sensors = Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        if (kx.b('hardware.presenceSensor.enabled')) Emoji('👋', .7.em),
        if (kx.b('hardware.presenceSensor.enabled') && kx.b('hardware.camera.enabled')) SizedBox(width: .3 * .7.em),
        if (kx.b('hardware.camera.enabled')) Emoji('📷', .7.em),
      ],
    );
    final tools = Row(
      children: [
        sensors,
        Expanded(child: Center(child: langSwitch)),
        access,
      ],
    );

    if (f.wide) {
      return ColoredBox(
        color: p.surface2,
        child: Row(
          children: [
            Expanded(flex: 56, child: promo),
            Expanded(
              flex: 44,
              child: Padding(
                padding: EdgeInsets.fromLTRB(1.4.em, 1.6.em, 1.4.em, 1.em),
                child: Column(
                  children: [
                    logo,
                    SizedBox(height: 1.em),
                    ...question,
                    const Spacer(),
                    cards,
                    const Spacer(),
                    tools,
                  ],
                ),
              ),
            ),
          ],
        ),
      );
    }

    // compact and medium
    final heroH = f.canvas.height * .46;
    final barH = math.max(2.6.em, tap + .3.em);
    return Stack(
      children: [
        Positioned.fill(child: ColoredBox(color: p.surface2)),
        Positioned(top: 0, left: 0, right: 0, height: heroH, child: promo),
        Positioned(
          top: heroH - 2.em,
          bottom: barH,
          left: 0,
          right: 0,
          child: Container(
            decoration: BoxDecoration(
              color: p.surface2,
              borderRadius: BorderRadius.vertical(top: Radius.elliptical(f.canvas.width / 2, 2.em)),
              boxShadow: [drop(-.4.em, 1.5.em, cmix(p.shadow, .16))],
            ),
            padding: EdgeInsets.fromLTRB(f.compact ? .9.em : 1.4.em, 2.3.em, f.compact ? .9.em : 1.4.em, .6.em),
            child: Column(children: [...question, const Spacer(), cards, const Spacer()]),
          ),
        ),
        Positioned(
          top: heroH - 2.em - 1.9.em,
          left: 0,
          right: 0,
          child: Center(child: logo),
        ),
        Positioned(
          bottom: 0,
          left: 0,
          right: 0,
          height: barH,
          child: Container(
            padding: EdgeInsets.symmetric(horizontal: .6.em),
            decoration: BoxDecoration(
              color: p.background,
              border: Border(top: BorderSide(color: p.border, width: 1.2)),
            ),
            child: tools,
          ),
        ),
      ],
    );
  }
}

class _TypeCard extends StatelessWidget {
  const _TypeCard({
    super.key,
    required this.art,
    required this.title,
    required this.line,
    required this.onTap,
    this.row = false,
    this.width,
    this.fluid = false,
  });
  final String art;
  final String title;
  final String line;
  final VoidCallback onTap;

  /// A phone's card: full width, the art at the start and the words beside it.
  final bool row;

  /// The card's width outside the kiosk (the kiosk's is 10.5 em).
  final double? width;

  /// Outside the kiosk (tablet, desktop): the card grows to fit its words and
  /// the title shrinks rather than cut off when the card gets narrow. The
  /// kiosk keeps its fixed card.
  final bool fluid;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    if (row) {
      return Tap(
        onTap: onTap,
        child: Container(
          constraints: BoxConstraints(minHeight: math.max(3.6.em, kTap(context))),
          padding: EdgeInsetsDirectional.fromSTEB(.5.em, .45.em, .7.em, .45.em),
          decoration: BoxDecoration(
            color: const Color(0xFFFFFFFF),
            borderRadius: BorderRadius.circular(1.em),
            border: Border.all(width: .05.em, color: p.border),
            boxShadow: [drop(.3.em, .8.em, cmix(p.secondary, .08))],
          ),
          child: Row(
            children: [
              Container(
                width: 2.7.em,
                height: 2.7.em,
                alignment: Alignment.center,
                decoration: BoxDecoration(shape: BoxShape.circle, color: p.surface2),
                child: Emoji(art, 1.45.em),
              ),
              SizedBox(width: .55.em),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      title,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: kx.f(KType.title.em, w: FontWeight.w800, c: p.secondary, height: 1.1),
                    ),
                    if (line.isNotEmpty)
                      Text(
                        line,
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: kx.f(KType.small.em, c: p.textMuted),
                      ),
                  ],
                ),
              ),
              Text(forward(kx), style: kx.f(KType.bodyLarge.em, c: p.secondary, height: 1)),
            ],
          ),
        ),
      );
    }
    final titleText = Text(
      title,
      textAlign: TextAlign.center,
      maxLines: 1,
      overflow: TextOverflow.ellipsis,
      style: kx.f(KType.title.em, w: FontWeight.w800, c: p.secondary, height: 1.1),
    );
    final lineText = Text(
      line,
      textAlign: TextAlign.center,
      maxLines: 2,
      overflow: TextOverflow.ellipsis,
      style: kx.f(KType.small.em, c: p.textMuted),
    );
    return Tap(
      onTap: onTap,
      child: Container(
        width: width ?? 10.5.em,
        height: fluid ? null : 9.25.em,
        constraints: fluid ? BoxConstraints(minHeight: 9.25.em) : null,
        padding: EdgeInsets.fromLTRB(.5.em, .7.em, .5.em, .8.em),
        decoration: BoxDecoration(
          color: const Color(0xFFFFFFFF),
          borderRadius: BorderRadius.circular(1.2.em),
          border: Border.all(width: .05.em, color: p.border),
          boxShadow: [drop(.4.em, 1.em, cmix(p.secondary, .08))],
        ),
        child: Column(
          children: [
            Container(
              width: 5.em,
              height: 5.em,
              alignment: Alignment.center,
              decoration: BoxDecoration(shape: BoxShape.circle, color: p.surface2),
              child: Emoji(art, 2.6.em),
            ),
            SizedBox(height: 1.1 * .35.em),
            if (fluid) FittedBox(fit: BoxFit.scaleDown, child: titleText) else titleText,
            SizedBox(height: .45 * .3.em),
            if (fluid) lineText else Flexible(child: lineText),
          ],
        ),
      ),
    );
  }
}

class _LangSwitch extends StatelessWidget {
  const _LangSwitch({required this.flow, this.tap});
  final KioskFlow flow;

  /// Outside the kiosk: each language at least this tall and wide.
  final double? tap;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final fs = .55.em;
    final tap = this.tap;
    Widget item(String label, bool english) {
      final on = kx.isEnglish == english;
      return Tap(
        key: ValueKey(english ? 'lang-en' : 'lang-ar'),
        onTap: () => flow.setLanguage(english),
        child: Container(
          constraints: tap == null ? null : BoxConstraints(minHeight: tap, minWidth: tap),
          alignment: tap == null ? null : Alignment.center,
          padding: EdgeInsets.symmetric(horizontal: fs * 1.2, vertical: fs * .45),
          decoration: BoxDecoration(borderRadius: BorderRadius.circular(999), color: on ? p.primary : null),
          child: Text(
            label,
            style: KioskFonts.style(
              english ? [kx.latinFace] : [kx.arabicFace],
              TextStyle(fontSize: fs, fontWeight: FontWeight.w700, color: on ? p.onPrimary : p.text, height: 1.25),
            ),
          ),
        ),
      );
    }

    return Container(
      padding: EdgeInsets.all(fs * .2),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(999),
        color: p.background,
        border: Border.all(width: fs * .1, color: p.border),
      ),
      child: Row(mainAxisSize: MainAxisSize.min, children: [item('العربية', false), item('English', true)]),
    );
  }
}

/// The campaign: posters made from the menu, or the design's pictures and videos.
class _Promo extends StatelessWidget {
  const _Promo({required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final mode = kx.s('userScreens.welcome.mediaMode', 'posters');
    final slideSeconds = kx.seconds('userScreens.welcome.slideSeconds');
    Widget dots(int index, int count) => Positioned(
      bottom: 3.em,
      left: 0,
      right: 0,
      child: _Dots(index: index, count: count.clamp(0, 8)),
    );
    final Widget body;
    if (mode == 'posters') {
      body = ValueListenableBuilder<int>(
        valueListenable: flow.clock,
        builder: (context, t, _) {
          final slide = t ~/ slideSeconds;
          return Stack(
            fit: StackFit.expand,
            children: [
              AnimatedSwitcher(
                duration: const Duration(milliseconds: 500),
                child: _Poster(key: ValueKey(slide % 2), product: productById(restaurantFeatured[slide % 2]), alt: slide.isOdd),
              ),
              dots(slide % 2, 2),
            ],
          );
        },
      );
    } else {
      final items = welcomeMediaFor(kx);
      body = items.isEmpty ? const SizedBox.expand() : WelcomeMedia(items: items, slideSeconds: slideSeconds, overlay: dots);
    }
    return ColoredBox(color: kx.p.secondary, child: body);
  }
}

class _Poster extends StatelessWidget {
  const _Poster({super.key, required this.product, required this.alt});
  final Product product;
  final bool alt;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final kiosk = KFrameScope.of(context).layout == KLayout.kiosk;
    final column = Column(
      mainAxisAlignment: MainAxisAlignment.center,
      mainAxisSize: kiosk ? MainAxisSize.max : MainAxisSize.min,
      children: [
        Emoji(product.art, 6.em),
        SizedBox(height: .3.em),
        Text(
          product.name.pick(kx.isEnglish),
          textAlign: TextAlign.center,
          style: kx.f(KType.display.em, w: FontWeight.w900, c: const Color(0xFFFFFFFF), height: 1.05),
        ),
        SizedBox(height: .3.em),
        Container(
          padding: EdgeInsets.symmetric(horizontal: .9 * .8.em, vertical: .3 * .8.em),
          decoration: BoxDecoration(color: p.primary, borderRadius: BorderRadius.circular(999)),
          child: Money(product.price, style: kbPrice(kx, .8.em, c: p.onPrimary)),
        ),
      ],
    );
    return Container(
      width: double.infinity,
      height: double.infinity,
      padding: kiosk ? EdgeInsets.fromLTRB(2.em, 2.em, 2.em, 5.em) : EdgeInsets.fromLTRB(1.2.em, 1.em, 1.2.em, 4.4.em),
      decoration: BoxDecoration(
        gradient: RadialGradient(
          center: const Alignment(0, -.3),
          radius: 1.0,
          colors: alt ? [p.primary, p.primaryDeep] : [p.secondaryLift, p.secondary, p.secondaryDeep],
          stops: alt ? const [0, 1] : const [0, .6, 1],
        ),
      ),
      // Outside the kiosk the hero is shorter: the poster scales down to fit it.
      child: kiosk
          ? column
          : Center(
              child: FittedBox(fit: BoxFit.scaleDown, child: column),
            ),
    );
  }
}

class _Dots extends StatelessWidget {
  const _Dots({required this.index, required this.count});
  final int index;
  final int count;

  @override
  Widget build(BuildContext context) => Row(
    mainAxisAlignment: MainAxisAlignment.center,
    children: [
      for (var i = 0; i < count; i++)
        AnimatedContainer(
          duration: const Duration(milliseconds: 250),
          margin: EdgeInsets.symmetric(horizontal: .1.em),
          width: i == index ? .6.em : .2.em,
          height: .2.em,
          decoration: BoxDecoration(
            color: i == index ? const Color(0xFFFFFFFF) : const Color(0x8CFFFFFF),
            borderRadius: BorderRadius.circular(.1.em),
          ),
        ),
    ],
  );
}
