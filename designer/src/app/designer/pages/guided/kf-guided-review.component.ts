import { Component, computed, inject, output, ChangeDetectionStrategy } from '@angular/core';
import { Lang } from '../../state/lang';
import { applyContrastFix, planContrastFix } from '../../core/palettes';
import { KfEditorSession } from '../../state/session';
import { reviewHint, reviewItems } from '../../core/check';
import { issueLabel } from '../../core/fields';
import { KfStepId, STEPS, okSteps } from '../../core/steps';

/** The guided Review step: what must be fixed, what is optional, and the steps that are fine. */
@Component({
  selector: 'kf-guided-review',
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @if (hint(); as h) { <p class="kg-hint">{{ h }}</p> }
    @for (r of rows(); track $index) {
      <article class="kg-review" [class.kg-review-warn]="r.warn">
        <i class="kg-review-mark" aria-hidden="true">!</i>
        <div class="kg-review-text"><b>{{ s.t(r.label.ar, r.label.en) }}</b><small>{{ r.where }} · {{ s.t(r.ar, r.en) }}</small></div>
        @if (r.fix; as f) {
          <button class="ui-btn ui-btn-light kg-tall" type="button" (click)="fix(r.path)">
            @if (f.kind === 'ground') { <span class="kg-before-after" aria-hidden="true"><i [style.background]="f.steps[0].from"></i>→<i [style.background]="f.steps[0].to"></i></span> }
            {{ f.kind === 'text' ? s.t('إصلاح تلقائي', 'Fix it for me') : f.steps[0].path.endsWith('.primary') ? s.t('تغميق لون العلامة قليلًا', 'Darken the brand colour a little') : s.t('تغميق الخلفية قليلًا', 'Darken the background a little') }}</button>
        } @else {
          <button class="ui-btn ui-btn-light kg-tall" type="button" (click)="go.emit(r.path)">{{ s.t('انتقال', 'Go to it') }}</button>
        }
      </article>
    }
    @for (st of ok(); track st.id) {
      <div class="kg-review-ok">
        <i aria-hidden="true">✓</i><span>{{ s.t(st.label.ar, st.label.en) }}</span>
        <button type="button" class="kg-link" (click)="edit.emit(st.id)">{{ s.t('عدّل', 'Edit') }}</button>
      </div>
    }
    <p class="kg-review-note">{{ s.t('بعد النشر، يُنزَّل التصميم على الكشك من شاشة المشرف.', 'After publishing, the design is loaded on the kiosk from the supervisor screen.') }}</p>
  `,
})
export class KfGuidedReviewComponent {
  readonly session = inject(KfEditorSession);
  readonly s = inject(Lang);
  /** To a setting's field. */
  readonly go = output<string>();
  /** To a step. */
  readonly edit = output<KfStepId>();

  readonly items = computed(() => {
    const c = this.session.catalog();
    return c ? reviewItems(c, this.session.issues() ?? []) : [];
  });
  readonly rows = computed(() => {
    this.session.tick();
    return this.items().map(({ issue, place, prop }) => {
      const step = STEPS.find((x) => x.id === place);
      return {
        path: prop.path,
        label: issueLabel(prop),
        ar: issue.ar,
        en: issue.en,
        warn: issue.severity !== 'error',
        where: step ? this.s.t(step.label.ar, step.label.en) : this.s.t('للموظف والتقني', 'For staff'),
        fix: issue.code === 'contrast' ? planContrastFix(this.session.draft, issue.path) : null,
      };
    });
  });
  readonly ok = computed(() => {
    const c = this.session.catalog();
    return c ? okSteps(c, this.session.issues() ?? []) : [];
  });
  readonly hint = computed(() => reviewHint(this.session.errorCount(), this.session.warningCount(), this.s.arabic()));

  /** Applies the contrast fix the issue's button promised. */
  fix(path: string) {
    const fix = planContrastFix(this.session.draft, path);
    if (!fix) return;
    applyContrastFix(this.session.draft, fix);
    this.session.changed();
  }
}
