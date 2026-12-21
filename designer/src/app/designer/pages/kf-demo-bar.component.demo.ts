import { Component, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { Lang } from '../state/lang';
import { KF_DEMO } from '../state/demo';

/**
 * The demo build's notice above the page: designs live in this browser only, and a
 * reset clears them. Replaces kf-demo-bar.component.ts in the demo build (angular.json).
 */
@Component({
  selector: 'kf-demo-bar',
  template: `
    @if (demo; as d) {
      <div class="kd-demo" role="note" [attr.dir]="s.arabic() ? 'rtl' : 'ltr'">
        <span class="kd-demo-text">
          <span class="kd-demo-long"><b>{{ s.t('نسخة تجريبية:', 'Demo —') }}</b>
          {{ s.t('التصاميم محفوظة في هذا المتصفح فقط.', 'designs are saved in this browser only.') }}</span>
          <span class="kd-demo-short"><b>{{ s.t('تجريبي:', 'Demo:') }}</b> {{ s.t('التعديلات تبقى في هذا المتصفح', 'changes stay in this browser') }}</span>
          @if (!d.persistent) {
            <span class="kd-demo-warn">{{ s.t('التخزين غير متاح في هذا المتصفح، فستضيع التصاميم عند إعادة التحميل.', 'Storage is not available in this browser, so designs will be lost on reload.') }}</span>
          }
          @if (note()) { <span class="kd-demo-warn" role="status">{{ note() }}</span> }
        </span>
        <button type="button" class="kd-demo-reset" (click)="reset()" [disabled]="busy()"><span class="kd-demo-long">{{ s.t('إعادة ضبط الديمو', 'Reset demo') }}</span><span class="kd-demo-short">{{ s.t('إعادة ضبط', 'Reset') }}</span></button>
      </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
  styles: `
    .kd-demo { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; padding: 8px 24px; background: #fff7e6;
      border-bottom: 1px solid #f3d9a4; color: #5c4210; font-size: var(--ui-fs-small); line-height: 1.5; }
    .kd-demo-text { flex: 1; min-width: 0; }
    .kd-demo-warn { display: block; color: #9a3412; font-weight: var(--ui-fw-semibold); }
    .kd-demo-reset { flex: none; border: 1px solid #e0b866; background: #fff; color: #5c4210; border-radius: 8px; padding: 5px 12px;
      font: inherit; font-weight: var(--ui-fw-semibold); cursor: pointer; }
    .kd-demo-reset:hover:not(:disabled) { background: #fdecc8; }
    .kd-demo-reset:disabled { opacity: .6; cursor: default; }
    @media (max-width: 960px) { .kd-demo { padding: 8px 12px; } }
    .kd-demo-short { display: none; }
    /* Touch screens up to the desktop layout (phone, stacked, two-pane): a 44 px Reset. */
    @media (max-width: 1279.98px), (orientation: portrait) { .kd-demo-reset { min-height: 44px; } }
    /* Phones (the phone breakpoint of _breakpoints.scss): one line, the short text, a 44 px Reset. */
    @media (max-width: 599.98px) {
      .kd-demo { flex-wrap: nowrap; gap: 8px; min-height: 44px; padding: 0; padding-inline: 12px 0; }
      .kd-demo-text { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
      .kd-demo-text .kd-demo-warn { white-space: normal; }
      .kd-demo-long { display: none; }
      .kd-demo-short { display: inline; }
      .kd-demo-reset { min-height: 44px; min-width: 44px; border-width: 0; border-inline-start-width: 1px; border-radius: 0; background: transparent; }
    }
  `,
})
export class KfDemoBarComponent {
  readonly s = inject(Lang);
  readonly demo = inject(KF_DEMO);
  readonly busy = signal(false);
  readonly note = signal('');

  async reset() {
    const d = this.demo;
    if (
      !d ||
      !confirm(
        this.s.t(
          'حذف كل تصاميم الديمو وصوره وفيديوهاته من هذا المتصفح؟ لا يمكن التراجع.',
          'Delete every demo design, picture and video from this browser? This cannot be undone.',
        ),
      )
    )
      return;
    this.busy.set(true);
    const result = await d.reset();
    if (result === 'blocked') {
      // The designs are gone; the files go once the other tab lets go. Reloading now would wait on it.
      this.note.set(
        this.s.t(
          'حُذفت التصاميم. أغلق تبويبات الديمو الأخرى ثم أعد تحميل الصفحة لإكمال حذف الصور والفيديوهات.',
          'The designs were deleted. Close the other demo tabs, then reload the page to finish deleting the pictures and videos.',
        ),
      );
      this.busy.set(false);
      return;
    }
    location.reload();
  }
}
