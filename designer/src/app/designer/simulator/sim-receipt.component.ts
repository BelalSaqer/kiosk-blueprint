import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { SimCtx } from './sim-context';
import { money, vatIncluded } from './sim-demo';

interface Line {
  ar: string;
  en: string;
}
/** Amounts in halalas. */
interface Priced extends Line {
  price: number;
}
interface Item extends Line {
  size: Line | null;
  base: number;
  extras: Priced[];
  parts: Priced[];
  qty: number;
}

const ITEMS: Item[] = [
  {
    ar: 'وجبة كرسبي تشيكن',
    en: 'Crispy Chicken Meal',
    size: { ar: 'وسط', en: 'Medium' },
    base: 3200,
    extras: [{ ar: 'اضافة لحم بقري مقدد', en: 'Add Beef Bacon', price: 300 }],
    parts: [
      { ar: 'بطاطس وسط', en: 'Medium Fries', price: 0 },
      { ar: 'مشروب غازي وسط', en: 'Medium Soft Drink', price: 0 },
    ],
    qty: 1,
  },
  { ar: 'صوص ثوم', en: 'Garlic Sauce', size: null, base: 200, extras: [], parts: [], qty: 1 },
];

/**
 * The printed invoice, laid out as the kiosk's receipt (kiosk_app/lib/screens/common/receipt_preview.dart):
 * every line in Arabic with the same line in English under it, centred, in
 * both languages whatever the screen shows.
 */
@Component({
  selector: 'kf-sim-receipt',
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="kx-paperbed">
      <div class="kx-paperbar">
        <span [class.kf-part]="c.can('hardware.printer.enabled')" [class.kf-still]="!c.can('hardware.printer.enabled')" [class.kf-hl]="c.on('hardware.printer.enabled')" (click)="c.go($event, 'hardware.printer.enabled')">
          🖨 {{ c.b('hardware.printer.enabled') ? c.L('الطابعة مفعّلة', 'Printer on') : c.L('لا توجد طابعة: لا يُطبع شيء', 'No printer: nothing is printed') }}</span>
        <span [class.kf-part]="c.can('hardware.printer.headDots')" [class.kf-still]="!c.can('hardware.printer.headDots')" dir="ltr" [class.kf-hl]="c.on('hardware.printer.headDots')" (click)="c.go($event, 'hardware.printer.headDots')">{{ paperLabel() }}</span>
      </div>
      @if (c.state.paperOut || c.state.printerError) {
        <div class="kx-paper-alert">{{ c.state.paperOut ? c.L('نفد الورق: لن تُطبع هذه الفاتورة', 'Out of paper: this receipt will not print') : c.L('خطأ في الطابعة: لن تُطبع هذه الفاتورة', 'Printer error: this receipt will not print') }}</div>
      }
      <div class="kx-paper" (click)="c.act($event, 'home')" [class.kx-paper-58]="narrow()" [class.kx-paper-off]="!c.b('hardware.printer.enabled')" dir="rtl">
        <div class="kx-r-logo" [class.kf-part]="c.can(logoKey())" [class.kf-still]="!c.can(logoKey())" [class.kf-hl]="c.on('branding.logoPrint', 'receipts.showLogo', 'branding.brandName')" (click)="c.go($event, logoKey())">
          @if (c.b('receipts.showLogo') && c.printLogoUrl(); as u) { <img [src]="u" alt="" /> }
          @else { <b class="kx-r-brand" dir="ltr">{{ brand().en || brand().ar }}</b> }
        </div>
        <div class="kx-r-title" [class.kf-part]="c.can('receipts.documentType')" [class.kf-still]="!c.can('receipts.documentType')" [class.kf-hl]="c.on('receipts.documentType')" (click)="c.go($event, 'receipts.documentType')">
          @if (taxInvoice()) { <b>فاتورة ضريبية مبسطة</b><b dir="ltr">SIMPLIFIED TAX INVOICE</b> }
          @else { <b>إيصال الطلب</b><b dir="ltr">ORDER RECEIPT</b> }
        </div>
        @if (wantsTax() && !taxInvoice()) {
          <div class="kx-r-warn">{{ c.L('ينقص اسم البائع أو عنوانه أو رقمه الضريبي: يُطبع «إيصال الطلب».', 'The seller’s name, address or VAT number is missing: an order receipt is printed.') }}</div>
        }
        <div class="kx-r-seller">
          @if (seller('name'); as n) { <span [class.kf-part]="c.can('receipts.seller.name')" [class.kf-still]="!c.can('receipts.seller.name')" [class.kf-hl]="c.on('receipts.seller.name')" (click)="c.go($event, 'receipts.seller.name')"><b>{{ n.ar }}</b><i dir="ltr">{{ n.en }}</i></span> }
          @if (seller('address'); as a) { <span class="kx-r-small" [class.kf-part]="c.can('receipts.seller.address')" [class.kf-still]="!c.can('receipts.seller.address')" [class.kf-hl]="c.on('receipts.seller.address')" (click)="c.go($event, 'receipts.seller.address')"><b>{{ a.ar }}</b><i dir="ltr">{{ a.en }}</i></span> }
          @if (c.s('receipts.seller.vatNumber'); as vat) {
            <span [class.kf-part]="c.can('receipts.seller.vatNumber')" [class.kf-still]="!c.can('receipts.seller.vatNumber')" [class.kf-hl]="c.on('receipts.seller.vatNumber')" (click)="c.go($event, 'receipts.seller.vatNumber')"><b>الرقم الضريبي</b><i dir="ltr">VAT No. {{ vat }}</i></span>
          }
          @if (c.s('receipts.seller.crNumber'); as cr) {
            <span [class.kf-part]="c.can('receipts.seller.crNumber')" [class.kf-still]="!c.can('receipts.seller.crNumber')" [class.kf-hl]="c.on('receipts.seller.crNumber')" (click)="c.go($event, 'receipts.seller.crNumber')"><b>السجل التجاري</b><i dir="ltr">CR No. {{ cr }}</i></span>
          }
          @if (c.s('receipts.seller.phone'); as ph) {
            <span [class.kf-part]="c.can('receipts.seller.phone')" [class.kf-still]="!c.can('receipts.seller.phone')" [class.kf-hl]="c.on('receipts.seller.phone')" (click)="c.go($event, 'receipts.seller.phone')"><b>هاتف الفرع</b><i dir="ltr">Tel. {{ ph }}</i></span>
          }
          @if (!seller('name') && !seller('address') && !c.s('receipts.seller.vatNumber')) {
            <span class="kx-r-empty" [class.kf-part]="c.can('receipts.seller.name')" [class.kf-still]="!c.can('receipts.seller.name')" [class.kf-hl]="c.on('receipts.seller.name')" (click)="c.go($event, 'receipts.seller.name')">{{ c.L('(بيانات البائع فارغة)', '(no seller details)') }}</span>
          }
        </div>
        <hr />
        <div class="kx-r-meta">
          <span><b>رقم الفاتورة</b><i dir="ltr"><strong>Invoice No. {{ invoiceNo }}</strong></i></span>
          <span><b>تاريخ ووقت الإصدار</b><i dir="ltr">{{ issued }}</i></span>
          <span><b>الكاشير: كشك الطلب الذاتي</b><i dir="ltr">Cashier: Self-order kiosk</i></span>
          <span><b>نوع الطلب: سفري</b><i dir="ltr">Order type: Take away</i></span>
        </div>
        <hr />
        <div class="kx-r-order"><b>رقم الطلب</b><i dir="ltr">ORDER NUMBER</i><strong dir="ltr">A-002</strong></div>
        <hr />
        <div class="kx-r-items-head"><b>الأصناف — جميع المبالغ بالريال السعودي</b><i dir="ltr"><strong>ITEMS - ALL AMOUNTS IN SAR</strong></i><b>الأسعار والإجماليات تشمل الضريبة</b></div>
        @for (it of shown(); track $index) {
          <div class="kx-r-item">
            <b>{{ it.ar }}</b>
            <span class="kx-r-row" dir="ltr"><strong>{{ it.en }}</strong><strong>{{ money(lineTotal(it)) }}</strong></span>
            @if (it.size) { <small>{{ it.size.ar }} · <span dir="ltr">{{ it.size.en }}</span></small> }
            @for (x of it.extras; track x.en) { <small>{{ x.ar }}</small><small dir="ltr">{{ x.en }} +{{ money(x.price) }}</small> }
            @for (p of it.parts; track p.en) { <small>+ {{ p.ar }}</small><small dir="ltr">+ {{ p.en }}</small> }
            <small>الكمية: {{ it.qty }} × {{ money(unitTotal(it)) }} ر.س | الضريبة: 15%</small>
          </div>
        }
        <hr />
        <div class="kx-r-totals">
          <span><b>الإجمالي قبل الضريبة</b><i dir="ltr"><em>Total excl. VAT</em><em>{{ money(total - vat) }}</em></i></span>
          <span><b>ضريبة القيمة المضافة 15%</b><i dir="ltr"><em>VAT 15%</em><em>{{ money(vat) }}</em></i></span>
          <span class="kx-r-grand"><b>الإجمالي شامل الضريبة</b><i dir="ltr"><em>TOTAL INCL. VAT</em><em>{{ money(total) }}</em></i></span>
          <span><b>طريقة الدفع: {{ c.cardOn() ? 'بطاقة' : 'عند الكاشير' }}</b><i dir="ltr"><em>Payment: {{ c.cardOn() ? 'card' : 'at the cashier' }}</em><em>{{ money(total) }}</em></i></span>
          <span><b>الباقي</b><i dir="ltr"><em>Change</em><em>0.00</em></i></span>
        </div>
        @if (taxInvoice()) {
          <hr />
          <div class="kx-r-qr"><b>رمز الاستجابة السريعة</b><i dir="ltr">E-INVOICE QR CODE</i><span class="kx-qr">QR</span></div>
        }
        <div class="kx-r-foot">
          <span [class.kf-part]="c.can('receipts.collectLine')" [class.kf-still]="!c.can('receipts.collectLine')" [class.kf-hl]="c.on('receipts.collectLine')" (click)="c.go($event, 'receipts.collectLine')">
            <b>{{ both('receipts.collectLine').ar }}</b><i dir="ltr">{{ both('receipts.collectLine').en }}</i></span>
          <span class="kx-r-thanks" [class.kf-part]="c.can('receipts.thankYou')" [class.kf-still]="!c.can('receipts.thankYou')" [class.kf-hl]="c.on('receipts.thankYou')" (click)="c.go($event, 'receipts.thankYou')">
            <b>{{ both('receipts.thankYou').ar }}</b><i dir="ltr">{{ both('receipts.thankYou').en }}</i></span>
          @if (both('receipts.footer').ar || both('receipts.footer').en) {
            <span [class.kf-part]="c.can('receipts.footer')" [class.kf-still]="!c.can('receipts.footer')" [class.kf-hl]="c.on('receipts.footer')" (click)="c.go($event, 'receipts.footer')">
              <b>{{ both('receipts.footer').ar }}</b><i dir="ltr">{{ both('receipts.footer').en }}</i></span>
          }
        </div>
      </div>
      <small class="kx-paper-note">{{ c.L('تُطبع الفاتورة دائمًا باللغتين وبخط المراعي. الطلب والبائع هنا للعرض فقط.', 'The invoice is always printed in both languages, in Almarai. The order here is a sample.') }}</small>
    </div>
  `,
})
export class KfSimReceiptComponent {
  @Input({ required: true }) c!: SimCtx;
  /** The order printed: the demo cart in play, a sample in pick. */
  shown(): Item[] {
    if (!this.c.play) return ITEMS;
    return this.c.demo.cart.map((l) => ({ ar: l.ar, en: l.en, size: l.note, base: l.unit, extras: [], parts: [], qty: l.qty }));
  }
  get total() {
    return this.shown().reduce((s, it) => s + this.lineTotal(it), 0);
  }
  /** VAT out of a price that includes it: total × 15 ÷ 115, to the halala. */
  get vat() {
    return vatIncluded(this.total);
  }
  /** An amount in halalas as the receipt writes it. */
  readonly money = money;
  readonly invoiceNo: string;
  readonly issued: string;

  constructor() {
    const d = new Date();
    const p = (n: number) => String(n).padStart(2, '0');
    const ymd = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`;
    this.invoiceNo = `${ymd}0002`;
    const off = -d.getTimezoneOffset();
    const tz = `${off >= 0 ? '+' : '-'}${p(Math.floor(Math.abs(off) / 60))}:${p(Math.abs(off) % 60)}`;
    this.issued = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())} ${tz}`;
  }

  unitTotal(it: Item) {
    return it.base + it.extras.reduce((s, x) => s + x.price, 0) + it.parts.reduce((s, x) => s + x.price, 0);
  }
  lineTotal(it: Item) {
    return this.unitTotal(it) * it.qty;
  }

  /** Both languages of a text setting, each falling back to its default. */
  both(path: string): Line {
    const v = this.c.v(path) as Partial<Line> | undefined;
    const d = this.c.prop(path)?.default as Partial<Line> | undefined;
    return { ar: (v?.ar || d?.ar || '').trim(), en: (v?.en || d?.en || '').trim() };
  }
  brand(): Line {
    return this.both('branding.brandName');
  }
  seller(k: 'name' | 'address'): Line | null {
    const v = this.c.v(`receipts.seller.${k}`) as Partial<Line> | undefined;
    const ar = (v?.ar ?? '').trim(),
      en = (v?.en ?? '').trim();
    return ar || en ? { ar, en } : null;
  }
  wantsTax() {
    return this.c.s('receipts.documentType', 'simplified-tax-invoice') === 'simplified-tax-invoice';
  }
  /** "Simplified tax invoice" only with the seller's name, address and VAT number; else an order receipt. */
  taxInvoice() {
    return this.wantsTax() && !!this.seller('name') && !!this.seller('address') && !!this.c.s('receipts.seller.vatNumber').trim();
  }
  narrow() {
    return this.c.s('hardware.printer.headDots', 'auto') === '384';
  }
  paperLabel() {
    const d = this.c.s('hardware.printer.headDots', 'auto');
    return d === '384' ? '58 mm · 384 dots' : d === '512' ? '80 mm · 512 dots' : 'auto · 512 dots';
  }
  logoKey() {
    return this.c.b('receipts.showLogo') ? 'branding.logoPrint' : 'receipts.showLogo';
  }
}
