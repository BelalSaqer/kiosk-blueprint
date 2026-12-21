import { Component, inject, input, ChangeDetectionStrategy } from '@angular/core';
import { optionWords } from '../../core/fields';
import { KfOption } from '../../core/models';
import { Lang } from '../../state/lang';
import { KfFieldHandle } from '../field-handle';

/** A several-of choice as cards with a check mark. */
@Component({
  selector: 'span[kgCheckCards]',
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @let f = field();
    @for (o of f.prop.options ?? []; track o.value) {
      <label class="kg-mcard" [class.on]="f.listHas(o.value)"><input type="checkbox" [disabled]="f.disabled" [checked]="f.listHas(o.value)" (change)="f.toggle(o.value)" />
        <i class="kg-mcheck" aria-hidden="true">✓</i><b>{{ name(o) }}</b></label>
    }
  `,
})
export class KgCheckCardsComponent {
  readonly s = inject(Lang);
  readonly field = input.required<KfFieldHandle>();
  name(o: KfOption) {
    const w = optionWords(this.field().prop.path, o);
    return this.s.t(w.ar, w.en);
  }
}
