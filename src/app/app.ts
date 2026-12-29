import { Component, inject } from '@angular/core';
import { IonApp, IonButton, IonRouterOutlet, IonSpinner } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { home, time, settings, add, create, trash, arrowDownCircle, arrowUpCircle, ellipse, cash, gift, notifications, calendar, eye, eyeOff, cloudUpload, cloudDownload, checkmarkCircle, warning, alertCircle, arrowBack, close, search, ellipsisHorizontal, remove, arrowUndo, archive, volumeHigh, moon, logOut, power } from 'ionicons/icons';
import { ACHIEVEMENTS } from './core/models';
import { Store } from './services/store';
import { Ui } from './services/ui';
import { LockScreen } from './pages/lock';
import { applyReminders } from './services/reminders';

// keys are the kebab-case names used in templates
addIcons(Object.fromEntries(Object.entries({ home, time, settings, add, create, trash, arrowDownCircle, arrowUpCircle, ellipse, cash, gift, notifications, calendar, eye, eyeOff, cloudUpload, cloudDownload, checkmarkCircle, warning, alertCircle, arrowBack, close, search, ellipsisHorizontal, remove, arrowUndo, archive, volumeHigh, moon, logOut, power }).map(([n, svg]) => [n.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase()), svg])));

@Component({
  selector: 'app-root',
  imports: [IonApp, IonRouterOutlet, IonSpinner, IonButton, LockScreen],
  template: `<ion-app>
    @if (store.ready()) {
      @if (store.opened()) { <ion-router-outlet [attr.inert]="store.locked() ? '' : null"></ion-router-outlet> }
      @if (store.locked()) { <kc-lock></kc-lock> }
    }
    @else {
      <div class="splash"><img src="assets/branding/kalanching-logo.svg" alt="Kalanching">
        @if (store.failed()) { <p>Hindi mabuksan ang database.<br><small>{{ store.failed() }}</small></p><ion-button (click)="reload()">Subukan ulit</ion-button> }
        @else { <ion-spinner name="dots"></ion-spinner> }
      </div>
    }
    @for (n of [ui.coin()]; track n) { @if (n) { <img class="drop" src="assets/currency/coins/coin-10.svg" alt=""> } }
    @if (ui.celebrate().length && !store.locked()) {
      <div class="party" role="dialog" aria-label="Achievement">
        @for (i of confetti; track i) { <i [style.left.%]="(i * 37) % 100" [style.animation-delay.ms]="(i * 83) % 600" [style.background]="colors[i % 4]"></i> }
        <div class="card">
          @for (code of ui.celebrate(); track code) {
            <div class="row"><img [src]="'assets/illustrations/achievements/' + code + '.svg'" alt=""><div style="text-align:left"><b>{{ info[code].title }}</b><br><span class="muted">{{ info[code].message }}</span></div></div>
          }
          <ion-button expand="block" (click)="ui.celebrate.set([])">Yey!</ion-button>
        </div>
      </div>
    }
  </ion-app>`,
  styles: `
    .splash { height: 100%; display: flex; flex-direction: column; gap: 16px; align-items: center; justify-content: center; text-align: center; }
    .splash img { width: 260px; max-width: 80%; }
    .drop { position: fixed; z-index: 30000; left: calc(50% - 32px); top: 0; width: 64px; pointer-events: none; animation: drop .9s ease-in forwards; }
    @keyframes drop { from { transform: translateY(-70px) rotate(0); opacity: 1; } 80% { opacity: 1; } to { transform: translateY(60vh) rotate(360deg); opacity: 0; } }
    .party { position: fixed; inset: 0; z-index: 20000; background: #0007; display: grid; place-items: center; padding: 20px; overflow: hidden; }
    .party .card { width: 100%; max-width: 340px; max-height: 80vh; overflow: auto; z-index: 1; color: var(--kc-text); }
    .party .card img { width: 72px; }
    .party i { position: absolute; top: -12px; width: 9px; height: 14px; animation: fall 1.8s linear forwards; }
    @keyframes fall { to { transform: translateY(105vh) rotate(540deg); } }`,
})
export class App {
  store = inject(Store);
  ui = inject(Ui);
  info = ACHIEVEMENTS;
  confetti = Array.from({ length: 28 }, (_, i) => i);
  colors = ['#FFD166', '#8BCB88', '#F4A261', '#E98973'];
  constructor() {
    this.store.init().then(() => { if (this.store.ready()) applyReminders(this.store.settings()).catch(() => undefined); });
  }
  reload() { location.reload(); }
}
