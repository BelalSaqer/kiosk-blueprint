import { Component, computed, inject, input, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { guidedField } from '../../core/fields';
import { Lang } from '../../state/lang';
import { KfIconComponent } from '../../shared/kf-icon.component';
import { KfFieldHandle } from '../field-handle';

/** An on/off setting as a row: its switch, its icon, its name and the line under it. */
@Component({
  selector: 'label[kgSwitchRow]',
  imports: [FormsModule, KfIconComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @let f = field();
    <input type="checkbox" [disabled]="f.disabled" [ngModel]="f.bool()" (ngModelChange)="f.set($event)" />
    @if (icon(); as ic) { <i class="kg-rowic" aria-hidden="true"><kf-ic [name]="ic" /></i> }
    <span class="kg-words"><b>{{ f.label() }}</b>@if (hint(); as h) { <small>{{ h }}</small> }</span>
  `,
})
export class KgSwitchRowComponent {
  readonly s = inject(Lang);
  readonly field = input.required<KfFieldHandle>();
  readonly icon = computed(() => guidedField(this.field().prop.path)?.icon);
  hint() {
    const p = this.field().prop;
    const w = guidedField(p.path)?.hint ?? p.help;
    return w ? this.s.t(w.ar, w.en) : '';
  }
}
