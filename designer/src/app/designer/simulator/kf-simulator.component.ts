import { AfterViewChecked, Component, ElementRef, EventEmitter, HostBinding, Input, OnChanges, OnDestroy, OnInit, Output, SimpleChanges, inject, signal } from '@angular/core';
import { Lang } from '../state/lang';
import { KfMediaBook } from '../core/media';
import { KfCatalog, KfObject, KfResolution } from '../core/models';
import { KfIconComponent } from '../shared/kf-icon.component';
import { SimCtx } from './sim-context';
import { demoStart } from './sim-demo';
import { KfSimCafeComponent } from './sim-cafe.component';
import { KfSimCustomerComponent } from './sim-customer.component';
import { KfSimReceiptComponent } from './sim-receipt.component';
import { KfSimStaffComponent } from './sim-staff.component';

/** Bare: the room kept around the device (its bezel and a margin). */
const BARE_MARGIN = 48;
const STAFF_SCREENS = ['diagnostics', 'staffLogin', 'cashier', 'statusLight'];
const EXTRA_CONDITIONS = ['criticalError', 'hardwareFailure', 'deviceUnavailable', 'backOfficeUnreachable', 'ready'];
type SimStateId = 'offline' | 'busy' | 'processing' | 'paperOut' | 'printerError' | 'pay:success' | 'pay:declined' | 'pay:timeout' | string;
/** The states to pretend, in groups: the network and the queue, the payment, the printer, the faults. */
const STATE_GROUPS: { id: SimStateId; icon: string; ar?: string; en?: string }[][] = [
  [
    { id: 'offline', icon: 'offline', ar: 'بلا إنترنت', en: 'Offline' },
    { id: 'busy', icon: 'busy', ar: 'مشغول (زبون يطلب)', en: 'Busy (a customer is ordering)' },
  ],
  [
    { id: 'processing', icon: 'processing', ar: 'الدفع جارٍ', en: 'Payment processing' },
    { id: 'pay:success', icon: 'confirmation', ar: 'نجح الدفع', en: 'Payment approved' },
    { id: 'pay:declined', icon: 'declined', ar: 'رُفض الدفع', en: 'Payment declined' },
    { id: 'pay:timeout', icon: 'timeout', ar: 'انتهت مهلة الدفع (مجهولة — اطلب الموظف)', en: 'Payment timed out (unknown — ask staff)' },
  ],
  [
    { id: 'paperOut', icon: 'paperOut', ar: 'نفد ورق الطابعة', en: 'Printer out of paper' },
    { id: 'printerError', icon: 'printer', ar: 'خطأ في الطابعة', en: 'Printer error' },
  ],
  EXTRA_CONDITIONS.map((k) => ({ id: k, icon: k })),
];

/**
 * The live kiosk preview: one kiosk screen built from the draft being edited,
 * sized to the .kg-stage around it (the page draws the controls). It reads the
 * very object the fields change, so every keystroke shows at once, outlines the
 * part of the setting being edited (focus), and sends a tapped part's setting
 * back (pick). It can pretend states (offline, declined payment, no paper…):
 * a simulation, never a hardware test.
 */
@Component({
  selector: 'kf-simulator',
  imports: [KfIconComponent, KfSimCustomerComponent, KfSimCafeComponent, KfSimStaffComponent, KfSimReceiptComponent],
  template: `
    <div class="kf-sim">
      <div class="kf-sim-stage">
        <div class="kf-sim-kiosk">
          <div class="kx-device" [style.width.px]="frame().w" [style.height.px]="frame().h">
            @if (ctx.screen === 'receipt') {
              <kf-sim-receipt [c]="ctx" />
            } @else {
              <div class="kx-canvas" [class.kx-play]="ctx.play" [style]="ctx.vars()" [style.width.px]="frame().cw" [style.height.px]="frame().ch" [style.font-size.px]="frame().cw / 27"
                [attr.dir]="en ? 'ltr' : 'rtl'" [attr.lang]="en ? 'en' : 'ar'">
                @if (isStaff()) { <kf-sim-staff [c]="ctx" /> } @else if (ctx.s('branding.layout', 'restaurant') === 'cafe') { <kf-sim-cafe [c]="ctx" /> } @else { <kf-sim-customer [c]="ctx" /> }
                @if (ctx.paused && !isStaff()) {
                  <div class="kx-paused" role="status"><b>⏸</b><span>{{ ctx.L('الكشك متوقف مؤقتًا · اطلب من الكاشير', 'The kiosk is paused · please order at the cashier') }}</span></div>
                }
                @if (ctx.state.offline && !isStaff()) {
                  <span class="kx-offline">📡 {{ ctx.L('لا يوجد إنترنت — الطلبات تُحفظ وتُرسل لاحقًا', 'No internet — orders are kept and sent later') }}</span>
                }
              </div>
            }
          </div>
        </div>
      </div>

      @if (!bare) {
      <div class="kf-sim-states" role="group" [attr.aria-label]="s.t('محاكاة — ليست اختبارًا للأجهزة', 'Simulation — not a hardware test')">
        <span class="kf-sim-states-tag kf-tip-up" tabindex="0" [attr.data-tip]="s.t('محاكاة — ليست اختبارًا للأجهزة. اضغط حالة ليظهر أثرها على الشاشة وعلى الضوء.', 'Simulation — not a hardware test. Press a state to see it on the screen and on the light.')"><kf-ic name="simulate" /></span>
        @for (g of stateGroups; track $index) {
          <span class="kf-sim-sep"></span>
          @for (st of g; track st.id) {
            <button type="button" class="kf-tip-up" [class.on]="isOn(st.id)" (click)="toggle(st.id)" [attr.aria-pressed]="isOn(st.id)"
              [attr.data-tip]="stateLabel(st)" [attr.aria-label]="stateLabel(st)"><kf-ic [name]="st.icon" /></button>
          }
        }
        @if (anyOn()) {
          <span class="kf-sim-sep"></span>
          <button type="button" class="kf-tip-up kf-sim-reset" (click)="resetStates()" [attr.data-tip]="s.t('إلغاء كل الحالات', 'Clear every state')" [attr.aria-label]="s.t('إلغاء كل الحالات', 'Clear every state')"><kf-ic name="reset" /></button>
        }
      </div>
      }
    </div>
  `,
})
export class KfSimulatorComponent implements OnInit, OnChanges, OnDestroy, AfterViewChecked {
  readonly s = inject(Lang);
  private readonly host = inject(ElementRef<HTMLElement>);
  @Input({ required: true }) catalog: KfCatalog | null = null;
  /** The draft being edited: the same object the fields change. */
  @Input({ required: true }) draft: KfObject = {};
  @Input() media: KfMediaBook | null = null;
  /** The setting being edited or hovered. */
  @Input() focus: string | null = null;
  @Input() en = false;
  @Input() screen = 'welcome';
  /** The device alone, sized to the .kg-stage around it: the page draws the controls. */
  @Input() bare = false;
  /** With bare: the screen alone fills the .kg-stage edge to edge, with no frame (the device step's kiosk drawing). */
  @Input() fill = false;
  @HostBinding('class.kf-sim-fill') get fillClass() { return this.bare && this.fill; }
  /** The device's size against its fit; view only. */
  @Input() zoom = 1;
  /** Which parts react to a tap (the guided editor's rule); unset, every part does. */
  @Input() pickable: ((key: string) => boolean) | null = null;
  /** pick (default): taps open settings; play: taps walk through the kiosk with a small cart, and never pick. */
  @Input() mode: 'pick' | 'play' = 'pick';
  /** A status-light state to show (the device step's chips): the matching simulated state, and paper-out pauses the kiosk. */
  @Input() ledState: string | null = null;
  @Output() pick = new EventEmitter<string>();
  @Output() screenChange = new EventEmitter<string>();

  readonly ctx = new SimCtx();
  readonly stateGroups = STATE_GROUPS;
  resolutionId = '1080x1920';
  private timer: ReturnType<typeof setInterval> | null = null;
  private frameKey = '';
  private frameCache = { w: 300, h: 533, cw: 300, ch: 533 };

  ngOnInit() {
    this.ctx.pick = (k) => this.pick.emit(k);
    this.ctx.moved = (sc) => this.screenChange.emit(sc);
    this.timer = setInterval(() => this.ctx.tick++, 1000);
  }

  ngOnChanges(changes: SimpleChanges) {
    this.ctx.catalog = this.catalog;
    this.ctx.draft = this.draft;
    if (this.media) this.ctx.media = this.media;
    this.ctx.focus = this.focus;
    this.ctx.en = this.en;
    this.ctx.pickable = this.pickable;
    this.ctx.mode = this.mode;
    if (this.mode === 'play') {
      // The demo starts again for another design, another layout, or a screen chosen from outside (not its own move, echoed back).
      const layout = this.ctx.layout();
      if (changes['draft'] || changes['mode'] || layout !== this.ctx.demo.layout || this.screen !== this.ctx.demo.screen) this.ctx.demo = demoStart(layout, this.screen);
      this.ctx.screen = this.ctx.demo.screen;
    } else {
      this.ctx.screen = this.screen;
    }
    if (changes['ledState']) this.showLed(this.ledState);
    if (this.catalog && !this.catalog.resolutions.some((r) => r.id === this.resolutionId)) this.resolutionId = this.catalog.resolutions[0]?.id ?? '';
  }

  ngOnDestroy() { if (this.timer) clearInterval(this.timer); }

  isStaff() { return STAFF_SCREENS.includes(this.ctx.screen); }
  res(): KfResolution | undefined { return this.catalog?.resolutions.find((r) => r.id === this.resolutionId) ?? this.catalog?.resolutions[0]; }

  /**
   * The frame keeps the resolution's shape and fits the .kg-stage it is in. The
   * stage is measured after each drawing and the fit corrected until it holds.
   */
  private readonly fitH = signal(typeof window === 'undefined' ? 480 : Math.max(300, Math.min(569, window.innerHeight - 440)));
  private readonly fitW = signal(240);
  ngAfterViewChecked() { this.fitStage(this.host.nativeElement as HTMLElement); }
  /** The fit is the stage's whole size, whatever the zoom and its scrollbars. */
  private fitStage(el: HTMLElement) {
    const stage = el.closest('.kg-stage')?.getBoundingClientRect();
    if (!stage) return;
    const margin = this.fill ? 0 : BARE_MARGIN;
    const width = Math.round(stage.width) - margin, height = Math.round(stage.height) - margin;
    if (Math.abs(width - this.fitW()) >= 2) setTimeout(() => { this.frameKey = ''; this.fitW.set(width); });
    if (Math.abs(height - this.fitH()) >= 2) setTimeout(() => { this.frameKey = ''; this.fitH.set(height); });
  }
  frame() {
    const r = this.res() ?? { width: 1080, height: 1920 };
    const key = `${r.width}x${r.height}@${this.fitH()}x${this.fitW()}x${this.zoom}`;
    if (key === this.frameKey) return this.frameCache;
    const portrait = r.height >= r.width;
    const w = Math.round(Math.min(this.fitW(), portrait ? Math.round((this.fitH() * r.width) / r.height) : this.fitW()) * this.zoom);
    const h = Math.round((w * r.height) / r.width);
    const design = 1080 / 1920;
    let cw = w, ch = h;
    if (w / h > design + 0.01) { ch = h; cw = Math.round(h * design); }
    this.frameKey = key;
    this.frameCache = { w, h, cw, ch };
    return this.frameCache;
  }
  // ── The simulated states ──
  isOn(id: SimStateId): boolean {
    const st = this.ctx.state;
    if (id.startsWith('pay:')) return st.payment === id.slice(4);
    if (EXTRA_CONDITIONS.includes(id)) return !!st.extra[id];
    return (st as unknown as Record<string, unknown>)[id] === true;
  }
  toggle(id: SimStateId) {
    const st = this.ctx.state;
    if (id.startsWith('pay:')) {
      const v = id.slice(4) as 'success' | 'declined' | 'timeout';
      this.setPayment(st.payment === v ? 'none' : v);
      return;
    }
    if (EXTRA_CONDITIONS.includes(id)) { st.extra[id] = !st.extra[id]; return; }
    const flags = st as unknown as Record<string, boolean>;
    flags[id] = !flags[id];
    if (id === 'processing' && flags[id]) { st.payment = 'none'; this.screenChange.emit('payment'); }
  }
  /** The device step's chip: only its state holds. */
  private showLed(led: string | null) {
    const st = this.ctx.state;
    st.busy = led === 'busy';
    st.processing = led === 'paymentProcessing';
    st.paperOut = led === 'paperOut';
    this.ctx.paused = led === 'paperOut';
  }
  anyOn() { return STATE_GROUPS.some((g) => g.some((x) => this.isOn(x.id))); }
  resetStates() {
    const st = this.ctx.state;
    st.offline = st.busy = st.processing = st.paperOut = st.printerError = false;
    st.payment = 'none';
    st.extra = {};
  }
  stateLabel(st: { id: string; ar?: string; en?: string }) { return st.ar && st.en ? this.s.t(st.ar, st.en) : this.conditionLabel(st.id); }
  conditionLabel(k: string) { const p = this.catalog?.properties.find((x) => x.path === `ledStates.signals.${k}`); return p ? this.s.t(p.label.ar, p.label.en) : k; }

  setPayment(v: 'none' | 'success' | 'declined' | 'timeout') {
    this.ctx.state.payment = v;
    if (v !== 'none') this.ctx.state.processing = false;
    if (v === 'success') this.screenChange.emit('confirmation');
    else if (v === 'declined' || v === 'timeout') this.screenChange.emit('paymentFailed');
  }
}
