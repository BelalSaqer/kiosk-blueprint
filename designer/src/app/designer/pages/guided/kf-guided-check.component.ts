import { Component, ElementRef, HostListener, computed, inject, output, signal, ChangeDetectionStrategy } from '@angular/core';
import { Lang } from '../../state/lang';
import { KfEditorSession } from '../../state/session';
import { checkRows, checkSummary } from '../../core/check';
import { issueLabel } from '../../core/fields';
import { localNumber } from '../../core/numbers';
import { STEPS, inStepMain } from '../../core/steps';

/**
 * The header's «فحص»: the number of settings with a problem, and a small panel
 * that lists them, each with «انتقال» (as Review does), and a way to the full Review.
 */
@Component({
  selector: 'kf-guided-check',
  host: { class: 'kg-checkwrap' },
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <button class="ui-btn ui-btn-light kg-tall kg-check" type="button" aria-haspopup="true" [attr.aria-expanded]="open()" (click)="toggle()">
      <span class="kg-check-word">{{ session.validating() ? s.t('جارٍ الفحص…', 'Checking…') : s.t('فحص', 'Check') }}</span>
      @if (count(); as n) { <b class="kg-badge" [class.kg-badge-warn]="!errors()">{{ number(n) }}</b> } @else { <i class="kg-check-ok" aria-hidden="true">✓</i> }</button>
    @if (open()) {
      <div class="kg-check-panel" role="region" [attr.aria-label]="s.t('نتيجة الفحص', 'Check result')">
        <p class="kg-check-sum">{{ summary() }}</p>
        @for (r of rows(); track r.path) {
          <div class="kg-check-row" [class.kg-check-warn]="r.warn">
            <i class="kg-check-mark" aria-hidden="true">!</i>
            <span class="kg-words"><b>{{ r.title }}</b><small>{{ r.where }} · {{ r.warn ? s.t('اختياري', 'Optional') : s.t('مطلوب', 'Required') }}</small></span>
            <button type="button" class="kg-link kg-check-go" (click)="goTo(r.path)">{{ s.t('انتقال', 'Go to it') }}</button>
          </div>
        }
        <button type="button" class="kg-link kg-check-all" (click)="openReview()">{{ s.t('المراجعة الكاملة', 'Full review') }}</button>
      </div>
    }
  `,
})
export class KfGuidedCheckComponent {
  readonly session = inject(KfEditorSession);
  readonly s = inject(Lang);
  private readonly host = inject(ElementRef<HTMLElement>);
  /** To a setting's field, as Review's «انتقال». */
  readonly go = output<string>();
  readonly review = output<void>();
  readonly open = signal(false);

  /** One row per setting; the full texts are in Review. */
  readonly rows = computed(() => {
    const c = this.session.catalog();
    if (!c) return [];
    return checkRows(c, this.session.issues() ?? []).map(({ prop, place, error }) => {
      const step = STEPS.find((x) => x.id === place);
      const label = issueLabel(prop);
      return {
        path: prop.path,
        warn: !error,
        title: this.s.t(label.ar, label.en),
        where: step && inStepMain(c, prop.path) ? this.s.t(step.label.ar, step.label.en) : this.s.t('كل الإعدادات', 'All settings'),
      };
    });
  });
  /** The counts follow the rows: settings with an error, and settings with only warnings. */
  readonly errors = computed(() => this.rows().filter((r) => !r.warn).length);
  readonly count = computed(() => this.rows().length);
  readonly summary = computed(() => checkSummary(this.errors(), this.count() - this.errors(), this.s.arabic()));

  number(n: number) {
    return localNumber(n, this.s.arabic());
  }

  /** Opening checks the design first, so the list is current. */
  async toggle() {
    if (this.open()) {
      this.open.set(false);
      return;
    }
    this.open.set(true);
    await this.session.validate();
  }
  goTo(path: string) {
    this.open.set(false);
    this.go.emit(path);
  }
  openReview() {
    this.open.set(false);
    this.review.emit();
  }

  @HostListener('document:click', ['$event'])
  outside(e: MouseEvent) {
    if (this.open() && !(this.host.nativeElement as HTMLElement).contains(e.target as Node)) this.open.set(false);
  }
  @HostListener('document:keydown.escape') escape() {
    this.open.set(false);
  }
}
