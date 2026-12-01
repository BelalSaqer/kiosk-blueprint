import 'package:flutter/widgets.dart';

import '../../demo/menu_data.dart';
import '../../design/kiosk_look.dart';
import '../../design/palette.dart';
import '../../widgets/kiosk_widgets.dart';
import '../../flow/kiosk_flow.dart';
import 'c_parts.dart';
import '../../design/kiosk_type.dart';

const _white = Color(0xFFFFFFFF);

/// Choosing the drink one step at a time: size, sugar, ice, then extras
/// (a hot drink: size, sugar, then a last look).
class CCustomise extends StatelessWidget {
  const CCustomise({super.key, required this.flow});
  final KioskFlow flow;

  String _title(Kx kx, String step) => switch (step) {
    'size' => kx.t('userScreens.customise.sizeTitle'),
    'sugar' => kx.L('نسبة السكر', 'Sugar level'),
    'ice' => kx.L('كمية الثلج', 'Ice level'),
    'extras' => kx.t('userScreens.customise.extrasTitle'),
    _ => kx.t('userScreens.customise.confirmTitle'),
  };

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final c = flow.customise;
    if (c == null) return const SizedBox.expand();
    final step = c.current;
    final steps = c.steps;
    final (List<Choice> choices, Set<int> picked, bool levels) = switch (step) {
      'size' => (cafeSizes, {?c.size}, true),
      'sugar' => (cafeSugar, {c.sugar}, true),
      'ice' => (cafeIce, {c.ice}, true),
      'extras' => (cafeExtras, c.extras, false),
      _ => (const <Choice>[], const <int>{}, false),
    };
    final gaugeValue = switch (step) {
      'size' => c.size == null ? '—' : cafeSizes[c.size!].name.pick(kx.isEnglish),
      'sugar' => cafeSugar[c.sugar].name.pick(kx.isEnglish),
      'ice' => cafeIce[c.ice].name.pick(kx.isEnglish),
      'extras' => c.extras.isEmpty ? '—' : '+${kx.number(c.extras.length)}',
      _ => '✓',
    };
    final summary = c.options.map((o) => o.pick(kx.isEnglish)).join(' · ');
    return Stack(
      children: [
        const Positioned.fill(child: ColoredBox(color: _white)),
        PositionedDirectional(
          top: 4.8.em,
          bottom: 4.8.em,
          start: 2.7.em,
          end: 2.7.em,
          child: Container(
            padding: EdgeInsets.symmetric(horizontal: .95.em, vertical: .9.em),
            decoration: BoxDecoration(
              gradient: down(cmix(_white, .7, p.background), p.surface),
              borderRadius: BorderRadius.circular(1.4.em),
              border: Border.all(width: 1.5, color: p.border),
              boxShadow: [drop(.65.em, 0, cmix(p.text, .4, _white))],
            ),
            child: Column(
              children: [
                Row(
                  children: [
                    CRound(key: const ValueKey('customise-close'), label: '✕', light: true, onTap: flow.customiseClose),
                    Expanded(
                      child: Column(
                        children: [
                          Text(
                            fillStep(kx.t('userScreens.customise.stepOf'), c.step + 1, steps.length, arabic: !kx.isEnglish),
                            style: kx.f(KType.caption.em, c: p.textMuted),
                          ),
                          Text(
                            _title(kx, step),
                            textAlign: TextAlign.center,
                            style: kx.f(KType.subtitle.em, w: FontWeight.w800),
                          ),
                        ],
                      ),
                    ),
                    CRound(key: const ValueKey('customise-back'), label: kx.isEnglish ? '←' : '→', light: true, onTap: flow.customiseBack),
                  ],
                ),
                Padding(
                  padding: EdgeInsets.only(top: .5.em, bottom: 1.6.em),
                  child: Row(
                    children: [
                      for (var i = 0; i < steps.length; i++) ...[
                        if (i > 0) SizedBox(width: .2.em),
                        Expanded(
                          child: Container(height: .08.em, color: i <= c.step ? p.primary : p.border),
                        ),
                      ],
                    ],
                  ),
                ),
                Cup(width: 3.6.em, height: 4.6.em, ringed: true),
                SizedBox(height: .6 * .6.em),
                Text(
                  c.drink.name.pick(kx.isEnglish),
                  textAlign: TextAlign.center,
                  style: kx.f(KType.body.em, w: FontWeight.w700),
                ),
                Padding(
                  padding: EdgeInsets.only(top: .4 * .3.em, bottom: .4 * .6.em),
                  child: Text(
                    summary,
                    textAlign: TextAlign.center,
                    style: kx.f(KType.caption.em, c: p.textMuted),
                  ),
                ),
                Container(
                  width: 4.em,
                  height: 4.em,
                  margin: EdgeInsets.only(bottom: .5.em),
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    gradient: RadialGradient(center: const Alignment(0, -.4), colors: [p.accentSoft, p.accent]),
                  ),
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Text(_title(kx, step), maxLines: 1, overflow: TextOverflow.ellipsis, style: kx.f(KType.micro.em)),
                      Padding(
                        padding: EdgeInsets.symmetric(horizontal: .2.em),
                        child: Text(
                          gaugeValue,
                          textAlign: TextAlign.center,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: kx.f(KType.body.em, w: FontWeight.w800, height: 1.1),
                        ),
                      ),
                    ],
                  ),
                ),
                if (choices.isNotEmpty)
                  SizedBox(
                    width: 16.8.em,
                    child: Wrap(
                      alignment: WrapAlignment.center,
                      spacing: .45.em,
                      runSpacing: .45.em,
                      children: [
                        for (var i = 0; i < choices.length; i++)
                          _Option(
                            key: ValueKey('opt-$i'),
                            choice: choices[i],
                            on: picked.contains(i),
                            level: levels && step != 'size',
                            onTap: () => flow.pickChoice(i),
                          ),
                      ],
                    ),
                  )
                else
                  Wrap(
                    alignment: WrapAlignment.center,
                    spacing: .3.em,
                    runSpacing: .3.em,
                    children: [for (final o in c.options) CChip(o.pick(kx.isEnglish))],
                  ),
                const Spacer(),
                if (!flow.canContinue)
                  Padding(
                    padding: EdgeInsets.only(bottom: .3.em),
                    child: Text(kx.t('userScreens.customise.pickOne'), style: kx.f(KType.small.em, c: p.textMuted)),
                  ),
                CGo(
                  key: const ValueKey('customise-continue'),
                  label: kx.t('userScreens.customise.continue'),
                  amount: c.unitPrice,
                  onTap: flow.canContinue ? flow.customiseNext : null,
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class _Option extends StatelessWidget {
  const _Option({super.key, required this.choice, required this.on, required this.level, required this.onTap});
  final Choice choice;
  final bool on;
  final bool level;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    return Tap(
      onTap: onTap,
      child: Container(
        width: 5.2.em,
        height: 5.2.em,
        decoration: BoxDecoration(
          color: _white,
          borderRadius: BorderRadius.circular(.6.em),
          border: Border.all(width: on ? .08.em : 1.5, color: on ? p.primary : p.border),
          boxShadow: on ? [drop(.2.em, 0, cmix(p.primary, .25, _white))] : null,
        ),
        child: Stack(
          children: [
            Positioned.fill(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Padding(
                    padding: EdgeInsets.symmetric(horizontal: .2.em),
                    child: Text(
                      choice.name.pick(kx.isEnglish),
                      textAlign: TextAlign.center,
                      maxLines: 2,
                      style: kx.f(KType.bodyLarge.em, c: on ? p.primary : p.text, w: on ? FontWeight.w700 : FontWeight.w400, height: 1.15),
                    ),
                  ),
                  SizedBox(height: .6.em),
                  if (level)
                    Container(
                      width: 4.4.em,
                      height: .1.em,
                      alignment: AlignmentDirectional.centerEnd,
                      decoration: BoxDecoration(color: p.border, borderRadius: BorderRadius.circular(.1.em)),
                      child: FractionallySizedBox(
                        widthFactor: choice.level / 100,
                        child: Container(color: on ? p.primary : p.textMuted),
                      ),
                    )
                  else
                    choice.price > 0
                        ? Money(
                            choice.price,
                            prefix: '+',
                            style: kx.f(KType.small.em, c: on ? p.primary : p.textMuted, font: KFont.display),
                          )
                        : Text(
                            '—',
                            style: kx.f(KType.small.em, c: on ? p.primary : p.textMuted, font: KFont.display),
                          ),
                ],
              ),
            ),
            if (on)
              PositionedDirectional(
                top: .3.em,
                start: .3.em,
                child: Container(
                  width: .7.em,
                  height: .7.em,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(shape: BoxShape.circle, color: p.primary),
                  child: Text('✓', style: kx.f(KType.small.em, c: _white, height: 1)),
                ),
              ),
          ],
        ),
      ),
    );
  }
}
