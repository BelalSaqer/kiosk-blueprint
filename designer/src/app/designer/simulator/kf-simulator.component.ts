import {
  AfterViewChecked,
  Component,
  ElementRef,
  EventEmitter,
  HostBinding,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  Output,
  SimpleChanges,
  inject,
  signal,
  ChangeDetectionStrategy,
} from '@angular/core';
import { KfMediaBook } from '../core/media';
import { KfCatalog, KfObject, KfResolution } from '../core/models';
import { SimCtx } from './sim-context';
import { demoStart } from './sim-demo';
import { STAFF_SCREENS, SimStateId, pretendState } from './sim-states';
import { KfSimCafeComponent } from './sim-cafe.component';
import { KfSimCustomerComponent } from './sim-customer.component';
import { KfSimReceiptComponent } from './sim-receipt.component';
import { KfSimStaffComponent } from './sim-staff.component';

/** The room kept around the device (its bezel and a margin). */
const STAGE_MARGIN = 48;

/**
 * The live kiosk preview: one kiosk screen built from the draft being edited,
 * sized to the .kg-stage around it (the page draws the controls). It reads the
 * very object the fields change, so every keystroke shows at once, outlines the
 * part of the setting being edited (focus), and sends a tapped part's setting
 * back (pick). It can pretend a state (offline, declined payment, no paper…):
 * a simulation, never a hardware test.
 */
@Component({
  selector: 'kf-simulator',
  imports: [KfSimCustomerComponent, KfSimCafeComponent, KfSimStaffComponent, KfSimReceiptComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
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
    </div>
  `,
})
export class KfSimulatorComponent implements OnInit, OnChanges, OnDestroy, AfterViewChecked {
  private readonly host = inject(ElementRef<HTMLElement>);
  @Input({ required: true }) catalog: KfCatalog | null = null;
  /** The draft being edited: the same object the fields change. */
  @Input({ required: true }) draft: KfObject = {};
  @Input() media: KfMediaBook | null = null;
  /** The setting being edited or hovered. */
  @Input() focus: string | null = null;
  @Input() en = false;
  @Input() screen = 'welcome';
  /** The screen alone fills the .kg-stage edge to edge, with no frame (the device step's kiosk drawing). */
  @Input() fill = false;
  @HostBinding('class.kf-sim-fill') get fillClass() {
    return this.fill;
  }
  /** The device's size against its fit; view only. */
  @Input() zoom = 1;
  /** Which parts react to a tap (the guided editor's rule); unset, every part does. */
  @Input() pickable: ((key: string) => boolean) | null = null;
  /** pick (default): taps open settings; play: taps walk through the kiosk with a small cart, and never pick. */
  @Input() mode: 'pick' | 'play' = 'pick';
  /** A status-light state to show (the device step's chips): the matching simulated state, and paper-out pauses the kiosk. */
  @Input() ledState: string | null = null;
  /** A state to pretend (the guided preview's menu): only that one holds; a payment's result opens its screen. */
  @Input() pretend: SimStateId | null = null;
  @Output() pick = new EventEmitter<string>();
  @Output() screenChange = new EventEmitter<string>();

  readonly ctx = new SimCtx();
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
      if (changes['draft'] || changes['mode'] || layout !== this.ctx.demo.layout || this.screen !== this.ctx.demo.screen)
        this.ctx.demo = demoStart(layout, this.screen);
      this.ctx.screen = this.ctx.demo.screen;
    } else {
      this.ctx.screen = this.screen;
    }
    if (changes['ledState']) this.showLed(this.ledState);
    if (changes['pretend']) {
      const to = pretendState(this.ctx.state, this.pretend);
      // Told after this check, so the page that chose the state can change its own screen.
      if (to) queueMicrotask(() => this.screenChange.emit(to));
    }
    if (this.catalog && !this.catalog.resolutions.some((r) => r.id === this.resolutionId))
      this.resolutionId = this.catalog.resolutions[0]?.id ?? '';
  }

  ngOnDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  isStaff() {
    return STAFF_SCREENS.includes(this.ctx.screen);
  }
  res(): KfResolution | undefined {
    return this.catalog?.resolutions.find((r) => r.id === this.resolutionId) ?? this.catalog?.resolutions[0];
  }

  /**
   * The frame keeps the resolution's shape and fits the .kg-stage it is in. The
   * stage is measured after each drawing and the fit corrected until it holds.
   */
  private readonly fitH = signal(typeof window === 'undefined' ? 480 : Math.max(300, Math.min(569, window.innerHeight - 440)));
  private readonly fitW = signal(240);
  ngAfterViewChecked() {
    this.fitStage(this.host.nativeElement as HTMLElement);
  }
  /** The fit is the stage's whole size, whatever the zoom and its scrollbars. */
  private fitStage(el: HTMLElement) {
    const stage = el.closest('.kg-stage')?.getBoundingClientRect();
    // A hidden stage (the phone's other tab) has no size: keep the last fit.
    if (!stage || !stage.width || !stage.height) return;
    const margin = this.fill ? 0 : STAGE_MARGIN;
    const width = Math.round(stage.width) - margin,
      height = Math.round(stage.height) - margin;
    if (Math.abs(width - this.fitW()) >= 2)
      setTimeout(() => {
        this.frameKey = '';
        this.fitW.set(width);
      });
    if (Math.abs(height - this.fitH()) >= 2)
      setTimeout(() => {
        this.frameKey = '';
        this.fitH.set(height);
      });
  }
  frame() {
    const r = this.res() ?? { width: 1080, height: 1920 };
    const key = `${r.width}x${r.height}@${this.fitH()}x${this.fitW()}x${this.zoom}`;
    if (key === this.frameKey) return this.frameCache;
    const portrait = r.height >= r.width;
    const w = Math.round(Math.min(this.fitW(), portrait ? Math.round((this.fitH() * r.width) / r.height) : this.fitW()) * this.zoom);
    const h = Math.round((w * r.height) / r.width);
    const design = 1080 / 1920;
    let cw = w,
      ch = h;
    if (w / h > design + 0.01) {
      ch = h;
      cw = Math.round(h * design);
    }
    this.frameKey = key;
    this.frameCache = { w, h, cw, ch };
    return this.frameCache;
  }

  /** The device step's chip: only its state holds. */
  private showLed(led: string | null) {
    const st = this.ctx.state;
    st.busy = led === 'busy';
    st.processing = led === 'paymentProcessing';
    st.paperOut = led === 'paperOut';
    this.ctx.paused = led === 'paperOut';
  }
}
