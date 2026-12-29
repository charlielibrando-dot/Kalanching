import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonInput, IonItem, IonToolbar } from '@ionic/angular';
import { percent } from '../core/money';
import { Alkansya } from '../core/models';
import { Store } from '../services/store';
import { coverSrc, Empty, MoneyPipe, Progress } from '../shared/ui';

@Component({
  selector: 'kc-home',
  imports: [RouterLink, IonHeader, IonToolbar, IonContent, IonButtons, IonButton, IonIcon, IonInput, IonItem, MoneyPipe, Progress, Empty],
  template: `
  <ion-header><ion-toolbar>
    <img slot="start" style="height:40px;margin-left:12px" alt="Kalanching" [src]="'assets/branding/kalanching-logo-dark.svg'" class="on-dark">
    <img slot="start" style="height:40px;margin-left:12px" alt="Kalanching" src="assets/branding/kalanching-logo-light.svg" class="on-light">
    <ion-buttons slot="end"><ion-button (click)="store.toggleHidden()" [attr.aria-label]="store.hidden() ? 'Show balance' : 'Hide balance'">
      <ion-icon slot="icon-only" [name]="store.hidden() ? 'eye-off' : 'eye'"></ion-icon></ion-button></ion-buttons>
  </ion-toolbar></ion-header>
  <ion-content><div class="wrap">
    <p class="muted">Hello{{ store.settings().user_name ? ', ' + store.settings().user_name : '' }}! Kumusta ang ipon mo?</p>
    @if (!store.settings().user_name) {
      <div class="card">
        <ion-item><ion-input #who label="Anong pangalan mo?" labelPlacement="stacked" maxlength="30" placeholder="Pangalan o nickname"></ion-input></ion-item>
        <ion-button expand="block" (click)="saveName(who.value)">Save name</ion-button>
        <small class="muted">Sa phone mo lang ito naka-save.</small>
      </div>
    }
    <div class="total"><div class="muted">Total na ipon</div><div class="amount">{{ total() | money: store.hidden() }}</div></div>
    <div class="weave" style="margin:12px 0"></div>
    <h1 style="font-size:1.4rem">My Alkansyas</h1>
    @if (loaded() && !current().length) {
      <kc-empty art="no-alkansya" title="No alkansya yet!" text="Simulan na ang ipon journey mo."></kc-empty>
    }
    @for (a of current(); track a.id) {
      <a class="card" [routerLink]="['/alkansya', a.id]">
        <div class="row"><img class="thumb" [class.photo]="!a.cover_image.startsWith('illus:')" [src]="src(a.cover_image)" alt="">
          <div class="grow"><b>{{ a.name }}</b>
            <div style="font-size:1.6rem;font-weight:800">{{ a.current_balance | money: store.hidden() }}</div>
            <div class="muted">Target: {{ a.target_amount | money: store.hidden() }}</div></div>
          @if (a.status === 'completed') { <img src="assets/illustrations/achievements/goal.svg" alt="Goal reached" style="width:48px"> }
        </div>
        <kc-progress [value]="pct(a)"></kc-progress>
      </a>
    }
    <ion-button expand="block" routerLink="/new"><ion-icon slot="start" name="add"></ion-icon>Create Alkansya</ion-button>
  </div></ion-content>`,
  styles: `.on-dark { display: none } :host-context(.ion-palette-dark) .on-dark { display: block } :host-context(.ion-palette-dark) .on-light { display: none }`,
})
export class HomePage {
  store = inject(Store);
  all = signal<Alkansya[]>([]);
  loaded = signal(false);
  current = computed(() => this.all().filter((a) => a.status !== 'archived'));
  total = computed(() => this.current().reduce((s, a) => s + a.current_balance, 0));
  src = coverSrc;
  pct = (a: Alkansya) => percent(a.current_balance, a.target_amount);
  async saveName(v: unknown) {
    const name = String(v ?? '').trim();
    if (name) await this.store.save({ user_name: name });
  }
  async ionViewWillEnter() { this.all.set(await this.store.repo.alkansyas()); this.loaded.set(true); }
}
