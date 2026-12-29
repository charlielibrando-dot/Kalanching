import { Component, inject, signal } from '@angular/core';
import { IonContent, IonHeader, IonIcon, IonInput, IonItem, IonSelect, IonSelectOption, IonTitle, IonToggle, IonToolbar, IonButton, NavController } from '@ionic/angular';
import { App } from '@capacitor/app';
import { Settings } from '../core/models';
import { Store } from '../services/store';
import { Ui } from '../services/ui';
import { applyReminders, canRemind } from '../services/reminders';
import { shareBackup } from '../services/files';
import { version } from '../../../package.json';

@Component({
  selector: 'kc-settings',
  imports: [IonHeader, IonToolbar, IonTitle, IonContent, IonItem, IonIcon, IonSelect, IonSelectOption, IonToggle, IonInput, IonButton],
  template: `
  <ion-header><ion-toolbar><ion-title>Settings</ion-title></ion-toolbar></ion-header>
  <ion-content><div class="wrap">
    @if (store.settings(); as s) {
      <h2>Profile</h2>
      <ion-item><ion-input label="Pangalan mo" labelPlacement="stacked" maxlength="30" [value]="s.user_name" (ionChange)="save({ user_name: $event.detail.value ?? '' })"></ion-input></ion-item>

      <ion-item><ion-input #old label="Kasalukuyang PIN" labelPlacement="stacked" type="password" inputmode="numeric" maxlength="6"></ion-input></ion-item>
      <ion-item><ion-input #next label="Bagong PIN" labelPlacement="stacked" type="password" inputmode="numeric" maxlength="6"></ion-input></ion-item>
      <ion-button expand="block" fill="outline" (click)="changePin(old, next)">Palitan ang PIN</ion-button>

      <h2>Itsura at privacy</h2>
      <ion-item><ion-icon slot="start" name="moon"></ion-icon><ion-select label="Theme" interface="popover" [value]="s.theme" (ionChange)="save({ theme: $event.detail.value })">
        <ion-select-option value="system">Sundan ang phone</ion-select-option><ion-select-option value="light">Light</ion-select-option><ion-select-option value="dark">Dark</ion-select-option></ion-select></ion-item>
      <ion-item><ion-icon slot="start" name="eye-off"></ion-icon><ion-toggle [checked]="!!s.hide_balance" (ionChange)="save({ hide_balance: +$event.detail.checked })">Hide Balance</ion-toggle></ion-item>
      <ion-item><ion-icon slot="start" name="volume-high"></ion-icon><ion-toggle [checked]="!!s.sounds_enabled" (ionChange)="save({ sounds_enabled: +$event.detail.checked })">Sound effects</ion-toggle></ion-item>

      <h2>Reminders</h2>
      <ion-item><ion-icon slot="start" name="notifications"></ion-icon><ion-toggle [checked]="!!s.reminders_enabled" (ionChange)="remind({ reminders_enabled: +$event.detail.checked })">Paalala mag-hulog</ion-toggle></ion-item>
      @if (s.reminders_enabled) {
        <ion-item><ion-icon slot="start" name="calendar"></ion-icon><ion-select label="Gaano kadalas" interface="popover" [value]="s.reminder_frequency" (ionChange)="remind({ reminder_frequency: $event.detail.value })">
          <ion-select-option value="daily">Araw-araw</ion-select-option><ion-select-option value="weekly">Lingguhan</ion-select-option></ion-select></ion-item>
        @if (s.reminder_frequency === 'weekly') {
          <ion-item><ion-select label="Araw" interface="popover" [value]="s.reminder_weekday" (ionChange)="remind({ reminder_weekday: $event.detail.value })">
            @for (d of days; track $index) { <ion-select-option [value]="$index + 1">{{ d }}</ion-select-option> }</ion-select></ion-item>
        }
        <ion-item><ion-input label="Oras" type="time" [value]="s.reminder_time" (ionChange)="time($event.detail.value)"></ion-input></ion-item>
        @if (!native) { <p class="muted">Sa phone app lang tumutunog ang reminders.</p> }
      }

      <h2>Backup and Restore</h2>
      @if (!lastBackup()) {
        <div style="text-align:center"><img src="assets/illustrations/empty-states/no-backup.svg" alt="" style="width:120px"><p class="muted">Wala ka pang backup. Gumawa para safe ang records mo.</p></div>
      } @else { <p class="muted">Huling export: {{ lastBackup() }}</p> }
      <ion-button expand="block" (click)="backup()"><ion-icon slot="start" name="cloud-upload"></ion-icon>Export backup (JSON)</ion-button>
      <ion-button expand="block" fill="outline" (click)="picker.click()"><ion-icon slot="start" name="cloud-download"></ion-icon>Restore from backup</ion-button>
      <input #picker type="file" accept=".json,application/json" hidden (change)="restore($event)">
      <p class="muted">Hindi ina-upload kahit saan ang backup. Itago mo sa ligtas na lugar; hindi ito naka-encrypt.</p>

      <h2>Account</h2>
      <ion-button expand="block" (click)="logout()"><ion-icon slot="start" name="log-out"></ion-icon>Logout</ion-button>
      <ion-button expand="block" color="danger" fill="outline" (click)="exit()"><ion-icon slot="start" name="power"></ion-icon>Exit app</ion-button>

      <h2>About Kalanching</h2>
      <div class="card" style="text-align:center">
        <img src="assets/branding/kalanching-icon.svg" alt="" style="width:80px">
        <p><b>Kalanching</b>: digital savings logbook ng totoong alkansya mo.</p>
        <p class="muted">Hindi ito e-wallet o bangko. Walang totoong pera sa loob ng app. Ang mga picture ng pera ay pang-ipon na drawing lang.</p>
        <p class="muted">Version {{ version }}<br>Nunito font (SIL OFL) · Ionicons (MIT)</p>
      </div>
    }
  </div></ion-content>`,
})
export class SettingsPage {
  store = inject(Store);
  private ui = inject(Ui);
  private nav = inject(NavController);
  native = canRemind();
  version = version;
  days = ['Linggo', 'Lunes', 'Martes', 'Miyerkules', 'Huwebes', 'Biyernes', 'Sabado'];
  lastBackup = signal(readFlag());

  async save(patch: Partial<Settings>) { try { await this.store.save(patch); } catch (e) { this.ui.error(e); } }
  async remind(patch: Partial<Settings>) {
    await this.save(patch);
    try {
      if (!(await applyReminders(this.store.settings()))) {
        await this.save({ reminders_enabled: 0 });
        this.ui.toast('Kailangan ng notification permission para sa reminders.', 'warning');
      }
    } catch (e) { this.ui.error(e); }
  }
  async changePin(old: IonInput, next: IonInput) {
    try {
      await this.store.auth.changePin(String(old.value ?? ''), String(next.value ?? ''));
      old.value = next.value = '';
      this.ui.toast('Napalitan na ang PIN.');
    } catch (e) { this.ui.error(e); }
  }
  async logout() {
    if (!(await this.ui.confirm('Logout?', 'Hihingin ulit ang PIN mo. Hindi mabubura ang records.', 'Logout'))) return;
    await this.nav.navigateRoot('/tabs/home');
    this.store.lock();
  }
  async exit() {
    if (!(await this.ui.confirm('Lalabas ka na ba?', 'Naka-save na ang ipon records mo.', 'Exit'))) return;
    this.store.lock();
    if (this.native) await App.exitApp();
    else this.ui.toast('Sa phone app lang nagsasara ang Exit. Naka-logout ka na.', 'warning');
  }
  time(v: unknown) { if (typeof v === 'string' && /^\d\d:\d\d/.test(v)) this.remind({ reminder_time: v.slice(0, 5) }); }
  async backup() {
    try {
      await shareBackup(await this.store.repo.exportBackup());
      const d = new Date().toLocaleDateString('en-PH'); this.lastBackup.set(d);
      try { localStorage.setItem('lastBackup', d); } catch { /* only a label */ }
    } catch { this.ui.toast('Hindi natapos ang export.', 'warning'); }
  }
  async restore(ev: Event) {
    const input = ev.target as HTMLInputElement; const file = input.files?.[0]; input.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const n = this.store.repo.parseBackup(text)['alkansyas'].length;
      if (!(await this.ui.confirm('I-overwrite ang records?', `Papalitan ng backup (${n} alkansya) ang LAHAT ng kasalukuyang records.`, 'Restore', true))) return;
      await this.store.repo.restore(text); await this.store.reload(); await applyReminders(this.store.settings());
      this.ui.toast('Na-restore na ang backup!');
    } catch (e) { this.ui.error(e); }
  }
}
function readFlag(): string { try { return localStorage.getItem('lastBackup') ?? ''; } catch { return ''; } }
