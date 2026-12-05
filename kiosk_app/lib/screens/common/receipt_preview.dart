import 'package:flutter/widgets.dart';

import '../../design/catalog.dart' show Words;
import '../../design/kiosk_look.dart';
import '../../order/cart.dart';
import '../../order/receipt_kind.dart';
import '../../widgets/kiosk_widgets.dart';
import '../kiosk_layout.dart';
import '../../flow/kiosk_flow.dart';

/// The printed receipt, shown on the screen instead (nothing is printed):
/// every line in Arabic with the same line in English under it, centred.
class ReceiptPreview extends StatelessWidget {
  const ReceiptPreview({super.key, required this.flow});
  final KioskFlow flow;

  @override
  Widget build(BuildContext context) {
    final kx = KxScope.of(context);
    final order = flow.paid;
    if (order == null) return const SizedBox();
    final f = KFrameScope.of(context);
    if (f.layout != KLayout.kiosk) return _flex(context, kx, order, f);
    final bar = kx.f(26, font: KFont.plain, c: const Color(0xFF374151));
    return Stack(
      children: [
        Positioned.fill(
          child: GestureDetector(
            onTap: flow.closeReceipt,
            child: ColoredBox(color: cmixShadow(kx)),
          ),
        ),
        PositionedDirectional(
          top: 3.em,
          bottom: 3.em,
          start: 1.6.em,
          end: 1.6.em,
          child: Container(
            decoration: BoxDecoration(color: const Color(0xFFD9DBE0), borderRadius: BorderRadius.circular(.9.em)),
            padding: EdgeInsets.fromLTRB(.6.em, .5.em, .6.em, .6.em),
            child: Column(
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text('🧾  ${kx.L('معاينة الفاتورة — لا يُطبع شيء', 'Receipt preview — nothing is printed')}', style: bar),
                    ),
                    Tap(
                      key: const ValueKey('receipt-close'),
                      onTap: flow.closeReceipt,
                      child: Container(
                        padding: EdgeInsets.symmetric(horizontal: .6.em, vertical: .25.em),
                        decoration: BoxDecoration(color: const Color(0xFFFFFFFF), borderRadius: BorderRadius.circular(.5.em)),
                        child: Text('✕  ${kx.L('إغلاق', 'Close')}', style: bar.copyWith(fontWeight: FontWeight.w700)),
                      ),
                    ),
                  ],
                ),
                SizedBox(height: .4.em),
                Expanded(
                  child: SingleChildScrollView(
                    child: Column(
                      children: [
                        ReceiptPaper(kx: kx, order: order, tableOrder: flow.tableOrdering),
                        SizedBox(height: .4.em),
                        Text(
                          kx.L(
                            'تُطبع الفاتورة دائماً باللغتين وبخط المراعي. هذه معاينة على الشاشة.',
                            'The receipt is always in both languages, in Almarai. This is an on-screen preview.',
                          ),
                          textAlign: TextAlign.center,
                          style: kx.f(24, font: KFont.plain, c: const Color(0xFF4B5563)),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }

  /// Outside the portrait kiosk: full width on a phone, with the paper laid out
  /// at the panel's width; the kiosk's insets on a tablet in portrait, and in
  /// wide centred and at most 14 em wide, the paper scaled down to fit.
  Widget _flex(BuildContext context, Kx kx, PaidOrder order, KFrame f) {
    final tap = kTap(context);
    final bar = kx.f(26, font: KFont.plain, c: const Color(0xFF374151));
    final note = Text(
      kx.L(
        'تُطبع الفاتورة دائماً باللغتين وبخط المراعي. هذه معاينة على الشاشة.',
        'The receipt is always in both languages, in Almarai. This is an on-screen preview.',
      ),
      textAlign: TextAlign.center,
      style: kx.f(24, font: KFont.plain, c: const Color(0xFF4B5563)),
    );
    final panel = Container(
      decoration: BoxDecoration(color: const Color(0xFFD9DBE0), borderRadius: BorderRadius.circular(.9.em)),
      padding: EdgeInsets.fromLTRB(.6.em, .5.em, .6.em, .6.em),
      child: Column(
        children: [
          Row(
            children: [
              Expanded(child: Text('🧾  ${kx.L('معاينة الفاتورة — لا يُطبع شيء', 'Receipt preview — nothing is printed')}', style: bar)),
              Tap(
                key: const ValueKey('receipt-close'),
                onTap: flow.closeReceipt,
                child: tapBox(
                  tap,
                  Container(
                    padding: EdgeInsets.symmetric(horizontal: .6.em, vertical: .25.em),
                    decoration: BoxDecoration(color: const Color(0xFFFFFFFF), borderRadius: BorderRadius.circular(.5.em)),
                    child: Text('✕  ${kx.L('إغلاق', 'Close')}', style: bar.copyWith(fontWeight: FontWeight.w700)),
                  ),
                ),
              ),
            ],
          ),
          SizedBox(height: .4.em),
          Expanded(
            child: LayoutBuilder(
              builder: (context, box) => SingleChildScrollView(
                child: Column(
                  children: [
                    // A phone: the paper at the panel's width, so its text keeps the compact floor;
                    // elsewhere the kiosk's paper, scaled down if the panel is narrower.
                    if (f.compact)
                      ReceiptPaper(kx: kx, order: order, width: box.maxWidth, tableOrder: flow.tableOrdering)
                    else
                      FittedBox(
                        fit: BoxFit.scaleDown,
                        child: ReceiptPaper(kx: kx, order: order, tableOrder: flow.tableOrdering),
                      ),
                    SizedBox(height: .4.em),
                    note,
                  ],
                ),
              ),
            ),
          ),
        ],
      ),
    );
    final w = f.canvas.width;
    return Stack(
      children: [
        Positioned.fill(
          child: GestureDetector(
            onTap: flow.closeReceipt,
            child: ColoredBox(color: cmixShadow(kx)),
          ),
        ),
        switch (f.layout) {
          // A phone on its side: the upright phone's paper width, down the middle.
          KLayout.compact when f.phoneLandscape => Positioned(top: .5.em, bottom: .5.em, left: (w - 15.em) / 2, width: 15.em, child: panel),
          KLayout.compact => PositionedDirectional(top: 1.2.em, bottom: 1.2.em, start: .4.em, end: .4.em, child: panel),
          KLayout.wide => Positioned(top: 3.em, bottom: 3.em, left: (w - 14.em) / 2, width: 14.em, child: panel),
          _ => PositionedDirectional(top: 3.em, bottom: 3.em, start: 1.6.em, end: 1.6.em, child: panel),
        },
      ],
    );
  }

  static Color cmixShadow(Kx kx) => kx.p.shadow.withValues(alpha: .62);
}

/// The paper slip itself.
class ReceiptPaper extends StatelessWidget {
  const ReceiptPaper({super.key, required this.kx, required this.order, this.width, this.tableOrder = false});
  final Kx kx;
  final PaidOrder order;

  /// Ordered at a table on a guest's phone (KioskFlow.tableOrdering), not at the kiosk.
  final bool tableOrder;

  /// The paper's width in design pixels, when it is laid out to fit one (a
  /// phone); without it the paper is the kiosk's, 236 dots (176 on 58 mm paper) times 3.4.
  final double? width;

  /// The simulator's receipt is drawn in pixels of a 300-pixel kiosk; here 3.4
  /// times that, or as many times as fill [width]. Its text still goes through
  /// [Kx.f], so on a phone none is under the compact floor.
  double get s => width == null ? 3.4 : width! / (narrow ? 176 : 236);

  Words both(String path) {
    final v = kx.v(path);
    final d = kx.catalog.prop(path)?.defaultValue;
    String pick(Object? x, String k) => x is Map ? '${x[k] ?? ''}'.trim() : '';
    final ar = pick(v, 'ar').isNotEmpty ? pick(v, 'ar') : pick(d, 'ar');
    final en = pick(v, 'en').isNotEmpty ? pick(v, 'en') : pick(d, 'en');
    return Words(ar, en);
  }

  Words? seller(String k) {
    final v = kx.v('receipts.seller.$k');
    final ar = v is Map ? '${v['ar'] ?? ''}'.trim() : '';
    final en = v is Map ? '${v['en'] ?? ''}'.trim() : '';
    return ar.isEmpty && en.isEmpty ? null : Words(ar, en);
  }

  /// The design asks for a simplified tax invoice (see receiptKind).
  bool get wantsTax => wantsTaxInvoice(kx.config);

  /// This paper is a simplified tax invoice: asked for, and the seller details are complete.
  bool get taxInvoice => receiptKind(kx.config) == ReceiptKind.simplifiedTaxInvoice;
  bool get narrow => kx.s('hardware.printer.headDots', 'auto') == '384';

  @override
  Widget build(BuildContext context) {
    final fs = (narrow ? 8.5 : 9.5) * s;
    const black = Color(0xFF000000);
    TextStyle st(double size, {FontWeight w = FontWeight.w400}) => kx.f(size, w: w, c: black, font: KFont.plain, height: 1.35);
    final base = st(fs);
    final bold = st(fs, w: FontWeight.w700);
    final small = st(8.5 * s);

    Widget ar(String t, [TextStyle? style]) => Text(t, textAlign: TextAlign.center, textDirection: TextDirection.rtl, style: style ?? bold);
    Widget en(String t, [TextStyle? style]) => Text(t, textAlign: TextAlign.center, textDirection: TextDirection.ltr, style: style ?? base);
    Widget pair(String a, String e, {TextStyle? aStyle, TextStyle? eStyle}) =>
        Column(children: [if (a.isNotEmpty) ar(a, aStyle), if (e.isNotEmpty) en(e, eStyle)]);
    Widget hr() => Padding(
      padding: EdgeInsets.symmetric(vertical: 4 * s),
      child: CustomPaint(size: Size(double.infinity, 1 * s), painter: _DashPainter()),
    );
    Widget amounts(String ar0, String en0, String value, {bool grand = false}) => Column(
      children: [
        ar(ar0, grand ? st(11 * s, w: FontWeight.w700) : bold),
        Directionality(
          textDirection: TextDirection.ltr,
          child: Row(
            children: [
              Expanded(
                child: Text(en0, style: grand ? st(11 * s, w: FontWeight.w700) : base),
              ),
              Text(value, style: grand ? st(13 * s, w: FontWeight.w700) : base),
            ],
          ),
        ),
      ],
    );

    final now = order.at;
    String two(int x) => x.toString().padLeft(2, '0');
    final seq = int.tryParse(order.number.replaceAll(RegExp(r'\D'), '')) ?? 1;
    final invoiceNo = '${now.year}${two(now.month)}${two(now.day)}${seq.toString().padLeft(4, '0')}';
    final off = now.timeZoneOffset;
    final tz = '${off.isNegative ? '-' : '+'}${two(off.inHours.abs())}:${two(off.inMinutes.abs() % 60)}';
    final issued = '${now.year}-${two(now.month)}-${two(now.day)} ${two(now.hour)}:${two(now.minute)}:${two(now.second)} $tz';
    final dineIn = order.type == OrderType.dineIn;
    final brand = both('branding.brandName');
    final logo = kx.b('receipts.showLogo') ? kx.printLogo : null;
    final name = seller('name'), address = seller('address');
    final vatNo = kx.s('receipts.seller.vatNumber').trim();
    final crNo = kx.s('receipts.seller.crNumber').trim();
    final phone = kx.s('receipts.seller.phone').trim();
    final collect = both('receipts.collectLine'), thanks = both('receipts.thankYou'), footer = both('receipts.footer');
    final brandText = Text(
      brand.en.isNotEmpty ? brand.en : brand.ar,
      textDirection: TextDirection.ltr,
      style: KioskFonts.style(const [
        'Rubik',
        'Almarai',
      ], TextStyle(fontSize: 17 * s, fontWeight: FontWeight.w900, color: black, height: 1.2)),
    );

    final paper = Container(
      width: (narrow ? 176 : 236) * s,
      color: const Color(0xFFFFFFFF),
      padding: EdgeInsets.fromLTRB(8 * s, 10 * s, 8 * s, 14 * s),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(
            constraints: BoxConstraints(minHeight: 30 * s),
            alignment: Alignment.center,
            child: logo != null
                ? ConstrainedBox(
                    constraints: BoxConstraints(maxHeight: 42 * s, maxWidth: 236 * s * .8),
                    child: MediaImage(logo, grey: true, fallback: brandText),
                  )
                : brandText,
          ),
          SizedBox(height: 5 * s),
          taxInvoice
              ? pair(
                  'فاتورة ضريبية مبسطة',
                  'SIMPLIFIED TAX INVOICE',
                  aStyle: st(11.5 * s, w: FontWeight.w700),
                  eStyle: st(11.5 * s, w: FontWeight.w700),
                )
              : pair(
                  'إيصال الطلب',
                  'ORDER RECEIPT',
                  aStyle: st(11.5 * s, w: FontWeight.w700),
                  eStyle: st(11.5 * s, w: FontWeight.w700),
                ),
          SizedBox(height: 5 * s),
          if (name != null) pair(name.ar, name.en),
          if (address != null)
            pair(
              address.ar,
              address.en,
              aStyle: st(8.5 * s, w: FontWeight.w700),
              eStyle: small,
            ),
          if (vatNo.isNotEmpty) pair('الرقم الضريبي', 'VAT No. $vatNo'),
          if (crNo.isNotEmpty) pair('السجل التجاري', 'CR No. $crNo'),
          if (phone.isNotEmpty) pair('هاتف الفرع', 'Tel. $phone'),
          hr(),
          pair('رقم الفاتورة', 'Invoice No. $invoiceNo', eStyle: bold),
          pair('تاريخ ووقت الإصدار', issued),
          tableOrder ? pair('طلب من الطاولة', 'Table order') : pair('الكاشير: كشك الطلب الذاتي', 'Cashier: Self-order kiosk'),
          pair(dineIn ? 'نوع الطلب: محلي' : 'نوع الطلب: سفري', dineIn ? 'Order type: Dine in' : 'Order type: Take away'),
          hr(),
          pair('رقم الطلب', 'ORDER NUMBER'),
          en(
            order.number,
            KioskFonts.style(const [
              'Rubik',
              'Almarai',
            ], TextStyle(fontSize: 30 * s, fontWeight: FontWeight.w900, color: black, height: 1.1)),
          ),
          hr(),
          ar('الأصناف — جميع المبالغ بالريال السعودي'),
          en('ITEMS - ALL AMOUNTS IN $receiptCurrencyEn', bold),
          ar('الأسعار والإجماليات تشمل الضريبة'),
          for (final l in order.lines)
            Padding(
              padding: EdgeInsets.all(4 * s),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(l.name.ar, textAlign: TextAlign.right, textDirection: TextDirection.rtl, style: bold),
                  Directionality(
                    textDirection: TextDirection.ltr,
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(child: Text(l.name.en, style: bold)),
                        SizedBox(width: 6 * s),
                        Text(money(l.total), style: bold),
                      ],
                    ),
                  ),
                  for (final o in l.options)
                    Text('${o.ar} · ${o.en}', textAlign: TextAlign.right, textDirection: TextDirection.rtl, style: small),
                  Text(
                    'الكمية: ${l.qty} × ${money(l.unitPrice)} $receiptCurrencyAr | الضريبة: 15%',
                    textAlign: TextAlign.right,
                    textDirection: TextDirection.rtl,
                    style: small,
                  ),
                ],
              ),
            ),
          hr(),
          amounts('الإجمالي قبل الضريبة', 'Total excl. VAT', money(order.total - order.vat)),
          amounts('ضريبة القيمة المضافة 15%', 'VAT 15%', money(order.vat)),
          amounts('الإجمالي شامل الضريبة', 'TOTAL INCL. VAT', money(order.total), grand: true),
          order.atCashier
              ? amounts('طريقة الدفع: عند الكاشير', 'Payment: at the cashier', money(order.total))
              : amounts('طريقة الدفع: بطاقة (عرض تجريبي)', 'Payment: Card (demo)', money(order.total)),
          amounts('الباقي', 'Change', '0.00'),
          if (taxInvoice) ...[
            hr(),
            pair('رمز الاستجابة السريعة', 'E-INVOICE QR CODE'),
            SizedBox(height: 3 * s),
            Center(
              child: CustomPaint(size: Size(70 * s, 70 * s), painter: _CheckerPainter(5 * s, 6 * s)),
            ),
          ],
          SizedBox(height: 8 * s),
          pair(collect.ar, collect.en),
          SizedBox(height: 5 * s),
          pair(
            thanks.ar,
            thanks.en,
            aStyle: st(11 * s, w: FontWeight.w700),
            eStyle: st(11 * s),
          ),
          if (footer.ar.isNotEmpty || footer.en.isNotEmpty) ...[SizedBox(height: 5 * s), pair(footer.ar, footer.en)],
        ],
      ),
    );
    return Container(
      decoration: BoxDecoration(boxShadow: [drop(2 * s, 8 * s, const Color(0x33000000))]),
      child: ClipPath(
        clipper: ScallopClipper(radius: 4 * s, step: 9 * s),
        child: paper,
      ),
    );
  }
}

class _DashPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final p = Paint()
      ..color = const Color(0xFF000000)
      ..strokeWidth = size.height;
    final dash = size.height * 3;
    for (var x = 0.0; x < size.width; x += dash * 2) {
      canvas.drawLine(Offset(x, size.height / 2), Offset(x + dash, size.height / 2), p);
    }
  }

  @override
  bool shouldRepaint(_DashPainter old) => false;
}

/// A checked square standing for the e-invoice code (a sample, not a code).
class _CheckerPainter extends CustomPainter {
  _CheckerPainter(this.cell, this.margin);
  final double cell;
  final double margin;

  @override
  void paint(Canvas canvas, Size size) {
    final black = Paint()..color = const Color(0xFF000000);
    final inner = Rect.fromLTWH(margin, margin, size.width - margin * 2, size.height - margin * 2);
    canvas.save();
    canvas.clipRect(inner);
    for (var y = 0; y * cell < size.height; y++) {
      for (var x = 0; x * cell < size.width; x++) {
        if ((x + y).isEven) canvas.drawRect(Rect.fromLTWH(x * cell, y * cell, cell, cell), black);
      }
    }
    canvas.restore();
  }

  @override
  bool shouldRepaint(_CheckerPainter old) => false;
}
