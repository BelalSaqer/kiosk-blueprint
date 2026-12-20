import { Component, computed, inject, input, ChangeDetectionStrategy } from '@angular/core';
import { guidedField, optionWords, radioHint } from '../../core/fields';
import { KfOption } from '../../core/models';
import { Lang } from '../../state/lang';
import { KfIconComponent } from '../../shared/kf-icon.component';
import { KfFieldHandle } from '../field-handle';

/** A choice as radio cards: each option with its icon, its name, the line under it and a radio mark. */
@Component({
  selector: 'span[kgRadioCards]',
  imports: [KfIconComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @let f = field();
    @for (o of f.prop.options ?? []; track o.value) {
      <button type="button" role="radio" [attr.aria-checked]="f.str() === o.value" [class.on]="f.str() === o.value" [disabled]="f.disabled" (click)="f.set(o.value)">
        @if (icons()?.[o.value]; as ic) { <i class="kg-optic" aria-hidden="true"><kf-ic [name]="ic" /></i> }
        <span class="kg-words"><b>{{ name(o) }}</b>@if (hint(o.value); as h) { <small>{{ s.t(h.ar, h.en) }}</small> }</span>
        <i class="kg-radio" aria-hidden="true"></i></button>
    }
  `,
})
export class KgRadioCardsComponent {
  readonly s = inject(Lang);
  readonly field = input.required<KfFieldHandle>();
  readonly icons = computed(() => guidedField(this.field().prop.path)?.icons);
  name(o: KfOption) {
    const w = optionWords(this.field().prop.path, o);
    return this.s.t(w.ar, w.en);
  }
  hint(value: string) {
    return radioHint(this.field().prop.path, value);
  }
}
