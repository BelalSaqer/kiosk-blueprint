import { Component, inject, input, ChangeDetectionStrategy } from '@angular/core';
import { Lang } from '../../state/lang';
import { KfIconComponent } from '../../shared/kf-icon.component';
import { KfAssetsHandle } from '../field-handle';

/** The guided upload box: a drop area with its limits, then the files as tiles, each with remove. */
@Component({
  selector: 'div[kgUploadBox]',
  imports: [KfIconComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @let a = assets();
    @if (a.canAdd()) {
      <label class="kg-upbox-drop" [class.kf-off]="a.disabled || a.busy">
        <i class="kg-upbox-ic" aria-hidden="true"><kf-ic [name]="a.only === 'video' ? 'video' : 'image'" /></i>
        <span class="kg-words"><b>{{ a.title }}</b><small>{{ a.rule() }}</small></span>
        <span class="kg-upbox-add">{{ a.addText() }}</span>
        <input type="file" [accept]="a.accept()" [multiple]="a.list" (change)="a.upload($event)" [disabled]="a.disabled || a.busy" /></label>
    }
    @if (a.shown().length || a.busy) {
      <div class="kg-tiles">
        @for (id of a.shown(); track id) {
          <div class="kg-tile">
            @if (a.media.kind(id) === 'video') {
              <video [src]="a.media.url(id)" muted [muted]="true" playsinline preload="metadata" (loadedmetadata)="a.onVideo(id, $event)"></video><span class="kg-tile-kind" aria-hidden="true">▶</span>
            } @else {
              <img [src]="a.media.url(id)" alt="" (load)="a.onImage(id, $event)" (error)="a.media.notImage(id)" />
            }
            <button type="button" class="kg-tile-x" [disabled]="a.disabled" (click)="a.removeId(id)" [attr.aria-label]="s.t('حذف', 'Remove')">×</button>
          </div>
        }
        @if (a.busy) { <div class="kg-tile kg-tile-busy" role="status"><i class="kg-spin" aria-hidden="true"></i><small>{{ s.t('جارٍ الرفع…', 'Uploading…') }}</small></div> }
      </div>
    }
  `,
})
export class KgUploadBoxComponent {
  readonly s = inject(Lang);
  readonly assets = input.required<KfAssetsHandle>();
}
