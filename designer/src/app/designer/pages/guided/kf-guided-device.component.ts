import { Component, computed, inject, input, output, ChangeDetectionStrategy } from '@angular/core';
import { Lang } from '../../state/lang';
import { getPath, setPath } from '../../core/catalog';
import { DEVICE_PARTS, KfDevicePart, KfDevicePartId, LED_CHIPS, PAYMENT_PROVIDER, PRINT_WHEN, partOn, partStatus } from '../../core/device';
import { KfWords } from '../../core/models';
import { localNumber } from '../../core/numbers';
import { KfDeviceView } from '../../state/device-view';
import { KfEditorSession } from '../../state/session';
import { KfTipsChoice } from '../../state/tips-choice';
import { KfIconComponent } from '../../shared/kf-icon.component';

/**
 * The «جهاز الكشك» step's list: each part of the kiosk with its switch, and
 * its choices when it is the one chosen. A switch writes the part's setting to
 * the design (unsaved until «حفظ»), as the drawing's parts do.
 */
@Component({
  selector: 'kf-guided-device',
  imports: [KfIconComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @for (t of tips(); track t.at) { <p class="kg-tipb" role="note"><i>{{ number(t.n) }}</i>{{ s.t(t.words.ar, t.words.en) }}</p> }
    <div class="kg-dev-list">
      @for (p of parts; track p.id) {
        @let on = isOn(p);
        <div class="kg-dev-row" [class.kg-dev-sel]="view.selected() === p.id">
          <button type="button" class="kg-dev-pick" (click)="choose(p.id)" [attr.aria-expanded]="hasChoices(p) ? view.selected() === p.id : null">
            <i class="kg-dev-ic" aria-hidden="true"><kf-ic [name]="p.icon" /></i>
            <span class="kg-words"><b>{{ s.t(p.name.ar, p.name.en) }}</b>
              <small class="kg-dev-state" [class.kg-dev-on]="on">{{ words(status(p)) }}</small>
              @if (tipsChoice.on()) { <small>{{ s.t(p.line.ar, p.line.en) }}</small> }</span>
          </button>
          <label class="kf-toggle kg-dev-switch"><input type="checkbox" role="switch" [checked]="on" (change)="toggle(p)" [attr.aria-label]="s.t(p.name.ar, p.name.en)" /><i></i></label>
          @if (view.selected() === p.id && on && hasChoices(p)) {
            <div class="kg-dev-choices">
              @if (p.id === 'light') {
                <small>{{ s.t('اضغط حالة لعرض لونها على الجهاز:', 'Tap a state to show its colour on the kiosk:') }}</small>
                <span class="kg-dev-chips" role="radiogroup" [attr.aria-label]="s.t(p.name.ar, p.name.en)">
                  @for (c of ledChips; track c.id) {
                    <button type="button" role="radio" [class.on]="view.led() === c.id" [attr.aria-checked]="view.led() === c.id" (click)="view.led.set(c.id)">
                      <i class="kg-dev-dot" [style.background]="ledDot(c.id)" aria-hidden="true"></i>{{ s.t(c.label.ar, c.label.en) }}</button>
                  }
                </span>
              } @else {
                @let o = p.id === 'printer' ? printWhen : provider;
                <small>{{ s.t(o.title.ar, o.title.en) }}</small>
                <span class="kg-dev-chips" role="radiogroup" [attr.aria-label]="s.t(o.title.ar, o.title.en)">
                  @for (c of o.choices; track c.value) {
                    <button type="button" role="radio" [class.on]="value(o.path) === c.value" [attr.aria-checked]="value(o.path) === c.value" (click)="set(o.path, c.value)">{{ s.t(c.label.ar, c.label.en) }}</button>
                  }
                </span>
              }
            </div>
          }
        </div>
      }
    </div>
    <button type="button" class="kg-link kg-dev-more" (click)="more.emit()">{{ s.t('إعدادات الأجهزة الأخرى في «كل الإعدادات»', 'The other device settings are in All settings') }} <span aria-hidden="true">{{ s.arabic() ? '‹' : '›' }}</span></button>
  `,
})
export class KfGuidedDeviceComponent {
  readonly session = inject(KfEditorSession);
  readonly s = inject(Lang);
  readonly view = inject(KfDeviceView);
  readonly tipsChoice = inject(KfTipsChoice);
  /** The step's tips, numbered by the page. */
  readonly tips = input<{ at: string; words: KfWords; n: number }[]>([]);
  /** To All settings › Devices. */
  readonly more = output<void>();

  readonly parts = DEVICE_PARTS;
  readonly ledChips = LED_CHIPS;
  readonly printWhen = PRINT_WHEN;
  readonly provider = PAYMENT_PROVIDER;
  private readonly draft = computed(() => {
    this.session.tick();
    return this.session.draft;
  });

  isOn(p: KfDevicePart) {
    return partOn(this.draft(), p);
  }
  status(p: KfDevicePart) {
    return partStatus(this.draft(), p, this.view.led());
  }
  value(path: string) {
    return getPath(this.draft(), path);
  }
  hasChoices(p: KfDevicePart) {
    return p.id === 'light' || p.id === 'printer' || p.id === 'payment';
  }
  ledDot(id: string) {
    const c = getPath(this.draft(), `ledStates.signals.${id}.color`);
    return typeof c === 'string' ? c : '#9ca3af';
  }
  words(w: KfWords) {
    return this.s.t(w.ar, w.en);
  }
  number(n: number) {
    return localNumber(n, this.s.arabic());
  }

  /** A row chosen: its part is outlined on the drawing, and its choices open. */
  choose(id: KfDevicePartId) {
    this.view.selected.set(this.view.selected() === id ? null : id);
  }
  toggle(p: KfDevicePart) {
    this.view.selected.set(p.id);
    this.set(p.path, !this.isOn(p));
  }
  set(path: string, value: string | boolean) {
    setPath(this.session.draft, path, value);
    this.session.changed();
  }
}
