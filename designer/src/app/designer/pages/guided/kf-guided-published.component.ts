import { Component, computed, inject, input, output, ChangeDetectionStrategy } from '@angular/core';
import { KF_DEMO } from '../../state/demo';
import { Lang } from '../../state/lang';
import { publishedTexts } from '../../core/check';
import { localNumber } from '../../core/numbers';

/** After «احفظ وانشر»: the design is saved, and how staff put it on the kiosk. */
@Component({
  selector: 'kf-guided-published',
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <section class="kg-published" role="status">
      <span class="kg-pub-mark" aria-hidden="true">✓</span>
      <h1>{{ t().title }}</h1>
      <p>{{ t().lead }}</p>
      <ol class="kg-pub-steps">
        @for (x of t().steps; track $index) { <li><i>{{ number($index + 1) }}</i><span>{{ x }}</span></li> }
      </ol>
      <div class="kg-pub-btns">
        <button class="ui-btn ui-btn-primary kg-tall" type="button" (click)="back.emit()">{{ s.t('التصاميم', 'Designs') }}</button>
        <button class="ui-btn ui-btn-light kg-tall" type="button" (click)="again.emit()">{{ s.t('فتح التصميم', 'Open the design') }}</button>
      </div>
    </section>
  `,
})
export class KfGuidedPublishedComponent {
  readonly s = inject(Lang);
  private readonly demo = inject(KF_DEMO) !== null;
  readonly name = input.required<string>();
  readonly back = output<void>();
  readonly again = output<void>();
  readonly t = computed(() => publishedTexts(this.name(), this.s.arabic(), this.demo));
  number(n: number) {
    return localNumber(n, this.s.arabic());
  }
}
