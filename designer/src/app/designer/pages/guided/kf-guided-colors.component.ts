import { Component, computed, inject, input, signal, ChangeDetectionStrategy } from '@angular/core';
import { Lang } from '../../state/lang';
import { KfWords } from '../../core/models';
import {
  FOUR_PATHS,
  FourKey,
  TEXT_COLOR_PATHS,
  TextColorKey,
  fourColors,
  setFourColor,
  setTextColor,
  textColors,
} from '../../core/palettes';
import { KfEditorSession } from '../../state/session';

/** The four colours, in the order the step shows them, with where each one shows on the kiosk. */
const ROWS: { key: FourKey; name: KfWords; where: KfWords }[] = [
  { key: 'primary', name: { ar: 'لون العلامة', en: 'Brand colour' }, where: { ar: 'الأزرار', en: 'Buttons' } },
  {
    key: 'dark',
    name: { ar: 'اللون الغامق', en: 'Dark colour' },
    where: { ar: 'خلفية الترحيب والعناوين', en: 'Welcome background and titles' },
  },
  {
    key: 'background',
    name: { ar: 'لون الخلفية', en: 'Background colour' },
    where: { ar: 'خلفية المنيو والسلة', en: 'Menu and cart background' },
  },
  { key: 'accent', name: { ar: 'لون مميز', en: 'Accent colour' }, where: { ar: 'الأسعار والشارات', en: 'Prices and badges' } },
];

/** The two text colours, set by hand; nothing else changes with them. */
const TEXT_ROWS: { key: TextColorKey; name: KfWords; where: KfWords }[] = [
  { key: 'text', name: { ar: 'لون النص', en: 'Text colour' }, where: { ar: 'النصوص على الخلفية', en: 'Text on the background' } },
  {
    key: 'onPrimary',
    name: { ar: 'النص على لون العلامة', en: 'Text on the brand colour' },
    where: { ar: 'كتابة الأزرار', en: 'Button labels' },
  },
];

/**
 * The guided Colours step: four colours and the two text colours, and how
 * readable they are. Other colours are worked out from the four; one set by
 * hand keeps its value.
 */
@Component({
  selector: 'kf-guided-colors',
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @if (tips()?.rows; as t) { <p class="kg-tipb" role="note"><i>{{ t.n }}</i>{{ t.text }}</p> }
    <div class="kg-four">
      @for (r of rows; track r.key) {
        <div class="kg-four-row" [attr.data-k]="paths[r.key]">
          <label class="kf-swatch-pick kg-four-swatch" [style.background]="four()[r.key]">
            <input type="color" [value]="four()[r.key]" (input)="pick(r.key, $any($event.target).value)" [attr.aria-label]="s.t('اختر ', 'Pick the ') + s.t(r.name.ar, r.name.en)" /></label>
          <span class="kg-four-words"><b>{{ s.t(r.name.ar, r.name.en) }}</b><small>{{ s.t(r.where.ar, r.where.en) }}</small></span>
          <input class="ui-input ui-ltr kg-hex" dir="ltr" spellcheck="false" maxlength="7" [value]="four()[r.key]"
            (keydown.enter)="commit(r.key, $any($event.target))" (blur)="commit(r.key, $any($event.target))" [attr.aria-label]="s.t('كود ', 'Code of the ') + s.t(r.name.ar, r.name.en)" />
          @if (bad() === r.key) { <p class="ui-error-text">{{ s.t('لون مثل #0F6B6B.', 'A colour like #0F6B6B.') }}</p> }
        </div>
      }
      @for (r of textRows; track r.key) {
        <div class="kg-four-row" [attr.data-k]="textPaths[r.key]">
          <label class="kf-swatch-pick kg-four-swatch" [style.background]="text()[r.key]">
            <input type="color" [value]="text()[r.key]" (input)="pickText(r.key, $any($event.target).value)" [attr.aria-label]="s.t('اختر ', 'Pick the ') + s.t(r.name.ar, r.name.en)" /></label>
          <span class="kg-four-words"><b>{{ s.t(r.name.ar, r.name.en) }}</b><small>{{ s.t(r.where.ar, r.where.en) }}</small></span>
          <input class="ui-input ui-ltr kg-hex" dir="ltr" spellcheck="false" maxlength="7" [value]="text()[r.key]"
            (keydown.enter)="commitText(r.key, $any($event.target))" (blur)="commitText(r.key, $any($event.target))" [attr.aria-label]="s.t('كود ', 'Code of the ') + s.t(r.name.ar, r.name.en)" />
          @if (bad() === r.key) { <p class="ui-error-text">{{ s.t('لون مثل #2E2E2E.', 'A colour like #2E2E2E.') }}</p> }
        </div>
      }
    </div>

    @if (tips()?.banner; as t) { <p class="kg-tipb" role="note"><i>{{ t.n }}</i>{{ t.text }}</p> }
    <p class="kg-banner" [class.kg-banner-warn]="contrast() === 'warning'" [class.kg-banner-bad]="contrast() === 'error'" role="status">{{ banner() }}</p>
  `,
})
export class KfGuidedColorsComponent {
  readonly session = inject(KfEditorSession);
  readonly s = inject(Lang);
  readonly rows = ROWS;
  /** The lamp's tips for the rows and the banner (numbered by the page). */
  readonly tips = input<{ rows: { n: string; text: string } | null; banner: { n: string; text: string } | null } | null>(null);
  readonly paths = FOUR_PATHS;
  readonly textRows = TEXT_ROWS;
  readonly textPaths = TEXT_COLOR_PATHS;
  /** The row whose typed code wasn't a colour. */
  readonly bad = signal<FourKey | TextColorKey | null>(null);

  readonly four = computed(() => {
    this.session.tick();
    return fourColors(this.session.draft);
  });
  readonly text = computed(() => {
    this.session.tick();
    return textColors(this.session.draft);
  });
  readonly contrast = computed(() => {
    const found = (this.session.issues() ?? []).filter((i) => i.code === 'contrast');
    return found.some((i) => i.severity === 'error') ? 'error' : found.length ? 'warning' : 'ok';
  });
  readonly banner = computed(() => {
    this.session.tick();
    // The worst problem in plain words (where, and that it reads badly); no ratios.
    const found = (this.session.issues() ?? []).filter((i) => i.code === 'contrast');
    const worst = found.find((i) => i.severity === 'error') ?? found[0];
    if (worst) return this.s.t(worst.ar, worst.en);
    return this.s.t('✓ الكتابة واضحة', '✓ The text is clear');
  });

  /** The colour picker: every move shows on the kiosk at once. */
  pick(key: FourKey, hex: string) {
    if (setFourColor(this.session.draft, key, hex)) {
      this.bad.set(null);
      this.session.changed();
    }
  }

  /** A typed code counts on Enter or leaving the box; anything but a whole colour is not written. */
  commit(key: FourKey, box: HTMLInputElement) {
    const now = this.four()[key];
    const typed = box.value.trim();
    if (typed.replace(/^#?/, '#').toUpperCase() === now) {
      this.bad.set(null);
      return;
    }
    if (setFourColor(this.session.draft, key, typed)) {
      this.bad.set(null);
      this.session.changed();
      return;
    }
    this.bad.set(key);
    box.value = now;
  }

  /** A text colour's picker: only that colour changes. */
  pickText(key: TextColorKey, hex: string) {
    if (setTextColor(this.session.draft, key, hex)) {
      this.bad.set(null);
      this.session.changed();
    }
  }

  /** A typed text colour counts on Enter or leaving the box. */
  commitText(key: TextColorKey, box: HTMLInputElement) {
    const now = this.text()[key];
    const typed = box.value.trim();
    if (typed.replace(/^#?/, '#').toUpperCase() === now) {
      this.bad.set(null);
      return;
    }
    if (setTextColor(this.session.draft, key, typed)) {
      this.bad.set(null);
      this.session.changed();
      return;
    }
    this.bad.set(key);
    box.value = now;
  }
}
