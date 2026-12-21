import { Component, computed, inject, input, ChangeDetectionStrategy } from '@angular/core';
import { Lang } from '../state/lang';
import { getPath } from '../core/catalog';
import { KfProperty, KfWords } from '../core/models';
import { KfEditorSession } from '../state/session';
import { guidedField } from '../core/fields';
import { mediaBoxesFor, welcomeMediaNote } from '../core/media';
import { localNumber } from '../core/numbers';
import { CATALOG_LATER, isTaxInvoiceOnly, shownInStep } from '../core/steps';
import { wantsTaxInvoice } from '../core/receipt-kind';
import { isSaudiVat } from '../core/validator';
import { KfFieldComponent } from './kf-field.component';
import { KfGuidedLaterComponent } from './kf-guided-later.component';

/**
 * A list of settings in the guided looks, as a step shows them and as All
 * settings shows its cards: the tax-invoice-only details, the welcome media
 * boxes and their notes, the VAT check, and the lamp's tips when given.
 */
@Component({
  selector: 'div[kgFields]',
  imports: [KfFieldComponent, KfGuidedLaterComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @for (pr of props(); track pr.path) {
      @if (pr.path === receiptNoteAt() && !taxInvoice()) {
        <p class="kg-note">{{ s.t('إيصال الطلب لا يحتاج بيانات ضريبية.', 'An order receipt needs no tax details.') }}</p>
      }
      @if (shown(pr)) {
        @if (tipAt(pr.path); as t) { <p class="kg-tipb" role="note"><i>{{ number(t.n) }}</i>{{ s.t(t.words.ar, t.words.en) }}</p> }
        @if (pr.path === 'userScreens.welcome.media') {
          @for (k of mediaBoxes(); track k; let first = $first) {
            <kf-field [prop]="pr" [model]="session.draft" [catalog]="session.catalog()" [media]="session.media" [issues]="first ? session.issuesFor(pr.path) : []"
              [mediaOnly]="k" [boxTitle]="k === 'image' ? s.t('صور شاشة الترحيب', 'Welcome screen pictures') : s.t('فيديوهات شاشة الترحيب', 'Welcome screen videos')" (changed)="session.changed()" />
          }
          @if (mediaNote(); as n) { <p class="kg-note kg-note-warn" role="status">{{ n }}</p> }
        } @else {
          <kf-field [prop]="pr" [model]="session.draft" [catalog]="session.catalog()" [media]="session.media" [issues]="session.issuesFor(pr.path)" (changed)="session.changed()" />
        }
        @if (pr.path === 'receipts.seller.vatNumber' && vatOk()) { <p class="kg-ok"><span aria-hidden="true">✓</span> {{ s.t('صيغة صحيحة', 'Valid format') }}</p> }
      }
      @if (pr.path === 'userScreens.welcome.mediaMode' && modeNote(); as n) { <p class="kg-note">{{ n }}</p> }
      @if (later && pr.path === 'userScreens.welcome.title') {
        @if (tipAt('welcome:orderTypes'); as t) { <p class="kg-tipb" role="note"><i>{{ number(t.n) }}</i>{{ s.t(t.words.ar, t.words.en) }}</p> }
        <kf-guided-later />
      }
    }
  `,
})
export class KfGuidedFieldsComponent {
  readonly session = inject(KfEditorSession);
  readonly s = inject(Lang);
  /** The settings, in the order shown. */
  readonly props = input.required<KfProperty[]>();
  /** The lamp's tips (guided steps only). */
  readonly tips = input<{ at: string; words: KfWords; n: number }[]>([]);
  /** The order-type cards, until the catalog supports them. */
  readonly later = CATALOG_LATER;

  /** An order receipt hides the tax details: one note stands where the first of them would be. */
  readonly receiptNoteAt = computed(() => this.props().find((p) => isTaxInvoiceOnly(p.path))?.path ?? null);
  readonly taxInvoice = computed(() => {
    this.session.tick();
    return wantsTaxInvoice(this.session.draft);
  });
  readonly vatOk = computed(() => {
    this.session.tick();
    const v = getPath(this.session.draft, 'receipts.seller.vatNumber');
    return isSaudiVat(typeof v === 'string' ? v : null);
  });
  private readonly mediaMode = computed(() => {
    this.session.tick();
    const v = getPath(this.session.draft, 'userScreens.welcome.mediaMode');
    return typeof v === 'string' ? v : '';
  });
  /** The welcome boxes: pictures, videos, or both, as the mode asks. */
  readonly mediaBoxes = computed(() => mediaBoxesFor(this.mediaMode()));
  /** With posters or nothing on top, the chosen option's line says what happens instead. */
  readonly modeNote = computed(() => {
    const m = this.mediaMode();
    if (m !== 'posters' && m !== 'none') return '';
    const o = guidedField('userScreens.welcome.mediaMode')?.dropdown?.[m];
    return o ? this.s.t(o.hint.ar, o.hint.en) : '';
  });
  /** Media the kiosk would play that the box hides (the kiosk's fallback when the chosen kind has none). */
  readonly mediaNote = computed(() => {
    this.session.tick();
    this.session.mediaTick(); // worked out again when the files' details come in
    const v = getPath(this.session.draft, 'userScreens.welcome.media');
    const ids = Array.isArray(v)
      ? v
          .map((x) => (x && typeof x === 'object' && !Array.isArray(x) ? (x as { mediaId?: string }).mediaId : null))
          .filter((x): x is string => !!x)
      : [];
    return welcomeMediaNote(this.mediaMode(), ids, this.session.media, this.s.arabic());
  });

  number(n: number) {
    return localNumber(n, this.s.arabic());
  }
  shown(p: KfProperty) {
    return shownInStep(this.session.draft, p);
  }
  tipAt(at: string) {
    return this.tips().find((t) => t.at === at) ?? null;
  }
}
