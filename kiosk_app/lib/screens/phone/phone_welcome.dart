// The phone's welcome (the mockup's KWelcome): the campaign on the top 46 %,
// and a panel lifted over it with the brand badge, the question and the two
// order types side by side; at the bottom the language switch and a quiet
// "Staff (demo)" link. The restaurant and the café share it, each in its own
// palette, brand and art.

import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../demo/menu_data.dart';
import '../../design/kiosk_look.dart';
import '../../design/palette.dart';
import '../../flow/kiosk_flow.dart';
import '../../widgets/kiosk_widgets.dart';
import '../common/cafe_brand.dart';
import '../common/drink_art.dart';
import '../common/welcome_media.dart';
import '../kiosk_layout.dart';
import 'phone_parts.dart';

class PhoneWelcome extends StatelessWidget {
  const PhoneWelcome({super.key, required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final f = KFrameScope.of(context);
    // The campaign gives way in a short window: the panel below it needs about 13 em.
    final heroH = math.max(4.em, math.min(f.canvas.height * .46, f.canvas.height - 13.em));
    final panelTop = heroH - 1.em;
    final subtitle = kx.t('userScreens.welcome.subtitle');
    final cafe = kx.isCafe;

    Widget card(OrderType type) {
      final dine = type == OrderType.dineIn;
      final line = kx.t(dine ? 'userScreens.welcome.dineInLine' : 'userScreens.welcome.pickUpLine');
      return Tap(
        key: ValueKey(dine ? 'type-dineIn' : 'type-takeAway'),
        onTap: () => flow.start(type),
        child: Container(
          constraints: BoxConstraints(minHeight: kTap(context)),
          padding: EdgeInsets.symmetric(horizontal: .4.em, vertical: .7.em),
          decoration: BoxDecoration(
            color: const Color(0xFFFFFFFF),
            borderRadius: BorderRadius.circular(.6.em),
            boxShadow: [drop(.06.em, .3.em, cmix(p.secondary, .10))],
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 2.2.em,
                height: 2.2.em,
                alignment: Alignment.center,
                decoration: BoxDecoration(shape: BoxShape.circle, color: p.surface),
                child: Emoji(dine ? (cafe ? '🏪' : '🍽️') : '🛍️', 1.em),
              ),
              SizedBox(height: .3.em),
              // In a narrow card the words shrink rather than lose their end.
              FittedBox(
                fit: BoxFit.scaleDown,
                child: Text(
                  kx.L(dine ? 'تناول هنا' : 'سفري', dine ? 'Dine in' : 'Take away'),
                  maxLines: 1,
                  style: pf(kx, .9.em, w: FontWeight.w900, c: p.text, height: 1.15),
                ),
              ),
              if (line.isNotEmpty) ...[
                SizedBox(height: .3.em),
                Text(
                  line,
                  textAlign: TextAlign.center,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: pf(kx, .4.em, c: p.textMuted),
                ),
              ],
            ],
          ),
        ),
      );
    }

    final badge = GestureDetector(
      key: const ValueKey('logo'),
      onLongPress: kx.b('supervisorScreens.diagnosticsGesture') ? flow.openStatusByGesture : null,
      child: Container(
        width: 2.2.em,
        height: 2.2.em,
        padding: EdgeInsets.all(.3.em),
        alignment: Alignment.center,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: const Color(0xFFFFFFFF),
          boxShadow: [drop(.1.em, .4.em, cmix(p.secondary, .18))],
        ),
        child: MediaImage(
          kx.logo,
          fallback: FittedBox(
            fit: BoxFit.scaleDown,
            child: Text(
              kx.brandName(),
              textAlign: TextAlign.center,
              style: pf(kx, .46.em, w: FontWeight.w900, c: p.primary, font: cafe ? KFont.display : KFont.latin, height: 1),
            ),
          ),
        ),
      ),
    );

    final langSwitch = flow.showsLanguageSwitch ? PhoneLangSwitch(flow: flow) : null;
    final staff = kx.b('supervisorScreens.staffButton')
        ? PhoneLink(
            key: const ValueKey('staff-button'),
            label: kx.L('للموظفين (تجريبي)', 'Staff (demo)'),
            color: p.textMuted,
            size: .42.em,
            shrink: true,
            onTap: flow.openStaffPin,
          )
        : null;

    final heading = [
      Text(
        kx.t('userScreens.welcome.title'),
        textAlign: TextAlign.center,
        maxLines: 2,
        overflow: TextOverflow.ellipsis,
        style: pf(kx, 1.15.em, w: FontWeight.w900, c: p.text, height: 1.15),
      ),
      if (subtitle.isNotEmpty) ...[
        SizedBox(height: .5.em),
        Text(
          subtitle,
          textAlign: TextAlign.center,
          maxLines: 2,
          overflow: TextOverflow.ellipsis,
          style: pf(kx, .45.em, c: p.textMuted),
        ),
      ],
    ];
    final cards = ConstrainedBox(
      constraints: BoxConstraints(maxWidth: 22.em),
      child: IntrinsicHeight(
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Expanded(child: card(OrderType.dineIn)),
            SizedBox(width: .5.em),
            Expanded(child: card(OrderType.takeAway)),
          ],
        ),
      ),
    );
    // The language switch exactly in the middle (two equal sides);
    // "Staff (demo)" alone in the start side, its words shrinking rather than crowding it (its touch area
    // keeps the tap size: a FittedBox around the whole link would shrink that too).
    final footer = Row(
      children: [
        Expanded(
          child: Align(alignment: AlignmentDirectional.centerStart, child: staff),
        ),
        ?langSwitch,
        const Expanded(child: SizedBox()),
      ],
    );

    if (f.phoneLandscape) {
      // Sideways: the campaign on the start side; beside it the badge, the question and
      // the two order types, scrolling if they don't fit, over the footer, which stays put
      // so the language switch and "Staff (demo)" are never cut off at the screen's edge.
      return Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          SizedBox(
            width: f.canvas.width * .42,
            child: _Hero(flow: flow),
          ),
          Expanded(
            child: ColoredBox(
              color: p.surface,
              child: Column(
                children: [
                  Expanded(
                    child: LayoutBuilder(
                      builder: (context, box) => SingleChildScrollView(
                        key: const ValueKey('welcome-scroll'),
                        padding: EdgeInsets.fromLTRB(.8.em, .4.em, .8.em, .3.em),
                        child: ConstrainedBox(
                          constraints: BoxConstraints(minHeight: box.maxHeight - .7.em),
                          child: Column(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              badge,
                              SizedBox(height: .4.em),
                              ...heading,
                              SizedBox(height: .5.em),
                              cards,
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
                  Padding(padding: EdgeInsets.fromLTRB(.8.em, 0, .8.em, .2.em), child: footer),
                ],
              ),
            ),
          ),
        ],
      );
    }

    return Stack(
      children: [
        Positioned.fill(child: ColoredBox(color: p.surface)),
        Positioned(
          top: 0,
          left: 0,
          right: 0,
          height: heroH,
          child: _Hero(flow: flow),
        ),
        Positioned(
          top: panelTop,
          left: 0,
          right: 0,
          bottom: 0,
          child: Container(
            decoration: BoxDecoration(
              color: p.surface,
              borderRadius: BorderRadius.vertical(top: Radius.circular(1.2.em)),
            ),
            // Still too short: the question and the cards scroll over the footer, which stays put.
            child: Column(
              children: [
                Expanded(
                  child: SingleChildScrollView(
                    key: const ValueKey('welcome-scroll'),
                    padding: EdgeInsets.fromLTRB(1.em, 1.1.em + .5.em, 1.em, .3.em),
                    child: Column(
                      children: [
                        ...heading,
                        SizedBox(height: .8.em),
                        cards,
                      ],
                    ),
                  ),
                ),
                Padding(padding: EdgeInsets.fromLTRB(.6.em, 0, .6.em, .5.em), child: footer),
              ],
            ),
          ),
        ),
        Positioned(
          top: panelTop - 1.1.em,
          left: 0,
          right: 0,
          child: Center(child: badge),
        ),
      ],
    );
  }
}

/// The campaign: the menu's posters in turn, the design's pictures and videos,
/// or (a café without media) its brand and tagline.
class _Hero extends StatelessWidget {
  const _Hero({required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final mode = kx.s('userScreens.welcome.mediaMode', kx.isCafe ? 'none' : 'posters');
    final each = kx.seconds('userScreens.welcome.slideSeconds');
    final items = welcomeMediaFor(kx);
    final background = BoxDecoration(
      gradient: RadialGradient(center: const Alignment(0, -.3), radius: 1.1, colors: [p.secondaryLift, p.secondary], stops: const [0, .62]),
    );

    Widget body;
    if (items.isNotEmpty) {
      body = WelcomeMedia(
        items: items,
        slideSeconds: each,
        overlay: (i, n) => Positioned(
          left: 0,
          right: 0,
          bottom: 1.6.em,
          child: _Dots(index: i, count: n.clamp(0, 8)),
        ),
      );
    } else if (mode == 'posters') {
      final posters = kx.isCafe
          ? [
              for (final i in const [0, 6, 9])
                _PosterData(drinkArt(cafeDrinks[i]), cafeDrinks[i].name.pick(kx.isEnglish), cafeDrinks[i].price),
            ]
          : [
              for (final id in restaurantFeatured)
                _PosterData(productById(id).art, productById(id).name.pick(kx.isEnglish), productById(id).price),
            ];
      body = ValueListenableBuilder<int>(
        valueListenable: flow.clock,
        builder: (context, t, _) {
          final i = (t ~/ each) % posters.length;
          return AnimatedSwitcher(
            duration: const Duration(milliseconds: 500),
            child: _Poster(key: ValueKey(i), data: posters[i], index: i, count: posters.length),
          );
        },
      );
    } else {
      // A café without media: its brand and tagline.
      final tag = kx.t('branding.tagline');
      body = Center(
        child: Padding(
          padding: EdgeInsets.fromLTRB(1.2.em, 1.2.em, 1.2.em, 2.em),
          child: FittedBox(
            fit: BoxFit.scaleDown,
            child: ConstrainedBox(
              constraints: BoxConstraints(maxWidth: 12.6.em),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  cBrand(kx, size: 1.6.em, maxLogoHeight: 3.em, maxLogoWidth: 11.em),
                  if (tag.isNotEmpty) ...[
                    SizedBox(height: .4.em),
                    Text(
                      tag,
                      textAlign: TextAlign.center,
                      maxLines: 2,
                      style: kx.f(.55.em, c: const Color(0xD9FFFFFF), font: KFont.display, italic: true),
                    ),
                  ],
                ],
              ),
            ),
          ),
        ),
      );
    }
    return Container(decoration: background, child: body);
  }
}

class _PosterData {
  const _PosterData(this.art, this.name, this.price);
  final String art;
  final String name;
  final int price;
}

class _Poster extends StatelessWidget {
  const _Poster({super.key, required this.data, required this.index, required this.count});
  final _PosterData data;
  final int index;
  final int count;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    return Padding(
      // Room below for the panel lifted over the hero.
      padding: EdgeInsets.fromLTRB(1.2.em, 1.2.em, 1.2.em, 2.2.em),
      child: Center(
        child: FittedBox(
          fit: BoxFit.scaleDown,
          child: ConstrainedBox(
            constraints: BoxConstraints(maxWidth: 12.6.em),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Emoji(data.art, 2.6.em),
                SizedBox(height: .35.em),
                Text(
                  data.name,
                  textAlign: TextAlign.center,
                  maxLines: 2,
                  style: pf(kx, 1.4.em, w: FontWeight.w900, c: const Color(0xFFFFFFFF), height: 1.1),
                ),
                SizedBox(height: .35.em),
                Container(
                  padding: EdgeInsets.symmetric(horizontal: .36.em, vertical: .09.em),
                  decoration: BoxDecoration(color: p.primary, borderRadius: BorderRadius.circular(999)),
                  child: phonePrice(kx, data.price, .6.em, c: p.onPrimary),
                ),
                SizedBox(height: .35.em + .4.em),
                _Dots(index: index, count: count),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Which slide shows: a wide accent bar for it, a dot for each other.
class _Dots extends StatelessWidget {
  const _Dots({required this.index, required this.count});
  final int index;
  final int count;

  @override
  Widget build(BuildContext context) {
    final p = KxScope.of(context).p;
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        for (var i = 0; i < count; i++)
          Container(
            margin: EdgeInsets.symmetric(horizontal: .125.em),
            width: i == index ? .9.em : .2.em,
            height: .2.em,
            decoration: BoxDecoration(color: i == index ? p.accent : const Color(0x66FFFFFF), borderRadius: BorderRadius.circular(1.em)),
          ),
      ],
    );
  }
}
