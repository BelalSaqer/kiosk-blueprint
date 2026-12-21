import { Component, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { Lang } from '../state/lang';
import { KfWords } from '../core/models';
import { KfIconComponent } from '../shared/kf-icon.component';

const ORDER_TYPES: { id: string; icon: string; title: KfWords; hint: KfWords }[] = [
  { id: 'dineIn', icon: 'menu', title: { ar: 'محلي', en: 'Dine in' }, hint: { ar: 'داخل المطعم', en: 'In the restaurant' } },
  { id: 'takeaway', icon: 'bag', title: { ar: 'سفري', en: 'Takeaway' }, hint: { ar: 'استلام', en: 'Pick-up' } },
  { id: 'car', icon: 'car', title: { ar: 'سيارة', en: 'Car' }, hint: { ar: 'من السيارة', en: 'From the car' } },
];

/**
 * The order types the screens show, which the catalog has no setting for yet.
 * Shown only while CATALOG_LATER is true; the choice is kept here and writes
 * nothing to the design until the catalog supports it.
 */
@Component({
  selector: 'kf-guided-later',
  imports: [KfIconComponent],
  host: { class: 'kf-cell kf-wide' },
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <span class="ui-label">{{ s.t('طرق الطلب', 'Ways to order') }}</span>
    <div class="kg-mcards" role="group">
      @for (o of orderTypes; track o.id) {
        <button type="button" class="kg-mcard" [class.on]="types().has(o.id)" [attr.aria-pressed]="types().has(o.id)" (click)="toggleType(o.id)">
          <i class="kg-mcheck" aria-hidden="true">✓</i><i class="kg-optic" aria-hidden="true"><kf-ic [name]="o.icon" /></i>
          <b>{{ s.t(o.title.ar, o.title.en) }}</b><small>{{ s.t(o.hint.ar, o.hint.en) }}</small></button>
      }
    </div>
  `,
})
export class KfGuidedLaterComponent {
  readonly s = inject(Lang);
  readonly orderTypes = ORDER_TYPES;
  readonly types = signal(new Set(['dineIn', 'takeaway']));
  toggleType(id: string) {
    const next = new Set(this.types());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.types.set(next);
  }
}
