import { Component, ElementRef, computed, effect, inject, input, output, signal, untracked, ChangeDetectionStrategy } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Lang } from '../../state/lang';
import { ALL_PAGES, KfAllPageId, allPage, allPageOf, pageSections } from '../../core/all-settings';
import { issueOwner, propertyOf } from '../../core/catalog';
import { KfIssue } from '../../core/models';
import { FOUR_PATHS, fourKeyOf } from '../../core/palettes';
import { KfEditorSession } from '../../state/session';
import { KfUnseen } from '../../state/unseen';
import { KfPreviewLink, flashField } from '../../fields/field-dom';
import { KfGuidedColorsComponent } from '../guided/kf-guided-colors.component';
import { KfGuidedFieldsComponent } from '../../fields/kf-guided-fields.component';
import { KfGuidedPreviewComponent } from '../guided/kf-guided-preview.component';
import { KfIconComponent } from '../../shared/kf-icon.component';
import { KgKeyboardSafeDirective } from '../../shared/kg-keyboard-safe.directive';
import { KfSheetComponent } from '../../shared/kf-sheet.component';

const GROUPS = [
  { id: 'customer', label: { ar: 'للعميل', en: 'For the customer' } },
  { id: 'staff', label: { ar: 'للموظفين', en: 'For staff' } },
] as const;

/**
 * «كل الإعدادات»: every setting, page by page (five for the customer, four for
 * staff), in the guided looks, beside the same preview. It shares the guided
 * editor's session, so the unsaved draft follows you between the two modes.
 * Every part of the kiosk answers a tap here: it opens its setting's page and flashes the field.
 */
@Component({
  selector: 'kf-all-settings',
  imports: [
    RouterLink,
    KfGuidedColorsComponent,
    KfGuidedFieldsComponent,
    KfGuidedPreviewComponent,
    KfIconComponent,
    KfSheetComponent,
    KgKeyboardSafeDirective,
  ],
  host: { class: 'kg-allview' },
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <!-- Phone: the mode switch, then the open page as a button that lists the others in a sheet. -->
    <div class="kg-allbar">
      <span class="kf-mode" role="group" [attr.aria-label]="s.t('طريقة التعديل', 'Editing mode')">
        <button type="button" (click)="toGuided.emit()">{{ s.t('خطوة بخطوة', 'Step by step') }}</button>
        <button type="button" class="on" aria-pressed="true">{{ s.t('كل الإعدادات', 'All settings') }}</button>
      </span>
      <button type="button" class="ui-btn ui-btn-light kg-allbar-page" aria-haspopup="dialog" [attr.aria-expanded]="pagesOpen()" (click)="pagesOpen.set(true)">
        <span><small>{{ s.t('الصفحة:', 'Page:') }}</small> {{ s.t(current().label.ar, current().label.en) }}</span><kf-ic name="chevronDown" /></button>
    </div>
    @if (pagesOpen()) {
      <kf-sheet [label]="s.t('صفحات الإعدادات', 'Settings pages')" [closeLabel]="s.t('إغلاق', 'Close')" (closed)="pagesOpen.set(false)">
        <nav class="kg-allsheet" [attr.aria-label]="s.t('صفحات الإعدادات', 'Settings pages')">
          @for (g of groups; track g.id) {
            <b class="kg-allside-group">{{ s.t(g.label.ar, g.label.en) }}</b>
            @for (p of pagesOf(g.id); track p.id) {
              <a class="kg-allside-link" [class.on]="p.id === current().id" [attr.aria-current]="p.id === current().id ? 'page' : null"
                [routerLink]="['/designs', designId(), 'all', p.id]" (click)="pagesOpen.set(false)">{{ s.t(p.label.ar, p.label.en) }}</a>
            }
          }
        </nav>
      </kf-sheet>
    }
    <nav class="kg-allside" [attr.aria-label]="s.t('صفحات الإعدادات', 'Settings pages')">
      <span class="kf-mode kg-allside-mode" role="group" [attr.aria-label]="s.t('طريقة التعديل', 'Editing mode')">
        <button type="button" (click)="toGuided.emit()">{{ s.t('خطوة بخطوة', 'Step by step') }}</button>
        <button type="button" class="on" aria-pressed="true">{{ s.t('كل الإعدادات', 'All settings') }}</button>
      </span>
      @for (g of groups; track g.id) {
        <b class="kg-allside-group">{{ s.t(g.label.ar, g.label.en) }}</b>
        @for (p of pagesOf(g.id); track p.id) {
          <a class="kg-allside-link" [class.on]="p.id === current().id" [attr.aria-current]="p.id === current().id ? 'page' : null"
            [routerLink]="['/designs', designId(), 'all', p.id]">{{ s.t(p.label.ar, p.label.en) }}</a>
        }
      }
    </nav>

    <aside class="kg-preview" kfGuidedPreview [screen]="screen()" [pickAll]="true" [focus]="hover() ?? focus()" [en]="hover() ? hoverEn() : session.en()"
      (pick)="pick($event)" (screenChange)="screen.set($event)" (chip)="screen.set($event)"></aside>

    <section class="kg-body kg-form" kgKeyboardSafe (focusin)="link.onField($event)" (click)="link.onField($event)" (mouseover)="link.onHover($event)" (mouseleave)="hover.set(null)">
      <h2>{{ s.t(current().label.ar, current().label.en) }}</h2>
      @if (current().id === 'colors') {
        <kf-guided-colors />
      } @else {
        @for (sec of sections(); track $index) {
          @if (sec.details) {
            <details class="kg-sec kg-sec-more"><summary>{{ sec.title ? s.t(sec.title.ar, sec.title.en) : '' }}</summary><div class="kf-fields" kgFields [props]="sec.props"></div></details>
          } @else if (sec.title; as t) {
            <section class="kg-sec" [class.kg-sec-tiles]="sec.tiles"><h3>{{ s.t(t.ar, t.en) }}</h3>
              @if (sec.hint; as h) { <p class="kg-sec-hint">{{ s.t(h.ar, h.en) }}</p> }
              <div class="kf-fields" kgFields [props]="sec.props"></div>
              @if (linkTo(sec.link); as l) {
                <a class="kg-sec-link" [routerLink]="['/designs', designId(), 'all', l.id]"><kf-ic name="statusLed" /><span>{{ s.t(l.label.ar, l.label.en) }}</span>
                  <em>{{ s.t('ضبط', 'Set') }} <span aria-hidden="true">{{ s.arabic() ? '‹' : '›' }}</span></em></a>
              }
            </section>
          } @else {
            <div class="kf-fields" kgFields [props]="sec.props"></div>
          }
        }
      }
    </section>
  `,
})
export class KfAllSettingsComponent {
  readonly session = inject(KfEditorSession);
  readonly s = inject(Lang);
  private readonly router = inject(Router);
  private readonly unseen = inject(KfUnseen);
  private readonly host = inject(ElementRef<HTMLElement>);

  readonly designId = input.required<string>();
  /** The open page (the route's). */
  readonly page = input<string>();
  /** A setting to show and flash (each new object flashes again). */
  readonly flash = input<{ path: string } | null>(null);
  /** «خطوة بخطوة». */
  readonly toGuided = output<void>();

  readonly groups = GROUPS;
  /** The phone's sheet of pages. */
  readonly pagesOpen = signal(false);
  readonly current = computed(() => allPage(this.page()) ?? ALL_PAGES[0]);
  readonly sections = computed(() => {
    const c = this.session.catalog();
    return c ? pageSections(c, this.current().id) : [];
  });

  // The preview
  readonly screen = signal('welcome');
  readonly link = new KfPreviewLink({ prop: (k) => this.prop(k), en: this.session.en, screen: this.screen });
  readonly focus = this.link.focus;
  readonly hover = this.link.hover;
  readonly hoverEn = this.link.hoverEn;
  /** A part tapped on the preview keeps its screen when it opens another page. */
  private keepScreen = false;

  constructor() {
    effect(() => {
      const page = this.current();
      untracked(() => {
        if (this.keepScreen) {
          this.keepScreen = false;
          return;
        }
        this.screen.set(page.screen);
        this.focus.set(null);
      });
    });
    effect(() => this.unseen.see(this.screen()));
    effect(() => {
      const f = this.flash();
      if (f) untracked(() => this.show(f.path));
    });
  }

  pagesOf(group: string) {
    return ALL_PAGES.filter((p) => p.group === group);
  }
  linkTo(id: string | undefined) {
    return id ? (allPage(id) ?? null) : null;
  }
  private prop(key: string) {
    const c = this.session.catalog();
    return c ? (propertyOf(c, key) ?? issueOwner(c, { path: key } as KfIssue)) : undefined;
  }

  /** A part of the kiosk was tapped: its setting, on its page. */
  pick(key: string) {
    this.hover.set(null);
    this.keepScreen = true;
    this.show(key);
  }

  /** Opens a setting's page and flashes its field; a colour flashes the row it is worked out from. */
  private show(key: string) {
    const c = this.session.catalog();
    const p = this.prop(key);
    const page = c ? allPageOf(c, key) : null;
    if (!p || !page) {
      this.keepScreen = false;
      return;
    }
    this.focus.set(p.path);
    if (page !== this.current().id) this.router.navigate(['/designs', this.designId(), 'all', page as KfAllPageId]);
    else this.keepScreen = false;
    const four = page === 'colors' ? fourKeyOf(p.path) : null;
    flashField(this.host.nativeElement as HTMLElement, '.kg-form', four ? FOUR_PATHS[four] : p.path, this.session.en());
  }

  // ── The two-way key (data-k) ──
}
