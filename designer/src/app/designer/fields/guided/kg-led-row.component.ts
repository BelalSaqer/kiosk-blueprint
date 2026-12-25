import { Component, inject, input, ChangeDetectionStrategy } from '@angular/core';
import { LED_COLOURS } from '../../core/fields';
import { KfWords } from '../../core/models';
import { Lang } from '../../state/lang';
import { KfFieldHandle } from '../field-handle';
import { KgChipsComponent } from './kg-chips.component';

/** The status light's usual colours (see LED_COLOURS); any other is picked freely. */
const RINGS = LED_COLOURS;
/** How the light shines, as the guided chips name it. */
const PATTERN_CHIPS: readonly { value: string; label: KfWords }[] = [
  { value: 'solid', label: { ar: 'ثابت', en: 'Solid' } },
  { value: 'blink', label: { ar: 'يومض', en: 'Blink' } },
  { value: 'pulse', label: { ar: 'نبض', en: 'Pulse' } },
];

/** A status-light state as a row: four colour rings, a free colour, and how it shines. */
@Component({
  selector: 'span[kgLedRow]',
  imports: [KgChipsComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @let f = field();
    @for (r of rings; track r.c) {
      <button type="button" class="kg-ring" [class.on]="ring() === r.c" [style.background]="r.c" [disabled]="f.disabled" (click)="f.setLed('color', r.c)"
        [attr.aria-pressed]="ring() === r.c" [attr.aria-label]="s.t(r.name.ar, r.name.en)" [attr.title]="s.t(r.name.ar, r.name.en)"></button>
    }
    <label class="kg-ring kg-ring-free" [class.on]="!ring()" [style.background]="ring() ? null : f.ledColorOr()" [attr.title]="s.t('لون آخر', 'Another colour')">
      <input type="color" [disabled]="f.disabled" [value]="f.ledColorOr()" (input)="f.setLed('color', $any($event.target).value)" [attr.aria-label]="s.t('لون آخر', 'Another colour')" /></label>
    <i class="kg-led-sep" aria-hidden="true"></i>
    <span class="kf-seg kg-optchips" role="radiogroup" [attr.aria-label]="s.t('طريقة الإضاءة', 'How it shines')" kgChips
      [options]="patterns" [value]="f.led().pattern" [disabled]="f.disabled" (pick)="f.setLed('pattern', $event)"></span>
  `,
})
export class KgLedRowComponent {
  readonly s = inject(Lang);
  readonly field = input.required<KfFieldHandle>();
  readonly rings = RINGS;
  readonly patterns = PATTERN_CHIPS;
  /** The ring the light's colour is, if it is one of them. */
  ring() {
    const c = String(this.field().led().color ?? '').toUpperCase();
    return RINGS.find((r) => r.c === c)?.c ?? null;
  }
}
