import { Component, ElementRef, HostListener, computed, inject, input, ChangeDetectionStrategy } from '@angular/core';
import { dropdownOptions } from '../../core/fields';
import { Lang } from '../../state/lang';
import { KfFieldHandle } from '../field-handle';

/** A choice as the guided dropdown: a box with the chosen title, and a list with a title and a line for each option. */
@Component({
  selector: 'div[kgDropdown]',
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    @let f = field();
    <button type="button" class="kg-drop-box" aria-haspopup="listbox" [attr.aria-expanded]="open" [disabled]="f.disabled"
      [attr.aria-label]="f.label()" (click)="toggle()" (keydown)="key($event)">
      <span>{{ title() }}</span><i class="kg-drop-chev" aria-hidden="true"></i></button>
    @if (open) {
      <div class="kg-drop-list" role="listbox" [attr.aria-label]="f.label()">
        @for (o of options(); track o.value; let i = $index) {
          <button type="button" role="option" tabindex="-1" [attr.aria-selected]="f.str() === o.value" [class.on]="f.str() === o.value" [class.kg-drop-active]="i === active"
            (click)="pick(o.value)"><b>{{ s.t(o.title.ar, o.title.en) }}</b><small>{{ s.t(o.hint.ar, o.hint.en) }}</small></button>
        }
      </div>
    }
  `,
})
export class KgDropdownComponent {
  readonly s = inject(Lang);
  private readonly host = inject(ElementRef<HTMLElement>);
  readonly field = input.required<KfFieldHandle>();
  readonly options = computed(() => dropdownOptions(this.field().prop) ?? []);
  open = false;
  active = 0;

  title() {
    const o = this.options().find((x) => x.value === this.field().str());
    return o ? this.s.t(o.title.ar, o.title.en) : this.s.t('— اختر —', '— choose —');
  }
  private index() {
    return Math.max(
      0,
      this.options().findIndex((x) => x.value === this.field().str()),
    );
  }
  toggle() {
    this.open = !this.open;
    this.active = this.index();
  }
  pick(value: string) {
    this.field().set(value);
    this.open = false;
  }
  /** The arrows move, Enter or Space picks (or opens), Escape and Tab close. */
  key(e: KeyboardEvent) {
    const list = this.options();
    if (!list.length) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!this.open) {
        this.open = true;
        this.active = this.index();
        return;
      }
      this.active = (this.active + (e.key === 'ArrowDown' ? 1 : list.length - 1)) % list.length;
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (this.open) this.pick(list[this.active].value);
      else {
        this.open = true;
        this.active = this.index();
      }
    } else if (e.key === 'Escape' || e.key === 'Tab') this.open = false;
  }
  /** Focus leaving the dropdown closes it. */
  @HostListener('focusout', ['$event'])
  blur(e: FocusEvent) {
    const next = e.relatedTarget as Node | null;
    if (!next || !(this.host.nativeElement as HTMLElement).contains(next)) this.open = false;
  }
}
