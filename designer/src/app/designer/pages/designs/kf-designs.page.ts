import { Component, HostListener, OnInit, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { safeColor } from '../../core/catalog';
import { Lang, errorText } from '../../state/lang';
import { KfDesignRow, KfPreset } from '../../core/models';
import { lastEdited, localNumber, openDesignLabel } from '../../core/numbers';
import { DesignStore } from '../../state/store';
import { KfDialogDirective } from '../../shared/kf-dialog.directive';
import { KfIconComponent } from '../../shared/kf-icon.component';
import { KfMenuDirective } from '../../shared/kf-menu.directive';

const HOW_KEY = 'kiosk-designer.howto';
/** How the designer works, for a first visit. */
const HOW = [
  { ar: 'التصميم خطوة بخطوة', en: 'Design step by step' },
  { ar: 'الحفظ والفحص', en: 'Save and check' },
  { ar: 'التنزيل على الكشك', en: 'Load it on the kiosk' },
];

type Dialog =
  | { kind: 'create'; name: string; description: string; preset: KfPreset }
  | { kind: 'duplicate'; row: KfDesignRow; name: string }
  | { kind: 'rename'; row: KfDesignRow; name: string; description: string };

/** The kiosk designs on the designer's server: make, open, copy, rename, download, delete. */
@Component({
  selector: 'kf-designs',
  imports: [FormsModule, KfDialogDirective, KfIconComponent, KfMenuDirective],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="kf-page-head">
      <h1>{{ s.t('التصاميم', 'Designs') }}</h1>
      <span class="kf-grow"></span>
      <!-- Phone: How it works comes back from here once hidden. -->
      <button type="button" class="ui-btn ui-btn-light kd-how-open" [attr.aria-pressed]="showHow()" (click)="toggleHow()"
        [attr.aria-label]="s.t('كيف يعمل', 'How it works')" [attr.title]="s.t('كيف يعمل', 'How it works')"><kf-ic name="help" /></button>
      <label class="ui-btn ui-btn-light ui-btn-sm kf-open-file" [attr.data-tip]="s.t('فتح ملف تصميم', 'Open a design file')">
        <input type="file" accept=".json,application/json" (change)="openFile($event)" /><kf-ic name="upload" /><span class="kd-btn-text">⤒ {{ s.t('فتح ملف', 'Open file') }}</span></label>
    </div>

    @if (showHow()) {
      <section class="kd-how" [attr.aria-label]="s.t('كيف يعمل', 'How it works')">
        @for (h of how; track $index) { <p><i>{{ number($index + 1) }}</i><span>{{ s.t(h.ar, h.en) }}</span></p> }
        <button type="button" class="kd-how-close" (click)="hideHow()" [attr.aria-label]="s.t('إخفاء الشرح', 'Hide this')">✕</button>
      </section>
    }

    @if (error()) { <div class="ui-alert ui-alert-error">{{ error() }}</div> }
    @if (done()) { <div class="kf-toast" role="status">✓ <span>{{ done() }}</span><button type="button" (click)="done.set('')" [attr.aria-label]="s.t('إغلاق', 'Close')">✕</button></div> }

    @if (loading()) { <div class="ui-empty">{{ s.t('جارٍ التحميل…', 'Loading…') }}</div> }
    @else if (listFailed()) {
      <!-- The list could not be read: that says nothing about whether there are designs. -->
      <div class="ui-empty kd-list-failed">
        <p>{{ s.t('تعذّرت قراءة قائمة التصاميم.', 'The designs could not be listed.') }}</p>
        <button type="button" class="ui-btn" (click)="retry()">{{ s.t('حاول مرة أخرى', 'Try again') }}</button>
      </div>
    }
    @else if (!rows().length) {
      <!-- The first visit: no design yet. -->
      <section class="kd-first">
        <span class="kd-first-ic" aria-hidden="true"><kf-ic name="userScreens" /></span>
        <h2>{{ s.t('لا توجد تصاميم بعد', 'No designs yet') }}</h2>
        <p>{{ s.t('سبع خطوات: العلامة، الألوان، الترحيب، المنيو، الدفع والفاتورة، جهاز الكشك، ثم النشر.', 'Seven steps: brand, colours, welcome, menu, payment and receipt, the kiosk device, then publish.') }}</p>
        <button type="button" class="ui-btn ui-btn-primary kd-first-go" (click)="openCreate()">+ {{ s.t('تصميم جديد', 'New design') }}</button>
      </section>
    } @else {
      <div class="kf-dcards">
        <button type="button" class="kf-dcard-new" (click)="openCreate()"><i>＋</i><b>{{ s.t('تصميم جديد', 'New design') }}</b></button>
        @for (r of rows(); track r.id) {
          <article class="kf-dcard">
            <button type="button" class="kd-card-open" (click)="open(r)" [attr.aria-label]="openLabel(r)">
              <span class="kd-card-art" [style.background]="art(r)"><i></i></span>
              <span class="kd-card-text"><b dir="auto">{{ r.name }}</b><small>{{ edited(r) }}</small></span>
              <span class="kd-card-go" aria-hidden="true">{{ s.t('فتح', 'Open') }}</span>
            </button>
            <details class="kf-more kd-card-more" kfMenu>
              <summary [attr.aria-label]="s.t('المزيد عن ', 'More about ') + r.name">⋯</summary>
              <div class="kf-more-list">
                <button type="button" (click)="open(r)"><i>✎</i>{{ s.t('فتح', 'Open') }}</button>
                <button type="button" (click)="openDuplicate(r)"><i>⧉</i>{{ s.t('نسخ', 'Duplicate') }}</button>
                <button type="button" (click)="openRename(r)"><i>Aa</i>{{ s.t('إعادة تسمية', 'Rename') }}</button>
                <button type="button" (click)="download(r)" [disabled]="busy()"><i>⤓</i>{{ s.t('تنزيل كملف', 'Download as a file') }}</button>
                <hr /><button type="button" class="kf-more-danger" (click)="remove(r)" [disabled]="busy()"><i>🗑</i>{{ s.t('حذف', 'Delete') }}</button>
              </div>
            </details>
          </article>
        }
      </div>
    }

    @if (dialog(); as d) {
      <div class="ui-modal-backdrop" (click)="backdrop(d)">
        <div class="ui-modal" kfDialog aria-labelledby="kd-dialog-title" (click)="$event.stopPropagation()">
          <div class="ui-modal-head">
            <h2 id="kd-dialog-title">{{ d.kind === 'create' ? s.t('تصميم جديد', 'New design') : d.kind === 'duplicate' ? s.t('نسخ التصميم', 'Duplicate the design') : s.t('إعادة تسمية', 'Rename') }}</h2>
            <button class="ui-btn ui-btn-light ui-btn-sm" type="button" (click)="dialog.set(null)" [attr.aria-label]="s.t('إغلاق', 'Close')">✕</button>
          </div>
          <div class="ui-modal-body">
            @if (modalError()) { <div class="ui-alert ui-alert-error">{{ modalError() }}</div> }
            <label class="ui-field"><span class="ui-label">{{ d.kind === 'create' ? s.t('اسم التصميم', 'Design name') : s.t('الاسم', 'Name') }} <span class="ui-req">*</span></span>
              <input class="ui-input" maxlength="120" [(ngModel)]="d.name" (keydown.enter)="enter(d)" /></label>
            @if (d.kind !== 'duplicate') {
              <label class="ui-field"><span class="ui-label">{{ s.t('الوصف', 'Description') }}</span>
                <textarea class="ui-textarea" maxlength="1000" [(ngModel)]="d.description"></textarea></label>
            }
            @if (d.kind === 'create') {
              <span class="ui-label">{{ s.t('يبدأ من', 'Start from') }}</span>
              <div class="kf-presets">
                <label class="kf-preset" [class.on]="d.preset === 'neutral'"><input type="radio" name="preset" value="neutral" [(ngModel)]="d.preset" />
                  <i class="kf-preset-art kf-preset-bw"></i><b>{{ s.t('أبيض وأسود محايد', 'Neutral black & white') }}</b>
                  <small>{{ s.t('بدون علامة: أضف ألوانك وشعارك ونصوصك.', 'No brand: you add your colours, logo and texts.') }}</small></label>
                <label class="kf-preset" [class.on]="d.preset === 'demo'"><input type="radio" name="preset" value="demo" [(ngModel)]="d.preset" />
                  <i class="kf-preset-art kf-preset-demo"></i><b>{{ s.t('مطعم', 'Restaurant') }}</b>
                  <small>{{ s.t('شاشات المطاعم: عروض الأصناف وصور الوجبات ونافذة الإضافات.', 'Restaurant screens: menu posters, meal photos and the add-ons pop-up.') }}</small></label>
                <label class="kf-preset" [class.on]="d.preset === 'cafe'"><input type="radio" name="preset" value="cafe" [(ngModel)]="d.preset" />
                  <i class="kf-preset-art kf-preset-cafe"></i><b>{{ s.t('كافيه', 'Café') }}</b>
                  <small>{{ s.t('شاشات الكافيهات: الأكواب واختيار الحجم والسكر والثلج خطوة بخطوة.', 'Café screens: cups, and size, sugar and ice chosen step by step.') }}</small></label>
              </div>
            }
          </div>
          <div class="ui-modal-foot">
            <button class="ui-btn ui-btn-light" type="button" (click)="dialog.set(null)">{{ s.t('إلغاء', 'Cancel') }}</button>
            <button class="ui-btn ui-btn-primary" type="button" (click)="submit(d)" [disabled]="busy() || !d.name.trim()">{{ d.kind === 'create' ? s.t('إنشاء', 'Create') : s.t('حفظ', 'Save') }}</button>
          </div>
        </div>
      </div>
    }
  `,
})
export class KfDesignsPage implements OnInit {
  readonly s = inject(Lang);
  /** What a failure without its own words says. */
  private oops = () => this.s.t('حدث خطأ.', 'Something went wrong.');
  private readonly store = inject(DesignStore);
  private readonly router = inject(Router);

  readonly rows = signal<KfDesignRow[]>([]);
  readonly loading = signal(true);
  /** The last reading of the list failed: neither the designs nor "No designs yet" can be shown. */
  readonly listFailed = signal(false);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly done = signal('');
  readonly modalError = signal('');
  readonly dialog = signal<Dialog | null>(null);
  readonly how = HOW;
  readonly showHow = signal(KfDesignsPage.readShowHow());

  private static readShowHow(): boolean {
    try {
      return localStorage.getItem(HOW_KEY) !== 'hidden';
    } catch {
      return true;
    }
  }

  toggleHow() {
    if (this.showHow()) {
      this.hideHow();
      return;
    }
    this.showHow.set(true);
    try {
      localStorage.removeItem(HOW_KEY);
    } catch {
      /* private mode */
    }
  }

  hideHow() {
    this.showHow.set(false);
    try {
      localStorage.setItem(HOW_KEY, 'hidden');
    } catch {
      /* private mode */
    }
  }

  /** Escape closes the open dialog, as ✕ and Cancel do (not while it is saving). */
  @HostListener('document:keydown.escape') escape() {
    if (this.dialog() && !this.busy()) this.dialog.set(null);
  }

  number(n: number) {
    return localNumber(n, this.s.arabic());
  }
  edited(r: KfDesignRow) {
    return lastEdited(r.updatedAtUtc, new Date(), this.s.arabic());
  }
  openLabel(r: KfDesignRow) {
    return openDesignLabel(r.name, this.edited(r), this.s.arabic());
  }

  ngOnInit() {
    this.load();
  }

  async load() {
    this.error.set('');
    try {
      this.rows.set(await this.store.rows());
      this.listFailed.set(false);
    } catch (e) {
      this.error.set(errorText(e, this.oops()));
      this.listFailed.set(true);
    }
    this.loading.set(false);
  }

  /** Reads the list again after it failed. */
  retry() {
    this.loading.set(true);
    return this.load();
  }

  /** A design opens as the routes say (DEFAULT_MODE). */
  open(r: KfDesignRow) {
    this.router.navigate(['/designs', r.id]);
  }

  openCreate() {
    this.modalError.set('');
    this.dialog.set({ kind: 'create', name: '', description: '', preset: 'neutral' });
  }
  openDuplicate(r: KfDesignRow) {
    this.modalError.set('');
    this.dialog.set({ kind: 'duplicate', row: r, name: this.s.t(`${r.name} (نسخة)`, `${r.name} (copy)`) });
  }
  openRename(r: KfDesignRow) {
    this.modalError.set('');
    this.dialog.set({ kind: 'rename', row: r, name: r.name, description: r.description ?? '' });
  }

  /** A new design with a name typed stays open: only ✕ or Cancel drop it. */
  backdrop(d: Dialog) {
    if (d.kind !== 'create' || !d.name.trim()) this.dialog.set(null);
  }

  /** Enter in the name of a new design: the same as pressing Create. */
  enter(d: Dialog) {
    if (d.kind === 'create' && d.name.trim() && !this.busy()) this.submit(d);
  }

  async submit(d: Dialog) {
    this.busy.set(true);
    this.modalError.set('');
    try {
      if (d.kind === 'create') {
        const id = await this.store.create(d.name.trim(), d.preset, d.description.trim() || null);
        this.dialog.set(null);
        this.router.navigate(['/designs', id]);
        return;
      }
      if (d.kind === 'duplicate') {
        await this.store.duplicate(d.row.id, d.name.trim());
        this.done.set(this.s.t('تم نسخ التصميم.', 'The design was duplicated.'));
      } else {
        await this.store.rename(d.row.id, d.name.trim(), d.description.trim() || null);
        this.done.set(this.s.t('تمت إعادة التسمية.', 'Renamed.'));
      }
      this.dialog.set(null);
      await this.load();
    } catch (e) {
      this.modalError.set(errorText(e, this.oops()));
    } finally {
      this.busy.set(false);
    }
  }

  async download(r: KfDesignRow) {
    this.busy.set(true);
    this.error.set('');
    try {
      await this.store.download(r.id);
    } catch (e) {
      this.error.set(errorText(e, this.oops()));
    } finally {
      this.busy.set(false);
    }
  }

  async openFile(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const id = await this.store.open(file);
      this.router.navigate(['/designs', id]);
    } catch (e) {
      this.error.set(errorText(e, this.oops()));
    } finally {
      this.busy.set(false);
    }
  }

  async remove(r: KfDesignRow) {
    if (!confirm(this.s.t(`حذف «${r.name}»؟ لا يمكن التراجع.`, `Delete "${r.name}"? This cannot be undone.`))) return;
    this.busy.set(true);
    try {
      await this.store.remove(r.id);
      this.done.set(this.s.t('تم الحذف.', 'Deleted.'));
      this.load();
    } catch (e) {
      this.error.set(errorText(e, this.oops()));
    } finally {
      this.busy.set(false);
    }
  }

  /** The card's picture: the design's own colour. */
  art(r: KfDesignRow) {
    return safeColor(r.colors[0], 'var(--ui-line)');
  }
}
