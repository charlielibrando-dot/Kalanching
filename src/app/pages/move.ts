import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { IonBackButton, IonButton, IonButtons, IonContent, IonFooter, IonHeader, IonIcon, IonInput, IonItem, IonTitle, IonToolbar, NavController } from '@ionic/angular';
import { sumCounts } from '../core/money';
import { Alkansya, Counts, Denomination, DENOMINATIONS, TxType } from '../core/models';
import { MAX_QTY, newId } from '../core/repository';
import { Store } from '../services/store';
import { Ui } from '../services/ui';
import { currencySrc, MoneyPipe } from '../shared/ui';

/** Quick Hulog and Bawas Ipon share this screen; route data picks which. */
@Component({
  selector: 'kc-move',
  imports: [FormsModule, IonHeader, IonToolbar, IonTitle, IonButtons, IonBackButton, IonContent, IonFooter, IonItem, IonInput, IonButton, IonIcon, MoneyPipe],
  template: `
  <ion-header><ion-toolbar><ion-buttons slot="start"><ion-back-button [defaultHref]="'/alkansya/' + id"></ion-back-button></ion-buttons>
    <ion-title>{{ hulog ? 'Dagdag Ipon' : 'Bawas Ipon' }}</ion-title></ion-toolbar></ion-header>
  <ion-content><div class="wrap">
    <p class="muted">{{ a()?.name }} · {{ hulog ? 'Tap ang pera para idagdag.' : 'Piliin ang kinuha mo.' }}</p>
    @for (g of groups(); track g.title) {
      <h2>{{ g.title }}</h2>
      <div class="grid">
        @for (d of g.items; track d.id) {
          <div class="card tile" [class.on]="qty(d)">
            <button type="button" class="pick" (click)="set(d, qty(d) + 1)" [disabled]="qty(d) >= max(d)" [attr.aria-label]="'Add ' + d.name">
              <img [src]="img(d)" [alt]="d.name"><b>{{ d.name }}</b></button>
            @if (!hulog) { <small class="muted">Meron: {{ store.hidden() ? '•' : max(d) }}</small> }
            <div class="row between">
              <ion-button fill="outline" size="small" [disabled]="!qty(d)" (click)="set(d, qty(d) - 1)" [attr.aria-label]="'Less ' + d.name"><ion-icon slot="icon-only" name="remove"></ion-icon></ion-button>
              <input class="q" type="number" inputmode="numeric" min="0" [max]="max(d)" [value]="qty(d)" (change)="typed(d, $event)" [attr.aria-label]="'Quantity of ' + d.name">
              <ion-button fill="outline" size="small" [disabled]="qty(d) >= max(d)" (click)="set(d, qty(d) + 1)" [attr.aria-label]="'More ' + d.name"><ion-icon slot="icon-only" name="add"></ion-icon></ion-button>
            </div>
          </div>
        }
      </div>
    }
    @if (!hulog && !groups().length) { <p>Walang laman na puwedeng bawasin.</p> }
    <ion-item><ion-input label="Note (optional)" labelPlacement="stacked" maxlength="200" [placeholder]="hulog ? 'hal. tira sa baon' : 'hal. pamasahe'" [ngModel]="note()" (ngModelChange)="note.set($event)"></ion-input></ion-item>
  </div></ion-content>
  <ion-footer><div class="wrap" style="padding-bottom:12px">
    <div class="row between"><span>{{ hulog ? 'Total Hulog' : 'Total na ibabawas' }}</span><b style="font-size:1.7rem">{{ total() | money }}</b></div>
    <ion-button expand="block" [color]="hulog ? 'primary' : 'secondary'" [disabled]="!total() || busy()" (click)="confirm()">{{ hulog ? 'Confirm Hulog' : 'Confirm Bawas' }}</ion-button>
  </div></ion-footer>`,
  styles: `
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 10px; }
    .tile { margin: 0; padding: 10px; text-align: center; } .tile.on { border: 2px solid var(--ion-color-primary); }
    .pick { display: block; width: 100%; background: none; border: 0; color: inherit; font-family: inherit; padding: 0; }
    .pick:active img { transform: scale(.9); } .pick img { display: block; margin: 0 auto 4px; width: 90px; height: 60px; object-fit: contain; transition: transform .12s; }
    .q { width: 48px; min-height: 44px; text-align: center; font: 800 1.15rem 'Nunito', sans-serif; background: transparent; color: inherit; border: 0; }
    .tile ion-button { min-height: 44px; min-width: 44px; margin: 0; --padding-start: 6px; --padding-end: 6px; }`,
})
export class MovePage {
  store = inject(Store);
  private ui = inject(Ui);
  private nav = inject(NavController);
  private route = inject(ActivatedRoute).snapshot;
  id = this.route.paramMap.get('id')!;
  type = this.route.data['type'] as TxType;
  hulog = this.type === 'hulog';
  img = currencySrc;
  a = signal<Alkansya | null>(null);
  inv = signal<Counts>({});
  counts = signal<Counts>({});
  note = signal('');
  busy = signal(false);
  private txId = newId();
  total = computed(() => sumCounts(this.counts()));
  groups = computed(() => (['coin', 'bill'] as const).map((type) => ({
    title: type === 'coin' ? 'Barya' : 'Papel',
    items: DENOMINATIONS.filter((d) => d.type === type && (this.hulog || (this.inv()[d.id] ?? 0) > 0)),
  })).filter((g) => g.items.length));

  async ionViewWillEnter() {
    try { this.a.set(await this.store.repo.alkansya(this.id)); this.inv.set(await this.store.repo.inventory(this.id)); }
    catch (e) { this.ui.error(e); this.nav.navigateRoot('/tabs/home'); }
  }
  qty(d: Denomination) { return this.counts()[d.id] ?? 0; }
  max(d: Denomination) { return this.hulog ? MAX_QTY : (this.inv()[d.id] ?? 0); }
  set(d: Denomination, q: number) {
    const v = Math.max(0, Math.min(this.max(d), Math.floor(q) || 0));
    this.counts.update((c) => ({ ...c, [d.id]: v }));
  }
  typed(d: Denomination, ev: Event) {
    const el = ev.target as HTMLInputElement; const wanted = Number(el.value);
    if (wanted > this.max(d)) this.ui.toast(this.hulog ? 'Masyadong marami iyan.' : 'Hindi puwedeng lumampas sa laman.', 'warning');
    this.set(d, wanted); el.value = String(this.qty(d));
  }
  async confirm() {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      if (!this.hulog && !(await this.ui.confirm('Confirm Bawas?', 'Siguraduhing kinuha mo na talaga ang perang ito.', 'Bawas'))) { this.busy.set(false); return; }
      const picked = Object.fromEntries(Object.entries(this.counts()).filter(([, q]) => q > 0));
      const unlocked = await this.store.repo.record(this.id, this.type, picked, this.note(), this.txId);
      if (this.hulog) { this.ui.dropCoin(); this.ui.sound('coin'); this.ui.toast('Hulog recorded! Nadagdagan na naman ang ipon mo!'); }
      else { this.ui.sound('confirm'); this.ui.toast('Bawas recorded.'); }
      this.ui.achieved(unlocked);
      this.nav.navigateBack(['/alkansya', this.id]);
    } catch (e) { this.ui.error(e); this.busy.set(false); }
  }
}
