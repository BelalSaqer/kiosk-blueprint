import { Component, computed, inject, input, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { guidedField } from '../../core/fields';
import { Lang } from '../../state/lang';
import { KfFieldHandle } from '../field-handle';

/** A text in Arabic and English, side by side, each in its own box; the field's messages come in as content. */
@Component({
  selector: 'div[kgPair]',
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @let f = field();
    <span class="kg-pair-label">{{ f.label() }}@if (f.prop.required) { <b class="kg-req" aria-hidden="true">*</b> }@if (optional()) { <small class="kg-opt">{{ s.t('(اختياري)', '(optional)') }}</small> }</span>
    <div class="kg-pair-inputs">
      <label class="kg-pair-one" [attr.data-k]="f.prop.path">
        <span class="kg-tag">{{ s.t('عربي', 'Arabic') }}@if (f.prop.required) { <b class="kg-req" aria-hidden="true">*</b> }</span>
        <input class="ui-input" [class.kf-input-bad]="f.bad('ar')" [class.kf-input-warn]="f.warned('ar')" dir="rtl" lang="ar" [attr.maxlength]="f.prop.maxLength ?? null" [disabled]="f.disabled"
          [attr.aria-label]="f.label() + ' ' + s.t('بالعربي', 'in Arabic')" [ngModel]="f.words().ar" (ngModelChange)="f.setWord('ar', $event)" />
      </label>
      <label class="kg-pair-one" [attr.data-k]="f.prop.path" data-lang="en">
        <span class="kg-tag">English</span>
        <input class="ui-input" [class.kf-input-bad]="f.bad('en')" [class.kf-input-warn]="f.warned('en')" dir="ltr" lang="en" [attr.maxlength]="f.prop.maxLength ?? null" [disabled]="f.disabled"
          [attr.aria-label]="f.label() + ' ' + s.t('بالإنجليزي', 'in English')" [ngModel]="f.words().en" (ngModelChange)="f.setWord('en', $event)" />
      </label>
    </div>
    <ng-content />
  `,
})
export class KgPairComponent {
  readonly s = inject(Lang);
  readonly field = input.required<KfFieldHandle>();
  readonly optional = computed(() => !!guidedField(this.field().prop.path)?.optional);
}
