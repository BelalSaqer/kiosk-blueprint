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
import 'c_parts.dart';
import '../../design/kiosk_type.dart';

const _white = Color(0xFFFFFFFF);
const _black = Color(0xFF000000);

/// The café's welcome: the brand in the serif, the tagline, the media, the
/// two ways to order, and the language switch.
class CWelcome extends StatelessWidget {
  const CWelcome({super.key, required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    if (KFrameScope.of(context).compact) return PhoneWelcome(flow: flow);
    if (KFrameScope.of(context).layout != KLayout.kiosk) return _CWelcomeFlex(flow: flow);
    final kx = KxScope.of(context);
    final p = kx.p;
    final tag = kx.t('branding.tagline');
    final roundFs = .9.em;
    final other = kx.other('userScreens.welcome.title');
    return Stack(
      children: [
        const Positioned.fill(child: CField()),
        if (kx.b('supervisorScreens.staffButton'))
          PositionedDirectional(
            top: 1.4 * roundFs,
            end: 1.9 * roundFs,
            child: CRound(key: const ValueKey('staff-button'), label: kx.isEnglish ? '→' : '←', onTap: flow.openStaffPin),
          ),
        PositionedDirectional(
          top: 5.2.em,
          start: 2.em,
          end: 2.em,
          child: Center(
            child: GestureDetector(
              key: const ValueKey('logo'),
              onLongPress: kx.b('supervisorScreens.diagnosticsGesture') ? flow.openStatusByGesture : null,
              child: cBrand(kx, size: 2.3.em, maxLogoHeight: 3.2.em, maxLogoWidth: 27.em * .7),
            ),
          ),
        ),
        if (tag.isNotEmpty)
          PositionedDirectional(
            top: 8.4.em,
            start: 3.em,
            end: 3.em,
            child: Column(
              children: [
                cTagline(kx, kx.word('branding.tagline', 'en').isNotEmpty ? kx.word('branding.tagline', 'en') : tag),
                SizedBox(height: .15.em),
                Text(
                  kx.word('branding.tagline', 'ar'),
                  textAlign: TextAlign.center,
                  style: kx.f(KType.small.em, c: const Color(0xB3FFFFFF), latinScript: false),
                ),
              ],
            ),
          ),
        PositionedDirectional(
          top: 11.6.em,
          bottom: 22.2.em,
          start: 2.6.em,
          end: 2.6.em,
          child: ClipRRect(
            borderRadius: BorderRadius.circular(1.2.em),
            child: _Media(flow: flow),
          ),
        ),
        PositionedDirectional(
          top: 26.9.em,
          start: 1.75.em,
          end: 1.75.em,
          child: Row(
            children: [
              Expanded(
                child: _Type(
                  key: const ValueKey('type-dineIn'),
                  icon: '🏪',
                  title: kx.L('تناول هنا', 'Dine In'),
                  sub: kx.L('Dine In', 'تناول هنا'),
                  onTap: () => flow.start(OrderType.dineIn),
                ),
              ),
              SizedBox(width: .9.em),
              Expanded(
                child: _Type(
                  key: const ValueKey('type-takeAway'),
                  icon: '🛍',
                  title: kx.L('سفري', 'Take Away'),
                  sub: kx.L('Take Away', 'سفري'),
                  onTap: () => flow.start(OrderType.takeAway),
                ),
              ),
            ],
          ),
        ),
        PositionedDirectional(
          top: 39.4.em,
          start: 2.em,
          end: 2.em,
          child: Column(
            children: [
              Text(
                kx.t('userScreens.welcome.title'),
                textAlign: TextAlign.center,
                style: kx.f(KType.bodyLarge.em, w: FontWeight.w600, c: _white),
              ),
              SizedBox(height: .15.em),
              if (other.isNotEmpty)
                Text(
                  other,
                  textAlign: TextAlign.center,
                  style: kx.f(KType.small.em, c: const Color(0xB3FFFFFF), other: true),
                ),
            ],
          ),
        ),
        if (kx.b('userScreens.welcome.showLanguageSwitch') && flow.canSwitchLanguage)
          Positioned(
            bottom: 2.6.em,
            left: 0,
            right: 0,
            child: Center(
              child: Container(
                width: 6.75.em,
                height: 1.65.em,
                padding: EdgeInsets.all(.1.em),
                decoration: BoxDecoration(
                  color: const Color(0x24FFFFFF),
                  borderRadius: BorderRadius.circular(1.em),
                  border: Border.all(width: 1.5, color: const Color(0x4DFFFFFF)),
                ),
                child: Row(
                  children: [
                    for (final english in const [true, false])
                      Expanded(
                        child: Tap(
                          key: ValueKey(english ? 'lang-en' : 'lang-ar'),
                          onTap: () => flow.setLanguage(english),
                          child: Container(
                            alignment: Alignment.center,
                            decoration: BoxDecoration(
                              color: kx.isEnglish == english ? _white : null,
                              borderRadius: BorderRadius.circular(1.5 * .5.em),
                            ),
                            child: Text(
                              english ? 'English' : 'العربية',
                              style: KioskFonts.style(
                                english ? [kx.latinFace] : [kx.arabicFace],
                                TextStyle(
                                  fontSize: .5.em,
                                  height: 1.2,
                                  fontWeight: kx.isEnglish == english ? FontWeight.w800 : FontWeight.w400,
                                  color: kx.isEnglish == english ? p.secondary : _white,
                                ),
                              ),
                            ),
                          ),
                        ),
                      ),
                  ],
                ),
              ),
            ),
          ),
        PositionedDirectional(
          bottom: 2.7.em,
          start: 2.2.em,
          child: Row(
            children: [
              if (kx.b('hardware.presenceSensor.enabled')) Emoji('👋', .7.em),
              if (kx.b('hardware.camera.enabled'))
                Padding(
                  padding: EdgeInsetsDirectional.only(start: .3.em),
                  child: Emoji('📷', .7.em),
                ),
            ],
          ),
        ),
      ],
    );
  }
}

class _Type extends StatelessWidget {
  const _Type({super.key, required this.icon, required this.title, required this.sub, required this.onTap, this.row = false, this.height});
  final String icon;
  final String title;
  final String sub;
  final VoidCallback onTap;

  /// A phone's card: full width, the icon at the start and the words beside it.
  final bool row;

  /// The card's height outside the kiosk (the kiosk's is 11.3 em).
  final double? height;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final icFs = .95.em;
    if (row) {
      return Tap(
        onTap: onTap,
        child: Container(
          constraints: BoxConstraints(minHeight: math.max(3.4.em, kTap(context))),
          padding: EdgeInsetsDirectional.fromSTEB(.5.em, .4.em, .8.em, .4.em),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(1.em),
            gradient: down(_white, p.surface),
            boxShadow: [drop(.3.em, 0, cmix(p.secondary, .75, _black))],
          ),
          child: Row(
            children: [
              Container(
                width: 2.5.em,
                height: 2.5.em,
                alignment: Alignment.center,
                decoration: BoxDecoration(shape: BoxShape.circle, color: cmix(p.primary, .08, p.background)),
                child: Emoji(icon, 1.3.em),
              ),
              SizedBox(width: .6.em),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      title,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: kx.f(KType.subtitle.em, w: FontWeight.w800, c: p.secondary),
                    ),
                    Text(
                      sub,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: kx.f(KType.body.em, c: p.textMuted),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      );
    }
    return Tap(
      onTap: onTap,
      child: Container(
        height: height ?? 11.3.em,
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(1.2.em),
          gradient: down(_white, p.surface),
          boxShadow: [drop(.45.em, 0, cmix(p.secondary, .75, _black))],
        ),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              width: 3.75 * icFs,
              height: 3.75 * icFs,
              alignment: Alignment.center,
              decoration: BoxDecoration(shape: BoxShape.circle, color: cmix(p.primary, .08, p.background)),
              child: Emoji(icon, icFs * 1.6),
            ),
            SizedBox(height: height == null ? .5 * icFs + .3.em : .3.em),
            Text(
              title,
              style: kx.f(KType.subtitle.em, w: FontWeight.w800, c: p.secondary),
            ),
            SizedBox(height: height == null ? .3.em : .1.em),
            Text(sub, style: kx.f(KType.body.em, c: p.textMuted)),
          ],
        ),
      ),
    );
  }
}

/// The café's welcome outside the portrait kiosk.
///
/// - compact and medium: one column: the brand and tagline, the media, the two
///   ways to order (one above the other on a phone), the question, the language.
/// - wide: the brand and media on the start 56 %, and at the end the question,
///   the two ways to order and the language switch.
class _CWelcomeFlex extends StatelessWidget {
  const _CWelcomeFlex({required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final f = KFrameScope.of(context);
    final tap = kTap(context);
    final tag = kx.t('branding.tagline');
    final other = kx.other('userScreens.welcome.title');
    final roundFs = .9.em;

    final staffButton = kx.b('supervisorScreens.staffButton')
        ? PositionedDirectional(
            top: .5 * roundFs,
            end: .6 * roundFs,
            child: Tap(
              key: const ValueKey('staff-button'),
              onTap: flow.openStaffPin,
              child: tapBox(tap, CRound(label: kx.isEnglish ? '→' : '←')),
            ),
          )
        : null;
    // With nothing to show in the media box (no posters, pictures or videos), the
    // box goes and the brand, larger, stands in the space it had.
    final hasMedia = kx.s('userScreens.welcome.mediaMode', 'none') == 'posters' || welcomeMediaFor(kx).isNotEmpty;
    final big = !hasMedia;
    final brand = Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        GestureDetector(
          key: const ValueKey('logo'),
          onLongPress: kx.b('supervisorScreens.diagnosticsGesture') ? flow.openStatusByGesture : null,
          child: cBrand(
            kx,
            size: big ? (f.compact ? 2.8.em : 3.4.em) : (f.compact ? 1.9.em : 2.3.em),
            maxLogoHeight: big ? 4.em : 2.8.em,
            maxLogoWidth: big ? 14.em : 12.em,
          ),
        ),
        if (tag.isNotEmpty) ...[
          SizedBox(height: big ? .8.em : .5.em),
          cTagline(
            kx,
            kx.word('branding.tagline', 'en').isNotEmpty ? kx.word('branding.tagline', 'en') : tag,
            size: big ? 1.05.em : .85.em,
          ),
          SizedBox(height: .15.em),
          Text(
            kx.word('branding.tagline', 'ar'),
            textAlign: TextAlign.center,
            style: kx.f(KType.small.em, c: const Color(0xB3FFFFFF), latinScript: false),
          ),
        ],
      ],
    );
    final media = ClipRRect(
      borderRadius: BorderRadius.circular(1.2.em),
      child: _Media(flow: flow),
    );
    _Type type(OrderType t, {bool row = false, double? height}) => t == OrderType.dineIn
        ? _Type(
            key: const ValueKey('type-dineIn'),
            icon: '🏪',
            title: kx.L('تناول هنا', 'Dine In'),
            sub: kx.L('Dine In', 'تناول هنا'),
            onTap: () => flow.start(OrderType.dineIn),
            row: row,
            height: height,
          )
        : _Type(
            key: const ValueKey('type-takeAway'),
            icon: '🛍',
            title: kx.L('سفري', 'Take Away'),
            sub: kx.L('Take Away', 'سفري'),
            onTap: () => flow.start(OrderType.takeAway),
            row: row,
            height: height,
          );
    final Widget types = f.compact
        ? Column(
            children: [
              type(OrderType.dineIn, row: true),
              SizedBox(height: .5.em),
              type(OrderType.takeAway, row: true),
            ],
          )
        : Row(
            children: [
              Expanded(child: type(OrderType.dineIn, height: 8.5.em)),
              SizedBox(width: .9.em),
              Expanded(child: type(OrderType.takeAway, height: 8.5.em)),
            ],
          );
    final question = Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(
          kx.t('userScreens.welcome.title'),
          textAlign: TextAlign.center,
          style: kx.f(KType.bodyLarge.em, w: FontWeight.w600, c: _white),
        ),
        if (other.isNotEmpty) ...[
          SizedBox(height: .15.em),
          Text(
            other,
            textAlign: TextAlign.center,
            style: kx.f(KType.small.em, c: const Color(0xB3FFFFFF), other: true),
          ),
        ],
      ],
    );
    // Each half keeps a whole tap target inside the pill's padding and border.
    final langH = math.max(1.65.em, tap + .2.em + 3);
    final Widget? langSwitch = kx.b('userScreens.welcome.showLanguageSwitch') && flow.canSwitchLanguage
        ? Container(
            width: math.max(6.75.em, 2 * tap + .2.em + 3),
            height: langH,
            padding: EdgeInsets.all(.1.em),
            decoration: BoxDecoration(
              color: const Color(0x24FFFFFF),
              borderRadius: BorderRadius.circular(langH / 2),
              border: Border.all(width: 1.5, color: const Color(0x4DFFFFFF)),
            ),
            child: Row(
              children: [
                for (final english in const [true, false])
                  Expanded(
                    child: Tap(
                      key: ValueKey(english ? 'lang-en' : 'lang-ar'),
                      onTap: () => flow.setLanguage(english),
                      child: Container(
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          color: kx.isEnglish == english ? _white : null,
                          borderRadius: BorderRadius.circular(langH / 2),
                        ),
                        child: Text(
                          english ? 'English' : 'العربية',
                          style: KioskFonts.style(
                            english ? [kx.latinFace] : [kx.arabicFace],
                            TextStyle(
                              fontSize: .5.em,
                              height: 1.2,
                              fontWeight: kx.isEnglish == english ? FontWeight.w800 : FontWeight.w400,
                              color: kx.isEnglish == english ? p.secondary : _white,
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
              ],
            ),
          )
        : null;
    final sensors = PositionedDirectional(
      bottom: .9.em,
      start: 1.em,
      child: Row(
        children: [
          if (kx.b('hardware.presenceSensor.enabled')) Emoji('👋', .7.em),
          if (kx.b('hardware.camera.enabled'))
            Padding(
              padding: EdgeInsetsDirectional.only(start: .3.em),
              child: Emoji('📷', .7.em),
            ),
        ],
      ),
    );

    final Widget body;
    if (f.wide) {
      body = Padding(
        padding: EdgeInsets.fromLTRB(1.6.em, 1.4.em, 1.6.em, 1.4.em),
        child: Row(
          children: [
            Expanded(
              flex: 56,
              child: Column(
                children: hasMedia ? [brand, SizedBox(height: .9.em), Expanded(child: media)] : [const Spacer(), brand, const Spacer()],
              ),
            ),
            SizedBox(width: 1.4.em),
            Expanded(
              flex: 44,
              child: Column(
                children: [
                  const Spacer(),
                  question,
                  SizedBox(height: 1.em),
                  types,
                  const Spacer(),
                  ?langSwitch,
                  SizedBox(height: 1.2.em),
                ],
              ),
            ),
          ],
        ),
      );
    } else {
      final side = f.compact ? .9.em : 1.75.em;
      body = Padding(
        padding: EdgeInsets.fromLTRB(side, math.max(1.4.em, tap + .3.em), side, .8.em),
        child: Column(
          children: [
            if (hasMedia) ...[brand, SizedBox(height: .7.em), Expanded(child: media)] else ...[const Spacer(), brand, const Spacer()],
            SizedBox(height: .8.em),
            types,
            SizedBox(height: .8.em),
            question,
            SizedBox(height: .6.em),
            ?langSwitch,
            SizedBox(height: .4.em),
          ],
        ),
      );
    }
    return Stack(
      children: [
        const Positioned.fill(child: CField()),
        Positioned.fill(child: body),
        ?staffButton,
        sensors,
      ],
    );
  }
}

/// Posters of two drinks in turn, or the design's pictures and videos.
class _Media extends StatelessWidget {
  const _Media({required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final mode = kx.s('userScreens.welcome.mediaMode', 'none');
    final each = kx.seconds('userScreens.welcome.slideSeconds');
    if (mode == 'none') return const SizedBox.expand();
    if (mode == 'posters') {
      final kiosk = KFrameScope.of(context).layout == KLayout.kiosk;
      return ValueListenableBuilder<int>(
        valueListenable: flow.clock,
        builder: (context, t, _) {
          final d = cafeDrinks[(t ~/ each) % 2];
          final poster = Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Cup(width: 4.6.em, height: 5.6.em),
              SizedBox(height: .35.em),
              ConstrainedBox(
                constraints: BoxConstraints(maxWidth: 14 * .9.em),
                child: Text(
                  d.name.pick(kx.isEnglish),
                  textAlign: TextAlign.center,
                  style: kx.f(KType.subtitle.em, c: _white),
                ),
              ),
              SizedBox(height: .35.em),
              Money(
                d.price,
                style: kx.f(KType.subtitle.em, c: _white, font: KFont.display),
              ),
            ],
          );
          return AnimatedSwitcher(
            duration: const Duration(milliseconds: 500),
            child: Center(
              key: ValueKey(d.id),
              child: Padding(
                padding: EdgeInsets.all(1.em),
                // Outside the kiosk the media box can be short: the poster scales down to fit it.
                child: kiosk ? poster : FittedBox(fit: BoxFit.scaleDown, child: poster),
              ),
            ),
          );
        },
      );
    }
    final items = welcomeMediaFor(kx);
    if (items.isEmpty) return const SizedBox.expand();
    return WelcomeMedia(items: items, slideSeconds: each);
  }
}
