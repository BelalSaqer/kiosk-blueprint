import 'package:flutter/widgets.dart';

import '../../design/kiosk_look.dart';
import '../../design/palette.dart';
import '../../widgets/kiosk_widgets.dart';
import '../../flow/kiosk_flow.dart';
import 'c_parts.dart';
import '../../design/kiosk_type.dart';

const _white = Color(0xFFFFFFFF);
const _black = Color(0xFF000000);

/// The café's confirmation: the check, the ticket with the order number,
/// the receipt (shown on the screen), the tagline and the way back.
class CConfirmation extends StatelessWidget {
  const CConfirmation({super.key, required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final p = kx.p;
    final order = flow.paid;
    final tag = kx.t('branding.tagline');
    final titleOther = kx.other('userScreens.confirmation.title');
    final collectOther = kx.other('userScreens.confirmation.collectLine');
    final tagFs = .8.em;
    return Stack(
      children: [
        const Positioned.fill(child: CField()),
        Positioned.fill(
          child: Padding(
            padding: EdgeInsets.only(top: 3.7.em),
            child: Column(
              children: [
                Container(
                  width: 4.7.em,
                  height: 4.7.em,
                  alignment: Alignment.center,
                  decoration: const BoxDecoration(shape: BoxShape.circle, color: Color(0x24FFFFFF)),
                  child: Container(
                    width: 3.3.em,
                    height: 3.3.em,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: _white,
                      border: Border.all(width: .3.em, color: cmix(p.success, .12, _white)),
                    ),
                    child: Text(
                      '✓',
                      style: kx.f(KType.subtitle.em, w: FontWeight.w900, c: p.success, height: 1),
                    ),
                  ),
                ),
                SizedBox(height: .7 * 1.4.em),
                Padding(
                  padding: EdgeInsets.symmetric(horizontal: 2.em),
                  child: Text(
                    kx.t('userScreens.confirmation.title'),
                    textAlign: TextAlign.center,
                    style: kx.f(KType.heading.em, w: FontWeight.w800, c: _white),
                  ),
                ),
                SizedBox(height: .1 * 1.4.em),
                if (titleOther.isNotEmpty) Text(titleOther, style: kx.f(KType.body.em, c: const Color(0xCCFFFFFF), other: true)),
                SizedBox(height: 4.9.em),
                Container(
                  width: 22.2.em,
                  padding: EdgeInsets.fromLTRB(1.2.em, 1.4.em, 1.2.em, 1.2.em),
                  decoration: BoxDecoration(
                    gradient: down(_white, p.background),
                    borderRadius: BorderRadius.circular(1.2.em),
                    boxShadow: [drop(.25.em, 0, cmix(p.secondary, .75, _black))],
                  ),
                  child: Column(
                    children: [
                      Text(kx.L('رقم الطلب', 'Order number'), style: kx.f(KType.small.em, c: p.textMuted)),
                      SizedBox(height: .2.em),
                      Text(
                        order?.number ?? '',
                        key: const ValueKey('order-number'),
                        textDirection: TextDirection.ltr,
                        style: kx.f(KType.hero.em, w: FontWeight.w700, c: p.primary, font: KFont.display, height: 1.05),
                      ),
                      Padding(
                        padding: EdgeInsets.symmetric(vertical: .5.em),
                        child: Container(height: 1.5, color: p.border),
                      ),
                      Text(
                        kx.t('userScreens.confirmation.collectLine'),
                        textAlign: TextAlign.center,
                        style: kx.f(KType.bodyLarge.em, w: FontWeight.w800),
                      ),
                      if (collectOther.isNotEmpty) ...[
                        SizedBox(height: .2.em),
                        Text(
                          collectOther,
                          textAlign: TextAlign.center,
                          style: kx.f(KType.small.em, c: p.textMuted, other: true),
                        ),
                      ],
                      SizedBox(height: .6.em),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          _Fact(
                            label: kx.L('الطريقة', 'Method'),
                            value: order?.atCashier == true ? kx.L('عند الكاشير', 'At the cashier') : kx.L('بطاقة (تجريبي)', 'Card (demo)'),
                          ),
                          SizedBox(width: 1.6.em),
                          _Fact(
                            label: order?.atCashier == true ? kx.L('المستحق', 'Due') : kx.L('المدفوع', 'Paid'),
                            amount: order?.total ?? 0,
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
                SizedBox(height: 4.8.em),
                SizedBox(
                  width: 22.2.em,
                  child: _Print(flow: flow),
                ),
              ],
            ),
          ),
        ),
        if (tag.isNotEmpty)
          Positioned(
            bottom: 2.4 * tagFs,
            left: 0,
            right: 0,
            child: Opacity(
              opacity: .8,
              child: Center(
                child: cTagline(
                  kx,
                  kx.word('branding.tagline', 'en').isNotEmpty ? kx.word('branding.tagline', 'en') : tag,
                  size: tagFs,
                  lines: false,
                ),
              ),
            ),
          ),
        Positioned(
          bottom: 1.1 * .4.em,
          left: 0,
          right: 0,
          child: Center(
            child: Tap(
              key: const ValueKey('finish'),
              onTap: flow.finish,
              child: Text(
                '${kx.L('العودة للبداية خلال', 'Back to the start in')} ${kx.number(flow.confirmLeft)} ${kx.L('ثانية', 's')}',
                style: kx.f(KType.caption.em, c: const Color(0xB3FFFFFF)),
              ),
            ),
          ),
        ),
      ],
    );
  }
}

class _Fact extends StatelessWidget {
  const _Fact({required this.label, this.value = '', this.amount});
  final String label;
  final String value;

  /// An amount in halalas instead of [value], with the riyal sign.
  final int? amount;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    return Column(
      children: [
        Text(label, style: kx.f(KType.caption.em, c: kx.p.textMuted)),
        SizedBox(height: .1.em),
        amount != null
            ? Money(amount!, style: kx.f(KType.bodyLarge.em, font: KFont.display))
            : Text(value, style: kx.f(KType.bodyLarge.em, font: KFont.main)),
      ],
    );
  }
}

class _Print extends StatelessWidget {
  const _Print({required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final small = kx.f(KType.small.em, c: const Color(0xD9FFFFFF));
    if (!flow.printerOn) {
      return Text('🧾 ${kx.L('لا توجد طابعة في هذا الكشك', 'This kiosk has no printer')}', textAlign: TextAlign.center, style: small);
    }
    if (flow.printMode == 'onRequest') {
      return Column(
        children: [
          SizedBox(
            width: double.infinity,
            child: CBtn(
              key: const ValueKey('print-receipt'),
              label: '🧾 ${kx.t('userScreens.confirmation.printButton')}',
              kind: CBtnKind.white,
              font: .75.em,
              height: 3.2 * .75.em,
              onTap: flow.showReceipt,
            ),
          ),
          SizedBox(height: .4.em),
          Text(kx.t('userScreens.confirmation.printHint'), textAlign: TextAlign.center, style: small),
        ],
      );
    }
    return Tap(
      key: const ValueKey('show-receipt'),
      onTap: flow.showReceipt,
      child: Text(
        '🧾 ✓ ${kx.L('طُبعت الفاتورة (معاينة على الشاشة)', 'Receipt printed (shown on the screen)')}',
        textAlign: TextAlign.center,
        style: small,
      ),
    );
  }
}
