import {
  Component,
  ElementRef,
  HostListener,
  computed,
  effect,
  inject,
  input,
  model,
  signal,
  viewChild,
  ChangeDetectionStrategy,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { Lang } from '../../state/lang';
import { KfEditorSession } from '../../state/session';
import { localNumber } from '../../core/numbers';
import { KfSheetRow, KfStep, STEPS, hiddenErrorSides, stepAria, stepDot, stepSheetRows, stepSheetText } from '../../core/steps';
import { KfSheetComponent } from '../../shared/kf-sheet.component';

/**
 * The guided steps bar: each step with its mark; on a narrow window it scrolls, and says when an error is out of sight.
 * On a phone it is one line instead (step n of 7, its name, a progress bar) and a Steps button opens every step in a sheet.
 */
@Component({
  selector: 'kf-guided-steps',
  imports: [RouterLink, KfSheetComponent],
  host: { class: 'kg-stepbar' },
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <p class="kg-steps-now">
      <span>{{ s.t('الخطوة ', 'Step ') + number(steps.indexOf(current()) + 1) + s.t(' من ', ' of ') + number(steps.length) }}</span>
      <b>{{ s.t(current().label.ar, current().label.en) }}</b>
    </p>
    <nav #bar class="kg-steps" [attr.aria-label]="s.t('الخطوات', 'Steps')" (scroll)="measure()">
      @for (st of steps; track st.id; let i = $index) {
        @let dot = dotOf(st);
        <a [routerLink]="['/designs', designId(), 'guided', st.id]" [class.on]="st.id === current().id" [class.kg-error]="dot === 'error'" [class.kg-warn]="dot === 'warning'" [class.kg-done]="dot === 'done'"
          [attr.aria-current]="st.id === current().id ? 'step' : null" [attr.aria-label]="aria(st)">
          <i>{{ dot === 'number' ? number(i + 1) : dot === 'done' ? '✓' : '!' }}</i>
          <span class="kg-wide">{{ s.t(st.label.ar, st.label.en) }}</span><span class="kg-narrow">{{ s.t(st.short.ar, st.short.en) }}</span></a>
      }
    </nav>
    @if (hidden().left) { <i class="kg-edge kg-edge-left" [attr.title]="s.t('يوجد خطأ في خطوة أخرى', 'Another step has an error')"></i> }
    @if (hidden().right) { <i class="kg-edge kg-edge-right" [attr.title]="s.t('يوجد خطأ في خطوة أخرى', 'Another step has an error')"></i> }

    <!-- Phone: the open step on one line, a bar of seven, and the sheet with all of them. -->
    <div class="kg-steps-phone">
      <span class="kg-steps-phone-text">
        <small>{{ s.t('الخطوة ', 'Step ') + number(steps.indexOf(current()) + 1) + s.t(' من ', ' of ') + number(steps.length) }}</small>
        <b>{{ s.t(current().label.ar, current().label.en) }}</b>
      </span>
      <button type="button" class="ui-btn ui-btn-light kg-steps-open" aria-haspopup="dialog" [attr.aria-expanded]="sheet()" (click)="sheet.set(true)">{{ s.t('الخطوات', 'Steps') }}</button>
      <span class="kg-steps-bar" aria-hidden="true">
        @for (r of rows(); track r.step.id) {
          <i [class.on]="r.state === 'here'" [class.kg-done]="r.state === 'done'" [class.kg-warn]="r.problem === 'warning'" [class.kg-error]="r.problem === 'error'"></i>
        }
      </span>
    </div>
    @if (sheet()) {
      <kf-sheet [label]="s.t('الخطوات', 'Steps')" [closeLabel]="s.t('إغلاق', 'Close')" (closed)="sheet.set(false)">
        <ol class="kg-sheet-steps">
          @for (r of rows(); track r.step.id) {
            <li><a [routerLink]="['/designs', designId(), 'guided', r.step.id]" (click)="sheet.set(false)" [class.on]="r.state === 'here'"
              [class.kg-error]="r.problem === 'error'" [class.kg-warn]="r.problem === 'warning'" [class.kg-done]="r.dot === 'done'"
              [attr.aria-current]="r.state === 'here' ? 'step' : null" [attr.aria-label]="aria(r.step)">
              <i>{{ r.dot === 'number' ? number(r.n) : r.dot === 'done' ? '✓' : '!' }}</i>
              <span><b>{{ s.t(r.step.label.ar, r.step.label.en) }}</b><small>{{ sheetText(r) }}</small></span></a></li>
          }
        </ol>
        <div class="kg-sheet-foot"><ng-content /></div>
      </kf-sheet>
    }
  `,
})
export class KfGuidedStepsComponent {
  readonly session = inject(KfEditorSession);
  readonly s = inject(Lang);
  readonly current = input.required<KfStep>();
  readonly designId = input<string>();
  readonly steps = STEPS;
  /** The phone's steps sheet (the page's ⋯ opens it too). */
  readonly sheet = model(false);
  readonly rows = computed(() => stepSheetRows(this.session.statuses(), this.current().id));

  private readonly bar = viewChild.required<ElementRef<HTMLElement>>('bar');
  /** The sides of the bar with an error out of sight. */
  readonly hidden = signal({ left: false, right: false });

  constructor() {
    effect(() => {
      const open = this.current();
      setTimeout(() => this.reveal(open));
    });
    effect(() => {
      this.session.statuses();
      setTimeout(() => this.measure());
    });
  }

  number(n: number) {
    return localNumber(n, this.s.arabic());
  }
  dotOf(st: KfStep) {
    return stepDot(st.id, this.session.statuses()?.[st.id] ?? 'todo', st.id === this.current().id);
  }
  sheetText(r: KfSheetRow) {
    return stepSheetText(r, this.s.arabic());
  }
  aria(st: KfStep) {
    return stepAria(st.label, this.session.statuses()?.[st.id] ?? 'todo', this.s.arabic());
  }

  /** Keeps the open step in sight, when the bar has to scroll at all. */
  private reveal(open: KfStep) {
    const bar = this.bar().nativeElement;
    if (bar.scrollWidth <= bar.clientWidth) return;
    bar.querySelectorAll('a')[STEPS.indexOf(open)]?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }

  @HostListener('window:resize')
  measure() {
    const bar = this.bar().nativeElement;
    const view = bar.getBoundingClientRect();
    const items = [...bar.querySelectorAll('a')].map((a) => {
      const r = a.getBoundingClientRect();
      return { left: r.left, right: r.right, error: a.classList.contains('kg-error') };
    });
    const next = hiddenErrorSides(items, view.left, view.right);
    const was = this.hidden();
    if (next.left !== was.left || next.right !== was.right) this.hidden.set(next);
  }
}
