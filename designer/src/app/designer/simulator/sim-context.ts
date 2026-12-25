import { catalogSeconds, fontFamily, getPath, paletteOf, pickWords, safeColor } from '../core/catalog';
import { KfMediaBook, mediaIdOf } from '../core/media';
import { KfCatalog, KfJson, KfObject, KfProperty } from '../core/models';
import { arabicDigits } from '../core/numbers';
import { DemoLayout, DemoState, cartCount, cartTotal, demoStart, demoStep, money } from './sim-demo';

/** What the simulator pretends is happening. Never a hardware test. */
export interface SimState {
  offline: boolean;
  busy: boolean;
  processing: boolean;
  paperOut: boolean;
  printerError: boolean;
  payment: 'none' | 'success' | 'declined' | 'timeout';
  /** Further status-light conditions, ticked on the status light screen. */
  extra: Record<string, boolean>;
}

export const newSimState = (): SimState => ({
  offline: false,
  busy: false,
  processing: false,
  paperOut: false,
  printerError: false,
  payment: 'none',
  extra: {},
});

/**
 * Everything a simulated screen reads: the design being edited (the very
 * object the fields change), the setting being edited, the language shown
 * and the simulated state. Each screen asks it for texts and colours, and
 * every part of a screen asks it whether it is outlined (on) and tells it
 * when it is clicked (go).
 */
export class SimCtx {
  catalog: KfCatalog | null = null;
  draft: KfObject = {};
  media = new KfMediaBook();
  /** The setting being edited or hovered (its path). */
  focus: string | null = null;
  en = false;
  screen = 'welcome';
  state: SimState = newSimState();
  /** Seconds since the simulator opened (carousels, countdowns). */
  tick = 0;
  pick: (key: string) => void = () => {};
  /** pick: a tap opens the part's setting; play: taps walk through the kiosk with a small cart (Review's demo). */
  mode: 'pick' | 'play' = 'pick';
  get play() {
    return this.mode === 'play';
  }
  demo: DemoState = demoStart('restaurant', 'welcome');
  /** Play: the demo went to another screen. */
  moved: (screen: string) => void = () => {};
  /** The kiosk stopped taking orders (the device step's «نفد الورق»). */
  paused = false;

  private varsKey = '';
  private varsCache: Record<string, string> = {};

  // ── Values ──
  v(path: string): KfJson | undefined {
    return getPath(this.draft, path);
  }
  b(path: string): boolean {
    return this.v(path) === true;
  }
  n(path: string, fallback: number): number {
    const x = this.v(path);
    return typeof x === 'number' ? x : fallback;
  }
  /** Seconds from the design within the catalog's limits, as the kiosk reads them (before the catalog loads: the value, else [fallback]). */
  seconds(path: string, fallback: number): number {
    return this.catalog ? catalogSeconds(this.catalog, this.draft, path) : this.n(path, fallback);
  }
  s(path: string, fallback = ''): string {
    const x = this.v(path);
    return typeof x === 'string' ? x : fallback;
  }
  prop(path: string): KfProperty | undefined {
    return this.catalog?.properties.find((p) => p.path === path);
  }

  /** A text setting as the kiosk shows it: the shown language, else the other one, else the kiosk's own default. */
  t(path: string): string {
    return pickWords(this.v(path), this.en) || pickWords(this.prop(path)?.default, this.en);
  }
  /** The kiosk's built-in words. */
  L(ar: string, en: string): string {
    return this.en ? en : ar;
  }
  /** A number as the customer reads it (Kx.number in the kiosk): Arabic-Indic digits in Arabic. */
  num(n: number): string {
    return this.en ? String(n) : arabicDigits(String(n));
  }

  /**
   * An amount as the kiosk's screens write it (lib/order/money.dart): Arabic-Indic digits and "٫" in
   * Arabic, Latin in English. The riyal sign is drawn beside it, on its left (<i class="kb-sar">).
   * The amount is in halalas.
   */
  price(halalas: number, prefix = ''): string {
    const s = prefix + money(halalas);
    return this.en ? s : arabicDigits(s).replace('.', '٫');
  }

  // ── The two-way key ──
  on(...keys: string[]): boolean {
    return !this.play && this.focus !== null && keys.includes(this.focus);
  }
  /** Which parts react to a tap; null (the full editor) means every part. */
  pickable: ((key: string) => boolean) | null = null;
  can(key: string): boolean {
    return !this.play && (!this.pickable || this.pickable(key));
  }
  /** A part tapped: pick opens its setting; play does what the kiosk does (action), or lets the part around it answer. */
  go(ev: Event, key: string, action?: string) {
    if (this.play) {
      if (action) this.act(ev, action);
      return;
    }
    ev.stopPropagation(); // A part that doesn't react doesn't pass the tap to the part around it either.
    if (this.can(key)) this.pick(key);
  }

  // ── The payment device ──
  /** Card payment is on unless the design turns the payment device off. */
  cardOn(): boolean {
    return this.v('hardware.payment.enabled') !== false;
  }
  /** The card option's line, as the chosen payment device asks. */
  cardHint(): string {
    return this.s('hardware.payment.provider') === 'built-in-reader'
      ? this.L('قرّب البطاقة من الجهاز', 'Hold your card to the kiosk')
      : this.L('قرّب البطاقة من جهاز الدفع', 'Hold your card to the payment device');
  }

  // ── Play ──
  layout(): DemoLayout {
    return this.s('branding.layout', 'restaurant') === 'cafe' ? 'cafe' : 'restaurant';
  }
  /** A tap in play mode; in pick mode nothing happens and the tap goes on to the part around it. */
  act(ev: Event, action: string) {
    if (!this.play) return;
    ev.stopPropagation();
    this.demo = demoStep(this.demo, action);
    if (this.demo.screen !== this.screen) {
      this.screen = this.demo.screen;
      this.moved(this.screen);
    }
  }
  /** The cart's numbers in play; the fixed screens' own numbers in pick. */
  count(fixed: number): number {
    return this.play ? cartCount(this.demo.cart) : fixed;
  }
  total(fixed: number): number {
    return this.play ? cartTotal(this.demo.cart) : fixed;
  }
  inCart(id: string): number {
    return this.demo.cart.filter((l) => l.id === id).reduce((n, l) => n + l.qty, 0);
  }

  // ── Looks ──
  logoUrl(): string | null {
    const id = mediaIdOf(this.v('branding.logo'));
    return id ? this.media.url(id) : null;
  }
  printLogoUrl(): string | null {
    const id = mediaIdOf(this.v('branding.logoPrint'));
    return id ? this.media.url(id) : this.logoUrl();
  }
  brandName(): string {
    return this.t('branding.brandName');
  }
  languages(): string[] {
    const l = this.v('localization.languages');
    return Array.isArray(l) ? l.filter((x): x is string => typeof x === 'string') : ['ar', 'en'];
  }

  /** The design's colours and fonts as CSS variables (the same object while they stay the same). */
  vars(): Record<string, string> {
    const p = paletteOf(this.draft);
    const latin = fontFamily(this.v('branding.fonts.latin'), 'Rubik');
    const arabic = fontFamily(this.v('branding.fonts.arabic'), 'Almarai');
    const out: Record<string, string> = {};
    for (const [k, val] of Object.entries(p)) out['--k-' + k.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())] = val;
    out['--k-font'] = this.en ? `${latin}, ${arabic}, sans-serif` : `${arabic}, ${latin}, sans-serif`;
    out['--k-font-latin'] = `${latin}, sans-serif`;
    // The café screens set their names and figures in a serif, as the café kiosk does.
    out['--k-font-display'] = `'Bodoni Moda', ${latin}, serif`;
    const key = JSON.stringify(out);
    if (key !== this.varsKey) {
      this.varsKey = key;
      this.varsCache = out;
    }
    return this.varsCache;
  }

  // ── The status light ──
  /** The status-light conditions that hold in the simulation. */
  activeConditions(): string[] {
    const st = this.state;
    const on = new Set<string>(
      Object.entries(st.extra)
        .filter(([, v]) => v)
        .map(([k]) => k),
    );
    if (st.offline) on.add('offline');
    if (st.paperOut) on.add('paperOut');
    if (st.printerError) on.add('printerError');
    if (st.busy) on.add('busy');
    if (st.processing) on.add('paymentProcessing');
    if (st.payment === 'timeout') on.add('deviceUnavailable');
    return [...on];
  }

  priority(): string[] {
    const v = this.v('ledStates.priority');
    const list = Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
    return [...list, ...(this.catalog?.ledConditions ?? []).filter((c) => !list.includes(c))];
  }

  /** The first condition that holds, in priority order; none holds: idle. */
  ledWinner(): string {
    const active = this.activeConditions();
    return this.priority().find((c) => active.includes(c)) ?? 'idle';
  }

  signal(cond: string): { color: string; pattern: string } {
    const v = this.v(`ledStates.signals.${cond}`);
    const o = (v && typeof v === 'object' && !Array.isArray(v) ? v : {}) as KfObject;
    return {
      color: o['color'] === 'off' ? 'off' : safeColor(o['color'], '#00FF00'),
      pattern: typeof o['pattern'] === 'string' ? o['pattern'] : 'solid',
    };
  }

  conditionLabel(cond: string): string {
    const p = this.prop(`ledStates.signals.${cond}`);
    return p ? (this.en ? p.label.en : p.label.ar) : cond;
  }

  /** A countdown that runs while it is watched: from `max` down to 0, then again. */
  countdown(max: number): number {
    return max <= 0 ? 0 : max - (this.tick % (max + 1));
  }
}
