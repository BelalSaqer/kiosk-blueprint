import { Component, HostListener, computed, inject, input, output, signal, ChangeDetectionStrategy } from '@angular/core';
import { Lang } from '../../state/lang';
import { getPath } from '../../core/catalog';
import { KfEditorSession } from '../../state/session';
import { KfUnseen } from '../../state/unseen';
import { guidedPickable } from '../../core/all-settings';
import { localNumber } from '../../core/numbers';
import { KfSimulatorComponent } from '../../simulator/kf-simulator.component';
import { playHint } from '../../simulator/sim-demo';
import { STATE_GROUPS, SimStateId, stateShownOn, statesFor } from '../../simulator/sim-states';
import { KfWords } from '../../core/models';
import { KfIconComponent } from '../../shared/kf-icon.component';
import { KfLargeDirective } from '../../shared/kf-large.directive';
import { KfSheetComponent } from '../../shared/kf-sheet.component';

/** The kiosk screens the preview offers. */
const CHIPS = [
  { id: 'welcome', ar: 'الترحيب', en: 'Welcome' },
  { id: 'menu', ar: 'المنيو', en: 'Menu' },
  { id: 'addOns', ar: 'الإضافات', en: 'Add-ons' },
  { id: 'cart', ar: 'السلة', en: 'Cart' },
  { id: 'payment', ar: 'الدفع', en: 'Payment' },
  { id: 'receipt', ar: 'الفاتورة', en: 'Receipt' },
];
const ZOOM_MIN = 0.5,
  ZOOM_MAX = 2,
  ZOOM_STEP = 0.25;

/** The guided editor's preview column: the kiosk, its language and zoom, and the screens to look at. */
@Component({
  selector: 'aside[kfGuidedPreview]',
  imports: [KfSimulatorComponent, KfIconComponent, KfSheetComponent],
  hostDirectives: [KfLargeDirective],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="kg-tools">
      <button type="button" class="ui-btn ui-btn-light kg-back-edit" (click)="large.close()"><span aria-hidden="true">{{ s.arabic() ? '→' : '←' }}</span> {{ s.t('العودة للتعديل', 'Back to editing') }}</button>
      <!-- Narrow layouts: the kiosk screen to look at, from a sheet (the chips under the device on a wide one). -->
      <span class="kg-screen-pick">
        <button type="button" class="ui-btn ui-btn-light" aria-haspopup="dialog" [attr.aria-expanded]="screens()" (click)="screens.set(!screens())"
          [attr.aria-label]="s.t('شاشة الكشك: ', 'Kiosk screen: ') + screenName()">{{ screenName() }} <kf-ic name="chevronDown" /></button>
        @if (screens()) {
          <kf-sheet [anchored]="true" [label]="s.t('شاشة الكشك', 'Kiosk screen')" [closeLabel]="s.t('إغلاق', 'Close')" (closed)="screens.set(false)">
            <div class="kg-pick-list">
              @for (c of chips; track c.id) {
                <button type="button" [class.on]="screen() === c.id" [attr.aria-pressed]="screen() === c.id" (click)="screens.set(false); chip.emit(c.id)">{{ s.t(c.ar, c.en) }}</button>
              }
            </div>
          </kf-sheet>
        }
      </span>
      <span class="kg-seg" role="group" [attr.aria-label]="s.t('لغة المعاينة', 'Preview language')">
        <button type="button" [class.on]="!session.en()" [attr.aria-pressed]="!session.en()" (click)="session.en.set(false)" aria-label="عربي"><span class="kg-wide">عربي</span><span class="kg-narrow">ع</span></button>
        <button type="button" [class.on]="session.en()" [attr.aria-pressed]="session.en()" (click)="session.en.set(true)" aria-label="English"><span class="kg-wide">English</span><span class="kg-narrow">EN</span></button>
      </span>
      <span class="kg-zoom" role="group" [attr.aria-label]="s.t('تكبير المعاينة', 'Preview zoom')">
        <button type="button" (click)="zoomBy(-1)" [disabled]="zoom() <= zoomMin" [attr.aria-label]="s.t('تصغير', 'Zoom out')">−</button>
        <button type="button" (click)="zoom.set(1)" [attr.aria-label]="s.t('رجوع إلى ١٠٠٪', 'Back to 100%')">{{ zoomLabel() }}</button>
        <button type="button" (click)="zoomBy(1)" [disabled]="zoom() >= zoomMax" [attr.aria-label]="s.t('تكبير', 'Zoom in')">+</button>
      </span>
      @if (mode() === 'pick') {
        <!-- Pretend one state on the preview (a simulation, never a hardware test): a popover, a bottom sheet on a phone. -->
        <span class="kg-state-pick" [class.on]="shownState() !== null">
          <button type="button" class="kg-state-btn" aria-haspopup="dialog" [attr.aria-expanded]="states()" (click)="states.set(!states())"
            [attr.aria-label]="s.t('معاينة حالة: ', 'Preview a state: ') + shownName()"
            [attr.title]="s.t('معاينة حالة — محاكاة، ليست اختبارًا للأجهزة', 'Preview a state — a simulation, not a hardware test')">
            <kf-ic name="simulate" /><span class="kg-state-text">{{ s.t('معاينة حالة: ', 'Preview a state: ') + shownName() }}</span><kf-ic name="chevronDown" /></button>
          @if (states()) {
            <kf-sheet [anchored]="true" [label]="s.t('معاينة حالة', 'Preview a state')" [closeLabel]="s.t('إغلاق', 'Close')" (closed)="states.set(false)">
              <p class="kg-pick-note">{{ s.t('محاكاة، ليست اختبارًا للأجهزة.', 'A simulation, not a hardware test.') }}</p>
              <div class="kg-pick-list">
                <button type="button" [class.on]="shownState() === null" [attr.aria-pressed]="shownState() === null" (click)="choose('')">{{ s.t('عادي', 'Normal') }}</button>
                @for (g of stateGroups(); track g.label.en) {
                  <b class="kg-pick-group">{{ s.t(g.label.ar, g.label.en) }}</b>
                  @for (st of g.states; track st.id) {
                    <button type="button" [class.on]="shownState() === st.id" [attr.aria-pressed]="shownState() === st.id" (click)="choose(st.id)">{{ stateLabel(st) }}</button>
                  }
                }
              </div>
            </kf-sheet>
          }
        </span>
      }
      <button type="button" class="ui-btn ui-btn-light kg-expand" (click)="enlarge()" [attr.aria-label]="s.t('تكبير المعاينة', 'Enlarge the preview') + (dot() ? s.t('، فيها تغيير جديد', ', new change') : '')"
        ><span aria-hidden="true">⛶</span> <span class="kg-expand-text">{{ s.t('تكبير المعاينة', 'Enlarge the preview') }}</span>@if (dot()) {<i class="kg-dot"></i>}</button>
    </div>
    <div class="kg-stage" [inert]="large.small()">
      <kf-simulator [margin]="large.margin()" [zoom]="zoom()" [pretend]="shownState()" [catalog]="session.catalog()" [draft]="session.draft" [media]="session.media" [focus]="focus()"
        [en]="en()" [screen]="screen()" [mode]="mode()" [pickable]="pickAll() ? null : pickable" (pick)="picked($event)" (screenChange)="screenChange.emit($event)" />
    </div>
    @if (mode() === 'play') {
      <p class="kg-demo" role="note"><b>{{ s.t('تجربة', 'Demo') }}</b>{{ hint() }}</p>
    }
    <nav class="kg-chips" [attr.aria-label]="s.t('شاشة الكشك', 'Kiosk screen')">
      @for (c of chips; track c.id) {
        <button type="button" [class.on]="screen() === c.id" [attr.aria-pressed]="screen() === c.id" (click)="chip.emit(c.id)">{{ s.t(c.ar, c.en) }}</button>
      }
    </nav>
  `,
})
export class KfGuidedPreviewComponent {
  readonly session = inject(KfEditorSession);
  readonly s = inject(Lang);

  /** The screen shown; the page chooses it, as steps and fields change. */
  readonly screen = input.required<string>();
  /** The setting outlined, and the language shown (a hovered field's, for a moment). */
  readonly focus = input<string | null>(null);
  readonly en = input(false);
  /** pick: a tap opens the part's step; play (Review): taps walk through the kiosk. */
  readonly mode = input<'pick' | 'play'>('pick');
  /** All settings: every part answers a tap (no guided rule). */
  readonly pickAll = input(false);
  readonly pick = output<string>();
  readonly screenChange = output<string>();
  readonly chip = output<string>();

  readonly chips = CHIPS;
  readonly zoomMin = ZOOM_MIN;
  readonly zoomMax = ZOOM_MAX;
  /** The preview over the whole window. */
  readonly large = inject(KfLargeDirective);
  private readonly unseen = inject(KfUnseen);
  /** The small preview: a change shows on another screen than this one. */
  readonly dot = computed(() => this.large.small() && this.unseen.any());
  readonly zoom = signal(1);
  /** The open menus: the kiosk screens, the states. */
  readonly screens = signal(false);
  readonly states = signal(false);
  readonly screenName = computed(() => {
    const c = CHIPS.find((x) => x.id === this.screen());
    return c ? this.s.t(c.ar, c.en) : this.s.t('شاشة أخرى', 'Other screen');
  });
  /** The state's name on its button ("Normal" with none). */
  readonly shownName = computed(() => {
    const id = this.shownState();
    const st = id ? STATE_GROUPS.flatMap((g) => g.states).find((x) => x.id === id) : null;
    return st ? this.stateLabel(st) : this.s.t('عادي', 'normal');
  });
  /** The state pretended on the preview (null: the kiosk as it normally is); not part of the design. */
  readonly pretend = signal<SimStateId | null>(null);
  /** The states offered on the screen shown: the light's only on the staff screens, the one place it shows. */
  readonly stateGroups = computed(() => statesFor(this.screen()));
  /** The state the kiosk shows: the one chosen, while editing and where the screen can show it. */
  readonly shownState = computed(() => (this.mode() === 'pick' ? stateShownOn(this.screen(), this.pretend()) : null));
  /** Only parts with somewhere to go react to a tap (a step, or an All settings page) (the answer per key is kept until the catalog changes). */
  private readonly pickCache = new Map<string, boolean>();
  private pickCatalog: unknown = null;
  readonly pickable = (key: string): boolean => {
    const c = this.session.catalog();
    if (!c) return false;
    if (c !== this.pickCatalog) {
      this.pickCatalog = c;
      this.pickCache.clear();
    }
    let v = this.pickCache.get(key);
    if (v === undefined) {
      v = guidedPickable(c, key);
      this.pickCache.set(key, v);
    }
    return v;
  };
  /** What to try on the screen the demo shows, with the kiosk's own words. */
  readonly hint = computed(() => {
    this.session.tick();
    const layout = getPath(this.session.draft, 'branding.layout') === 'cafe' ? 'cafe' : 'restaurant';
    return playHint(layout, this.screen(), this.s.arabic(), getPath(this.session.draft, 'hardware.payment.enabled') !== false);
  });
  readonly zoomLabel = computed(() => localNumber(this.zoom() * 100, this.s.arabic()) + this.s.t('٪', '%'));

  /** Opened with the dot on: on a screen that shows the change. */
  enlarge() {
    const screen = this.dot() ? this.unseen.next() : null;
    this.large.open();
    if (screen) this.chip.emit(screen);
  }

  /** A part tapped: back to the fields, which show it. */
  picked(key: string) {
    this.large.full.set(false);
    this.pick.emit(key);
  }

  @HostListener('document:keydown.escape') close() {
    if (this.screens() || this.states()) return;
    this.large.close();
  }

  choose(value: string) {
    this.pickState(value);
    this.states.set(false);
  }

  /** A state chosen in the menu ("" is the normal kiosk). */
  pickState(value: string) {
    const all = STATE_GROUPS.flatMap((g) => g.states.map((s) => s.id));
    this.pretend.set(all.find((id) => id === value) ?? null);
  }

  /** A state's name; a status-light condition takes its name from the catalog, as the light's settings show it. */
  stateLabel(st: { id: SimStateId; label: KfWords | null }): string {
    if (st.label) return this.s.t(st.label.ar, st.label.en);
    const p = this.session.catalog()?.properties.find((x) => x.path === `ledStates.signals.${st.id}`);
    return p ? this.s.t(p.label.ar, p.label.en) : st.id;
  }

  zoomBy(steps: number) {
    this.zoom.update((z) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z + steps * ZOOM_STEP)));
  }
}
