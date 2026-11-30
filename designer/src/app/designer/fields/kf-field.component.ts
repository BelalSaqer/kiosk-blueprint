import { NgTemplateOutlet } from '@angular/common';
import { Component, EventEmitter, Input, Output, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Lang } from '../state/lang';
import { derivedColor, getPath, parseHex, setPath } from '../core/catalog';
import { KfMediaBook } from '../core/media';
import { KfCatalog, KfIssue, KfJson, KfObject, KfOption, KfProperty, KfWords } from '../core/models';
import { dropdownOptions, guidedField, isRadioCards, noBrackets, optionIcon } from '../core/fields';
import { atNumberEdge, boundsText, localNumber, stepSizeFor } from '../core/numbers';
import { KfAssetsComponent } from './kf-assets.component';
import { KfFieldHandle } from './field-handle';
import { KgCheckCardsComponent } from './guided/kg-check-cards.component';
import { KgChipsComponent } from './guided/kg-chips.component';
import { KgDropdownComponent } from './guided/kg-dropdown.component';
import { KgLedRowComponent } from './guided/kg-led-row.component';
import { KgPairComponent } from './guided/kg-pair.component';
import { KgRadioCardsComponent } from './guided/kg-radio-cards.component';
import { KgStepperComponent } from './guided/kg-stepper.component';
import { KgSwitchRowComponent } from './guided/kg-switch-row.component';

const WIDE = ['i18n', 'asset', 'assetList', 'ledPriority', 'enumList'];
const upperFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const PLATFORM: Record<string, KfWords> = { windows: { ar: 'ويندوز', en: 'Windows' }, android: { ar: 'أندرويد', en: 'Android' } };
/** The old editor's status-light patterns. */
const PATTERNS: { value: string; icon: string; label: KfWords }[] = [
  { value: 'solid', icon: '●', label: { ar: 'ثابت', en: 'Solid' } },
  { value: 'blink', icon: '◌', label: { ar: 'وميض', en: 'Blink' } },
  { value: 'pulse', icon: '◎', label: { ar: 'نبض', en: 'Pulse' } },
];

/**
 * One catalog setting, drawn for its type. It reads and writes its value at
 * the setting's path in `model` (the design's draft),
 * in place, so the simulator shows every change at once. The element around
 * it carries data-k="<path>" (and data-lang="en" for the English text): the
 * key the simulator uses in both directions. With `guided` the same behaviour
 * is drawn as the guided screens show it, by the small looks in guided/,
 * which read and change the value only through this component; without it
 * nothing here differs.
 */
@Component({
  selector: 'kf-field',
  imports: [FormsModule, NgTemplateOutlet, KfAssetsComponent, KgCheckCardsComponent, KgChipsComponent, KgDropdownComponent, KgLedRowComponent,
    KgPairComponent, KgRadioCardsComponent, KgStepperComponent, KgSwitchRowComponent],
  host: { class: 'kf-cell', '[class.kf-wide]': 'wide()', '[class.kf-g]': 'guided' },
  template: `
    <ng-template #head>
      <span class="kf-flabel">
        <span class="ui-label" [class.kg-sr]="guided && gf()?.hideLabel">{{ guided ? label() : short() }}@if (guided && gf()?.optional) { <small class="kg-opt">{{ s.t('(اختياري)', '(optional)') }}</small> }</span>
        <ng-container [ngTemplateOutlet]="badges" />
      </span>
    </ng-template>
    <ng-template #badges>
      @if (!guided && tip(); as t) { <span class="kf-tip" tabindex="0" role="note" [attr.data-tip]="t" [attr.aria-label]="t">i</span> }
    </ng-template>
    <ng-template #foot>
      @if (guided) {
        @if (localError(); as le) { <p class="kg-err"><i aria-hidden="true">!</i>{{ le }}</p> }
        @for (i of issues; track $index) { <p class="kg-err" [class.kg-err-warn]="i.severity !== 'error'"><i aria-hidden="true">!</i>{{ s.t(i.ar, i.en) }}</p> }
      } @else {
      @if (localError(); as le) { <span class="ui-error-text">{{ le }}</span> }
      @for (i of issues; track $index) {
        <span class="kf-issue" [class.kf-issue-warn]="i.severity !== 'error'">{{ i.severity === 'error' ? '⛔' : '⚠' }} {{ s.t(i.ar, i.en) }}</span>
      }
      }
    </ng-template>

    @switch (prop.type) {
      @case ('i18n') {
        @if (guided) {
        <div class="kf-field kg-pair" [class.kg-pair-bad]="bad('ar') || bad('en') || !!localError()" kgPair [field]="this"><ng-container [ngTemplateOutlet]="foot" /></div>
        } @else {
        <div class="kf-field">
          <ng-container [ngTemplateOutlet]="head" />
          @if (lang !== 'both') {
            <label class="ui-field kf-i18n-one" [attr.data-k]="prop.path" [attr.data-lang]="one() === 'en' ? 'en' : null" [attr.dir]="one() === 'en' ? 'ltr' : 'rtl'">
              <input class="ui-input" [attr.dir]="one() === 'en' ? 'ltr' : 'rtl'" [attr.lang]="one()" [attr.maxlength]="prop.maxLength ?? null" [disabled]="disabled"
                [placeholder]="other()" [ngModel]="mine()" (ngModelChange)="setWord(one(), $event)" />
              @if (prop.maxLength) { <i class="kf-count">{{ number(mine().length) }}/{{ number(prop.maxLength) }}</i> }
            </label>
          } @else {
          <div class="kf-i18n">
            <label class="ui-field" [attr.data-k]="prop.path">
              <span class="kf-sub"><b class="kf-lang">ع</b> @if (prop.maxLength) {<i class="kf-count ui-ltr">{{ number(words().ar.length) }}/{{ number(prop.maxLength) }}</i>}</span>
              <input class="ui-input" [class.kf-input-bad]="bad('ar')" dir="rtl" lang="ar" [attr.maxlength]="prop.maxLength ?? null" [disabled]="disabled"
                [ngModel]="words().ar" (ngModelChange)="setWord('ar', $event)" />
            </label>
            <label class="ui-field" [attr.data-k]="prop.path" data-lang="en">
              <span class="kf-sub"><b class="kf-lang">EN</b> @if (prop.maxLength) {<i class="kf-count ui-ltr">{{ number(words().en.length) }}/{{ number(prop.maxLength) }}</i>}</span>
              <input class="ui-input" [class.kf-input-bad]="bad('en')" dir="ltr" lang="en" [attr.maxlength]="prop.maxLength ?? null" [disabled]="disabled"
                [ngModel]="words().en" (ngModelChange)="setWord('en', $event)" />
            </label>
          </div>
          }
          <ng-container [ngTemplateOutlet]="foot" />
        </div>
        }
      }
      @case ('bool') {
        <div class="ui-field kf-field" [class.kg-rowcard]="guided" [attr.data-k]="prop.path">
          @if (guided) {
            <label class="ui-check kf-bool" kgSwitchRow [field]="this"></label>
          } @else {
          <label class="ui-check kf-bool">
            <input type="checkbox" [disabled]="disabled" [ngModel]="bool()" (ngModelChange)="set($event)" />
            <span>{{ short() }}</span>
            <ng-container [ngTemplateOutlet]="badges" />
          </label>
          }
          <ng-container [ngTemplateOutlet]="foot" />
        </div>
      }
      @default {
        <div class="ui-field kf-field" [class.kg-rowcard]="guided && (prop.type === 'int' || prop.type === 'ledSignal')" [attr.data-k]="prop.path">
          @if (!(guided && (prop.type === 'asset' || prop.type === 'assetList'))) { <ng-container [ngTemplateOutlet]="head" /> }
          @switch (prop.type) {
            @case ('color') {
              <span class="kf-color">
                <label class="kf-swatch-pick" [class.kf-auto]="advanced() && !str()" [style.background]="colorOr()"
                  [attr.data-tip]="advanced() && !str() ? s.t('تلقائي', 'Automatic') : null">
                  <input type="color" [disabled]="disabled" [value]="colorOr()" (input)="setColor($any($event.target).value)" [attr.aria-label]="s.t(prop.label.ar, prop.label.en)" /></label>
                <code class="ui-ltr">{{ str() || derived() || '—' }}</code>
                @if (advanced() && str() && !disabled) {
                  <button type="button" class="kf-mini" (click)="set(undefined)" [attr.data-tip]="s.t('رجوع للتلقائي', 'Back to automatic')" [attr.aria-label]="s.t('رجوع للتلقائي', 'Back to automatic')">↺</button>
                }
              </span>
            }
            @case ('text') {
              <input class="ui-input ui-ltr" [class.kf-input-bad]="guided && hasError()" [class.kf-input-warn]="guided && !hasError() && issues.length > 0" dir="ltr" spellcheck="false" [attr.maxlength]="prop.maxLength ?? null" [disabled]="disabled"
                [ngModel]="str()" (ngModelChange)="set($event)" />
            }
            @case ('int') {
              @if (guided) {
                <span class="kg-stepper" kgStepper [field]="this"></span>
              } @else {
              <span class="kf-step" dir="ltr">
                <button type="button" (click)="bump(-1)" [disabled]="disabled || atEdge(-1)" [attr.aria-label]="s.t('أقل', 'Less')">−</button>
                <input class="ui-input" type="number" lang="en" step="1" [attr.min]="prop.min ?? null" [attr.max]="prop.max ?? null"
                  [disabled]="disabled" [ngModel]="num()" (ngModelChange)="setNum($event)" />
                <button type="button" (click)="bump(1)" [disabled]="disabled || atEdge(1)" [attr.aria-label]="s.t('أكثر', 'More')">+</button>
              </span>
              }
            }
            @case ('enum') {
              @if (dropdown()) {
                <div class="kg-drop" kgDropdown [field]="this"></div>
              } @else if (optCards()) {
                <span class="kf-seg kg-optcards" role="radiogroup" [attr.aria-label]="s.t(prop.label.ar, prop.label.en)" kgRadioCards [field]="this"></span>
              } @else if (guided && seg()) {
                <span class="kf-seg kg-optchips" role="radiogroup" [attr.aria-label]="s.t(prop.label.ar, prop.label.en)" kgChips
                  [options]="prop.options ?? []" [value]="str()" [disabled]="disabled" [icons]="true" (pick)="set($event)"></span>
              } @else if (seg()) {
                <span class="kf-seg" [class.kf-seg-big]="prop.path === 'branding.layout'" role="radiogroup" [attr.aria-label]="s.t(prop.label.ar, prop.label.en)">
                  @for (o of prop.options ?? []; track o.value) {
                    <button type="button" role="radio" [attr.aria-checked]="str() === o.value" [class.on]="str() === o.value" [disabled]="disabled" (click)="set(o.value)">
                      @if (optionIcon(o.value); as ic) { <i>{{ ic }}</i> }
                      <span>{{ s.t(o.label.ar, o.label.en) }}</span></button>
                  }
                </span>
              } @else {
              <span class="kf-enum">
                <select class="ui-select" [disabled]="disabled" [ngModel]="str()" (ngModelChange)="set($event)">
                  @if (!selected()) { <option [ngValue]="str()" disabled>{{ s.t('— اختر —', '— choose —') }}</option> }
                  @for (o of prop.options ?? []; track o.value) {
                    <option [ngValue]="o.value">{{ s.t(o.label.ar, o.label.en) }}{{ platformsSuffix(o) }}</option>
                  }
                </select>
                @if (selected(); as o) {
                  @for (p of o.platforms ?? []; track p) {
                    <span class="kf-ic" tabindex="0" [class.kf-plat-win]="p === 'windows'" [attr.data-tip]="s.t('يعمل على ', 'Works on ') + platformName(p)">{{ p === 'windows' ? '🪟' : '🤖' }}</span>
                  }
                }
              </span>
              }
            }
            @case ('enumList') {
              @if (guided) {
                <span class="kg-mcards" kgCheckCards [field]="this"></span>
              } @else {
              <span class="kf-checks">
                @for (o of prop.options ?? []; track o.value) {
                  <label class="ui-check"><input type="checkbox" [disabled]="disabled" [checked]="listHas(o.value)" (change)="toggle(o.value)" />
                    {{ s.t(o.label.ar, o.label.en) }}{{ platformsSuffix(o) }}</label>
                }
              </span>
              }
            }
            @case ('asset') {
              @if (media) { <kf-assets [prop]="prop" [model]="model" [media]="media" [disabled]="disabled" [look]="guided ? 'logo' : 'plain'" [title]="label()" (changed)="changed.emit($event)" /> }
            }
            @case ('assetList') {
              @if (media) { <kf-assets [prop]="prop" [model]="model" [media]="media" [disabled]="disabled" [look]="guided ? 'box' : 'plain'" [title]="boxTitle || label()" [only]="mediaOnly" (changed)="changed.emit($event)" /> }
            }
            @case ('ledSignal') {
              @if (guided) {
              <span class="kg-led" role="group" [attr.aria-label]="label()" kgLedRow [field]="this"></span>
              } @else {
              <span class="kf-led">
                <label class="kf-swatch-pick kf-lamp-pick" [class.kf-blink]="led().pattern === 'blink'" [class.kf-pulse]="led().pattern === 'pulse'" [style.background]="led().color">
                  <input type="color" [disabled]="disabled" [value]="ledColorOr()" (input)="setLed('color', $any($event.target).value)" [attr.aria-label]="s.t(prop.label.ar, prop.label.en)" /></label>
                <span class="kf-seg kf-seg-mini" role="radiogroup">
                  @for (p of patterns; track p.value) {
                    <button type="button" role="radio" [attr.aria-checked]="led().pattern === p.value" [class.on]="led().pattern === p.value" [disabled]="disabled"
                      (click)="setLed('pattern', p.value)" [attr.data-tip]="s.t(p.label.ar, p.label.en)" [attr.aria-label]="s.t(p.label.ar, p.label.en)">{{ p.icon }}</button>
                  }
                </span>
              </span>
              }
            }
            @case ('ledPriority') {
              <ol class="kf-prio">
                @for (c of priority(); track c; let i = $index; let first = $first; let last = $last) {
                  <li>
                    <b class="ui-ltr">{{ number(i + 1) }}</b>
                    <i class="kf-lamp kf-lamp-sm" [style.background]="signalColor(c)"></i>
                    <span>{{ conditionLabel(c) }}</span>
                    <span class="kf-grow"></span>
                    <button type="button" class="kf-mini" (click)="movePrio(i, -1)" [disabled]="disabled || first" [attr.aria-label]="s.t('أعلى', 'Up')">▲</button>
                    <button type="button" class="kf-mini" (click)="movePrio(i, 1)" [disabled]="disabled || last" [attr.aria-label]="s.t('أدنى', 'Down')">▼</button>
                  </li>
                }
              </ol>
            }
          }
          <ng-container [ngTemplateOutlet]="foot" />
        </div>
      }
    }
  `,
})
export class KfFieldComponent implements KfFieldHandle {
  readonly s = inject(Lang);
  /** A number as the UI writes it (Arabic-Indic in Arabic): counters and list places. */
  number(n: number) { return localNumber(n, this.s.arabic()); }
  @Input({ required: true }) prop!: KfProperty;
  /** Where the value is read and written (by the setting's path). */
  @Input({ required: true }) model!: KfObject;
  @Input() catalog: KfCatalog | null = null;
  @Input() media: KfMediaBook | null = null;
  @Input() disabled = false;
  @Input() issues: KfIssue[] = [];
  /** Texts in one language ('ar' or 'en', as the editor's switch says) or both side by side. */
  @Input() lang: 'ar' | 'en' | 'both' = 'both';
  /** Drawn for the guided editor; the behaviour is the same. */
  @Input() guided = false;
  /** A media list shown as one kind only (the guided images or video box), and that box's title. */
  @Input() mediaOnly: 'image' | 'video' | null = null;
  @Input() boxTitle = '';
  /** The setting's path, after every change. */
  @Output() changed = new EventEmitter<string>();
  readonly patterns = PATTERNS;
  readonly optionIcon = optionIcon;

  /** The label without what it says in brackets, which goes to the tooltip. */
  short() { return noBrackets(this.s.t(this.prop.label.ar, this.prop.label.en)); }
  tip() {
    const full = this.s.t(this.prop.label.ar, this.prop.label.en);
    const extra = full !== this.short() ? full : '';
    const help = this.prop.help ? this.s.t(this.prop.help.ar, this.prop.help.en) : '';
    return [extra, help].filter(Boolean).join('\n');
  }

  wide() {
    if (this.guided && (this.prop.type === 'int' || this.prop.type === 'bool' || this.prop.type === 'ledSignal' || this.optCards() || !!this.dropdown())) return true;
    if (this.prop.type === 'i18n') return this.lang === 'both';
    if (this.prop.type === 'enum' && this.seg()) return (this.prop.options?.length ?? 0) > 2 || this.prop.path === 'branding.layout';
    return WIDE.includes(this.prop.type);
  }
  value(): KfJson | undefined { return getPath(this.model, this.prop.path); }
  str(): string { const v = this.value(); return typeof v === 'string' ? v : v === undefined || v === null ? '' : String(v); }
  num(): number | null { const v = this.value(); return typeof v === 'number' ? v : null; }
  bool(): boolean { return this.value() === true; }

  set(v: KfJson | undefined) {
    setPath(this.model, this.prop.path, v);
    this.changed.emit(this.prop.path);
  }

  setNum(v: number | string | null) {
    const n = typeof v === 'number' ? v : v === null || v === '' ? null : Number(v);
    this.set(n === null || isNaN(n) ? null : Math.trunc(n));
  }

  words(): KfWords {
    const v = this.value();
    const o = (v && typeof v === 'object' && !Array.isArray(v) ? v : {}) as KfObject;
    return { ar: typeof o['ar'] === 'string' ? o['ar'] : '', en: typeof o['en'] === 'string' ? o['en'] : '' };
  }

  setWord(lang: 'ar' | 'en', text: string) {
    this.set({ ...this.words(), [lang]: text ?? '' });
  }
  /** Whether an error is about this language's text. */
  bad(lang: 'ar' | 'en') { return this.issues.some((i) => i.severity === 'error' && i.path.endsWith(`.${lang}`)); }
  /** Guided: a language box with only warnings (on it, or on the whole setting) gets the yellow border. */
  warned(lang: 'ar' | 'en') {
    return this.guided && !this.bad(lang) && this.issues.some((i) => i.severity !== 'error' && (i.path === this.prop.path || i.path.endsWith(`.${lang}`)));
  }
  hasError() { return this.issues.some((i) => i.severity === 'error'); }
  one(): 'ar' | 'en' { return this.lang === 'en' ? 'en' : 'ar'; }
  mine() { return this.words()[this.one()]; }
  other() { return this.words()[this.one() === 'en' ? 'ar' : 'en']; }

  // ── Numbers (the old editor's − and +; the guided stepper is kgStepper) ──
  atEdge(d: number) { return atNumberEdge(this.num(), d, this.prop.min, this.prop.max); }
  bump(d: number) {
    const p = this.prop;
    let n = (this.num() ?? p.min ?? 0) + d * stepSizeFor(p.min, p.max);
    if (p.min !== undefined) n = Math.max(p.min, n);
    if (p.max !== undefined) n = Math.min(p.max, n);
    this.set(n);
  }

  // ── Colours ──
  advanced() { return this.prop.path.startsWith('branding.advancedColors.'); }
  derived() { return derivedColor(this.model, this.prop.path); }
  colorOr() { return parseHex(this.str()) ? this.str() : this.derived() ?? '#000000'; }
  setColor(v: string) {
    const t = (v ?? '').trim();
    if (!t && this.advanced()) { this.set(undefined); return; }
    this.set(/^#[0-9a-f]{6}$/i.test(t) ? t.toUpperCase() : t);
  }

  // ── Guided wording ──
  gf() { return this.guided ? guidedField(this.prop.path) : undefined; }
  /** The label as the guided screens say it, else the catalog's short one. */
  label() { const w = this.gf()?.label; return w ? this.s.t(w.ar, w.en) : this.short(); }
  /** The guided dropdown's options, when the setting is drawn as one. */
  dropdown() { return this.guided ? dropdownOptions(this.prop) : null; }

  // ── Choices ──
  optCards() { return this.guided && isRadioCards(this.prop.path); }
  selected(): KfOption | undefined { return this.prop.options?.find((o) => o.value === this.str()); }
  /** A short list of plain choices is shown as buttons; devices (with their platform notes) keep their list. */
  seg(): boolean {
    if (this.optCards()) return true; // a guided radio-card choice, devices included
    const o = this.prop.options ?? [];
    return o.length > 0 && o.length <= 6 && !o.some((x) => x.platforms?.length) && !this.prop.path.endsWith('.adapter');
  }
  platformName(p: string) { const w = PLATFORM[p]; return w ? this.s.t(w.ar, w.en) : p; }
  platformsSuffix(o: KfOption) {
    return o.platforms?.length && o.platforms.length < 2 ? ` · ${o.platforms.map((p) => this.platformName(p)).join('/')}` : '';
  }

  listHas(v: string) { const l = this.value(); return Array.isArray(l) && l.includes(v); }
  toggle(v: string) {
    const l = this.value();
    const cur = Array.isArray(l) ? l.filter((x): x is string => typeof x === 'string') : [];
    const next = cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v];
    // In the catalog's order.
    const order = (this.prop.options ?? []).map((o) => o.value);
    next.sort((a, b) => order.indexOf(a) - order.indexOf(b));
    this.set(next);
  }

  // ── Status light ──
  led(): { color: string; pattern: string } {
    const v = this.value();
    const o = (v && typeof v === 'object' && !Array.isArray(v) ? v : {}) as KfObject;
    return { color: typeof o['color'] === 'string' ? o['color'] : '#000000', pattern: typeof o['pattern'] === 'string' ? o['pattern'] : 'solid' };
  }
  ledColorOr() { const c = this.led().color; return parseHex(c) ? c : '#000000'; }
  setLed(k: 'color' | 'pattern', v: string) {
    const val = k === 'color' && /^#[0-9a-f]{6}$/i.test((v ?? '').trim()) ? v.trim().toUpperCase() : v;
    this.set({ ...this.led(), [k]: val });
  }

  priority(): string[] {
    const v = this.value();
    const list = Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
    const all = this.catalog?.ledConditions ?? [];
    return [...list, ...all.filter((c) => !list.includes(c))];
  }
  movePrio(i: number, d: number) {
    const l = this.priority();
    const j = i + d;
    if (j < 0 || j >= l.length) return;
    [l[i], l[j]] = [l[j], l[i]];
    this.set(l);
  }
  conditionLabel(c: string) {
    const p = this.catalog?.properties.find((x) => x.path === `ledStates.signals.${c}`);
    return p ? this.s.t(p.label.ar, p.label.en) : c;
  }
  signalColor(c: string) {
    const v = getPath(this.model, `ledStates.signals.${c}.color`);
    return typeof v === 'string' ? v : '#888';
  }

  /** Mistakes seen at once, before the design is checked. */
  localError(): string {
    const p = this.prop;
    const v = this.value();
    switch (p.type) {
      case 'int': {
        if (typeof v !== 'number') return p.required ? this.s.t('أدخل رقمًا.', 'Enter a number.') : '';
        if ((p.min !== undefined && v < p.min) || (p.max !== undefined && v > p.max))
          // "Between 3 and 10.", or with one bound only "At most 10." / "At least 3.".
          return this.s.arabic() ? `${boundsText(p.min, p.max, true)}.` : `${upperFirst(boundsText(p.min, p.max, false))}.`;
        return '';
      }
      case 'color':
        return this.str() && !parseHex(this.str()) ? this.s.t('لون مثل #1A2B3C.', 'A colour like #1A2B3C.') : '';
      case 'i18n': {
        const w = this.words();
        return p.required && !w.ar.trim() && !w.en.trim() ? this.s.t('مطلوب بلغة واحدة على الأقل.', 'Needed in at least one language.') : '';
      }
      case 'enumList':
        return p.min && (Array.isArray(v) ? v.length : 0) < p.min ? this.s.t('اختر واحدًا على الأقل.', 'Choose at least one.') : '';
      default:
        return '';
    }
  }
}
