import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../demo/menu_data.dart';
import '../../design/kiosk_look.dart';
import '../../design/palette.dart';
import '../../widgets/kiosk_widgets.dart';
import '../../flow/kiosk_flow.dart';
import '../kiosk_layout.dart';
import '../phone/phone_cafe_customise.dart';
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
    if (KFrameScope.of(context).compact) return PhoneCafeCustomise(flow: flow, title: _title(kx, step));
    if (KFrameScope.of(context).layout != KLayout.kiosk) {
      return _CCustomiseFlex(
        flow: flow,
        title: _title(kx, step),
        choices: choices,
        picked: picked,
        level: levels && step != 'size',
        gaugeValue: gaugeValue,
        summary: summary,
      );
    }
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

/// The drink steps outside the portrait kiosk.
///
/// - compact: the drink small in a row with its name; the options one per row.
/// - medium: the same head; the options as the kiosk's squares, 3 in a row.
/// - wide: the drink's summary on the start 40 %; the step, its options, and the
///   total with Continue under them on the end.
class _CCustomiseFlex extends StatelessWidget {
  const _CCustomiseFlex({
    required this.flow,
    required this.title,
    required this.choices,
    required this.picked,
    required this.level,
    required this.gaugeValue,
    required this.summary,
  });
  final KioskFlow flow;
  final String title;
  final List<Choice> choices;
  final Set<int> picked;
  final bool level;
  final String gaugeValue;
  final String summary;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final f = KFrameScope.of(context);
    final tap = kTap(context);
    final c = flow.customise!;
    final steps = c.steps;

    Widget round(String key, String label, VoidCallback onTap) => Tap(
      key: ValueKey(key),
      onTap: onTap,
      child: tapBox(tap, CRound(label: label, light: true)),
    );
    final head = Row(
      children: [
        round('customise-close', '✕', flow.customiseClose),
        Expanded(
          child: Column(
            children: [
              Text(
                fillStep(kx.t('userScreens.customise.stepOf'), c.step + 1, steps.length, arabic: !kx.isEnglish),
                style: kx.f(KType.caption.em, c: p.textMuted),
              ),
              Text(
                title,
                textAlign: TextAlign.center,
                maxLines: 2,
                overflow: TextOverflow.ellipsis,
                style: kx.f(KType.subtitle.em, w: FontWeight.w800),
              ),
            ],
          ),
        ),
        round('customise-back', kx.isEnglish ? '←' : '→', flow.customiseBack),
      ],
    );
    final progress = Row(
      children: [
        for (var i = 0; i < steps.length; i++) ...[
          if (i > 0) SizedBox(width: .2.em),
          Expanded(
            child: Container(height: .08.em, color: i <= c.step ? p.primary : p.border),
          ),
        ],
      ],
    );
    final name = Text(
      c.drink.name.pick(kx.isEnglish),
      textAlign: f.wide ? TextAlign.center : TextAlign.start,
      style: kx.f(KType.body.em, w: FontWeight.w700),
    );
    final summaryText = Text(
      summary,
      textAlign: f.wide ? TextAlign.center : TextAlign.start,
      style: kx.f(KType.caption.em, c: p.textMuted),
    );
    final squares = Wrap(
      alignment: WrapAlignment.center,
      spacing: .45.em,
      runSpacing: .45.em,
      children: [
        for (var i = 0; i < choices.length; i++)
          _Option(key: ValueKey('opt-$i'), choice: choices[i], on: picked.contains(i), level: level, onTap: () => flow.pickChoice(i)),
      ],
    );
    final lastLook = Wrap(
      alignment: WrapAlignment.center,
      spacing: .3.em,
      runSpacing: .3.em,
      children: [for (final o in c.options) CChip(o.pick(kx.isEnglish))],
    );
    final Widget options;
    if (choices.isEmpty) {
      options = lastLook;
    } else if (f.compact) {
      options = Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          for (var i = 0; i < choices.length; i++) ...[
            if (i > 0) SizedBox(height: .35.em),
            _Option(
              key: ValueKey('opt-$i'),
              choice: choices[i],
              on: picked.contains(i),
              level: level,
              row: true,
              onTap: () => flow.pickChoice(i),
            ),
          ],
        ],
      );
    } else {
      // Squares: 3 in a row on a tablet, up to 4 in wide.
      final across = f.wide ? 4 : 3;
      options = Center(
        child: ConstrainedBox(
          constraints: BoxConstraints(maxWidth: across * 5.2.em + (across - 1) * .45.em),
          child: squares,
        ),
      );
    }
    final go = [
      if (!flow.canContinue)
        Padding(
          padding: EdgeInsets.only(bottom: .3.em),
          child: Text(
            kx.t('userScreens.customise.pickOne'),
            textAlign: TextAlign.center,
            style: kx.f(KType.small.em, c: p.textMuted),
          ),
        ),
      CGo(
        key: const ValueKey('customise-continue'),
        label: kx.t('userScreens.customise.continue'),
        amount: c.unitPrice,
        height: math.max(2.2.em, tap),
        onTap: flow.canContinue ? flow.customiseNext : null,
      ),
    ];
    final card = BoxDecoration(
      gradient: down(cmix(_white, .7, p.background), p.surface),
      borderRadius: BorderRadius.circular(1.4.em),
      border: Border.all(width: 1.5, color: p.border),
      boxShadow: [drop(.65.em, 0, cmix(p.text, .4, _white))],
    );

    final Widget body;
    if (f.wide) {
      body = Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Expanded(
            flex: 40,
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Cup(width: 3.6.em, height: 4.6.em, ringed: true),
                SizedBox(height: .6 * .6.em),
                name,
                Padding(
                  padding: EdgeInsets.only(top: .4 * .3.em, bottom: .6.em),
                  child: summaryText,
                ),
                _Gauge(title: title, value: gaugeValue),
                SizedBox(height: 1.em),
                progress,
              ],
            ),
          ),
          Container(
            width: 1.5,
            margin: EdgeInsets.symmetric(horizontal: 1.2.em),
            color: p.border,
          ),
          Expanded(
            flex: 60,
            child: Column(
              children: [
                head,
                SizedBox(height: .8.em),
                Expanded(child: SingleChildScrollView(child: options)),
                SizedBox(height: .6.em),
                ...go,
              ],
            ),
          ),
        ],
      );
    } else {
      body = Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          head,
          Padding(
            padding: EdgeInsets.only(top: .5.em, bottom: .8.em),
            child: progress,
          ),
          Row(
            children: [
              Cup(width: 1.8.em, height: 2.3.em, ringed: true),
              SizedBox(width: .6.em),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [name, summaryText]),
              ),
              SizedBox(width: .4.em),
              CChip(gaugeValue),
            ],
          ),
          SizedBox(height: .8.em),
          Expanded(child: SingleChildScrollView(child: options)),
          SizedBox(height: .6.em),
          ...go,
        ],
      );
    }
    final margin = f.compact ? .5.em : (f.wide ? 1.2.em : 1.em);
    return Stack(
      children: [
        const Positioned.fill(child: ColoredBox(color: _white)),
        Positioned.fill(
          child: Container(
            margin: EdgeInsets.all(margin),
            padding: f.compact ? EdgeInsets.all(.6.em) : EdgeInsets.symmetric(horizontal: .95.em, vertical: .9.em),
            decoration: card,
            child: body,
          ),
        ),
      ],
    );
  }
}

/// The step's gauge: the step and the value chosen, in a round dial.
class _Gauge extends StatelessWidget {
  const _Gauge({required this.title, required this.value});
  final String title;
  final String value;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    return Container(
      width: 4.em,
      height: 4.em,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        gradient: RadialGradient(center: const Alignment(0, -.4), colors: [p.accentSoft, p.accent]),
      ),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Text(title, maxLines: 1, overflow: TextOverflow.ellipsis, style: kx.f(KType.micro.em)),
          Padding(
            padding: EdgeInsets.symmetric(horizontal: .2.em),
            child: Text(
              value,
              textAlign: TextAlign.center,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: kx.f(KType.body.em, w: FontWeight.w800, height: 1.1),
            ),
          ),
        ],
      ),
    );
  }
}

class _Option extends StatelessWidget {
  const _Option({super.key, required this.choice, required this.on, required this.level, required this.onTap, this.row = false});
  final Choice choice;
  final bool on;
  final bool level;
  final VoidCallback onTap;

  /// A phone's option: a full-width row, the name at the start and the level or price at the end.
  final bool row;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    if (row) {
      final end = level
          ? Container(
              width: 3.em,
              height: .1.em,
              alignment: AlignmentDirectional.centerEnd,
              decoration: BoxDecoration(color: p.border, borderRadius: BorderRadius.circular(.1.em)),
              child: FractionallySizedBox(
                widthFactor: choice.level / 100,
                child: Container(color: on ? p.primary : p.textMuted),
              ),
            )
          : choice.price > 0
          ? Money(
              choice.price,
              prefix: '+',
              style: kx.f(KType.small.em, c: on ? p.primary : p.textMuted, font: KFont.display),
            )
          : Text(
              '—',
              style: kx.f(KType.small.em, c: on ? p.primary : p.textMuted, font: KFont.display),
            );
      return Tap(
        onTap: onTap,
        child: Container(
          constraints: BoxConstraints(minHeight: math.max(2.2.em, kTap(context))),
          padding: EdgeInsetsDirectional.symmetric(horizontal: .6.em, vertical: .3.em),
          decoration: BoxDecoration(
            color: _white,
            borderRadius: BorderRadius.circular(.6.em),
            border: Border.all(width: on ? .08.em : 1.5, color: on ? p.primary : p.border),
            boxShadow: on ? [drop(.2.em, 0, cmix(p.primary, .25, _white))] : null,
          ),
          child: Row(
            children: [
              Container(
                width: .8.em,
                height: .8.em,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: on ? p.primary : null,
                  border: on ? null : Border.all(width: 1.5, color: p.border),
                ),
                child: on ? Text('✓', style: kx.f(KType.small.em, c: _white, height: 1)) : null,
              ),
              SizedBox(width: .5.em),
              Expanded(
                child: Text(
                  choice.name.pick(kx.isEnglish),
                  style: kx.f(KType.bodyLarge.em, c: on ? p.primary : p.text, w: on ? FontWeight.w700 : FontWeight.w400, height: 1.15),
                ),
              ),
              SizedBox(width: .4.em),
              end,
            ],
          ),
        ),
      );
    }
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
