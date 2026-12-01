import { Component, HostListener, computed, inject, input, output, signal } from '@angular/core';
import { Lang } from '../../state/lang';
import { getPath } from '../../core/catalog';
import { KfEditorSession } from '../../state/session';
import { guidedPickable } from '../../core/all-settings';
import { localNumber } from '../../core/numbers';
import { KfSimulatorComponent } from '../../simulator/kf-simulator.component';
import { playHint } from '../../simulator/sim-demo';
import { STATE_GROUPS, SimStateId, stateShownOn, statesFor } from '../../simulator/sim-states';
import { KfWords } from '../../core/models';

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
  imports: [KfSimulatorComponent],
  host: { '[class.kg-preview-full]': 'full()' },
  template: `
    <div class="kg-tools">
      <button type="button" class="ui-btn ui-btn-light kg-back-edit" (click)="full.set(false)"><span aria-hidden="true">{{ s.arabic() ? '→' : '←' }}</span> {{ s.t('العودة للتعديل', 'Back to editing') }}</button>
      <span class="kg-seg" role="group" [attr.aria-label]="s.t('لغة المعاينة', 'Preview language')">
        <button type="button" [class.on]="!session.en()" [attr.aria-pressed]="!session.en()" (click)="session.en.set(false)">عربي</button>
        <button type="button" [class.on]="session.en()" [attr.aria-pressed]="session.en()" (click)="session.en.set(true)">English</button>
      </span>
      <span class="kg-zoom" role="group" [attr.aria-label]="s.t('تكبير المعاينة', 'Preview zoom')">
        <button type="button" (click)="zoomBy(-1)" [disabled]="zoom() <= zoomMin" [attr.aria-label]="s.t('تصغير', 'Zoom out')">−</button>
        <button type="button" (click)="zoom.set(1)" [attr.aria-label]="s.t('رجوع إلى ١٠٠٪', 'Back to 100%')">{{ zoomLabel() }}</button>
        <button type="button" (click)="zoomBy(1)" [disabled]="zoom() >= zoomMax" [attr.aria-label]="s.t('تكبير', 'Zoom in')">+</button>
      </span>
      @if (mode() === 'pick') {
        <!-- Pretend one state on the preview (a simulation, never a hardware test). -->
        <label class="kg-state-pick" [class.on]="shownState() !== null">
          <span class="kg-sr">{{ s.t('معاينة حالة', 'Preview a state') }}</span>
          <select [value]="shownState() ?? ''" (change)="pickState($any($event.target).value)"
            [attr.title]="s.t('معاينة حالة — محاكاة، ليست اختبارًا للأجهزة', 'Preview a state — a simulation, not a hardware test')">
            <option value="">{{ s.t('معاينة حالة: عادي', 'Preview a state: normal') }}</option>
            @for (g of stateGroups(); track g.label.en) {
              <optgroup [label]="s.t(g.label.ar, g.label.en)">
                @for (st of g.states; track st.id) { <option [value]="st.id" [selected]="shownState() === st.id">{{ stateLabel(st) }}</option> }
              </optgroup>
            }
          </select>
        </label>
      }
      <button type="button" class="ui-btn ui-btn-light kg-expand" (click)="full.set(true)"><span aria-hidden="true">⛶</span> {{ s.t('تكبير المعاينة', 'Enlarge the preview') }}</button>
    </div>
    <div class="kg-stage">
      <kf-simulator [zoom]="zoom()" [pretend]="shownState()" [catalog]="session.catalog()" [draft]="session.draft" [media]="session.media" [focus]="focus()"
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
  /** The preview over the whole window (portrait only). */
  readonly full = signal(false);
  readonly zoom = signal(1);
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

  /** A part tapped: back to the fields, which show it. */
  picked(key: string) {
    this.full.set(false);
    this.pick.emit(key);
  }

  @HostListener('document:keydown.escape') close() {
    this.full.set(false);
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
