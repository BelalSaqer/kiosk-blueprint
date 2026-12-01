import 'package:flutter/widgets.dart';

import '../../demo/menu_data.dart';
import '../../design/kiosk_look.dart';
import '../../design/palette.dart';
import '../../widgets/kiosk_widgets.dart';
import '../common/welcome_media.dart';
import '../../flow/kiosk_flow.dart';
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
  const _Type({super.key, required this.icon, required this.title, required this.sub, required this.onTap});
  final String icon;
  final String title;
  final String sub;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final icFs = .95.em;
    return Tap(
      onTap: onTap,
      child: Container(
        height: 11.3.em,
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
            SizedBox(height: .5 * icFs + .3.em),
            Text(
              title,
              style: kx.f(KType.subtitle.em, w: FontWeight.w800, c: p.secondary),
            ),
            SizedBox(height: .3.em),
            Text(sub, style: kx.f(KType.body.em, c: p.textMuted)),
          ],
        ),
      ),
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
      return ValueListenableBuilder<int>(
        valueListenable: flow.clock,
        builder: (context, t, _) {
          final d = cafeDrinks[(t ~/ each) % 2];
          return AnimatedSwitcher(
            duration: const Duration(milliseconds: 500),
            child: Center(
              key: ValueKey(d.id),
              child: Padding(
                padding: EdgeInsets.all(1.em),
                child: Column(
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
                ),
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
