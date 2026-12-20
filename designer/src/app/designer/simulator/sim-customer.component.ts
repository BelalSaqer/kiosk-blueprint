import { NgTemplateOutlet } from '@angular/common';
import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { mediaIdOf, welcomePlays } from '../core/media';
import { SimCtx } from './sim-context';
import { DEMO_PRODUCTS, DemoLine, FIXED_RESTAURANT_CART, cartCount, cartTotal, demoMenu } from './sim-demo';

/** The fixed screens' items: the kiosk's first six. */
const PRODUCTS = DEMO_PRODUCTS.slice(0, 6);
/** The fixed cart, and the numbers worked out from it (pick mode). */
const FIXED_CART = FIXED_RESTAURANT_CART;
const FIXED_TOTAL = cartTotal(FIXED_CART);
const FIXED_COUNT = cartCount(FIXED_CART);
const CATEGORIES = [
  { ar: 'برجر', en: 'Burgers', art: '🍔' },
  { ar: 'أطباق جانبية', en: 'Sides', art: '🍟' },
  { ar: 'المشروبات', en: 'Drinks', art: '🥤' },
  { ar: 'الحلى', en: 'Desserts', art: '🍦' },
];

/**
 * The customer's screens, drawn as the kiosk draws them (the restaurant
 * layout: 1080×1920 at 1em = 40 design px), in the
 * design's colours, fonts and words. Every part a setting changes is a
 * .kf-part: outlined when its setting is edited, and a click on it opens
 * that setting in the editor.
 */
@Component({
  selector: 'kf-sim-customer',
  imports: [NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @switch (c.screen) {
      @case ('welcome') { <ng-container [ngTemplateOutlet]="welcome" /> }
      @case ('menu') { <ng-container [ngTemplateOutlet]="menu" /> }
      @case ('addOns') {
        <ng-container [ngTemplateOutlet]="menu" />
        <div class="kx-scrim"></div>
        <div class="kb-upsell">
          <i class="kb-handle"></i>
          <span class="kx-ring kb-upsell-ring" [class.kf-part]="c.can('userScreens.menu.addOnsSeconds')" [class.kf-still]="!c.can('userScreens.menu.addOnsSeconds')" [class.kf-hl]="c.on('userScreens.menu.addOnsSeconds')" (click)="c.go($event, 'userScreens.menu.addOnsSeconds')">
            {{ c.num(c.countdown(c.seconds('userScreens.menu.addOnsSeconds', 15))) }}</span>
          <i class="kb-flame">🔥</i>
          <h3 [class.kf-part]="c.can('userScreens.addOns.title')" [class.kf-still]="!c.can('userScreens.addOns.title')" [class.kf-hl]="c.on('userScreens.addOns.title')" (click)="c.go($event, 'userScreens.addOns.title')">{{ c.t('userScreens.addOns.title') }}</h3>
          <div class="kb-upsell-row">
            @for (p of products.slice(4, 6); track p.en) {
              <div class="kb-tile" [class.kb-tile-on]="c.play && c.demo.picked.includes(p.id)" (click)="c.act($event, 'pick:' + p.id)"><i class="kb-tile-img"><span>{{ p.art }}</span></i><b>{{ c.L(p.ar, p.en) }}</b>
                <div class="kb-tile-foot"><span class="kb-price"><span dir="ltr"><i class="kb-sar"></i>{{ c.price(p.price, '+') }}</span></span><span class="kb-plus">+</span></div></div>
            }
            <div class="kb-tile" [class.kb-tile-on]="c.play && c.demo.picked.includes('sundae')" (click)="c.act($event, 'pick:sundae')"><i class="kb-tile-img"><span>🍦</span></i><b>{{ c.L('صنداي', 'Sundae') }}</b>
              <div class="kb-tile-foot"><span class="kb-price"><span dir="ltr"><i class="kb-sar"></i>{{ c.price(600, '+') }}</span></span><span class="kb-plus">+</span></div></div>
          </div>
          <div class="kb-btns">
            <span class="kb-btn kb-btn-red" [class.kf-part]="c.can('userScreens.addOns.addButton')" [class.kf-still]="!c.can('userScreens.addOns.addButton')" [class.kf-hl]="c.on('userScreens.addOns.addButton', 'branding.colors.primary')" (click)="c.go($event, 'userScreens.addOns.addButton', 'addons:add')">
              {{ c.t('userScreens.addOns.addButton') }}</span>
            <span class="kb-btn kb-btn-line" [class.kf-part]="c.can('userScreens.addOns.skipButton')" [class.kf-still]="!c.can('userScreens.addOns.skipButton')" [class.kf-hl]="c.on('userScreens.addOns.skipButton')" (click)="c.go($event, 'userScreens.addOns.skipButton', 'addons:skip')">
              {{ c.t('userScreens.addOns.skipButton') }}</span>
          </div>
        </div>
      }
      @case ('cart') {
        <ng-container [ngTemplateOutlet]="menu" />
        <div class="kx-scrim"></div>
        <div class="kb-cart">
          <span class="kb-cart-handle">⌄</span>
          <h3 [class.kf-part]="c.can('userScreens.cart.title')" [class.kf-still]="!c.can('userScreens.cart.title')" [class.kf-hl]="c.on('userScreens.cart.title')" (click)="c.go($event, 'userScreens.cart.title')">{{ c.t('userScreens.cart.title') }}</h3>
          <small class="kb-count">{{ c.num(c.count(fixedCount)) }} {{ c.L('أصناف', 'items') }}</small>
          @for (l of cartLines(); track $index; let i = $index) {
            <div class="kb-line">
              <i class="kb-line-img"><span>{{ l.art }}</span></i>
              <span class="kb-line-text"><b>{{ c.L(l.ar, l.en) }}</b>@if (l.note) {<small>{{ c.L(l.note.ar, l.note.en) }}</small>}
                <em><a (click)="c.act($event, 'edit:' + i)">⚙ {{ c.L('تعديل', 'Edit') }}</a><a (click)="c.act($event, 'remove:' + i)">🗑 {{ c.L('إزالة', 'Remove') }}</a></em></span>
              <span class="kb-qty"><i (click)="c.act($event, 'qty:' + i + ':-1')">−</i><b>{{ c.num(l.qty) }}</b><i class="on" (click)="c.act($event, 'qty:' + i + ':1')">+</i></span>
              <b class="kb-price kb-line-price" [class.kf-part]="c.can('branding.colors.primary')" [class.kf-still]="!c.can('branding.colors.primary')" [class.kf-hl]="c.on('branding.colors.primary')" (click)="c.go($event, 'branding.colors.primary')"><span dir="ltr"><i class="kb-sar"></i>{{ c.price(l.unit * l.qty) }}</span></b>
            </div>
          }
          <div class="kb-cart-total" [class.kf-part]="c.can('branding.colors.text')" [class.kf-still]="!c.can('branding.colors.text')" [class.kf-hl]="c.on('branding.colors.text')" (click)="c.go($event, 'branding.colors.text')">
            <span><b>{{ c.L('الإجمالي', 'Total') }}</b><small>{{ c.L('شامل الضريبة', 'VAT included') }}</small></span>
            <b class="kb-big"><span dir="ltr"><i class="kb-sar"></i>{{ c.price(c.total(fixedTotal)) }}</span></b>
          </div>
          <div class="kb-cart-pay">
            @if (c.b('hardware.scanner.enabled')) {
              <span class="kb-coupon" [class.kf-part]="c.can('userScreens.cart.couponPrompt')" [class.kf-still]="!c.can('userScreens.cart.couponPrompt')" [class.kf-hl]="c.on('userScreens.cart.couponPrompt', 'hardware.scanner.enabled')" (click)="c.go($event, 'userScreens.cart.couponPrompt')">▦ {{ c.t('userScreens.cart.couponPrompt') }}</span>
            }
          </div>
          <span class="kb-checkout" [class.kf-part]="c.can('userScreens.cart.checkout')" [class.kf-still]="!c.can('userScreens.cart.checkout')" [class.kf-hl]="c.on('userScreens.cart.checkout', 'branding.colors.primary', 'branding.colors.onPrimary')" (click)="c.go($event, 'userScreens.cart.checkout', 'checkout')">
            <i>)))</i><b>{{ c.t('userScreens.cart.checkout') }}</b><em><span dir="ltr"><i class="kb-sar"></i>{{ c.price(c.total(fixedTotal)) }}</span></em></span>
          <span class="kb-back" [class.kf-part]="c.can('userScreens.cart.backToMenu')" [class.kf-still]="!c.can('userScreens.cart.backToMenu')" [class.kf-hl]="c.on('userScreens.cart.backToMenu')" (click)="c.go($event, 'userScreens.cart.backToMenu', 'menu')">{{ c.en ? '←' : '→' }} {{ c.t('userScreens.cart.backToMenu') }}</span>
        </div>
      }
      @case ('payment') {
        <ng-container [ngTemplateOutlet]="pay" />
        @if (c.cardOn()) {
        <div class="kx-scrim kb-scrim-soft"></div>
        <div class="kb-modal" (click)="c.act($event, 'pay')">
          <span class="kb-nfc" [class.kf-part]="c.can('branding.colors.primary')" [class.kf-still]="!c.can('branding.colors.primary')" [class.kf-hl]="c.on('branding.colors.primary')" (click)="c.go($event, 'branding.colors.primary')"><i>)))</i></span>
          @if (c.state.processing) {
            <b>{{ c.L('جارٍ إتمام الدفع…', 'Completing the payment…') }}</b>
            <small>{{ c.L('لا تسحب البطاقة', 'Keep your card on the reader') }}</small>
          } @else {
            <b [class.kf-part]="c.can('userScreens.payment.paying')" [class.kf-still]="!c.can('userScreens.payment.paying')" [class.kf-hl]="c.on('userScreens.payment.paying')" (click)="c.go($event, 'userScreens.payment.paying')">{{ c.t('userScreens.payment.paying') }}</b>
            <small [class.kf-part]="c.can('userScreens.payment.presentCard')" [class.kf-still]="!c.can('userScreens.payment.presentCard')" [class.kf-hl]="c.on('userScreens.payment.presentCard')" (click)="c.go($event, 'userScreens.payment.presentCard')">{{ c.t('userScreens.payment.presentCard') }}</small>
          }
          <div class="kb-modal-row">
            <b class="kb-price"><span dir="ltr"><i class="kb-sar"></i>{{ c.price(c.total(fixedTotal)) }}</span></b>
            <span class="kx-ring">{{ c.num(c.countdown(60)) }}</span>
          </div>
        </div>
        }
      }
      @case ('paymentFailed') {
        <ng-container [ngTemplateOutlet]="pay" />
        <div class="kx-scrim kb-scrim-soft"></div>
        <div class="kb-modal">
          @if (c.state.payment === 'timeout') {
            <span class="kb-fail-ic kb-fail-warn"><i>!</i></span>
            <b>{{ c.L('اطلب مساعدة الموظف', 'Please ask a staff member') }}</b>
            <small>{{ c.L('لم نتأكد من نتيجة الدفع. لا تدفع مرة أخرى.', 'We could not confirm the payment. Please do not pay again.') }}</small>
            <span class="kb-code" dir="ltr">{{ c.L('الرمز', 'Code') }}: K7-4821</span>
          } @else {
            <span class="kb-fail-ic"><i>✕</i></span>
            <b>{{ c.L('لم تتم عملية الدفع', 'Payment not completed') }}</b>
            <span class="kb-btn kb-btn-red kb-btn-block" [class.kf-part]="c.can('branding.colors.primary')" [class.kf-still]="!c.can('branding.colors.primary')" [class.kf-hl]="c.on('branding.colors.primary')" (click)="c.go($event, 'branding.colors.primary')">
              {{ c.L('حاول مرة أخرى', 'Try again') }}<i>{{ c.en ? '→' : '←' }}</i></span>
            <span class="kb-btn kb-btn-cream kb-btn-block">{{ c.en ? '←' : '→' }} {{ c.L('الرجوع إلى طلبي', 'Back to my order') }}</span>
          }
        </div>
      }
      @case ('confirmation') {
        <div class="kb-done">
          <div class="kx-confetti" aria-hidden="true">@for (x of confetti; track $index) { <i [style.inset-inline-start.%]="x.l" [style.top.%]="x.t" [style.background]="x.c"></i> }</div>
          <span class="kb-medal" [class.kf-part]="c.can('branding.colors.success')" [class.kf-still]="!c.can('branding.colors.success')" [class.kf-hl]="c.on('branding.colors.success')" (click)="c.go($event, 'branding.colors.success')"><i><b>✓</b></i></span>
          <h2 [class.kf-part]="c.can('userScreens.confirmation.title')" [class.kf-still]="!c.can('userScreens.confirmation.title')" [class.kf-hl]="c.on('userScreens.confirmation.title')" (click)="c.go($event, 'userScreens.confirmation.title')">{{ c.t('userScreens.confirmation.title') }}</h2>
          <i class="kb-slot"></i>
          <div class="kb-slip">
            <small>{{ c.L('رقم الطلب', 'ORDER NUMBER') }}</small>
            <b dir="ltr">A-002</b>
            <span [class.kf-part]="c.can('userScreens.confirmation.collectLine')" [class.kf-still]="!c.can('userScreens.confirmation.collectLine')" [class.kf-hl]="c.on('userScreens.confirmation.collectLine')" (click)="c.go($event, 'userScreens.confirmation.collectLine')">{{ c.t('userScreens.confirmation.collectLine') }}</span>
          </div>
          <div class="kb-print" [class.kf-part]="c.can(printKey())" [class.kf-still]="!c.can(printKey())" [class.kf-hl]="c.on('hardware.printer.enabled', 'hardware.printer.autoPrint')" (click)="c.go($event, printKey(), 'print')">
            @switch (printStep()) {
              @case ('none') { <small>🧾 {{ c.L('لا توجد طابعة في هذا الكشك', 'This kiosk has no printer') }}</small> }
              @case ('ask') {
                <span class="kb-btn kb-btn-red kb-btn-block" [class.kf-part]="c.can('userScreens.confirmation.printButton')" [class.kf-still]="!c.can('userScreens.confirmation.printButton')" [class.kf-hl]="c.on('userScreens.confirmation.printButton')" (click)="c.go($event, 'userScreens.confirmation.printButton', 'print')">🧾 {{ c.t('userScreens.confirmation.printButton') }}</span>
                <small [class.kf-part]="c.can('userScreens.confirmation.printHint')" [class.kf-still]="!c.can('userScreens.confirmation.printHint')" [class.kf-hl]="c.on('userScreens.confirmation.printHint')" (click)="c.go($event, 'userScreens.confirmation.printHint')">{{ c.t('userScreens.confirmation.printHint') }}</small>
              }
              @case ('failed') {
                <b class="kb-print-fail">⚠ {{ c.state.paperOut ? c.L('نفد ورق الطابعة', 'The printer is out of paper') : c.L('تعذّرت الطباعة', 'The receipt could not be printed') }}</b>
                <span class="kb-btns"><span class="kb-btn kb-btn-red">{{ c.L('حاول مرة أخرى', 'Try again') }}</span><span class="kb-btn kb-btn-line">{{ c.L('إنهاء', 'Finish') }}</span></span>
              }
              @default { <small>✓ {{ c.L('طُبعت الفاتورة', 'Receipt printed') }}</small> }
            }
          </div>
          <span class="kb-done-logo" [class.kf-part]="c.can('branding.logo')" [class.kf-still]="!c.can('branding.logo')" [class.kf-hl]="c.on('branding.logo', 'branding.brandName')" (click)="c.go($event, 'branding.logo')">
            @if (logo(); as u) { <img [src]="u" alt="" /> } @else { <b>{{ c.brandName() }}</b> }</span>
          <small class="kb-done-back" [class.kf-part]="c.can('kioskBehavior.confirmationReturnSeconds')" [class.kf-still]="!c.can('kioskBehavior.confirmationReturnSeconds')" [class.kf-hl]="c.on('kioskBehavior.confirmationReturnSeconds', 'kioskBehavior.confirmationLingerSeconds')" (click)="c.go($event, 'kioskBehavior.confirmationReturnSeconds', 'home')">
            {{ c.L('العودة للبداية خلال', 'Back to the start in') }} {{ c.num(c.countdown(c.seconds('kioskBehavior.confirmationReturnSeconds', 10))) }} {{ c.L('ثانية', 's') }}</small>
        </div>
      }
      @case ('idle') {
        <ng-container [ngTemplateOutlet]="menu" />
        <div class="kx-scrim"></div>
        <div class="kb-dialog">
          <b class="kb-dialog-title" [class.kf-part]="c.can('userScreens.idle.title')" [class.kf-still]="!c.can('userScreens.idle.title')" [class.kf-hl]="c.on('userScreens.idle.title')" (click)="c.go($event, 'userScreens.idle.title')">{{ c.t('userScreens.idle.title') }}</b>
          <small [class.kf-part]="c.can('kioskBehavior.idleWarningSeconds')" [class.kf-still]="!c.can('kioskBehavior.idleWarningSeconds')" [class.kf-hl]="c.on('kioskBehavior.idleWarningSeconds')" (click)="c.go($event, 'kioskBehavior.idleWarningSeconds')">
            {{ c.L('سيتم مسح طلبك خلال', 'Your order will be cleared in') }} {{ c.num(c.countdown(c.seconds('kioskBehavior.idleWarningSeconds', 10))) }} {{ c.L('ثانية.', 'seconds.') }}</small>
          <div class="kb-btns">
            <span class="kb-btn kb-btn-line" [class.kf-part]="c.can('userScreens.menu.startOver')" [class.kf-still]="!c.can('userScreens.menu.startOver')" [class.kf-hl]="c.on('userScreens.menu.startOver')" (click)="c.go($event, 'userScreens.menu.startOver')">{{ c.t('userScreens.menu.startOver') }}</span>
            <span class="kb-btn kb-btn-red kb-btn-wide" [class.kf-part]="c.can('userScreens.idle.continueButton')" [class.kf-still]="!c.can('userScreens.idle.continueButton')" [class.kf-hl]="c.on('userScreens.idle.continueButton')" (click)="c.go($event, 'userScreens.idle.continueButton')">{{ c.t('userScreens.idle.continueButton') }}</span>
          </div>
          <small class="kb-faint" [class.kf-part]="c.can('kioskBehavior.idleSeconds')" [class.kf-still]="!c.can('kioskBehavior.idleSeconds')" [class.kf-hl]="c.on('kioskBehavior.idleSeconds')" (click)="c.go($event, 'kioskBehavior.idleSeconds')">
            {{ c.L('يظهر بعد', 'Shown after') }} {{ c.num(c.seconds('kioskBehavior.idleSeconds', 30)) }} {{ c.L('ثانية بلا لمس', 's without a touch') }}</small>
        </div>
      }
    }

    <!-- Welcome / order type -->
    <ng-template #welcome>
      <div class="kb-wel">
        <div class="kb-promo" [class.kf-part]="c.can(mediaKey())" [class.kf-still]="!c.can(mediaKey())" [class.kf-hl]="c.on('userScreens.welcome.mediaMode', 'userScreens.welcome.media', 'userScreens.welcome.mediaEn', 'userScreens.welcome.slideSeconds')"
          (click)="c.go($event, mediaKey())">
          @switch (mediaMode()) {
            @case ('posters') {
              <div class="kb-poster" [class.kb-poster-alt]="slide() % 2 === 1">
                <i>{{ products[slide() % 2].art }}</i>
                <b>{{ c.L(products[slide() % 2].ar, products[slide() % 2].en) }}</b>
                <span class="kb-poster-price"><span dir="ltr"><i class="kb-sar"></i>{{ c.price(products[slide() % 2].price) }}</span></span>
              </div>
            }
            @case ('none') {}
            @default {
              @if (mediaIds().length) {
                @if (currentMedia(); as id) {
                  @if (c.media.kind(id) === 'video') {
                    <video class="kx-media" [src]="c.media.url(id)" autoplay muted [muted]="true" loop playsinline></video>
                  } @else {
                    <img class="kx-media" [src]="c.media.url(id)" alt="" (error)="c.media.notImage(id)" />
                  }
                }
              }
            }
          }
          @if (slides() > 1) {
            <span class="kb-dots">@for (d of dots(); track $index) { <i [class.on]="$index === slide() % slides()"></i> }</span>
          }
        </div>
        @if (c.b('supervisorScreens.staffButton')) {
          <span class="kb-staff" [class.kf-part]="c.can('supervisorScreens.staffButton')" [class.kf-still]="!c.can('supervisorScreens.staffButton')" [class.kf-hl]="c.on('supervisorScreens.staffButton')" (click)="c.go($event, 'supervisorScreens.staffButton')">{{ c.en ? '←' : '→' }}</span>
        }
        <div class="kb-sheet" [class.kf-part]="c.can('branding.colors.surface')" [class.kf-still]="!c.can('branding.colors.surface')" [class.kf-hl]="c.on('branding.colors.surface', 'branding.advancedColors.surface2')" (click)="c.go($event, 'branding.colors.surface')">
          <span class="kb-logo" [class.kf-part]="c.can('branding.logo')" [class.kf-still]="!c.can('branding.logo')" [class.kf-hl]="c.on('branding.logo', 'branding.brandName', 'supervisorScreens.diagnosticsGesture')" (click)="c.go($event, 'branding.logo')">
            @if (logo(); as u) { <img [src]="u" alt="" /> } @else { <b>{{ c.brandName() }}</b> }</span>
          <h2 [class.kf-part]="c.can('userScreens.welcome.title')" [class.kf-still]="!c.can('userScreens.welcome.title')" [class.kf-hl]="c.on('userScreens.welcome.title')" (click)="c.go($event, 'userScreens.welcome.title')">{{ c.t('userScreens.welcome.title') }}</h2>
          @if (c.t('userScreens.welcome.subtitle'); as sub) {
            <p [class.kf-part]="c.can('userScreens.welcome.subtitle')" [class.kf-still]="!c.can('userScreens.welcome.subtitle')" [class.kf-hl]="c.on('userScreens.welcome.subtitle')" (click)="c.go($event, 'userScreens.welcome.subtitle')">{{ sub }}</p>
          }
          <div class="kb-types">
            <div class="kb-type" [class.kf-part]="c.can('userScreens.welcome.dineInLine')" [class.kf-still]="!c.can('userScreens.welcome.dineInLine')" [class.kf-hl]="c.on('userScreens.welcome.dineInLine')" (click)="c.go($event, 'userScreens.welcome.dineInLine', 'start')">
              <i class="kb-type-art"><span>🍽</span></i><b>{{ c.L('تناول هنا', 'Dine in') }}</b><small>{{ c.t('userScreens.welcome.dineInLine') }}</small></div>
            <div class="kb-type" [class.kf-part]="c.can('userScreens.welcome.pickUpLine')" [class.kf-still]="!c.can('userScreens.welcome.pickUpLine')" [class.kf-hl]="c.on('userScreens.welcome.pickUpLine')" (click)="c.go($event, 'userScreens.welcome.pickUpLine', 'start')">
              <i class="kb-type-art"><span>🛍</span></i><b>{{ c.L('سفري', 'Take away') }}</b><small>{{ c.t('userScreens.welcome.pickUpLine') }}</small></div>
          </div>
        </div>
        <div class="kb-utils">
          @if (c.b('userScreens.welcome.showLanguageSwitch') && c.languages().length > 1) {
            <span class="kb-lang" [class.kf-part]="c.can('userScreens.welcome.showLanguageSwitch')" [class.kf-still]="!c.can('userScreens.welcome.showLanguageSwitch')" [class.kf-hl]="c.on('userScreens.welcome.showLanguageSwitch', 'localization.languages', 'localization.defaultLanguage', 'kioskBehavior.languageResetSeconds')"
              (click)="c.go($event, 'userScreens.welcome.showLanguageSwitch')">
              <i [class.on]="!c.en">العربية</i><i [class.on]="c.en">English</i></span>
          } @else {
            <span class="kb-lang kb-lang-off" [class.kf-part]="c.can('localization.languages')" [class.kf-still]="!c.can('localization.languages')" [class.kf-hl]="c.on('userScreens.welcome.showLanguageSwitch', 'localization.languages')" (click)="c.go($event, 'localization.languages')">
              {{ c.L('بلا زر لغة', 'No language switch') }}</span>
          }
          <span class="kb-a11y">♿</span>
          <span class="kb-sensors">
            @if (c.b('hardware.presenceSensor.enabled')) { <i [class.kf-part]="c.can('hardware.presenceSensor.enabled')" [class.kf-still]="!c.can('hardware.presenceSensor.enabled')" [class.kf-hl]="c.on('hardware.presenceSensor.enabled')" (click)="c.go($event, 'hardware.presenceSensor.enabled')" [title]="c.L('حساس الحضور', 'Presence sensor')">👋</i> }
            @if (c.b('hardware.camera.enabled')) { <i [class.kf-part]="c.can('hardware.camera.enabled')" [class.kf-still]="!c.can('hardware.camera.enabled')" [class.kf-hl]="c.on('hardware.camera.enabled')" (click)="c.go($event, 'hardware.camera.enabled')" [title]="c.L('كاميرا الجمهور', 'Audience camera')">📷</i> }
          </span>
        </div>
      </div>
    </ng-template>

    <!-- Menu -->
    <ng-template #menu>
      <div class="kb-menu" [class.kf-part]="c.can('branding.advancedColors.menuGround')" [class.kf-still]="!c.can('branding.advancedColors.menuGround')" [class.kf-hl]="c.on('branding.advancedColors.menuGround', 'branding.colors.background')" (click)="c.go($event, 'branding.advancedColors.menuGround')">
        <div class="kb-top" [class.kf-part]="c.can('userScreens.menu.bandSeconds')" [class.kf-still]="!c.can('userScreens.menu.bandSeconds')" [class.kf-hl]="c.on('userScreens.menu.bandSeconds', 'branding.colors.secondary', 'branding.advancedColors.decoration')" (click)="c.go($event, 'userScreens.menu.bandSeconds')">
          <span class="kb-top-logo" [class.kf-part]="c.can('branding.logo')" [class.kf-still]="!c.can('branding.logo')" [class.kf-hl]="c.on('branding.logo')" (click)="c.go($event, 'branding.logo')">
            @if (logo(); as u) { <img [src]="u" alt="" /> } @else { <b>{{ c.brandName() }}</b> }</span>
          <span class="kb-over" [class.kf-part]="c.can('userScreens.menu.startOver')" [class.kf-still]="!c.can('userScreens.menu.startOver')" [class.kf-hl]="c.on('userScreens.menu.startOver')" (click)="c.go($event, 'userScreens.menu.startOver', 'home')">↻ {{ c.t('userScreens.menu.startOver') }}</span>
          <div class="kb-feat">
            <b [class.kf-part]="c.can('userScreens.menu.sloganPrimary')" [class.kf-still]="!c.can('userScreens.menu.sloganPrimary')" [class.kf-hl]="c.on('userScreens.menu.sloganPrimary')" (click)="c.go($event, 'userScreens.menu.sloganPrimary')">{{ c.t('userScreens.menu.sloganPrimary') }}</b>
            <small [class.kf-part]="c.can('userScreens.menu.sloganSecondary')" [class.kf-still]="!c.can('userScreens.menu.sloganSecondary')" [class.kf-hl]="c.on('userScreens.menu.sloganSecondary', 'branding.advancedColors.accentSoft')" (click)="c.go($event, 'userScreens.menu.sloganSecondary')">{{ c.t('userScreens.menu.sloganSecondary') }}</small>
            <span class="kb-pricepill">
              <b class="kb-price"><span dir="ltr"><i class="kb-sar"></i>{{ c.price(2400) }}</span></b>
              <span class="kb-order" [class.kf-part]="c.can('userScreens.menu.orderButton')" [class.kf-still]="!c.can('userScreens.menu.orderButton')" [class.kf-hl]="c.on('userScreens.menu.orderButton')" (click)="c.go($event, 'userScreens.menu.orderButton', 'add:' + products[0].id)">{{ c.t('userScreens.menu.orderButton') }} {{ c.en ? '→' : '←' }}</span>
            </span>
            <span class="kb-dots kb-dots-top"><i class="on"></i><i></i><i></i><i></i></span>
          </div>
          <span class="kb-plate"><span>🍔</span></span>
        </div>
        <div class="kb-body">
          <div class="kb-rail" [class.kf-part]="c.can('branding.colors.border')" [class.kf-still]="!c.can('branding.colors.border')" [class.kf-hl]="c.on('branding.colors.border')" (click)="c.go($event, 'branding.colors.border')">
            @for (k of categories; track k.en; let first = $first) {
              <span class="kb-cat" [class.on]="c.play ? $index === c.demo.category : first" (click)="c.act($event, 'cat:' + $index)"><i><span>{{ k.art }}</span></i><small>{{ c.L(k.ar, k.en) }}</small></span>
            }
            @if (c.b('hardware.scanner.enabled')) {
              <span class="kb-cat kb-scan" [class.kf-part]="c.can('hardware.scanner.enabled')" [class.kf-still]="!c.can('hardware.scanner.enabled')" [class.kf-hl]="c.on('hardware.scanner.enabled')" (click)="c.go($event, 'hardware.scanner.enabled')"><i><span>▦</span></i><small>{{ c.L('امسح', 'Scan') }}</small></span>
            }
          </div>
          <div class="kb-stage">
            <h3>{{ c.L(categories[cat()].ar, categories[cat()].en) }}</h3>
            <div class="kb-grid">
              @for (p of grid(); track p.en; let first = $first) {
                <div class="kb-tile" [class.kf-part]="c.can('branding.advancedColors.edge')" [class.kf-still]="!c.can('branding.advancedColors.edge')" [class.kb-tile-on]="first && !c.play" [class.kf-hl]="c.on('branding.advancedColors.edge', 'branding.advancedColors.shadow', 'branding.advancedColors.glow')" (click)="c.go($event, 'branding.advancedColors.edge', 'add:' + p.id)">
                  @if (c.play ? c.inCart(p.id) : first) { <span class="kb-badge" [class.kf-part]="c.can('branding.colors.highlightAccent')" [class.kf-still]="!c.can('branding.colors.highlightAccent')" [class.kf-hl]="c.on('branding.colors.highlightAccent')" (click)="c.go($event, 'branding.colors.highlightAccent')">{{ c.num(c.play ? c.inCart(p.id) : 1) }}</span> }
                  <i class="kb-tile-img"><span>{{ p.art }}</span></i>
                  <b [class.kf-part]="c.can('branding.colors.text')" [class.kf-still]="!c.can('branding.colors.text')" [class.kf-hl]="c.on('branding.colors.text')" (click)="c.go($event, 'branding.colors.text')">{{ c.L(p.ar, p.en) }}</b>
                  @if (c.b('userScreens.menu.showCalories')) {
                    <span class="kb-kcal" [class.kf-part]="c.can('userScreens.menu.showCalories')" [class.kf-still]="!c.can('userScreens.menu.showCalories')" [class.kf-hl]="c.on('userScreens.menu.showCalories', 'branding.advancedColors.textFaint')" (click)="c.go($event, 'userScreens.menu.showCalories')" dir="ltr">{{ c.num(p.kcal) }} kcal</span>
                  }
                  <div class="kb-tile-foot">
                    <span class="kb-price" [class.kf-part]="c.can('branding.colors.primary')" [class.kf-still]="!c.can('branding.colors.primary')" [class.kf-hl]="c.on('branding.colors.primary', 'branding.advancedColors.primaryDeep')" (click)="c.go($event, 'branding.colors.primary')"><span dir="ltr"><i class="kb-sar"></i>{{ c.price(p.price) }}</span></span>
                    <span class="kb-plus">+</span>
                  </div>
                </div>
              }
            </div>
          </div>
        </div>
        <div class="kb-tools">
          <i [class.kf-part]="c.can('kioskBehavior.tapSound')" [class.kf-still]="!c.can('kioskBehavior.tapSound')" [class.kf-hl]="c.on('kioskBehavior.tapSound')" (click)="c.go($event, 'kioskBehavior.tapSound')">{{ c.b('kioskBehavior.tapSound') ? '🔊' : '🔇' }}</i>
          <i [class.kf-part]="c.can('kioskBehavior.idleSeconds')" [class.kf-still]="!c.can('kioskBehavior.idleSeconds')" [class.kf-hl]="c.on('kioskBehavior.idleSeconds')" (click)="c.go($event, 'kioskBehavior.idleSeconds')">⏱ <span dir="ltr">{{ c.num(c.seconds('kioskBehavior.idleSeconds', 30)) }}s</span></i>
        </div>
        <div class="kb-cartbar" [class.kf-part]="c.can('branding.colors.background')" [class.kf-still]="!c.can('branding.colors.background')" [class.kf-hl]="c.on('branding.colors.background')" (click)="c.go($event, 'branding.colors.background')">
          <span class="kb-bag"><span>🛍</span><em>{{ c.num(c.count(fixedCount)) }}</em></span>
          <b class="kb-big"><span dir="ltr"><i class="kb-sar"></i>{{ c.price(c.total(fixedTotal)) }}</span></b>
          <span class="kb-review" [class.kf-part]="c.can('userScreens.menu.reviewOrder')" [class.kf-still]="!c.can('userScreens.menu.reviewOrder')" [class.kf-hl]="c.on('userScreens.menu.reviewOrder', 'branding.colors.primary', 'branding.colors.onPrimary', 'branding.advancedColors.primaryShade')" (click)="c.go($event, 'userScreens.menu.reviewOrder', 'cart')">
            <b>{{ c.t('userScreens.menu.reviewOrder') }}</b><i>{{ c.en ? '→' : '←' }}</i></span>
        </div>
      </div>
    </ng-template>

    <!-- Payment page, under its pop-ups -->
    <ng-template #pay>
      <div class="kb-pay">
        <div class="kb-pay-head" [class.kf-part]="c.can('branding.colors.secondary')" [class.kf-still]="!c.can('branding.colors.secondary')" [class.kf-hl]="c.on('branding.colors.secondary', 'branding.advancedColors.secondaryDeep', 'branding.advancedColors.secondaryLift')" (click)="c.go($event, 'branding.colors.secondary')">
          <span class="kb-pay-back">{{ c.en ? '‹' : '›' }}</span>
          <b [class.kf-part]="c.can('userScreens.payment.title')" [class.kf-still]="!c.can('userScreens.payment.title')" [class.kf-hl]="c.on('userScreens.payment.title')" (click)="c.go($event, 'userScreens.payment.title')">{{ c.t('userScreens.payment.title') }}</b>
          <small>Payment</small>
        </div>
        <div class="kb-pay-body">
          <div class="kb-receipt">
            <div class="kb-receipt-head">
              <span class="kb-receipt-logo">@if (logo(); as u) { <img [src]="u" alt="" /> } @else { <b>{{ c.brandName() }}</b> }</span>
              <span><b>{{ c.L('طلبك', 'Your order') }}</b><small>{{ c.num(c.count(fixedCount)) }} {{ c.L('أصناف · شامل الضريبة', 'items · VAT included') }}</small></span>
            </div>
            <hr />
            @for (l of payLines(); track $index) {
              <div class="kb-receipt-line"><i>×{{ c.num(l.qty) }}</i><span>{{ c.L(l.ar, l.en) }}</span><b dir="ltr">{{ c.price(l.unit * l.qty) }}</b></div>
            }
            <hr />
            <div class="kb-receipt-total"><span>{{ c.L('الإجمالي', 'Total') }}</span><b class="kb-price"><span dir="ltr"><i class="kb-sar"></i>{{ c.price(c.total(fixedTotal)) }}</span></b></div>
          </div>
          <b class="kb-pay-label">{{ c.L('اختر طريقة الدفع', 'Choose how to pay') }}</b>
          @if (c.cardOn()) {
          <div class="kb-method">
            <i>💳</i><span><b>{{ c.L('البطاقة', 'Card') }}</b><small>{{ c.cardHint() }}</small></span><em>✓</em>
          </div>
          <div class="kb-terminal"><i class="kb-term"><em>)))</em></i><i class="kb-card"></i></div>
          } @else {
          <div class="kb-method">
            <i>🧾</i><span><b>{{ c.L('ادفع عند الكاشير', 'Pay at the cashier') }}</b><small>{{ c.L('خذ رقم طلبك وادفع عند الكاشير', 'Take your order number and pay at the cashier') }}</small></span><em>✓</em>
          </div>
          }
          <p [class.kf-part]="c.can('userScreens.payment.instruction')" [class.kf-still]="!c.can('userScreens.payment.instruction')" [class.kf-hl]="c.on('userScreens.payment.instruction')" (click)="c.go($event, 'userScreens.payment.instruction')">{{ c.t('userScreens.payment.instruction') }}</p>
        </div>
        <span class="kb-paybar" (click)="c.cardOn() || c.act($event, 'pay')"><b>{{ c.cardOn() ? c.L('ادفع الآن', 'Pay now') : c.L('ادفع عند الكاشير', 'Pay at the cashier') }}</b><em><span dir="ltr"><i class="kb-sar"></i>{{ c.price(c.total(fixedTotal)) }}</span></em><i>{{ c.en ? '→' : '←' }}</i></span>
      </div>
    </ng-template>
  `,
})
export class KfSimCustomerComponent {
  @Input({ required: true }) c!: SimCtx;
  readonly products = PRODUCTS;
  readonly categories = CATEGORIES;
  readonly confetti = Array.from({ length: 18 }, (_, i) => ({
    l: (i * 37) % 96,
    t: (i * 23) % 34,
    c: ['var(--k-accent)', 'var(--k-primary)', 'var(--k-highlight-accent)', 'var(--k-success)'][i % 4],
  }));
  private dotsCache: number[] = [];

  // ── Play mode reads the demo; pick mode shows the fixed screens ──
  cat() {
    return this.c.play ? this.c.demo.category : 0;
  }
  grid() {
    return this.c.play ? demoMenu('restaurant', this.c.demo.category) : this.products.slice(0, 4);
  }
  cartLines(): DemoLine[] {
    return this.c.play ? this.c.demo.cart : FIXED_CART;
  }
  payLines(): DemoLine[] {
    return this.c.play ? this.c.demo.cart : FIXED_CART;
  }
  readonly fixedTotal = FIXED_TOTAL;
  readonly fixedCount = FIXED_COUNT;

  mediaMode() {
    return this.c.s('userScreens.welcome.mediaMode', 'posters');
  }
  mediaKey() {
    return ['images', 'video', 'mixed'].includes(this.mediaMode()) ? 'userScreens.welcome.media' : 'userScreens.welcome.mediaMode';
  }
  mediaIds(): string[] {
    // As the kiosk picks them: in English the English list when it has media.
    const en = this.c.en ? this.c.v('userScreens.welcome.mediaEn') : null;
    const v = Array.isArray(en) && en.length ? en : this.c.v('userScreens.welcome.media');
    const ids = Array.isArray(v) ? v.map((x) => mediaIdOf(x)).filter((x): x is string => !!x) : [];
    // Only what the kiosk itself would play in this mode.
    return welcomePlays(this.mediaMode(), ids, (id) => this.c.media.kind(id));
  }
  slides() {
    const m = this.mediaMode();
    return m === 'posters' ? 2 : this.mediaIds().length;
  }
  /** The slide showing now: each stays its seconds (a video at most its longest). */
  slide() {
    const each = this.c.seconds('userScreens.welcome.slideSeconds', 6);
    return Math.floor(this.c.tick / each);
  }
  currentMedia(): string | null {
    const ids = this.mediaIds();
    return ids.length ? ids[this.slide() % ids.length] : null;
  }
  dots(): number[] {
    const n = Math.min(this.slides(), 8);
    if (this.dotsCache.length !== n) this.dotsCache = Array.from({ length: n }, (_, i) => i);
    return this.dotsCache;
  }
  /** The design's logo; without one its brand name is written instead. */
  logo(): string | null {
    return this.c.logoUrl();
  }

  /** The receipt steps as the confirmation shows them in the simulated state. */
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
