import { Component, inject, input, ChangeDetectionStrategy } from '@angular/core';
import { Lang } from '../../state/lang';
import { KfIconComponent } from '../../shared/kf-icon.component';
import { KfAssetsHandle } from '../field-handle';

/** The guided logo card: the logo or a placeholder, its limits, upload or change, and remove. */
@Component({
  selector: 'div[kgLogoCard]',
  imports: [KfIconComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @let a = assets();
    <span class="kg-logo-thumb">
      @if (a.ids()[0]; as id) { <img [src]="a.media.url(id)" alt="" (load)="a.onImage(id, $event)" (error)="a.media.notImage(id)" /> } @else { <kf-ic name="image" /> }
    </span>
    <span class="kg-words"><b>{{ a.title }}</b><small>{{ s.t('PNG أو JPG أو WebP', 'PNG, JPG or WebP') }}</small>
      @if (a.rule(); as r) { <small class="kg-limits">{{ r }}</small> }</span>
    <label class="kg-logo-btn" [class.kf-off]="a.disabled || a.busy">
      <kf-ic name="upload" /><span>{{ a.busy ? s.t('جارٍ الرفع…', 'Uploading…') : a.ids().length ? s.t('تغيير الشعار', 'Change the logo') : s.t('رفع الشعار', 'Upload the logo') }}</span>
      <input type="file" [accept]="a.accept()" (change)="a.upload($event)" [disabled]="a.disabled || a.busy" /></label>
    @if (a.ids().length && !a.disabled) { <button type="button" class="kg-logo-del" (click)="a.remove(0)" [attr.aria-label]="s.t('حذف الشعار', 'Remove the logo')">✕</button> }
  `,
})
export class KgLogoCardComponent {
  readonly s = inject(Lang);
  readonly assets = input.required<KfAssetsHandle>();
}
