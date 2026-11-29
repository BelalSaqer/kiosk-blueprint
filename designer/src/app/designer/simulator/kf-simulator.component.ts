import { AfterViewChecked, Component, ElementRef, EventEmitter, HostBinding, HostListener, Input, OnChanges, OnDestroy, OnInit, Output, SimpleChanges, inject, signal } from '@angular/core';
import { Lang } from '../state/lang';
import { KfMediaBook } from '../core/media';
import { KfCatalog, KfObject, KfProperty, KfResolution } from '../core/models';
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
const SCREEN_ICON: Record<string, string> = {
  welcome: 'welcome', menu: 'menu', addOns: 'addOns', cart: 'cart', payment: 'payment', paymentFailed: 'paymentFailed',
  confirmation: 'confirmation', idle: 'idle', receipt: 'receipt', diagnostics: 'diagnostics', staffLogin: 'access',
  cashier: 'cashier', statusLight: 'statusLed',
};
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
 * The live simulator beside the editor: a kiosk frame at the chosen
 * resolution showing one kiosk screen built from the draft being edited.
 * It reads the very object the fields change, so every keystroke shows at
 * once, outlines the part of the setting being edited (focus), and sends a
 * clicked part's setting back (pick). It can pretend states (offline,
 * declined payment, no paper…) — a simulation, never a hardware test.
 */
@Component({
  selector: 'kf-simulator',
  imports: [KfIconComponent, KfSimCustomerComponent, KfSimCafeComponent, KfSimStaffComponent, KfSimReceiptComponent],
  template: `
    <div class="kf-sim">
      @if (!bare) {
      <div class="kf-sim-bar">
        <h2>{{ s.t('المحاكي', 'Simulator') }}</h2>
        <span class="kf-tip" tabindex="0" [attr.data-tip]="s.t('اضغط حقلًا ليظهر مكانه هنا، أو اضغط جزءًا من الشاشة لتعديله.', 'Click a field to see where it shows, or click a part of the screen to edit it.')">i</span>
        <span class="kf-sim-res" role="group" [attr.aria-label]="s.t('الدقة', 'Resolution')">
          @for (r of catalog?.resolutions ?? []; track r.id) {
            <button type="button" [class.on]="r.id === res()?.id" (click)="setResolution(r.id)" [attr.data-tip]="s.t(r.label.ar, r.label.en)" [attr.aria-label]="s.t(r.label.ar, r.label.en)">
              <i [class.kf-res-wide]="r.width > r.height"></i><small class="ui-ltr">{{ r.width > r.height ? r.width : r.height }}</small>
            </button>
          }
        </span>
      </div>
      }

      <div class="kf-sim-stage">
        @if (!bare) {
        <nav class="kf-sim-screens" [attr.aria-label]="s.t('الشاشة', 'Screen')">
          <div class="kf-sim-sgroup kf-sim-langs" role="group" [attr.aria-label]="s.t('لغة المحاكي', 'Simulator language')">
            <button type="button" [class.on]="!en" (click)="enChange.emit(false)" [attr.data-tip]="s.t('عربي', 'Arabic')" [attr.aria-pressed]="!en">ع</button>
            <button type="button" [class.on]="en" (click)="enChange.emit(true)" [attr.data-tip]="s.t('إنجليزي', 'English')" [attr.aria-pressed]="en">EN</button>
          </div>
          @for (g of screenGroups(); track g.id) {
            <div class="kf-sim-sgroup">
              @for (sc of g.screens; track sc.id) {
                <button type="button" [class.on]="sc.id === screen" (click)="screenChange.emit(sc.id)"
                  [attr.data-tip]="s.t(sc.label.ar, sc.label.en)" [attr.aria-label]="s.t(sc.label.ar, sc.label.en)" [attr.aria-current]="sc.id === screen ? 'page' : null">
                  <kf-ic [name]="screenIcon(sc.id)" /></button>
              }
            </div>
          }
        </nav>
        }

        <div class="kf-sim-kiosk">
          @if (!bare) {
          <!-- The status light on top of the kiosk: the state that wins, in the colour and pattern the design gives it. -->
          <button type="button" class="kf-sim-lamp kf-part" [class.kf-hl]="ctx.on(lampKey(), 'hardware.statusLed.blink')" [class.kf-sim-lamp-off]="!ledOn()"
            (click)="pick.emit(lampKey())" [attr.data-tip]="lampTip()" [attr.aria-label]="lampTip()">
            <i [class.kx-blink]="lampPattern() === 'blink'" [class.kx-pulse]="lampPattern() === 'pulse'" [style.background]="lampColor()" [style.box-shadow]="lampGlow()"></i>
            <span>{{ ledOn() ? conditionLabel(ctx.ledWinner()) : s.t('ضوء الحالة معطّل', 'Status light off') }}</span>
          </button>
          <div class="kf-sim-chrome kf-part" [class.kf-hl]="ctx.on('branding.appName')" (click)="ctx.go($event, 'branding.appName')"
            [style.width.px]="frame().w" [attr.title]="s.t('اسم التطبيق (عنوان النافذة / اسم الأيقونة)', 'App name (window title / launcher name)')">
            <span>{{ appName() }}</span>
          </div>
          }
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
          @if (!bare) {
          <div class="kf-sim-meta"><b>{{ screenName(screen) }}</b> <span class="ui-ltr">· {{ res()?.width }}×{{ res()?.height }} · {{ scalePct() }}%</span></div>
          }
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

      @if (notes().length) {
        <div class="kf-sim-notes">
          @for (n of notes(); track $index) { <p>{{ n }}</p> }
          @if (elsewhere().length) {
            <p class="kf-sim-goto">{{ s.t('يظهر في:', 'Shows on:') }}
              @for (sc of elsewhere(); track sc) { <a (click)="screenChange.emit(sc)">{{ screenName(sc) }}</a> }</p>
          }
        </div>
      }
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
  @Output() enChange = new EventEmitter<boolean>();

  readonly ctx = new SimCtx();
  readonly stateGroups = STATE_GROUPS;
  resolutionId = '1080x1920';
  private timer: ReturnType<typeof setInterval> | null = null;
  private frameKey = '';
  private frameCache = { w: 300, h: 533, cw: 300, ch: 533 };
  private groupsCache: { id: string; ar: string; en: string; screens: KfCatalog['screens'] }[] = [];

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
   * The frame keeps the resolution's shape and fits the column it is in: the
   * whole kiosk shows, with the pickers and notes, without scrolling. The
   * height is measured after each drawing and corrected until it fits.
   */
  private readonly fitH = signal(typeof window === 'undefined' ? 480 : Math.max(300, Math.min(569, window.innerHeight - 440)));
  private readonly fitW = signal(240);
  @HostListener('window:resize') onResize() { if (this.bare) return; this.frameKey = ''; this.fitH.set(Math.max(300, Math.min(569, window.innerHeight - 440))); }
  ngAfterViewChecked() {
    const el = this.host.nativeElement as HTMLElement;
    if (this.bare) { this.fitStage(el); return; }
    const stage = el.querySelector('.kf-sim-stage') as HTMLElement | null;
    const rail = el.querySelector('.kf-sim-screens') as HTMLElement | null;
    // The kiosk's frame (and its 7px bezel) beside the screens' rail.
    const width = stage && rail ? Math.max(150, stage.clientWidth - rail.offsetWidth - 8 - 16) : 0;
    if (width && Math.abs(width - this.fitW()) >= 2) setTimeout(() => { this.frameKey = ''; this.fitW.set(width); });
    const column = el.closest('.kf-aside') as HTMLElement | null;
    const card = el.closest('.kf-sim-card') as HTMLElement | null;
    if (!column || !card) return;
    const spare = column.clientHeight - card.getBoundingClientRect().height;
    const cur = this.fitH();
    const next = Math.max(220, Math.min(569, Math.round(spare < 0 ? cur + spare - 2 : spare > 14 ? cur + spare - 8 : cur)));
    if (Math.abs(next - cur) >= 3) setTimeout(() => { this.frameKey = ''; this.fitH.set(next); });
  }
  /** Bare: the fit is the stage's whole size, whatever the zoom and its scrollbars. */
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
    const w = Math.round(Math.min(this.fitW(), portrait ? Math.round((this.fitH() * r.width) / r.height) : this.bare ? this.fitW() : 352) * this.zoom);
    const h = Math.round((w * r.height) / r.width);
    const design = 1080 / 1920;
    let cw = w, ch = h;
    if (w / h > design + 0.01) { ch = h; cw = Math.round(h * design); }
    this.frameKey = key;
    this.frameCache = { w, h, cw, ch };
    return this.frameCache;
  }
  scalePct() { const r = this.res(); return r ? Math.round((this.frame().ch / Math.max(r.height, 1)) * 100) : 0; }

  appName() {
    const v = this.ctx.v('branding.appName') as { ar?: string; en?: string } | undefined;
    return (this.en ? v?.en || v?.ar : v?.ar || v?.en) || 'Kiosk';
  }

  setResolution(id: string) { this.resolutionId = id; this.frameKey = ''; }
  screenIcon(id: string) { return SCREEN_ICON[id] ?? 'userScreens'; }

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

  // ── The status light on top ──
  ledOn() { return this.ctx.b('hardware.statusLed.enabled'); }
  /** The setting the lamp opens: the winning state's light, or the light itself while it is off. */
  lampKey() { return this.ledOn() ? `ledStates.signals.${this.ctx.ledWinner()}` : 'hardware.statusLed.enabled'; }
  lampColor() { return this.ledOn() ? this.ctx.signal(this.ctx.ledWinner()).color : '#4b5563'; }
  lampGlow() {
    if (!this.ledOn()) return 'none';
    const col = this.ctx.signal(this.ctx.ledWinner()).color;
    return `0 0 10px 2px ${col}, 0 0 3px ${col}`;
  }
  /** Blinking is drawn only when the light is set as able to blink, as on the status-light screen. */
  lampPattern() { return this.ledOn() && this.ctx.b('hardware.statusLed.blink') ? this.ctx.signal(this.ctx.ledWinner()).pattern : 'solid'; }
  lampTip() {
    const t = (ar: string, en: string) => this.s.t(ar, en);
    if (!this.ledOn()) return t('ضوء الحالة معطّل — اضغط لتفعيله', 'The status light is off — press to turn it on');
    const win = this.ctx.ledWinner();
    const sig = this.ctx.signal(win);
    const pattern = sig.pattern === 'blink' ? t('وميض', 'blink') : sig.pattern === 'pulse' ? t('نبض', 'pulse') : t('ثابت', 'solid');
    return `${t('ضوء الحالة', 'Status light')}: ${this.conditionLabel(win)} · ${sig.color} · ${pattern}\n${t('اضغط لتغيير لونه', 'Press to change its colour')}`;
  }

  screenGroups() {
    const list = this.catalog?.screens ?? [];
    if (this.groupsCache.length && this.groupsCache.reduce((n, g) => n + g.screens.length, 0) === list.length) return this.groupsCache;
    const groups = [
      { id: 'user', ar: 'شاشات الزبون', en: 'Customer screens' },
      { id: 'supervisor', ar: 'شاشات الموظف', en: 'Staff screens' },
      { id: 'hardware', ar: 'الأجهزة', en: 'Hardware' },
    ];
    const known = groups.map((g) => g.id);
    this.groupsCache = [
      ...groups.map((g) => ({ ...g, screens: list.filter((x) => x.audience === g.id) })),
      { id: 'other', ar: 'أخرى', en: 'Other', screens: list.filter((x) => !known.includes(x.audience)) },
    ].filter((g) => g.screens.length);
    return this.groupsCache;
  }
  conditionLabel(k: string) { const p = this.catalog?.properties.find((x) => x.path === `ledStates.signals.${k}`); return p ? this.s.t(p.label.ar, p.label.en) : k; }
  screenName(id: string) { const sc = this.catalog?.screens.find((x) => x.id === id); return sc ? this.s.t(sc.label.ar, sc.label.en) : id; }

  setPayment(v: 'none' | 'success' | 'declined' | 'timeout') {
    this.ctx.state.payment = v;
    if (v !== 'none') this.ctx.state.processing = false;
    if (v === 'success') this.screenChange.emit('confirmation');
    else if (v === 'declined' || v === 'timeout') this.screenChange.emit('paymentFailed');
  }

  private focusedProp(): KfProperty | undefined {
    return this.focus ? this.catalog?.properties.find((p) => p.path === this.focus) : undefined;
  }

  /** The other screens the focused setting shows on, when it is not on this one. */
  elsewhere(): string[] {
    const p = this.focusedProp();
    if (!p?.screens?.length || p.screens.includes(this.screen)) return [];
    return p.screens;
  }

  /** Under the simulator: what the screen cannot show about the setting being edited. */
  notes(): string[] {
    const p = this.focusedProp();
    if (!p) return [];
    const t = (ar: string, en: string) => this.s.t(ar, en);
    const name = `«${t(p.label.ar, p.label.en)}»`;
    const out: string[] = [];
    if (!p.screens?.length) {
      out.push(p.path.startsWith('hardware.') ? t(`${name} لا يظهر للزبون: يخص الجهاز المتصل بالكشك.`, `${name} is not shown to the customer: it is about the device attached to the kiosk.`)
        : t(`${name} لا يظهر على شاشات الكشك.`, `${name} does not show on the kiosk's screens.`));
      if (p.help) out.push(t(p.help.ar, p.help.en));
    } else if (!p.screens.includes(this.screen)) {
      out.push(t(`${name} لا يظهر في هذه الشاشة.`, `${name} is not on this screen.`));
    }
    if (p.type === 'int' && /Seconds$|Minutes$/.test(p.path) && p.screens?.length)
      out.push(t('المحاكي يعرض المدة ويعدّها، لكنه لا ينتقل بين الشاشات وحده.', 'The simulator shows and counts the time, but does not move between screens by itself.'));
    if (p.path.startsWith('ledStates.') && !this.ctx.b('hardware.statusLed.blink'))
      out.push(t('الضوء مضبوط على أنه لا يومض: الوميض والنبض يظهران ثابتين.', 'The light is set as unable to blink: blink and pulse show solid.'));
    if ((p.path.startsWith('receipts.') || p.path === 'branding.logoPrint') && !this.ctx.b('hardware.printer.enabled'))
      out.push(t('الطابعة معطّلة: لا تُطبع فاتورة على هذا الكشك.', 'The printer is off: no invoice is printed at this kiosk.'));
    if (p.path === 'userScreens.welcome.showLanguageSwitch' && this.ctx.languages().length < 2)
      out.push(t('للكشك لغة واحدة: لا يظهر زر اللغة.', 'The kiosk has one language: no language switch shows.'));
    return out;
  }
}
