import { Component, HostListener, computed, inject, input, output, ChangeDetectionStrategy } from '@angular/core';
import { Lang } from '../../state/lang';
import { setPath } from '../../core/catalog';
import { KfDevicePartId, devicePart, ledColor, partOn, receiptOut } from '../../core/device';
import { KfDeviceView } from '../../state/device-view';
import { KfEditorSession } from '../../state/session';
import { KfLargeDirective } from '../../shared/kf-large.directive';
import { KfSimulatorComponent } from '../../simulator/kf-simulator.component';

/**
 * The «جهاز الكشك» step's preview: a plain kiosk drawn with its parts (no brand),
 * the design playing on its screen as in Review. Each part is a button that turns
 * its setting on or off and chooses its row; a part that is off is striped.
 */
@Component({
  selector: 'aside[kgDevicePreview]',
  imports: [KfSimulatorComponent],
  hostDirectives: [KfLargeDirective],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <!-- A phone on its side: the small drawing's cover, and the way back from the large one. -->
    <div class="kg-tools kg-dev-tools">
      <button type="button" class="ui-btn ui-btn-light kg-back-edit" (click)="large.close()"><span aria-hidden="true">{{ s.arabic() ? '→' : '←' }}</span> {{ s.t('العودة للتعديل', 'Back to editing') }}</button>
      <button type="button" class="ui-btn ui-btn-light kg-expand" (click)="large.open()" [attr.aria-label]="s.t('تكبير المعاينة', 'Enlarge the preview')"><span aria-hidden="true">⛶</span></button>
    </div>
    <div class="kg-dev-stage" [inert]="large.small()">
      <!-- The prototype's drawing: a 300×560 kiosk, every part placed in percentages of it. -->
      <div class="kg-dev-kiosk" [attr.aria-label]="s.t('جهاز الكشك', 'The kiosk')" role="group">
        <button type="button" class="kg-dev-part kg-dev-light" [class.kg-dev-off]="!on('light')" [class.kg-dev-sel]="sel('light')"
          [style.--kg-led]="light() ?? null" (click)="tap('light')" [attr.aria-pressed]="on('light')" [attr.aria-label]="name('light')" [attr.title]="name('light')"></button>
        <div class="kg-dev-bezel" aria-hidden="true"></div>
        <div class="kg-dev-screen">
          <div class="kg-stage">
            <kf-simulator [fill]="true" mode="play" [catalog]="session.catalog()" [draft]="session.draft" [media]="session.media" [en]="session.en()"
              [screen]="screen()" [ledState]="ledState()" (screenChange)="screenChange.emit($event)" />
          </div>
        </div>
        <button type="button" class="kg-dev-part kg-dev-sensor" [class.kg-dev-off]="!on('sensor')" [class.kg-dev-sel]="sel('sensor')" (click)="tap('sensor')"
          [attr.aria-pressed]="on('sensor')" [attr.aria-label]="name('sensor')" [attr.title]="name('sensor')"></button>
        <button type="button" class="kg-dev-part kg-dev-camera" [class.kg-dev-off]="!on('camera')" [class.kg-dev-sel]="sel('camera')" (click)="tap('camera')"
          [attr.aria-pressed]="on('camera')" [attr.aria-label]="name('camera')" [attr.title]="name('camera')"></button>
        <div class="kg-dev-strip" aria-hidden="true"></div>
        <button type="button" class="kg-dev-part kg-dev-printer" [class.kg-dev-off]="!on('printer')" [class.kg-dev-sel]="sel('printer')" (click)="tap('printer')"
          [attr.aria-pressed]="on('printer')" [attr.aria-label]="name('printer')" [attr.title]="name('printer')">
          @if (printing()) { <i class="kg-dev-paper" aria-hidden="true"></i> }</button>
        <button type="button" class="kg-dev-part kg-dev-scanner" [class.kg-dev-off]="!on('scanner')" [class.kg-dev-sel]="sel('scanner')" (click)="tap('scanner')"
          [attr.aria-pressed]="on('scanner')" [attr.aria-label]="name('scanner')" [attr.title]="name('scanner')"></button>
        <button type="button" class="kg-dev-part kg-dev-reader" [class.kg-dev-off]="!on('payment')" [class.kg-dev-sel]="sel('payment')" (click)="tap('payment')"
          [attr.aria-pressed]="on('payment')" [attr.aria-label]="name('payment')" [attr.title]="name('payment')"></button>
      </div>
      <button type="button" class="ui-btn ui-btn-light kg-dev-restart" (click)="screenChange.emit('welcome')"><span aria-hidden="true">↻</span> {{ s.t('من البداية', 'From the start') }}</button>
    </div>
  `,
})
export class KfGuidedDevicePreviewComponent {
  readonly session = inject(KfEditorSession);
  readonly s = inject(Lang);
  readonly view = inject(KfDeviceView);
  readonly large = inject(KfLargeDirective);
  /** The screen the demo shows; the page keeps it, as in Review. */
  readonly screen = input.required<string>();
  readonly screenChange = output<string>();

  private readonly draft = computed(() => {
    this.session.tick();
    return this.session.draft;
  });
  readonly light = computed(() => ledColor(this.draft(), this.view.led()));
  /** The chip's state shows on the screen too, while the light is on. */
  readonly ledState = computed(() => (this.on('light') ? this.view.led() : null));
  readonly printing = computed(() => receiptOut(this.draft(), this.screen()));

  @HostListener('document:keydown.escape') close() {
    this.large.close();
  }

  on(id: KfDevicePartId) {
    return partOn(this.draft(), devicePart(id));
  }
  sel(id: KfDevicePartId) {
    return this.view.selected() === id;
  }
  name(id: KfDevicePartId) {
    const p = devicePart(id);
    return this.s.t(p.name.ar, p.name.en);
  }

  /** A part tapped: its setting flips (unsaved until «حفظ»), and its row is chosen. */
  tap(id: KfDevicePartId) {
    const p = devicePart(id);
    this.view.selected.set(id);
    setPath(this.session.draft, p.path, !partOn(this.session.draft, p));
    this.session.changed();
  }
}
