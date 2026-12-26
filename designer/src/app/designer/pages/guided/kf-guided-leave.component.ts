import {
  AfterViewInit,
  Component,
  ElementRef,
  HostListener,
  inject,
  input,
  output,
  viewChild,
  ChangeDetectionStrategy,
} from '@angular/core';
import { Lang } from '../../state/lang';
import { KfLeaveChoice } from '../../state/session';
import { KfDialogDirective } from '../../shared/kf-dialog.directive';

/** Asked before the guided editor is left with unsaved changes: save and go, go without saving, or stay. */
@Component({
  selector: 'kf-guided-leave',
  imports: [KfDialogDirective],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="ui-modal-backdrop" (click)="saving() || choose.emit('stay')">
      <div class="kg-leave" kfDialog aria-labelledby="kg-leave-title" (click)="$event.stopPropagation()">
        <i class="kg-leave-icon" aria-hidden="true">!</i>
        <h2 id="kg-leave-title">{{ s.t('توجد تعديلات غير محفوظة', 'There are unsaved changes') }}</h2>
        <p>{{ s.t('ستُفقد التعديلات على «' + name() + '» إذا خرجت دون حفظ.', 'The changes to "' + name() + '" will be lost if you leave without saving.') }}</p>
        <button #save type="button" class="ui-btn ui-btn-primary kg-leave-btn" [disabled]="saving()" (click)="choose.emit('save')">
          {{ saving() ? s.t('جارٍ الحفظ…', 'Saving…') : s.t('حفظ وخروج', 'Save and leave') }}</button>
        <button type="button" class="ui-btn kg-leave-btn kg-leave-discard" [disabled]="saving()" (click)="choose.emit('discard')">{{ s.t('خروج دون حفظ', 'Leave without saving') }}</button>
        <button type="button" class="kg-leave-btn kg-leave-stay" [disabled]="saving()" (click)="choose.emit('stay')">{{ s.t('متابعة التعديل', 'Keep editing') }}</button>
      </div>
    </div>
  `,
})
export class KfGuidedLeaveComponent implements AfterViewInit {
  readonly s = inject(Lang);
  /** The design's name, as the screens say it. */
  readonly name = input.required<string>();
  /** A save is in flight: every choice waits. */
  readonly saving = input(false);
  readonly choose = output<KfLeaveChoice>();
  private readonly saveBtn = viewChild.required<ElementRef<HTMLButtonElement>>('save');

  ngAfterViewInit() {
    this.saveBtn().nativeElement.focus();
  }

  /** Escape means "back to editing", as the backdrop does. */
  @HostListener('document:keydown.escape') escape() {
    if (!this.saving()) this.choose.emit('stay');
  }
}
