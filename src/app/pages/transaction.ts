import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { IonBackButton, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonTitle, IonToolbar, NavController } from '@ionic/angular';
import { DENOMINATIONS, Tx, TxItem } from '../core/models';
import { Store } from '../services/store';
import { Ui } from '../services/ui';
import { currencySrc, MoneyPipe } from '../shared/ui';

@Component({
  selector: 'kc-transaction',
  imports: [DatePipe, IonHeader, IonToolbar, IonTitle, IonButtons, IonBackButton, IonContent, IonButton, IonIcon, MoneyPipe],
  template: `
  <ion-header><ion-toolbar><ion-buttons slot="start"><ion-back-button defaultHref="/tabs/history"></ion-back-button></ion-buttons>
    <ion-title>Transaction details</ion-title></ion-toolbar></ion-header>
  <ion-content><div class="wrap">
    @if (tx(); as t) {
      <div class="card" style="text-align:center">
        <b>{{ t.transaction_type === 'hulog' ? 'Hulog' : 'Bawas' }}{{ t.voided_at ? ' (binawi)' : '' }}</b>
        <div class="amount">{{ t.total_amount | money: store.hidden() }}</div>
        <div class="muted">{{ t.transaction_date | date: 'MMMM d, y, h:mm a' }}</div>
        @if (t.note) { <p>“{{ t.note }}”</p> }
      </div>
      <div class="card">
        @for (i of items(); track i.denomination_id) {
          <div class="row" style="padding:4px 0"><img [src]="img(i.denomination_id)" alt="" style="width:56px;height:40px;object-fit:contain">
            <span class="grow">{{ store.hidden() ? '•' : i.quantity }} × {{ name(i.denomination_id) }}</span><b>{{ i.quantity * i.denomination_value | money: store.hidden() }}</b></div>
        }
      </div>
      @if (canUndo()) {
        <ion-button expand="block" fill="outline" (click)="undo(false)"><ion-icon slot="start" name="arrow-undo"></ion-icon>Undo</ion-button>
        <ion-button expand="block" fill="clear" color="danger" (click)="undo(true)"><ion-icon slot="start" name="trash"></ion-icon>Delete transaction</ion-button>
      }
    }
  </div></ion-content>`,
})
export class TransactionPage {
  store = inject(Store);
  private ui = inject(Ui);
  private nav = inject(NavController);
  private id = inject(ActivatedRoute).snapshot.paramMap.get('id')!;
  tx = signal<Tx | null>(null);
  items = signal<TxItem[]>([]);
  canUndo = signal(false);
  private denom = (id: string) => DENOMINATIONS.find((d) => d.id === id)!;
  img = (id: string) => currencySrc(this.denom(id));
  name = (id: string) => this.denom(id).name;
  async ionViewWillEnter() { await this.load(); }
  private async load() {
    try { const r = await this.store.repo.transaction(this.id); this.tx.set(r.tx); this.items.set(r.items); this.canUndo.set(r.canUndo); }
    catch (e) { this.ui.error(e); this.nav.navigateRoot('/tabs/history'); }
  }
  async undo(del: boolean) {
    const ok = await this.ui.confirm(del ? 'Delete transaction?' : 'Undo?', 'Ibabalik ang laman at balance. Mananatili ito sa history bilang "binawi".', del ? 'Delete' : 'Undo', del);
    if (!ok) return;
    try { await this.store.repo.undo(this.id); this.ui.toast('Nabawi na.'); await this.load(); } catch (e) { this.ui.error(e); }
  }
}
