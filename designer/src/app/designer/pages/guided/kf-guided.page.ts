import {
  Component,
  ElementRef,
  HostListener,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  ChangeDetectionStrategy,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Lang } from '../../state/lang';
import { allPage, allPageOf, guidedTap, pageOfStep, tapMovedText } from '../../core/all-settings';
import { isVisible, propertyOf } from '../../core/catalog';
import { KfObject, KfProperty } from '../../core/models';
import { FOUR_PATHS, fourKeyOf } from '../../core/palettes';
import { KfEditorSession, KfLeaveChoice, leavesAfter, needsLeaveDialog, saveStateText } from '../../state/session';
import { movedLine, movedSettings, reviewItems } from '../../core/check';
import { fieldTitle } from '../../core/fields';
import { localNumber } from '../../core/numbers';
import { CATALOG_LATER, KfStepId, STEPS, inStepMain, mainOfStep, shownInStep, stepOfPath } from '../../core/steps';
import { stepTips } from '../../core/tips';
import { KfTapBar } from '../../state/tap-bar';
import { KfTipsChoice } from '../../state/tips-choice';
import { KfUnseen } from '../../state/unseen';
import { KfPreviewLink, flashField } from '../../fields/field-dom';
import { KgKeyboardSafeDirective } from '../../shared/kg-keyboard-safe.directive';
import { KfAllSettingsComponent } from '../all-settings/kf-all-settings.component';
import { KfGuidedCheckComponent } from './kf-guided-check.component';
import { KfGuidedDeviceComponent } from './kf-guided-device.component';
import { KfGuidedDevicePreviewComponent } from './kf-guided-device-preview.component';
import { KfDeviceView } from '../../state/device-view';
import { KfGuidedColorsComponent } from './kf-guided-colors.component';
import { KfGuidedFieldsComponent } from '../../fields/kf-guided-fields.component';
import { KfGuidedLeaveComponent } from './kf-guided-leave.component';
import { KfGuidedPreviewComponent } from './kf-guided-preview.component';
import { KfGuidedPublishedComponent } from './kf-guided-published.component';
import { KfGuidedReviewComponent } from './kf-guided-review.component';
import { KfGuidedStepsComponent } from './kf-guided-steps.component';
import { KfIconComponent } from '../../shared/kf-icon.component';
import { PHONE_LANDSCAPE_QUERY, PHONE_QUERY, mediaSignal } from '../../shared/kf-media';
import { KfPhoneTab, changedScreens, phoneTabOnStep } from '../../core/phone-tab';

/**
 * The guided editor: one design, seven steps, the live preview beside them.
 * The design itself lives in the session it shares its logic with the full
 * editor through; each setting is drawn by kf-field and the kiosk by kf-simulator.
 */
@Component({
  selector: 'kf-guided',
  imports: [
    RouterLink,
    KgKeyboardSafeDirective,
    KfAllSettingsComponent,
    KfGuidedCheckComponent,
    KfGuidedColorsComponent,
    KfGuidedDeviceComponent,
    KfGuidedDevicePreviewComponent,
    KfGuidedFieldsComponent,
    KfGuidedLeaveComponent,
    KfGuidedPreviewComponent,
    KfGuidedPublishedComponent,
    KfGuidedReviewComponent,
    KfGuidedStepsComponent,
    KfIconComponent,
  ],
  providers: [KfEditorSession, KfTipsChoice, KfTapBar, KfDeviceView, KfUnseen],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @if (session.loadError(); as e) {
      <div class="ui-alert ui-alert-error">{{ e }}</div>
      <a class="ui-btn ui-btn-light" routerLink="/designs">{{ s.t('التصاميم', 'Designs') }}</a>
    } @else if (session.design(); as d) {
      @if (published()) {
        <kf-guided-published [name]="d.name" (back)="toDesigns()" (again)="openAgain()" />
      } @else {
      <div class="kg-shell" [class.kg-all]="isAll()" [class.kg-on-preview]="!isAll() && phoneTab() === 'preview'">
        <header class="kg-head">
          <a class="ui-btn ui-btn-light kg-square" routerLink="/designs" [attr.aria-label]="s.t('كل التصاميم', 'All designs')">{{ s.arabic() ? '→' : '←' }}</a>
          <span class="kg-logo"><kf-ic name="userScreens" /></span>
          <span class="kg-title"><h1 dir="auto">{{ d.name }}</h1>
            @let st = session.saveState();
            <span class="kg-state" [class.kg-state-off]="st === 'dirty' || st === 'saving'" [class.kg-state-failed]="st === 'failed'" role="status">{{ s.t(stateText(st).ar, stateText(st).en) }}</span></span>
          <span class="kf-grow"></span>
          <span class="kf-mode" role="group" [attr.aria-label]="s.t('طريقة التعديل', 'Editing mode')">
            <button type="button" [class.on]="!isAll()" [attr.aria-pressed]="!isAll() || null" (click)="toGuided()">{{ s.t('خطوة بخطوة', 'Step by step') }}</button>
            <button type="button" [class.on]="isAll()" [attr.aria-pressed]="isAll() || null" (click)="goAll()"><span class="kg-wide">{{ s.t('كل الإعدادات', 'All settings') }}</span><span class="kg-narrow">{{ s.t('الكل', 'All') }}</span></button>
          </span>
          @if (!isAll()) {
          <button class="ui-btn ui-btn-light kg-square kg-lamp" type="button" [class.on]="tipsChoice.on()" [attr.aria-pressed]="tipsChoice.on()" (click)="tipsChoice.toggle()"
            [attr.aria-label]="s.t('النصائح', 'Tips')" [attr.title]="s.t('النصائح', 'Tips')"><kf-ic name="bulb" /></button>
          }
          <kf-guided-check (go)="goField($event)" (review)="goStep('review')" />
          <button class="ui-btn ui-btn-primary kg-tall kg-save" type="button" (click)="session.save()" [disabled]="!session.dirty() || session.busy()">{{ s.t('حفظ', 'Save') }}</button>
          @if (!isAll()) {
          <button class="ui-btn ui-btn-light kg-square kg-more" type="button" aria-haspopup="dialog" [attr.aria-expanded]="stepsSheet()" (click)="stepsSheet.set(true)"
            [attr.aria-label]="s.t('المزيد', 'More')" [attr.title]="s.t('المزيد', 'More')"><kf-ic name="more" /></button>
          }
        </header>

        @if (!isAll()) {
          <kf-guided-steps [current]="current()" [designId]="id()" [(sheet)]="stepsSheet">
            <!-- Phone: the header's mode switch and tips lamp, at the bottom of the steps sheet. -->
            <span class="kf-mode" role="group" [attr.aria-label]="s.t('طريقة التعديل', 'Editing mode')">
              <button type="button" class="on" aria-pressed="true" (click)="stepsSheet.set(false)">{{ s.t('خطوة بخطوة', 'Step by step') }}</button>
              <button type="button" (click)="stepsSheet.set(false); goAll()">{{ s.t('كل الإعدادات', 'All settings') }}</button>
            </span>
            <button class="ui-btn ui-btn-light kg-sheet-tips" type="button" [class.on]="tipsChoice.on()" [attr.aria-pressed]="tipsChoice.on()" (click)="tipsChoice.toggle()">
              <kf-ic name="bulb" /> {{ s.t('النصائح', 'Tips') }}</button>
          </kf-guided-steps>
          <div class="kg-ptabs" role="tablist" [attr.aria-label]="s.t('التعديل أو المعاينة', 'Edit or preview')">
            <button type="button" role="tab" id="kg-tab-edit" aria-controls="kg-pane-edit" [attr.aria-selected]="phoneTab() === 'edit'" [attr.tabindex]="phoneTab() === 'edit' ? 0 : -1"
              (click)="showTab('edit')" (keydown.arrowleft)="showTab('preview', true)" (keydown.arrowright)="showTab('preview', true)">{{ s.t('تعديل', 'Edit') }}</button>
            <button type="button" role="tab" id="kg-tab-preview" aria-controls="kg-pane-preview" [attr.aria-selected]="phoneTab() === 'preview'" [attr.tabindex]="phoneTab() === 'preview' ? 0 : -1"
              (click)="showTab('preview')" (keydown.arrowleft)="showTab('edit', true)" (keydown.arrowright)="showTab('edit', true)"
              [attr.aria-label]="unseen.any() ? s.t('معاينة، فيها تغيير جديد', 'Preview, new change') : null">{{ s.t('معاينة', 'Preview') }}@if (unseen.any()) {<i class="kg-dot"></i>}</button>
          </div>
        }

        @if (session.error(); as e) { <div class="ui-alert ui-alert-error kg-alert">{{ e }}@if (session.errorCode(); as c) { <small class="kg-errcode" dir="ltr">(HTTP {{ c }})</small> }</div> }
        @if (tapBar.bar(); as b) {
          <div class="kf-toast kg-tapbar" role="status"><span>{{ tapMovedText(s.t(b.label.ar, b.label.en), s.arabic()) }}</span>
            <button type="button" class="kg-link" (click)="openTapped(b.path)">{{ s.t('فتح', 'Open') }}</button>
            <button type="button" class="kg-tapbar-x" (click)="tapBar.close()" [attr.aria-label]="s.t('إغلاق', 'Close')">✕</button></div>
        }
        @if (session.info(); as i) { <div class="kf-toast" role="status">✓ <span>{{ i }}</span><button type="button" (click)="session.info.set('')" [attr.aria-label]="s.t('إغلاق', 'Close')">✕</button></div> }
        @if (seeHint()) {
          <div class="kf-toast kg-see-hint" role="status"><span>{{ s.t('تم التغيير', 'Change made') }} ·</span>
            <button type="button" class="kg-see-go" (click)="showTab('preview')">{{ s.t('شاهده في المعاينة', 'See it in Preview') }}</button></div>
        }

        @if (isAll()) {
          <kf-all-settings [designId]="id() ?? ''" [page]="page()" [flash]="flash()" (toGuided)="toGuided()" />
        } @else {
        @if (current().id === 'device') {
        <aside class="kg-preview kg-dev-col" id="kg-pane-preview" kgDevicePreview [screen]="screen()" (screenChange)="screen.set($event)"></aside>
        } @else {
        <aside class="kg-preview" id="kg-pane-preview" kfGuidedPreview [screen]="screen()" [mode]="current().id === 'review' ? 'play' : 'pick'" [focus]="hover() ?? focus()" [en]="hover() ? hoverEn() : session.en()"
          (pick)="pickPart($event)" (screenChange)="screen.set($event)" (chip)="pickChip($event)"></aside>
        }

        <section class="kg-body kg-form" id="kg-pane-edit" kgKeyboardSafe (focusin)="link.onField($event)" (click)="link.onField($event)" (mouseover)="link.onHover($event)" (mouseleave)="hover.set(null)">
          <h2>{{ s.t(current().title.ar, current().title.en) }}</h2>
          @if (moved(); as m) {
            <p class="kg-moved-line" [class.kg-moved-warn]="m.warn" role="status"><span>{{ m.text }}</span>
              <button type="button" class="kg-link" (click)="goField(m.path)">{{ s.t('فتح', 'Open') }}</button></p>
          }
          @if (current().id === 'colors') {
            <kf-guided-colors [tips]="colorTips()" />
          } @else if (current().id === 'device') {
            <kf-guided-device [tips]="tips()" (more)="goAll()" />
          } @else if (current().id === 'review') {
            <kf-guided-review (go)="goField($event)" (edit)="goStep($event)" />
          } @else {
          <div class="kf-fields" kgFields [props]="main()" [tips]="tips()"></div>
          }
        </section>

        }

        @if (leaving()) { <kf-guided-leave [name]="d.name" [saving]="session.saving()" (choose)="chooseLeave($event)" /> }

        @if (!isAll()) {
        <footer class="kg-foot">
          @if (prev(); as p) {
            <a class="ui-btn ui-btn-light kg-go" [routerLink]="['/designs', id(), 'guided', p.id]"><span aria-hidden="true">{{ s.arabic() ? '→' : '←' }}</span> <span class="kg-wide">{{ s.t('السابق: ', 'Previous: ') + s.t(p.label.ar, p.label.en) }}</span><span class="kg-narrow">{{ s.t('السابق', 'Previous') }}</span></a>
          } @else {
            <a class="ui-btn ui-btn-light kg-go" routerLink="/designs"><span aria-hidden="true">{{ s.arabic() ? '→' : '←' }}</span> <span class="kg-wide">{{ s.t('التصاميم', 'Designs') }}</span><span class="kg-narrow">{{ s.t('رجوع', 'Back') }}</span></a>
          }
          @if (firstError()) {
            <button type="button" class="kg-link" (click)="publish()" [disabled]="session.busy()">{{ s.t('حفظ على أي حال', 'Save anyway') }}</button>
          } @else if (stepHasError()) {
            <span class="kg-count kg-count-bad" role="status">{{ s.t('ينقص شيء في خطوة ', 'Something is missing in ') + s.t(current().label.ar, current().label.en) }}</span>
          } @else {
            <span class="kg-count">{{ s.t('الخطوة ', 'Step ') + number(index() + 1) + s.t(' من ', ' of ') + number(steps.length) }}</span>
          }
          @if (next(); as n) {
            <a class="ui-btn ui-btn-primary kg-go" [routerLink]="['/designs', id(), 'guided', n.id]"><span>{{ s.t('التالي: ', 'Next: ') }}<span class="kg-wide">{{ s.t(n.label.ar, n.label.en) }}</span><span class="kg-narrow">{{ s.t(n.short.ar, n.short.en) }}</span></span> <span aria-hidden="true">{{ s.arabic() ? '←' : '→' }}</span></a>
          } @else if (firstError(); as f) {
            <button class="ui-btn ui-btn-primary kg-go" type="button" (click)="goField(f)">{{ s.t('إصلاح المشكلة والمتابعة', 'Fix the problem and continue') }}</button>
          } @else {
            <button class="ui-btn ui-btn-primary kg-go" type="button" (click)="saveAndPublish()" [disabled]="session.busy()">{{ s.t('احفظ وانشر', 'Save and publish') }}</button>
          }
        </footer>
        }
      </div>
      }
    } @else {
      <div class="ui-empty">{{ s.t('جارٍ التحميل…', 'Loading…') }}</div>
    }
  `,
})
export class KfGuidedPage {
  /** The open design. */
  readonly session = inject(KfEditorSession);
  readonly s = inject(Lang);
  private readonly router = inject(Router);
  private readonly host = inject(ElementRef<HTMLElement>);

  /** Route parameters. */
  readonly id = input<string>();
  /** guided | all */
  readonly mode = input<string>();
  /** The step (guided mode). */
  readonly step = input<string>();
  /** The page (All settings). */
  readonly page = input<string>();
  readonly isAll = computed(() => this.mode() === 'all');
  /** The guided step: the route's, or in All settings the last one open (to go back to it). */
  private lastStep: KfStepId = 'brand';
  readonly guidedStep = computed<KfStepId>(() => {
    const st = this.step();
    if (!this.isAll() && STEPS.some((x) => x.id === st)) this.lastStep = st as KfStepId;
    return this.lastStep;
  });
  /** A setting All settings shows and flashes (a new object each time). */
  readonly flash = signal<{ path: string } | null>(null);

  readonly steps = STEPS;
  readonly stateText = saveStateText;
  /** The open leave dialog: how to answer the navigation that is waiting for it. */
  readonly leaving = signal<((leave: boolean) => void) | null>(null);

  readonly index = computed(() =>
    Math.max(
      0,
      STEPS.findIndex((x) => x.id === this.guidedStep()),
    ),
  );
  readonly current = computed(() => STEPS[this.index()]);
  readonly prev = computed(() => STEPS[this.index() - 1]);
  readonly next = computed(() => STEPS[this.index() + 1]);
  readonly main = computed(() => {
    const c = this.session.catalog();
    return c ? mainOfStep(c, this.current().id) : [];
  });
  /** The order-type cards, until the catalog supports them. */
  readonly later = CATALOG_LATER;

  // ── Tips (the 💡 lamp) ──
  readonly tipsChoice = inject(KfTipsChoice);
  /** The open step's tips, for what it shows now. */
  readonly tips = computed(() => {
    if (!this.tipsChoice.on()) return [];
    this.session.tick();
    const step = this.current().id;
    return stepTips(
      step,
      step === 'colors'
        ? []
        : this.main()
            .filter((p) => this.shown(p))
            .map((p) => p.path),
      this.later,
    );
  });
  readonly colorTips = computed(() => {
    const at = (k: string) => {
      const t = this.tips().find((x) => x.at === k);
      return t ? { n: this.number(t.n), text: this.s.t(t.words.ar, t.words.en) } : null;
    };
    return { rows: at('colors:rows'), banner: at('colors:banner') };
  });

  /** The open step's problems on settings it doesn't show: one line, with the first of them. */
  readonly moved = computed(() => {
    const c = this.session.catalog();
    const step = this.current().id;
    if (!c || step === 'review') return null;
    const list = movedSettings(c, this.session.issues() ?? [], step);
    if (!list.length) return null;
    const errors = list.filter((o) => o.error);
    const { prop } = errors[0] ?? list[0];
    const w = fieldTitle(prop);
    const label = this.s.t(w.ar, w.en);
    return { path: prop.path, warn: !errors.length, text: movedLine(errors.length, list.length - errors.length, label, this.s.arabic()) };
  });

  /** On Review: the first error's setting, where the footer's main button goes. */
  readonly firstError = computed(() => {
    const c = this.session.catalog();
    if (!c || this.current().id !== 'review') return null;
    const first = reviewItems(c, this.session.issues() ?? [])[0];
    return first?.issue.severity === 'error' ? first.prop.path : null;
  });
  /** The open step's own error (Review reflects the others'). */
  readonly stepHasError = computed(() => this.current().id !== 'review' && this.session.statuses()?.[this.current().id] === 'error');

  // ── The phone: Edit · Preview tabs, the steps sheet, the "see it" toast ──
  readonly phone = mediaSignal(PHONE_QUERY);
  private readonly sideways = mediaSignal(PHONE_LANDSCAPE_QUERY);
  /** The pane a phone shows; a new step opens on its fields. */
  readonly phoneTab = signal<KfPhoneTab>('edit');
  readonly stepsSheet = signal(false);
  readonly unseen = inject(KfUnseen);
  /** After a change on the Edit tab: a short toast with a way to the preview (one at a time, 4 s). */
  readonly seeHint = signal(false);
  private seeTimer: ReturnType<typeof setTimeout> | undefined;
  private lastStepId: string | null = null;

  showTab(tab: KfPhoneTab, focus = false) {
    this.phoneTab.set(tab);
    this.hideSeeHint();
    if (focus) setTimeout(() => (this.host.nativeElement as HTMLElement).querySelector<HTMLElement>(`#kg-tab-${tab}`)?.focus());
  }
  private hideSeeHint() {
    clearTimeout(this.seeTimer);
    this.seeHint.set(false);
  }

  // The preview
  readonly screen = signal('welcome');
  readonly link = new KfPreviewLink({
    prop: (k) => this.prop(k),
    en: this.session.en,
    screen: this.screen,
    keepScreen: () => this.chipPicked,
  });
  readonly focus = this.link.focus;
  readonly hover = this.link.hover;
  readonly hoverEn = this.link.hoverEn;
  /** A chip keeps its screen until the step changes. */
  private chipPicked = false;
  /** A part picked on the preview keeps its screen and shows its own field. */
  private keepOnce = false;

  constructor() {
    effect(() => {
      const id = this.id();
      if (id) untracked(() => this.session.load(id));
    });
    effect(() => {
      const step = this.step();
      if (this.isAll()) {
        if (!allPage(this.page())) untracked(() => this.router.navigate(['/designs', this.id(), 'all', 'brand'], { replaceUrl: true }));
        return;
      }
      if (STEPS.some((x) => x.id === step)) return;
      untracked(() => this.router.navigate(['/designs', this.id(), 'guided', 'brand'], { replaceUrl: true }));
    });
    effect(() => {
      const st = this.current();
      if (this.isAll()) return;
      untracked(() => {
        this.phoneTab.update((tab) => phoneTabOnStep(tab, this.lastStepId, st.id));
        this.lastStepId = st.id;
        this.stepsSheet.set(false);
        this.hideSeeHint();
        this.session.markVisited(st.id);
        if (this.keepOnce) {
          this.keepOnce = false;
          return;
        }
        this.chipPicked = false;
        this.screen.set(st.screen);
        this.focus.set(null);
      });
    });
    // A change: remembered until the preview shows it (the dot), and on the phone's Edit tab offered in a toast.
    // (A load bumps the same tick: a new draft object is not a change. A save keeps the draft.)
    let lastDraft: KfObject | null = null;
    let before: KfObject = {};
    effect(() => {
      this.session.tick();
      untracked(() => {
        const draft = this.session.draft;
        const c = this.session.catalog();
        const loaded = draft !== lastDraft;
        const screens = loaded || !c ? [] : changedScreens(c, before, draft);
        lastDraft = draft;
        before = structuredClone(draft);
        if (loaded) return this.unseen.clear();
        this.unseen.add(screens);
        if (!this.phone() || this.isAll() || this.phoneTab() !== 'edit') return;
        clearTimeout(this.seeTimer);
        this.session.info.set('');
        this.seeHint.set(true);
        this.seeTimer = setTimeout(() => this.seeHint.set(false), 4000);
      });
    });
    // One message at a time: "Saved" takes the place of "Change made".
    effect(() => {
      if (this.session.info()) untracked(() => this.hideSeeHint());
    });
    // On the phone's Edit tab the preview is hidden. On a phone on its side one kiosk screen is in view (All settings
    // follows its own), and the device step's drawing shows every part. Anywhere else the preview has its tools at hand.
    effect(() => {
      if (this.sideways() && this.isAll()) return;
      if (this.sideways() && this.current().id !== 'device') this.unseen.see(this.screen());
      else if (!this.phone() || this.isAll() || this.phoneTab() === 'preview') this.unseen.clear();
    });
  }

  number(n: number) {
    return localNumber(n, this.s.arabic());
  }
  shown(p: KfProperty) {
    return shownInStep(this.session.draft, p);
  }
  pickChip(id: string) {
    this.chipPicked = true;
    this.screen.set(id);
  }

  /** To All settings (same session, nothing saved): a setting's page, flashing it, or the page the open step continues. */
  goAll(field?: string) {
    const c = this.session.catalog();
    const page = (field && c ? allPageOf(c, field) : null) ?? pageOfStep(this.current().id);
    this.flash.set(field ? { path: field } : null);
    this.router.navigate(['/designs', this.id(), 'all', page]);
  }
  /** Back to the steps, at the last one open. */
  toGuided() {
    this.goStep(this.current().id);
  }

  /** Saves, whatever the check says: this is what puts the design within the staff's reach. */
  async publish() {
    if (await this.session.save())
      this.session.info.set(
        this.s.t('تم الحفظ. يمكن تنزيله على الكشك من شاشة المشرف.', 'Saved. Staff can load it on the kiosk from the supervisor screen.'),
      );
  }

  /** The Published screen, once «احفظ وانشر» has saved the design. */
  readonly published = signal(false);
  /** Saves, then shows the Published screen; a failed save stays on Review with its error. */
  async saveAndPublish() {
    if (await this.session.save()) this.published.set(true);
  }
  toDesigns() {
    this.router.navigate(['/designs']);
  }
  openAgain() {
    this.published.set(false);
    this.goStep('brand');
  }

  /** To a setting's field: its step, or its page in All settings (staff, moved, or already there). */
  goField(path: string) {
    const c = this.session.catalog();
    if (c && (this.isAll() || stepOfPath(c, path) === 'staff' || !inStepMain(c, path))) this.goAll(path);
    else this.pickPart(path);
  }

  goStep(step: KfStepId) {
    return this.router.navigate(['/designs', this.id(), 'guided', step]);
  }
  private prop(key: string) {
    const c = this.session.catalog();
    return c ? propertyOf(c, key) : undefined;
  }

  // ── The two-way key (data-k) ──

  // ── A kiosk tap on a setting edited in All settings: a bar that offers it ──
  readonly tapMovedText = tapMovedText;
  readonly tapBar = inject(KfTapBar);
  openTapped(path: string) {
    this.tapBar.close();
    this.goAll(path);
  }
  @HostListener('document:keydown.escape') onEscape() {
    if (this.tapBar.bar()) this.tapBar.close();
  }

  /** A part of the preview was clicked: open the step that owns it and show the field, or offer its All settings page. */
  pickPart(key: string) {
    const c = this.session.catalog();
    const p = this.prop(key);
    if (!c || !p) return;
    const tap = guidedTap(c, p.path);
    if (tap === 'all') {
      this.tapBar.show(p.path, fieldTitle(p));
      return;
    }
    const place = stepOfPath(c, p.path);
    if (tap !== 'step' || !place || place === 'staff') return;
    this.hover.set(null);
    this.focus.set(p.path);
    this.phoneTab.set('edit');
    if (place !== this.current().id) {
      this.keepOnce = true;
      this.goStep(place);
    }
    if (!isVisible(this.session.draft, p))
      this.session.info.set(
        this.s.t(
          `«${p.label.ar}» يظهر فقط مع إعداد آخر (${p.visibleWhen}).`,
          `"${p.label.en}" shows only with another setting (${p.visibleWhen}).`,
        ),
      );
    // On the colours step, any colour shows on the row it is worked out from.
    const four = place === 'colors' ? fourKeyOf(p.path) : null;
    flashField(this.host.nativeElement as HTMLElement, '.kg-form', four ? FOUR_PATHS[four] : p.path, this.session.en());
  }

  // ── Leaving with unsaved changes ──

  @HostListener('window:beforeunload', ['$event'])
  onUnload(e: BeforeUnloadEvent) {
    this.session.onUnload(e);
  }

  /** Moving between the steps keeps the changes; leaving with unsaved ones waits for the leave dialog. */
  canLeave(nextUrl: string): boolean | Promise<boolean> {
    if (!needsLeaveDialog(this.session.dirty(), nextUrl, this.id() ?? '')) return true;
    return new Promise<boolean>((resolve) => {
      this.leaving()?.(false);
      this.leaving.set(resolve);
    });
  }

  /** "Save and leave" leaves only if the save worked; otherwise the page stays and the header says why. */
  async chooseLeave(choice: KfLeaveChoice) {
    const answer = this.leaving();
    if (!answer) return;
    const saved = choice === 'save' ? await this.session.save() : false;
    this.leaving.set(null);
    answer(leavesAfter(choice, saved));
  }
}
