import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { SimCtx } from './sim-context';

const SECTIONS: { key: string; ar: string; en: string }[] = [
  { key: 'statusLight', ar: 'ضوء الحالة', en: 'Status light' },
  { key: 'printer', ar: 'الطابعة', en: 'Printer' },
  { key: 'presence', ar: 'حساس الحضور', en: 'Presence sensor' },
  { key: 'scanner', ar: 'الماسح', en: 'Scanner' },
  { key: 'camera', ar: 'الكاميرا', en: 'Camera' },
  { key: 'payment', ar: 'جهاز الدفع', en: 'Card reader' },
  { key: 'cardPayments', ar: 'دفعات بانتظار الموظف', en: 'Card payments waiting for staff' },
  { key: 'log', ar: 'السجل', en: 'Log' },
];

/**
 * The staff's screens (kiosk status, staff sign-in, cashier) and the status
 * light as it would glow for the simulated conditions.
 */
@Component({
  selector: 'kf-sim-staff',
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @switch (c.screen) {
      @case ('diagnostics') {
        <div class="kx-ops">
          @if (c.logoUrl(); as l) { <img class="kx-ops-logo" [src]="l" alt=""> }
          <div class="kx-ops-head">
            <b>{{ c.L('حالة الكشك', 'Kiosk status') }}</b>
            <small [class.kf-part]="c.can('supervisorScreens.diagnosticsGesture')" [class.kf-still]="!c.can('supervisorScreens.diagnosticsGesture')" [class.kf-hl]="c.on('supervisorScreens.diagnosticsGesture')" (click)="c.go($event, 'supervisorScreens.diagnosticsGesture')">
              @if (c.b('supervisorScreens.diagnosticsGesture')) { {{ c.L('تُفتح بالضغط المطوّل على الشعار', 'Opened by a long press on the logo') }} }
              @else { {{ c.L('الضغط المطوّل على الشعار لا يفتحها', 'A long press on the logo does not open it') }} }</small>
          </div>
          <div class="kx-ready" [class.kx-ready-bad]="problems().length">
            @if (problems().length) { ⚠ {{ problems().join(' · ') }} } @else { ✓ {{ c.L('الكشك جاهز', 'The kiosk is ready') }} }
          </div>
          @for (sec of sections; track sec.key) {
            <div class="kx-ops-card" [class.kf-part]="c.can('supervisorScreens.sections.' + sec.key)" [class.kf-still]="!c.can('supervisorScreens.sections.' + sec.key)" [class.kx-hidden]="!c.b('supervisorScreens.sections.' + sec.key)"
              [class.kf-hl]="c.on('supervisorScreens.sections.' + sec.key)" (click)="c.go($event, 'supervisorScreens.sections.' + sec.key)">
              <b>{{ c.L(sec.ar, sec.en) }}@if (!c.b('supervisorScreens.sections.' + sec.key)) { <em>· {{ c.L('مخفي', 'hidden') }}</em> }</b>
              @switch (sec.key) {
                @case ('statusLight') {
                  <span class="kx-ops-row"><i class="kx-lamp-xs" [style.background]="c.b('hardware.statusLed.enabled') ? c.signal(c.ledWinner()).color : '#555'"></i>
                    {{ c.b('hardware.statusLed.enabled') ? c.conditionLabel(c.ledWinner()) : c.L('معطّل', 'Disabled') }}</span>
                  <span class="kx-ops-row"><i class="kx-ops-btn">{{ c.L('أحمر', 'Red') }}</i><i class="kx-ops-btn">{{ c.L('أصفر', 'Yellow') }}</i><i class="kx-ops-btn">{{ c.L('أخضر', 'Green') }}</i><i class="kx-ops-btn">{{ c.L('ابحث عن الضوء', 'Find light') }}</i></span>
                }
                @case ('printer') {
                  <span class="kx-ops-row">{{ printerState() }}</span>
                  <span class="kx-ops-row"><i class="kx-ops-btn">{{ c.L('ورقة تجربة (أندرويد)', 'Test slip (Android)') }}</i></span>
                }
                @case ('presence') { <span class="kx-ops-row">{{ c.b('hardware.presenceSensor.enabled') ? c.L('لا أحد أمام الكشك', 'Nobody in front') : c.L('معطّل', 'Disabled') }} <i class="kx-ops-btn">{{ c.L('اختبار', 'Test') }}</i></span> }
                @case ('scanner') { <span class="kx-ops-row">{{ c.b('hardware.scanner.enabled') ? c.L('امسح أي رمز للتجربة', 'Scan any code to test') : c.L('معطّل', 'Disabled') }}</span> }
                @case ('camera') { <span class="kx-ops-row">{{ c.b('hardware.camera.enabled') ? c.L('تعمل', 'On') : c.L('متوقفة', 'Off') }}</span> }
                @case ('payment') { <span class="kx-ops-row">{{ c.state.processing ? c.L('دفع جارٍ', 'Payment in progress') : c.L('جاهز', 'Ready') }}</span> }
                @case ('cardPayments') { <span class="kx-ops-row">{{ c.state.payment === 'timeout' ? 1 : 0 }} {{ c.L('دفعة نتيجتها مجهولة', 'payment(s) with an unknown result') }}</span> }
                @case ('log') { <span class="kx-ops-row"><i class="kx-ops-btn">{{ c.L('السجل', 'Log') }}</i><i class="kx-ops-btn">{{ c.L('شاشة الكاشير', 'Cashier screen') }}</i></span> }
              }
            </div>
          }
        </div>
      }
      @case ('staffLogin') {
        <div class="kx-ops kx-ops-dim">
          <div class="kx-pin" [class.kf-part]="c.can('supervisorScreens.staffButton')" [class.kf-still]="!c.can('supervisorScreens.staffButton')" [class.kf-hl]="c.on('supervisorScreens.staffButton')" (click)="c.go($event, 'supervisorScreens.staffButton')">
            @if (c.logoUrl(); as l) { <img class="kx-ops-logo" [src]="l" alt=""> }
            <span class="kx-pin-lock">🔒</span>
            <b>{{ c.L('دخول الموظف', 'Staff sign-in') }}</b>
            <small>{{ c.L('رقم المشرف السري', 'Supervisor PIN') }}</small>
            <span class="kx-pin-dots"><i class="on"></i><i class="on"></i><i></i><i></i></span>
            <span class="kx-pad" dir="ltr">@for (k of keys; track k) { <i>{{ k }}</i> }</span>
            <span class="kx-ops-btn">{{ c.L('إلغاء', 'Cancel') }}</span>
            @if (!c.b('supervisorScreens.staffButton')) {
              <em class="kx-pin-note">{{ c.L('زر الموظف مخفي في الترحيب: الوصول من «حالة الكشك» ← «شاشة الكاشير».', 'The staff button is hidden on the welcome screen: reach it from Kiosk status → Cashier screen.') }}</em>
            }
          </div>
        </div>
      }
      @case ('cashier') {
        <div class="kx-ops">
          @if (c.logoUrl(); as l) { <img class="kx-ops-logo" [src]="l" alt=""> }
          <div class="kx-ops-head"><b>{{ c.L('شاشة الكاشير', 'Cashier screen') }}</b><small>{{ c.L('بعد دخول المشرف', 'After a supervisor signs in') }}</small></div>
          <div class="kx-cashier">
            <i>📊<b>{{ c.L('تقرير X', 'X report') }}</b></i><i>🛒<b>{{ c.L('بيع', 'Sell') }}</b></i>
            <i>🧾<b>{{ c.L('الطلبات', 'Orders') }}</b></i>
          </div>
          <small class="kx-faint">{{ c.L('شاشة التشغيل: لا يغيّرها التصميم.', 'The operator screen: the design does not change it.') }}</small>
        </div>
      }
      @case ('statusLight') {
        <div class="kx-led">
          <span class="kx-led-lamp" [class.kf-part]="c.can(c.b('hardware.statusLed.enabled') ? 'ledStates.signals.' + winner() : 'hardware.statusLed.enabled')" [class.kf-still]="!c.can(c.b('hardware.statusLed.enabled') ? 'ledStates.signals.' + winner() : 'hardware.statusLed.enabled')" [class.kf-hl]="c.on('ledStates.signals.' + winner(), 'hardware.statusLed.enabled', 'hardware.statusLed.blink')"
            [class.kx-blink]="animated() === 'blink'" [class.kx-pulse]="animated() === 'pulse'"
            [style.background]="lampColor()" [style.box-shadow]="glow()" (click)="c.go($event, c.b('hardware.statusLed.enabled') ? 'ledStates.signals.' + winner() : 'hardware.statusLed.enabled')"></span>
          @if (c.b('hardware.statusLed.enabled')) {
            <b class="kx-led-name">{{ c.conditionLabel(winner()) }}</b>
            <small class="kx-led-sub" dir="ltr">{{ c.signal(winner()).color }} · {{ patternName(c.signal(winner()).pattern) }}</small>
            @if (c.signal(winner()).pattern !== 'solid' && !c.b('hardware.statusLed.blink')) {
              <small class="kx-led-note" [class.kf-part]="c.can('hardware.statusLed.blink')" [class.kf-still]="!c.can('hardware.statusLed.blink')" [class.kf-hl]="c.on('hardware.statusLed.blink')" (click)="c.go($event, 'hardware.statusLed.blink')">
                {{ c.L('الضوء لا يدعم الوميض بعد: يظهر ثابتًا.', 'The light cannot blink yet: it shows solid.') }}</small>
            }
            <span class="kx-led-adapter" [class.kf-part]="c.can('hardware.statusLed.adapter')" [class.kf-still]="!c.can('hardware.statusLed.adapter')" [class.kf-hl]="c.on('hardware.statusLed.adapter')" (click)="c.go($event, 'hardware.statusLed.adapter')">{{ adapterName() }}</span>
          } @else {
            <b class="kx-led-name">{{ c.L('ضوء الحالة معطّل', 'The status light is off') }}</b>
          }
          <div class="kx-led-why">
            <small>{{ c.L('الحالات القائمة:', 'Conditions now:') }}
              @if (c.activeConditions().length) { @for (a of c.activeConditions(); track a) { <i [class.on]="a === winner()">{{ c.conditionLabel(a) }}</i> } }
              @else { <i class="on">{{ c.L('لا شيء ← خامل', 'none → idle') }}</i> }</small>
          </div>
          <div class="kx-led-legend" [class.kf-part]="c.can('ledStates.priority')" [class.kf-still]="!c.can('ledStates.priority')" [class.kf-hl]="c.on('ledStates.priority')" (click)="c.go($event, 'ledStates.priority')">
            @for (k of c.priority(); track k; let i = $index) {
              <span [class.kf-part]="c.can('ledStates.signals.' + k)" [class.kf-still]="!c.can('ledStates.signals.' + k)" [class.kf-hl]="c.on('ledStates.signals.' + k)" [class.kx-led-win]="k === winner()" (click)="c.go($event, 'ledStates.signals.' + k)">
                <em dir="ltr">{{ i + 1 }}</em><i [style.background]="c.signal(k).color"></i>{{ c.conditionLabel(k) }}</span>
            }
          </div>
        </div>
      }
    }
  `,
})
export class KfSimStaffComponent {
  @Input({ required: true }) c!: SimCtx;
  readonly sections = SECTIONS;
  readonly keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', '✓'];

  winner() {
    return this.c.ledWinner();
  }
  lampColor() {
    return this.c.b('hardware.statusLed.enabled') ? this.c.signal(this.winner()).color : '#2a2a2a';
  }
  glow() {
    if (!this.c.b('hardware.statusLed.enabled')) return 'none';
    const col = this.c.signal(this.winner()).color;
    return `0 0 2.5em ${col}, 0 0 0.6em ${col} inset`;
  }
  /** Blinking is drawn only when the light is set as able to blink. */
  animated(): string {
    if (!this.c.b('hardware.statusLed.enabled') || !this.c.b('hardware.statusLed.blink')) return 'solid';
    return this.c.signal(this.winner()).pattern;
  }
  patternName(p: string) {
    return p === 'blink' ? this.c.L('وميض', 'blink') : p === 'pulse' ? this.c.L('نبض', 'pulse') : this.c.L('ثابت', 'solid');
  }
  adapterName() {
    const id = this.c.s('hardware.statusLed.adapter');
    const a = this.c.catalog?.adapters.find((x) => x.id === id);
    return a ? this.c.L(a.label.ar, a.label.en) : id;
  }
  printerState() {
    const c = this.c;
    if (!c.b('hardware.printer.enabled')) return c.L('لا توجد طابعة', 'No printer');
    if (c.state.paperOut) return c.L('نفد الورق', 'Out of paper');
    if (c.state.printerError) return c.L('خطأ في الطابعة', 'Printer error');
    return c.L('جاهزة', 'Ready');
  }
  problems(): string[] {
    const c = this.c;
    const out: string[] = [];
    if (c.state.offline) out.push(c.L('لا يوجد إنترنت', 'No internet'));
    if (c.state.paperOut) out.push(c.L('نفد الورق', 'Out of paper'));
    if (c.state.printerError) out.push(c.L('خطأ في الطابعة', 'Printer error'));
    if (c.state.payment === 'timeout') out.push(c.L('دفعة تحتاج الموظف', 'A payment needs staff'));
    return out;
  }
}
