import { Component, ElementRef, HostListener, effect, inject, input, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Lang } from '../../state/lang';
import { KfEditorSession } from '../../state/session';
import { localNumber } from '../../core/numbers';
import { KfStep, STEPS, hiddenErrorSides, stepAria, stepDot } from '../../core/steps';

/** The guided steps bar: each step with its mark; on a narrow window it scrolls, and says when an error is out of sight. */
@Component({
  selector: 'kf-guided-steps',
  imports: [RouterLink],
  host: { class: 'kg-stepbar' },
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
  `,
})
export class KfGuidedStepsComponent {
  readonly session = inject(KfEditorSession);
  readonly s = inject(Lang);
  readonly current = input.required<KfStep>();
  readonly designId = input<string>();
  readonly steps = STEPS;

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
