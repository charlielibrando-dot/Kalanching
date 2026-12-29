import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonButton, IonContent, IonInput, IonItem, IonSelect, IonSelectOption } from '@ionic/angular';
import { QUESTIONS } from '../core/auth';
import { Store } from '../services/store';
import { Ui } from '../services/ui';

/** Register on first open, PIN after that. Not a route, so it cannot be skipped by navigating. */
@Component({
  selector: 'kc-lock',
  imports: [FormsModule, IonContent, IonItem, IonInput, IonSelect, IonSelectOption, IonButton],
  template: `
  <ion-content><form class="wrap" (ngSubmit)="submit()">
    <div style="text-align:center"><img src="assets/branding/kalanching-icon.svg" alt="Kalanching" style="width:88px">
      <h1>{{ mode() === 'register' ? 'Register' : mode() === 'login' ? 'Hello, ' + store.settings().user_name + '!' : 'Nakalimutan ang PIN' }}</h1></div>
    @if (mode() === 'register') {
      <ion-item><ion-input label="Pangalan mo" labelPlacement="stacked" maxlength="30" name="name" [(ngModel)]="name"></ion-input></ion-item>
    }
    @if (mode() === 'forgot') {
      <p><b>{{ question }}</b></p>
      <ion-item><ion-input label="Sagot" labelPlacement="stacked" name="answer" autocomplete="off" [(ngModel)]="answer"></ion-input></ion-item>
    }
    <ion-item><ion-input [label]="mode() === 'login' ? 'PIN' : 'Bagong PIN (4 hanggang 6 na numero)'" labelPlacement="stacked" type="password" inputmode="numeric" maxlength="6" name="pin" autocomplete="off" [(ngModel)]="pin"></ion-input></ion-item>
    @if (mode() !== 'login') {
      <ion-item><ion-input label="Ulitin ang PIN" labelPlacement="stacked" type="password" inputmode="numeric" maxlength="6" name="again" autocomplete="off" [(ngModel)]="again"></ion-input></ion-item>
    }
    @if (mode() === 'register') {
      <ion-item><ion-select label="Security question" labelPlacement="stacked" interface="popover" name="question" [(ngModel)]="question">
        @for (q of questions; track q) { <ion-select-option [value]="q">{{ q }}</ion-select-option> }</ion-select></ion-item>
      <ion-item><ion-input label="Sagot" labelPlacement="stacked" name="answer" autocomplete="off" [(ngModel)]="answer"></ion-input></ion-item>
      <p class="muted">Sa phone mo lang ito naka-save. Kapag nakalimutan mo ang PIN <b>at</b> ang sagot, hindi na mabubuksan ang app, kaya mag-export ng backup paminsan-minsan.</p>
    }
    <ion-button type="submit" expand="block" [disabled]="busy()">{{ mode() === 'register' ? 'Register' : mode() === 'login' ? 'Buksan' : 'Palitan ang PIN' }}</ion-button>
    @if (mode() === 'login') { <ion-button expand="block" fill="clear" (click)="forgot()">Nakalimutan ang PIN?</ion-button> }
    @if (mode() === 'forgot') { <ion-button expand="block" fill="clear" (click)="switch('login')">Bumalik</ion-button> }
  </form></ion-content>`,
  styles: `
    :host { position: fixed; inset: 0; z-index: 10000; }
    form.wrap { box-sizing: border-box; min-height: 100%; display: flex; flex-direction: column; justify-content: center; padding-top: 24px; padding-bottom: 24px; }
    form.wrap > * { flex-shrink: 0; }`,
})
export class LockScreen {
  store = inject(Store);
  private ui = inject(Ui);
  questions = QUESTIONS;
  mode = signal<'register' | 'login' | 'forgot'>(this.store.hasAccount() ? 'login' : 'register');
  busy = signal(false);
  name = this.store.settings().user_name;
  pin = ''; again = ''; answer = ''; question = QUESTIONS[0];

  switch(mode: 'login' | 'forgot') { this.pin = this.again = this.answer = ''; this.mode.set(mode); }
  async forgot() { this.question = await this.store.auth.question(); this.switch('forgot'); }

  async submit() {
    if (this.busy()) return;
    const mode = this.mode();
    const pin = String(this.pin), again = String(this.again);
    if (mode !== 'login' && pin !== again) { this.ui.toast('Hindi magkapareho ang PIN.', 'warning'); return; }
    this.busy.set(true);
    try {
      if (mode === 'register') await this.store.auth.register(this.name, pin, this.question, this.answer);
      else if (mode === 'login') await this.store.auth.login(pin);
      else await this.store.auth.resetPin(this.answer, pin);
      await this.store.unlock();
    } catch (e) { this.pin = this.again = ''; this.ui.error(e); }
    this.busy.set(false);
  }
}
