import { Component, inject, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { Lang } from './designer/state/lang';
import { KfDemoBarComponent } from './designer/pages/kf-demo-bar.component';

/** The frame: the demo's notice (demo build only), a slim bar with the name and the language, then the page. */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, KfDemoBarComponent],
  changeDetection: ChangeDetectionStrategy.Eager,
  template: `
    <div class="kd-shell">
      <kf-demo-bar />
      <header class="kd-top">
        <a class="kd-brand" routerLink="/designs"><i>▣</i>{{ s.t('مصمم الكشك', 'Kiosk designer') }}</a>
        <span class="kd-grow"></span>
        <span class="kd-lang" role="group" [attr.aria-label]="s.t('اللغة', 'Language')">
          <button type="button" [class.on]="s.arabic()" (click)="s.setArabic(true)" [attr.aria-pressed]="s.arabic()">ع</button>
          <button type="button" [class.on]="!s.arabic()" (click)="s.setArabic(false)" [attr.aria-pressed]="!s.arabic()">EN</button>
        </span>
      </header>
      <main class="ui-root" [attr.dir]="s.arabic() ? 'rtl' : 'ltr'"><router-outlet /></main>
    </div>
  `,
})
export class App {
  readonly s = inject(Lang);
}
