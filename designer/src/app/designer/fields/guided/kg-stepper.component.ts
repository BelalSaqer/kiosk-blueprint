import { Component, ElementRef, OnDestroy, ViewChild, inject, input, ChangeDetectionStrategy } from '@angular/core';
import { atNumberEdge, clampNumber, secondsText, snapToStep, stepFrom, stepSizeFor, typedNumber } from '../../core/numbers';
import { Lang } from '../../state/lang';
import { KfFieldHandle } from '../field-handle';

/** A held − or +: the wait before it repeats, and the pace after. */
const HOLD_DELAY_MS = 400,
  HOLD_EVERY_MS = 100;

/** A number as − value +: the value becomes a box to type in, a held − or + repeats, and every step lands on the step grid. */
@Component({
  selector: 'span[kgStepper]',
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @let f = field();
    <button type="button" class="kg-stepbtn" [disabled]="f.disabled || atEdge(-1)" [attr.aria-label]="s.t('أقل', 'Less')" (contextmenu)="$event.preventDefault()"
      (pointerdown)="hold($event, -1)" (pointerup)="stopHold()" (pointerleave)="stopHold()" (pointercancel)="stopHold()" (click)="$event.detail === 0 && bump(-1)">−</button>
    @if (typing) {
      <input #typed class="ui-input kg-num" inputmode="numeric" [value]="f.num() ?? ''" [attr.aria-label]="s.t(f.prop.label.ar, f.prop.label.en)"
        (keydown.enter)="commitTyped(typed.value)" (keydown.escape)="typing = false" (blur)="commitTyped(typed.value)" />
    } @else {
      <button type="button" class="kg-val" [disabled]="f.disabled" [attr.aria-label]="s.t('اكتب الرقم: ', 'Type the number: ') + stepText()" (click)="typing = true">{{ stepText() }}</button>
    }
    <button type="button" class="kg-stepbtn" [disabled]="f.disabled || atEdge(1)" [attr.aria-label]="s.t('أكثر', 'More')" (contextmenu)="$event.preventDefault()"
      (pointerdown)="hold($event, 1)" (pointerup)="stopHold()" (pointerleave)="stopHold()" (pointercancel)="stopHold()" (click)="$event.detail === 0 && bump(1)">+</button>
  `,
})
export class KgStepperComponent implements OnDestroy {
  readonly s = inject(Lang);
  readonly field = input.required<KfFieldHandle>();
  typing = false;
  private holdTimer?: ReturnType<typeof setTimeout>;
  @ViewChild('typed') set typed(box: ElementRef<HTMLInputElement> | undefined) {
    box?.nativeElement.focus();
    box?.nativeElement.select();
  }

  private stepSize() {
    const p = this.field().prop;
    return stepSizeFor(p.min, p.max);
  }
  atEdge(d: number) {
    const f = this.field();
    return atNumberEdge(f.num(), d, f.prop.min, f.prop.max);
  }
  /** One step, onto the step grid even from a value saved off it. */
  bump(d: number) {
    const f = this.field(),
      p = f.prop,
      cur = f.num();
    let n = cur !== null ? stepFrom(cur, d > 0 ? 1 : -1, this.stepSize(), p.min) : (p.min ?? 0) + d * this.stepSize();
    if (p.min !== undefined) n = Math.max(p.min, n);
    if (p.max !== undefined) n = Math.min(p.max, n);
    f.set(n);
  }
  stepText() {
    const n = this.field().num();
    return n === null ? '—' : secondsText(n, this.s.arabic());
  }
  commitTyped(text: string) {
    if (!this.typing) return; // Enter removes the box, which blurs it.
    this.typing = false;
    const n = typedNumber(text);
    if (n === null) return;
    const f = this.field();
    const v = clampNumber(snapToStep(n, this.stepSize(), f.prop.min), f.prop.min, f.prop.max);
    if (v !== f.num()) f.set(v);
  }
  /** The step happens on press, so the buttons' click only serves the keyboard (detail 0). */
  hold(e: PointerEvent, d: number) {
    if (e.button !== 0) return;
    this.bump(d);
    this.holdTimer = setTimeout(() => this.repeat(d), HOLD_DELAY_MS);
  }
  private repeat(d: number) {
    if (this.atEdge(d)) return;
    this.bump(d);
    this.holdTimer = setTimeout(() => this.repeat(d), HOLD_EVERY_MS);
  }
  stopHold() {
    clearTimeout(this.holdTimer);
  }
  ngOnDestroy() {
    this.stopHold();
  }
}
