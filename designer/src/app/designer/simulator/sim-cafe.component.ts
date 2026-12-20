import { NgTemplateOutlet } from '@angular/common';
import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { mediaIdOf, welcomePlays } from '../core/media';
import { SimCtx } from './sim-context';
import { DEMO_DRINKS, DEMO_SUGAR, DemoLine, FIXED_CAFE_CART, cartCount, cartTotal, demoItem, demoMenu } from './sim-demo';

/** The fixed screens' drinks: the kiosk's first six. */
const DRINKS = DEMO_DRINKS.slice(0, 6);
/** The fixed cart, and the numbers worked out from it (pick mode). */
const FIXED_CART = FIXED_CAFE_CART;
const FIXED_TOTAL = cartTotal(FIXED_CART);
const FIXED_COUNT = cartCount(FIXED_CART);
const CATEGORIES = [
  { ar: 'شاي بالحليب', en: 'Milk Tea' },
  { ar: 'شاي بالفواكه', en: 'Fruit Tea' },
  { ar: 'فرابيه', en: 'Frappé' },
  { ar: 'الشاي الأصلي', en: 'Brewed Tea' },
  { ar: 'ساخن', en: 'Hot' },
];
/** The sugar step as a café menu's modifiers give it. */
const SUGAR = [
  { ar: 'بدون', en: 'None', level: 0 },
  { ar: 'ربع', en: 'Quarter', level: 25 },
  { ar: 'متوسط', en: 'Half', level: 50 },
  { ar: 'ثلاثة أرباع', en: 'Three quarters', level: 75 },
  { ar: 'كامل', en: 'Full', level: 100 },
];

/**
 * The customer's screens on the café layout, drawn as the café kiosk draws
 * them (1080×1920 at 1em = 40 design px): a crimson field with
 * the brand in a serif, a cream stage of cup-shaped tiles beside a rail of
 * categories, and size, sugar, ice and extras chosen one step at a time. The
 * design's colours, fonts and words, and the same editing as the restaurant
 * screens: a click on a .kf-part opens its setting.
 */
@Component({
  selector: 'kf-sim-cafe',
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @switch (c.screen) {
      @case ('welcome') { <ng-container [ngTemplateOutlet]="welcome" /> }
      @case ('menu') { <ng-container [ngTemplateOutlet]="menu" /> }
      @case ('addOns') {
        <div class="kc-page">
          <div class="kc-sheet">
            <div class="kc-sheet-head">
              <span class="kc-round" (click)="c.act($event, 'customise:close')">✕</span>
              <span class="kc-step"><small [class.kf-part]="c.can('userScreens.customise.stepOf')" [class.kf-still]="!c.can('userScreens.customise.stepOf')" [class.kf-hl]="c.on('userScreens.customise.stepOf')" (click)="c.go($event, 'userScreens.customise.stepOf')">{{ stepOf(2, 4) }}</small>
                <b>{{ c.L('نسبة السكر', 'Sugar level') }}</b></span>
              <span class="kc-round" (click)="c.act($event, 'customise:close')">{{ c.en ? '←' : '→' }}</span>
            </div>
            <span class="kc-progress" [class.kf-part]="c.can('branding.colors.primary')" [class.kf-still]="!c.can('branding.colors.primary')" [class.kf-hl]="c.on('branding.colors.primary')" (click)="c.go($event, 'branding.colors.primary')"><i class="on"></i><i class="on"></i><i></i><i></i></span>
            <i class="kc-cup kc-cup-lg"><span>☕</span></i>
            <b class="kc-sheet-name">{{ c.L(sheetDrink().ar, sheetDrink().en) }}</b>
            <small class="kc-sheet-sum">{{ c.play ? c.L(sugarNow().ar, sugarNow().en) : c.L('كبير · كامل · ثلج كامل', 'Large · Full · Full ice') }}</small>
            <span class="kc-gauge" [class.kf-part]="c.can('branding.colors.accent')" [class.kf-still]="!c.can('branding.colors.accent')" [class.kf-hl]="c.on('branding.colors.accent', 'branding.advancedColors.accentSoft')" (click)="c.go($event, 'branding.colors.accent')">
              <small>{{ c.L('نسبة السكر', 'Sugar level') }}</small><b>{{ c.play ? c.L(sugarNow().ar, sugarNow().en) : c.L('كامل', 'Full') }}</b></span>
            <div class="kc-opts">
              @for (o of sugar; track o.en; let last = $last, i = $index) {
                <span class="kc-opt" [class.on]="sugarOn(i, last)" (click)="c.act($event, 'sugar:' + i)">@if (sugarOn(i, last)) { <em>✓</em> }<b>{{ c.L(o.ar, o.en) }}</b><i class="kc-level"><i [style.width.%]="o.level"></i></i></span>
              }
            </div>
            <span class="kc-go" [class.kf-part]="c.can('userScreens.customise.continue')" [class.kf-still]="!c.can('userScreens.customise.continue')" [class.kf-hl]="c.on('userScreens.customise.continue', 'branding.colors.primary', 'branding.colors.onPrimary', 'branding.advancedColors.primaryDeep')" (click)="c.go($event, 'userScreens.customise.continue', 'customise:done')">
              <b>{{ c.t('userScreens.customise.continue') }}</b><em class="kc-num"><span dir="ltr"><i class="kb-sar"></i>{{ c.price(sheetDrink().price) }}</span></em></span>
          </div>
        </div>
      }
      @case ('cart') {
        <ng-container [ngTemplateOutlet]="menu" />
        <div class="kx-scrim"></div>
        <div class="kc-cart">
          <div class="kc-cart-head">
            <b [class.kf-part]="c.can('userScreens.cart.title')" [class.kf-still]="!c.can('userScreens.cart.title')" [class.kf-hl]="c.on('userScreens.cart.title')" (click)="c.go($event, 'userScreens.cart.title')">{{ c.t('userScreens.cart.title') }} ({{ c.num(c.count(fixedCount)) }})</b>
            <span class="kc-round" (click)="c.act($event, 'menu')">✕</span>
          </div>
          @for (l of cartLines(); track $index; let i = $index) {
            <div class="kc-line">
              <i class="kc-cup kc-cup-sm"><span>☕</span></i>
              <span class="kc-line-text"><b>{{ c.L(l.ar, l.en) }}</b>
                @if (l.note) { <small>{{ c.L(l.note.ar, l.note.en) }}</small> }
                <span class="kc-qty"><i (click)="c.act($event, 'qty:' + i + ':-1')">−</i><b>{{ c.num(l.qty) }}</b><i (click)="c.act($event, 'qty:' + i + ':1')">+</i></span>
                <em><a (click)="c.act($event, 'edit:' + i)">⚙ {{ c.L('تعديل', 'Edit') }}</a><a class="kc-remove" (click)="c.act($event, 'remove:' + i)">🗑 {{ c.L('إزالة', 'Remove') }}</a></em></span>
              <b class="kc-price" [class.kf-part]="c.can('branding.colors.primary')" [class.kf-still]="!c.can('branding.colors.primary')" [class.kf-hl]="c.on('branding.colors.primary')" (click)="c.go($event, 'branding.colors.primary')"><span dir="ltr"><i class="kb-sar kc-sar"></i>{{ c.price(l.unit * l.qty) }}</span></b>
            </div>
          }
          <div class="kc-cart-foot">
            <div class="kc-cart-total"><span>{{ c.L('إجمالي الطلب', 'Order total') }}</span><b class="kc-price"><span dir="ltr"><i class="kb-sar kc-sar"></i>{{ c.price(c.total(fixedTotal)) }}</span></b></div>
            <small>{{ c.L('تُحتسب الضريبة والعروض عند الدفع.', 'Tax and offers are worked out at payment.') }}</small>
            @if (c.b('hardware.scanner.enabled')) {
              <span class="kc-coupon" [class.kf-part]="c.can('userScreens.cart.couponPrompt')" [class.kf-still]="!c.can('userScreens.cart.couponPrompt')" [class.kf-hl]="c.on('userScreens.cart.couponPrompt', 'hardware.scanner.enabled')" (click)="c.go($event, 'userScreens.cart.couponPrompt')">▦ {{ c.t('userScreens.cart.couponPrompt') }}</span>
            }
            <div class="kc-btns">
              <span class="kc-btn kc-btn-red" [class.kf-part]="c.can('userScreens.cart.checkout')" [class.kf-still]="!c.can('userScreens.cart.checkout')" [class.kf-hl]="c.on('userScreens.cart.checkout', 'branding.colors.primary', 'branding.colors.onPrimary')" (click)="c.go($event, 'userScreens.cart.checkout', 'checkout')">{{ c.t('userScreens.cart.checkout') }}</span>
              <span class="kc-btn kc-btn-cream" [class.kf-part]="c.can('userScreens.cart.backToMenu')" [class.kf-still]="!c.can('userScreens.cart.backToMenu')" [class.kf-hl]="c.on('userScreens.cart.backToMenu', 'branding.advancedColors.surface3')" (click)="c.go($event, 'userScreens.cart.backToMenu', 'menu')">{{ c.t('userScreens.cart.backToMenu') }}</span>
            </div>
          </div>
        </div>
      }
      @case ('payment') {
        <ng-container [ngTemplateOutlet]="pay" />
        @if (c.cardOn()) {
        <div class="kx-scrim kb-scrim-soft"></div>
        <div class="kc-modal" (click)="c.act($event, 'pay')">
          <span class="kc-nfc" [class.kf-part]="c.can('branding.colors.primary')" [class.kf-still]="!c.can('branding.colors.primary')" [class.kf-hl]="c.on('branding.colors.primary')" (click)="c.go($event, 'branding.colors.primary')"><i>)))</i></span>
          @if (c.state.processing) {
            <b>{{ c.L('جارٍ إتمام الدفع…', 'Completing the payment…') }}</b>
            <small>{{ c.L('لا تسحب البطاقة', 'Keep your card on the reader') }}</small>
          } @else {
            <b [class.kf-part]="c.can('userScreens.payment.paying')" [class.kf-still]="!c.can('userScreens.payment.paying')" [class.kf-hl]="c.on('userScreens.payment.paying')" (click)="c.go($event, 'userScreens.payment.paying')">{{ c.t('userScreens.payment.paying') }}</b>
            <small [class.kf-part]="c.can('userScreens.payment.presentCard')" [class.kf-still]="!c.can('userScreens.payment.presentCard')" [class.kf-hl]="c.on('userScreens.payment.presentCard')" (click)="c.go($event, 'userScreens.payment.presentCard')">{{ c.t('userScreens.payment.presentCard') }}</small>
          }
          <div class="kc-modal-row">
            <b class="kc-price"><span dir="ltr"><i class="kb-sar kc-sar"></i>{{ c.price(c.total(fixedTotal)) }}</span></b>
            <span class="kx-ring">{{ c.num(c.countdown(60)) }}</span>
          </div>
        </div>
        }
      }
      @case ('paymentFailed') {
        <ng-container [ngTemplateOutlet]="pay" />
        <div class="kx-scrim kb-scrim-soft"></div>
        <div class="kc-modal">
          @if (c.state.payment === 'timeout') {
            <span class="kc-fail kc-fail-warn">!</span>
            <b>{{ c.L('اطلب مساعدة الموظف', 'Please ask a staff member') }}</b>
            <small>{{ c.L('لم نتأكد من نتيجة الدفع. لا تدفع مرة أخرى.', 'We could not confirm the payment. Please do not pay again.') }}</small>
            <span class="kc-code" dir="ltr">{{ c.L('الرمز', 'Code') }}: K7-4821</span>
          } @else {
            <span class="kc-fail">✕</span>
            <b>{{ c.L('لم تتم عملية الدفع', 'Payment not completed') }}</b>
            <span class="kc-btn kc-btn-red kc-btn-block" [class.kf-part]="c.can('branding.colors.primary')" [class.kf-still]="!c.can('branding.colors.primary')" [class.kf-hl]="c.on('branding.colors.primary')" (click)="c.go($event, 'branding.colors.primary')">{{ c.L('حاول مرة أخرى', 'Try again') }}</span>
            <span class="kc-btn kc-btn-cream kc-btn-block">{{ c.L('الرجوع إلى طلبي', 'Back to my order') }}</span>
          }
        </div>
      }
      @case ('confirmation') {
        <div class="kc-field kc-done" [class.kf-part]="c.can('branding.colors.primary')" [class.kf-still]="!c.can('branding.colors.primary')" [class.kf-hl]="c.on('branding.colors.primary', 'branding.colors.secondary', 'branding.colors.highlightAccent')" (click)="c.go($event, 'branding.colors.primary')">
          <i class="kc-frame"></i>
          <span class="kc-check" [class.kf-part]="c.can('branding.colors.success')" [class.kf-still]="!c.can('branding.colors.success')" [class.kf-hl]="c.on('branding.colors.success')" (click)="c.go($event, 'branding.colors.success')"><i>✓</i></span>
          <h2 [class.kf-part]="c.can('userScreens.confirmation.title')" [class.kf-still]="!c.can('userScreens.confirmation.title')" [class.kf-hl]="c.on('userScreens.confirmation.title')" (click)="c.go($event, 'userScreens.confirmation.title')">{{ c.t('userScreens.confirmation.title') }}</h2>
          <small class="kc-other">{{ other('userScreens.confirmation.title') }}</small>
          <div class="kc-ticket">
            <small>{{ c.L('رقم الطلب', 'Order number') }}</small>
            <b class="kc-num" dir="ltr">A-247</b>
            <hr />
            <b class="kc-collect" [class.kf-part]="c.can('userScreens.confirmation.collectLine')" [class.kf-still]="!c.can('userScreens.confirmation.collectLine')" [class.kf-hl]="c.on('userScreens.confirmation.collectLine')" (click)="c.go($event, 'userScreens.confirmation.collectLine')">{{ c.t('userScreens.confirmation.collectLine') }}</b>
            <small>{{ other('userScreens.confirmation.collectLine') }}</small>
            <div class="kc-facts">
              <span><small>{{ c.L('الطريقة', 'Method') }}</small><b>{{ c.cardOn() ? c.L('بطاقة', 'Card') : c.L('عند الكاشير', 'At the cashier') }}</b></span>
              <span><small>{{ c.cardOn() ? c.L('المدفوع', 'Paid') : c.L('المستحق', 'Due') }}</small><b class="kc-num"><span dir="ltr"><i class="kb-sar"></i>{{ c.price(c.total(fixedTotal)) }}</span></b></span>
            </div>
          </div>
          <div class="kc-print" [class.kf-part]="c.can(printKey())" [class.kf-still]="!c.can(printKey())" [class.kf-hl]="c.on('hardware.printer.enabled', 'hardware.printer.autoPrint')" (click)="c.go($event, printKey(), 'print')">
            @switch (printStep()) {
              @case ('none') { <small>🧾 {{ c.L('لا توجد طابعة في هذا الكشك', 'This kiosk has no printer') }}</small> }
              @case ('ask') {
                <span class="kc-btn kc-btn-white kc-btn-block" [class.kf-part]="c.can('userScreens.confirmation.printButton')" [class.kf-still]="!c.can('userScreens.confirmation.printButton')" [class.kf-hl]="c.on('userScreens.confirmation.printButton')" (click)="c.go($event, 'userScreens.confirmation.printButton', 'print')">🧾 {{ c.t('userScreens.confirmation.printButton') }}</span>
                <small [class.kf-part]="c.can('userScreens.confirmation.printHint')" [class.kf-still]="!c.can('userScreens.confirmation.printHint')" [class.kf-hl]="c.on('userScreens.confirmation.printHint')" (click)="c.go($event, 'userScreens.confirmation.printHint')">{{ c.t('userScreens.confirmation.printHint') }}</small>
              }
              @case ('failed') {
                <b>⚠ {{ c.state.paperOut ? c.L('نفد ورق الطابعة', 'The printer is out of paper') : c.L('تعذّرت الطباعة', 'The receipt could not be printed') }}</b>
                <span class="kc-btns"><span class="kc-btn kc-btn-white">{{ c.L('حاول مرة أخرى', 'Try again') }}</span><span class="kc-btn kc-btn-ghost">{{ c.L('إنهاء', 'Finish') }}</span></span>
              }
              @default { <small>✓ {{ c.L('طُبعت الفاتورة', 'Receipt printed') }}</small> }
            }
          </div>
          @if (c.t('branding.tagline'); as tag) {
            <em class="kc-tagline kc-tagline-foot" [class.kf-part]="c.can('branding.tagline')" [class.kf-still]="!c.can('branding.tagline')" [class.kf-hl]="c.on('branding.tagline')" (click)="c.go($event, 'branding.tagline')">{{ word('branding.tagline', 'en') || tag }}</em>
          }
          <small class="kc-back" [class.kf-part]="c.can('kioskBehavior.confirmationReturnSeconds')" [class.kf-still]="!c.can('kioskBehavior.confirmationReturnSeconds')" [class.kf-hl]="c.on('kioskBehavior.confirmationReturnSeconds', 'kioskBehavior.confirmationLingerSeconds')" (click)="c.go($event, 'kioskBehavior.confirmationReturnSeconds', 'home')">
            {{ c.L('العودة للبداية خلال', 'Back to the start in') }} {{ c.num(c.countdown(c.seconds('kioskBehavior.confirmationReturnSeconds', 10))) }} {{ c.L('ثانية', 's') }}</small>
        </div>
      }
      @case ('idle') {
        <ng-container [ngTemplateOutlet]="menu" />
        <div class="kx-scrim"></div>
        <div class="kc-modal">
          <b class="kc-modal-title" [class.kf-part]="c.can('userScreens.idle.title')" [class.kf-still]="!c.can('userScreens.idle.title')" [class.kf-hl]="c.on('userScreens.idle.title')" (click)="c.go($event, 'userScreens.idle.title')">{{ c.t('userScreens.idle.title') }}</b>
          <small [class.kf-part]="c.can('kioskBehavior.idleWarningSeconds')" [class.kf-still]="!c.can('kioskBehavior.idleWarningSeconds')" [class.kf-hl]="c.on('kioskBehavior.idleWarningSeconds')" (click)="c.go($event, 'kioskBehavior.idleWarningSeconds')">
            {{ c.L('سيتم مسح طلبك خلال', 'Your order will be cleared in') }} {{ c.num(c.countdown(c.seconds('kioskBehavior.idleWarningSeconds', 10))) }} {{ c.L('ثانية.', 'seconds.') }}</small>
          <div class="kc-btns">
            <span class="kc-btn kc-btn-red" [class.kf-part]="c.can('userScreens.idle.continueButton')" [class.kf-still]="!c.can('userScreens.idle.continueButton')" [class.kf-hl]="c.on('userScreens.idle.continueButton')" (click)="c.go($event, 'userScreens.idle.continueButton')">{{ c.t('userScreens.idle.continueButton') }}</span>
            <span class="kc-btn kc-btn-cream" [class.kf-part]="c.can('userScreens.menu.startOver')" [class.kf-still]="!c.can('userScreens.menu.startOver')" [class.kf-hl]="c.on('userScreens.menu.startOver')" (click)="c.go($event, 'userScreens.menu.startOver')">{{ c.t('userScreens.menu.startOver') }}</span>
          </div>
          <small class="kc-faint" [class.kf-part]="c.can('kioskBehavior.idleSeconds')" [class.kf-still]="!c.can('kioskBehavior.idleSeconds')" [class.kf-hl]="c.on('kioskBehavior.idleSeconds')" (click)="c.go($event, 'kioskBehavior.idleSeconds')">
            {{ c.L('يظهر بعد', 'Shown after') }} {{ c.num(c.seconds('kioskBehavior.idleSeconds', 30)) }} {{ c.L('ثانية بلا لمس', 's without a touch') }}</small>
        </div>
      }
    }

    <!-- Welcome / order type -->
    <ng-template #welcome>
      <div class="kc-field kc-wel" [class.kf-part]="c.can('branding.colors.primary')" [class.kf-still]="!c.can('branding.colors.primary')" [class.kf-hl]="c.on('branding.colors.primary', 'branding.colors.highlightAccent', 'branding.colors.secondary')" (click)="c.go($event, 'branding.colors.primary')">
        <i class="kc-frame"></i>
        @if (c.b('supervisorScreens.staffButton')) {
          <span class="kc-round kc-staff" [class.kf-part]="c.can('supervisorScreens.staffButton')" [class.kf-still]="!c.can('supervisorScreens.staffButton')" [class.kf-hl]="c.on('supervisorScreens.staffButton')" (click)="c.go($event, 'supervisorScreens.staffButton')">{{ c.en ? '→' : '←' }}</span>
        }
        <span class="kc-brand" [class.kf-part]="c.can('branding.logo')" [class.kf-still]="!c.can('branding.logo')" [class.kf-hl]="c.on('branding.logo', 'branding.brandName', 'supervisorScreens.diagnosticsGesture')" (click)="c.go($event, 'branding.logo')">
          @if (logo(); as u) { <img [src]="u" alt="" /> } @else { <b>{{ c.brandName() }}</b> }</span>
        @if (c.t('branding.tagline'); as tag) {
          <span class="kc-tagline-row" [class.kf-part]="c.can('branding.tagline')" [class.kf-still]="!c.can('branding.tagline')" [class.kf-hl]="c.on('branding.tagline')" (click)="c.go($event, 'branding.tagline')">
            <em class="kc-tagline">{{ word('branding.tagline', 'en') || tag }}</em><small>{{ word('branding.tagline', 'ar') }}</small></span>
        }
        <div class="kc-media" [class.kf-part]="c.can(mediaKey())" [class.kf-still]="!c.can(mediaKey())" [class.kf-hl]="c.on('userScreens.welcome.mediaMode', 'userScreens.welcome.media', 'userScreens.welcome.mediaEn', 'userScreens.welcome.slideSeconds')" (click)="c.go($event, mediaKey())">
          @switch (mediaMode()) {
            @case ('posters') {
              <span class="kc-poster"><i class="kc-cup"><span>☕</span></i><b>{{ c.L(drinks[slide() % 2].ar, drinks[slide() % 2].en) }}</b><em class="kc-num"><span dir="ltr"><i class="kb-sar"></i>{{ c.price(drinks[slide() % 2].price) }}</span></em></span>
            }
            @case ('none') {}
            @default {
              @if (currentMedia(); as id) {
                @if (c.media.kind(id) === 'video') {
                  <video class="kx-media" [src]="c.media.url(id)" autoplay muted [muted]="true" loop playsinline></video>
                } @else {
                  <img class="kx-media" [src]="c.media.url(id)" alt="" (error)="c.media.notImage(id)" />
                }
              }
            }
          }
        </div>
        <div class="kc-types">
          <span class="kc-type" [class.kf-part]="c.can('userScreens.welcome.dineInLine')" [class.kf-still]="!c.can('userScreens.welcome.dineInLine')" [class.kf-hl]="c.on('userScreens.welcome.dineInLine', 'branding.colors.surface')" (click)="c.go($event, 'userScreens.welcome.dineInLine', 'start')">
            <i class="kc-type-ic">🏪</i><b>{{ c.L('تناول هنا', 'Dine In') }}</b><small>{{ c.L('Dine In', 'تناول هنا') }}</small></span>
          <span class="kc-type" [class.kf-part]="c.can('userScreens.welcome.pickUpLine')" [class.kf-still]="!c.can('userScreens.welcome.pickUpLine')" [class.kf-hl]="c.on('userScreens.welcome.pickUpLine', 'branding.colors.surface')" (click)="c.go($event, 'userScreens.welcome.pickUpLine', 'start')">
            <i class="kc-type-ic">🛍</i><b>{{ c.L('سفري', 'Take Away') }}</b><small>{{ c.L('Take Away', 'سفري') }}</small></span>
        </div>
        <span class="kc-begin" [class.kf-part]="c.can('userScreens.welcome.title')" [class.kf-still]="!c.can('userScreens.welcome.title')" [class.kf-hl]="c.on('userScreens.welcome.title')" (click)="c.go($event, 'userScreens.welcome.title')">
          <b>{{ c.t('userScreens.welcome.title') }}</b><small>{{ other('userScreens.welcome.title') }}</small></span>
        @if (c.b('userScreens.welcome.showLanguageSwitch') && c.languages().length > 1) {
          <span class="kc-lang" [class.kf-part]="c.can('userScreens.welcome.showLanguageSwitch')" [class.kf-still]="!c.can('userScreens.welcome.showLanguageSwitch')" [class.kf-hl]="c.on('userScreens.welcome.showLanguageSwitch', 'localization.languages', 'localization.defaultLanguage', 'kioskBehavior.languageResetSeconds')"
            (click)="c.go($event, 'userScreens.welcome.showLanguageSwitch')">
            <i [class.on]="c.en">English</i><i [class.on]="!c.en">العربية</i></span>
        }
        <span class="kc-sensors">
          @if (c.b('hardware.presenceSensor.enabled')) { <i [class.kf-part]="c.can('hardware.presenceSensor.enabled')" [class.kf-still]="!c.can('hardware.presenceSensor.enabled')" [class.kf-hl]="c.on('hardware.presenceSensor.enabled')" (click)="c.go($event, 'hardware.presenceSensor.enabled')" [title]="c.L('حساس الحضور', 'Presence sensor')">👋</i> }
          @if (c.b('hardware.camera.enabled')) { <i [class.kf-part]="c.can('hardware.camera.enabled')" [class.kf-still]="!c.can('hardware.camera.enabled')" [class.kf-hl]="c.on('hardware.camera.enabled')" (click)="c.go($event, 'hardware.camera.enabled')" [title]="c.L('كاميرا الجمهور', 'Audience camera')">📷</i> }
        </span>
      </div>
    </ng-template>

    <!-- Menu -->
    <ng-template #menu>
      <div class="kc-field kc-menu" [class.kf-part]="c.can('branding.colors.primary')" [class.kf-still]="!c.can('branding.colors.primary')" [class.kf-hl]="c.on('branding.colors.primary', 'branding.colors.highlightAccent', 'branding.colors.secondary')" (click)="c.go($event, 'branding.colors.primary')">
        <div class="kc-head">
          <span class="kc-head-tools">
            <i class="on">{{ c.en ? 'English' : 'العربية' }}</i><i>{{ c.en ? 'ع' : 'EN' }}</i>
            <i [class.kf-part]="c.can('kioskBehavior.tapSound')" [class.kf-still]="!c.can('kioskBehavior.tapSound')" [class.kf-hl]="c.on('kioskBehavior.tapSound')" (click)="c.go($event, 'kioskBehavior.tapSound')">{{ c.b('kioskBehavior.tapSound') ? '🔊' : '🔇' }}</i></span>
          <span class="kc-head-brand" [class.kf-part]="c.can('branding.logo')" [class.kf-still]="!c.can('branding.logo')" [class.kf-hl]="c.on('branding.logo', 'branding.brandName')" (click)="c.go($event, 'branding.logo')">
            @if (logo(); as u) { <img [src]="u" alt="" /> } @else { <b>{{ c.brandName() }}</b> }
            <small [class.kf-part]="c.can('userScreens.menu.sloganPrimary')" [class.kf-still]="!c.can('userScreens.menu.sloganPrimary')" [class.kf-hl]="c.on('userScreens.menu.sloganPrimary')" (click)="c.go($event, 'userScreens.menu.sloganPrimary')">{{ c.t('userScreens.menu.sloganPrimary') }}</small></span>
          <span class="kc-over" [class.kf-part]="c.can('userScreens.menu.startOver')" [class.kf-still]="!c.can('userScreens.menu.startOver')" [class.kf-hl]="c.on('userScreens.menu.startOver')" (click)="c.go($event, 'userScreens.menu.startOver', 'home')">↻ {{ c.t('userScreens.menu.startOver') }}</span>
        </div>
        <div class="kc-rail" [class.kf-part]="c.can('branding.colors.surface')" [class.kf-still]="!c.can('branding.colors.surface')" [class.kf-hl]="c.on('branding.colors.surface')" (click)="c.go($event, 'branding.colors.surface')">
          @for (k of categories; track k.en; let first = $first) { <span class="kc-cat" [class.on]="c.play ? $index === c.demo.category : first" (click)="c.act($event, 'cat:' + $index)">{{ c.L(k.ar, k.en) }}</span> }
          @if (c.b('hardware.scanner.enabled')) {
            <span class="kc-cat" [class.kf-part]="c.can('hardware.scanner.enabled')" [class.kf-still]="!c.can('hardware.scanner.enabled')" [class.kf-hl]="c.on('hardware.scanner.enabled')" (click)="c.go($event, 'hardware.scanner.enabled')">▦ {{ c.L('امسح', 'Scan') }}</span>
          }
        </div>
        <div class="kc-stage" [class.kf-part]="c.can('branding.advancedColors.menuGround')" [class.kf-still]="!c.can('branding.advancedColors.menuGround')" [class.kf-hl]="c.on('branding.colors.background', 'branding.advancedColors.menuGround')" (click)="c.go($event, 'branding.advancedColors.menuGround')">
          <div class="kc-stage-head">
            <span><b>{{ c.L(categories[cat()].ar, categories[cat()].en) }}</b><small>{{ c.L(categories[cat()].en, categories[cat()].ar) }}</small></span>
            <em class="kc-chip">{{ c.num(grid().length) }} {{ c.L('مشروبات', 'drinks') }}</em>
          </div>
          <div class="kc-grid">
            @for (d of grid(); track d.en; let i = $index) {
              <div class="kc-tile" [class.kf-part]="c.can('branding.advancedColors.edge')" [class.kf-still]="!c.can('branding.advancedColors.edge')" [class.on]="!c.play && i === 1" [class.kf-hl]="c.on('branding.advancedColors.edge', 'branding.colors.border')" (click)="c.go($event, 'branding.advancedColors.edge', 'drink:' + d.id)">
                @if (c.play ? c.inCart(d.id) : i === 1) { <em class="kc-badge" [class.kf-part]="c.can('branding.colors.primary')" [class.kf-still]="!c.can('branding.colors.primary')" [class.kf-hl]="c.on('branding.colors.primary')" (click)="c.go($event, 'branding.colors.primary')">{{ c.num(c.play ? c.inCart(d.id) : 1) }}</em> }
                <i class="kc-cup"><span>☕</span></i>
                <b [class.kf-part]="c.can('branding.colors.text')" [class.kf-still]="!c.can('branding.colors.text')" [class.kf-hl]="c.on('branding.colors.text')" (click)="c.go($event, 'branding.colors.text')">{{ c.L(d.ar, d.en) }}</b>
                <small [class.kf-part]="c.can('branding.colors.textMuted')" [class.kf-still]="!c.can('branding.colors.textMuted')" [class.kf-hl]="c.on('branding.colors.textMuted')" (click)="c.go($event, 'branding.colors.textMuted')">{{ c.L(d.en, d.ar) }}</small>
                @if (c.b('userScreens.menu.showCalories')) {
                  <small class="kc-kcal" [class.kf-part]="c.can('userScreens.menu.showCalories')" [class.kf-still]="!c.can('userScreens.menu.showCalories')" [class.kf-hl]="c.on('userScreens.menu.showCalories')" (click)="c.go($event, 'userScreens.menu.showCalories')" dir="ltr">{{ c.num(c.play ? d.kcal : 180 + i * 40) }} kcal</small>
                }
                <span class="kc-price" [class.kf-part]="c.can('branding.colors.primary')" [class.kf-still]="!c.can('branding.colors.primary')" [class.kf-hl]="c.on('branding.colors.primary')" (click)="c.go($event, 'branding.colors.primary')"><span dir="ltr"><i class="kb-sar kc-sar"></i>{{ c.price(d.price) }}</span></span>
              </div>
            }
          </div>
        </div>
        <div class="kc-cartbar" [class.kf-part]="c.can('branding.colors.secondary')" [class.kf-still]="!c.can('branding.colors.secondary')" [class.kf-hl]="c.on('branding.colors.secondary', 'branding.advancedColors.primaryDeep')" (click)="c.go($event, 'branding.colors.secondary')">
          <span class="kc-review" [class.kf-part]="c.can('userScreens.menu.reviewOrder')" [class.kf-still]="!c.can('userScreens.menu.reviewOrder')" [class.kf-hl]="c.on('userScreens.menu.reviewOrder')" (click)="c.go($event, 'userScreens.menu.reviewOrder', 'cart')">
            <b>{{ c.t('userScreens.menu.reviewOrder') }}</b><i>{{ c.en ? '›' : '‹' }}</i></span>
          <span class="kc-cartbar-sum"><small [class.kf-part]="c.can('userScreens.menu.inCart')" [class.kf-still]="!c.can('userScreens.menu.inCart')" [class.kf-hl]="c.on('userScreens.menu.inCart')" (click)="c.go($event, 'userScreens.menu.inCart')">{{ c.t('userScreens.menu.inCart') }}</small><b class="kc-num"><span dir="ltr"><i class="kb-sar kc-sar"></i>{{ c.price(c.total(fixedTotal)) }}</span></b></span>
          <span class="kc-bag">🛍<em>{{ c.num(c.count(fixedCount)) }}</em></span>
        </div>
      </div>
    </ng-template>

    <!-- Payment page, under its pop-ups -->
    <ng-template #pay>
      <div class="kc-pay">
        <div class="kc-pay-head" [class.kf-part]="c.can('branding.colors.primary')" [class.kf-still]="!c.can('branding.colors.primary')" [class.kf-hl]="c.on('branding.colors.primary', 'branding.colors.highlightAccent')" (click)="c.go($event, 'branding.colors.primary')">
          <span class="kc-round">{{ c.en ? '‹' : '›' }}</span>
          <b [class.kf-part]="c.can('userScreens.payment.title')" [class.kf-still]="!c.can('userScreens.payment.title')" [class.kf-hl]="c.on('userScreens.payment.title')" (click)="c.go($event, 'userScreens.payment.title')">{{ c.t('userScreens.payment.title') }}</b>
          <small>{{ other('userScreens.payment.title') }}</small>
        </div>
        <div class="kc-pay-body" [class.kf-part]="c.can('branding.colors.background')" [class.kf-still]="!c.can('branding.colors.background')" [class.kf-hl]="c.on('branding.colors.background', 'branding.colors.surface')" (click)="c.go($event, 'branding.colors.background')">
          <small>{{ c.L('المبلغ المستحق', 'Amount due') }}</small>
          <b class="kc-amount kc-num"><span dir="ltr"><i class="kb-sar kc-sar"></i>{{ c.price(c.total(fixedTotal)) }}</span></b>
          <span class="kc-chip kc-chip-wide">{{ c.num(c.count(fixedCount)) }} {{ c.L('مشروبات · شامل الضريبة', 'drinks · VAT included') }}</span>
          <b class="kc-pay-label">{{ c.L('اختر طريقة الدفع', 'Choose how to pay') }}</b>
          @if (c.cardOn()) {
          <div class="kc-method">
            <i>💳</i><span><b>{{ c.L('البطاقة', 'Card') }}</b><small>{{ c.cardHint() }}</small></span><em>✓</em>
          </div>
          <span class="kc-safe">🛡 {{ c.L('دفع آمن عبر الجهاز · لا يتم حفظ بيانات البطاقة', 'Secure payment on the terminal · card details are never kept') }}</span>
          } @else {
          <div class="kc-method">
            <i>🧾</i><span><b>{{ c.L('ادفع عند الكاشير', 'Pay at the cashier') }}</b><small>{{ c.L('خذ رقم طلبك وادفع عند الكاشير', 'Take your order number and pay at the cashier') }}</small></span><em>✓</em>
          </div>
          }
          <span class="kc-go kc-go-pay" (click)="c.cardOn() || c.act($event, 'pay')"><b>{{ c.cardOn() ? c.L('ادفع الآن', 'Pay now') : c.L('ادفع عند الكاشير', 'Pay at the cashier') }}</b><em class="kc-num">· <span dir="ltr"><i class="kb-sar"></i>{{ c.price(c.total(fixedTotal)) }}</span></em></span>
          <p [class.kf-part]="c.can('userScreens.payment.instruction')" [class.kf-still]="!c.can('userScreens.payment.instruction')" [class.kf-hl]="c.on('userScreens.payment.instruction')" (click)="c.go($event, 'userScreens.payment.instruction')">{{ c.t('userScreens.payment.instruction') }}</p>
        </div>
      </div>
    </ng-template>
  `,
})
export class KfSimCafeComponent {
  @Input({ required: true }) c!: SimCtx;
  readonly drinks = DRINKS;
  readonly categories = CATEGORIES;
  readonly sugar = SUGAR;

  readonly fixedTotal = FIXED_TOTAL;
  readonly fixedCount = FIXED_COUNT;

  // ── Play mode reads the demo; pick mode shows the fixed screens ──
  cat() {
    return this.c.play ? this.c.demo.category : 0;
  }
  grid() {
    return this.c.play ? demoMenu('cafe', this.c.demo.category) : this.drinks;
  }
  cartLines(): DemoLine[] {
    return this.c.play ? this.c.demo.cart : FIXED_CART;
  }
  /** The drink on the sugar step. */
  sheetDrink() {
    return (this.c.play ? demoItem('cafe', this.c.demo.drink) : null) ?? this.drinks[0];
  }
  sugarNow() {
    return DEMO_SUGAR[this.c.demo.sugar];
  }
  /** The ticked sugar option: the chosen one in play, the last (full) on the fixed screen. */
  sugarOn(i: number, last: boolean) {
    return this.c.play ? i === this.c.demo.sugar : last;
  }

  /** "Step {n} of {total}" with its numbers. */
  stepOf(n: number, total: number) {
    return this.c.t('userScreens.customise.stepOf').replace('{n}', this.c.num(n)).replace('{total}', this.c.num(total));
  }

  /** A text in one language: the café prints its tagline in English (a Latin serif) over the Arabic. */
  word(path: string, lang: 'ar' | 'en'): string {
    const v = this.c.v(path) as { ar?: string; en?: string } | null;
    return v && typeof v === 'object' ? (v[lang] ?? '').trim() : '';
  }

  /** A text in the other language, as the café screens print it smaller under the first. */
  other(path: string): string {
    const v = this.c.v(path) as { ar?: string; en?: string } | null;
    if (!v || typeof v !== 'object') return '';
    return ((this.c.en ? v.ar : v.en) ?? '').trim();
  }

  mediaMode() {
    return this.c.s('userScreens.welcome.mediaMode', 'none');
  }
  mediaKey() {
    return ['images', 'video', 'mixed'].includes(this.mediaMode()) ? 'userScreens.welcome.media' : 'userScreens.welcome.mediaMode';
  }
  private mediaIds(): string[] {
    const en = this.c.en ? this.c.v('userScreens.welcome.mediaEn') : null;
    const v = Array.isArray(en) && en.length ? en : this.c.v('userScreens.welcome.media');
    const ids = Array.isArray(v) ? v.map((x) => mediaIdOf(x)).filter((x): x is string => !!x) : [];
    // Only what the kiosk itself would play in this mode.
    return welcomePlays(this.mediaMode(), ids, (id) => this.c.media.kind(id));
  }
  slide() {
    return Math.floor(this.c.tick / this.c.seconds('userScreens.welcome.slideSeconds', 6));
  }
  currentMedia(): string | null {
    const ids = this.mediaIds();
    return ids.length ? ids[this.slide() % ids.length] : null;
  }
  logo(): string | null {
    return this.c.logoUrl();
  }

  printStep(): 'none' | 'ask' | 'failed' | 'printed' {
    if (!this.c.b('hardware.printer.enabled')) return 'none';
    if (this.c.state.paperOut || this.c.state.printerError) return 'failed';
    if (this.c.s('hardware.printer.autoPrint', 'always') === 'onRequest') return 'ask';
    return 'printed';
  }
  printKey() {
    return this.printStep() === 'ask' ? 'hardware.printer.autoPrint' : 'hardware.printer.enabled';
  }
}
