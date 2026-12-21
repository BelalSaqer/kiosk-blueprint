import { Component, inject, input, output, ChangeDetectionStrategy } from '@angular/core';
import { optionIcon } from '../../core/fields';
import { KfWords } from '../../core/models';
import { Lang } from '../../state/lang';

/** A short choice as a row of chips, with an optional picture before each name. */
@Component({
  selector: 'span[kgChips]',
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @for (o of options(); track o.value) {
      <button type="button" role="radio" [attr.aria-checked]="value() === o.value" [class.on]="value() === o.value" [disabled]="disabled()"
        (click)="pick.emit(o.value)">@if (icons() && icon(o.value); as ic) { <i>{{ ic }}</i> }<span>{{ s.t(o.label.ar, o.label.en) }}</span></button>
    }
  `,
})
export class KgChipsComponent {
  readonly s = inject(Lang);
  readonly options = input.required<readonly { value: string; label: KfWords }[]>();
  readonly value = input<string>('');
  readonly disabled = input(false);
  readonly icons = input(false);
  readonly pick = output<string>();
  readonly icon = optionIcon;
}
