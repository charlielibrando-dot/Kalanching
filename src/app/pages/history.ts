import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonContent, IonHeader, IonInput, IonItem, IonLabel, IonSegment, IonSegmentButton, IonSelect, IonSelectOption, IonTitle, IonToolbar } from '@ionic/angular';
import { Alkansya, Cycle } from '../core/models';
import { HistoryEntry, HistoryFilter } from '../core/repository';
import { Store } from '../services/store';
import { coverSrc, Empty, MoneyPipe } from '../shared/ui';
import { EntryRow } from '../shared/entry';

@Component({
  selector: 'kc-history',
  imports: [DatePipe, RouterLink, IonHeader, IonToolbar, IonTitle, IonContent, IonSegment, IonSegmentButton, IonLabel, IonItem, IonSelect, IonSelectOption, IonInput, MoneyPipe, Empty, EntryRow],
  template: `
  <ion-header><ion-toolbar><ion-title>Savings History</ion-title></ion-toolbar>
    <ion-toolbar><ion-segment [value]="tab()" (ionChange)="tab.set($any($event.detail.value))">
      <ion-segment-button value="log"><ion-label>Activity</ion-label></ion-segment-button>
      <ion-segment-button value="cycles"><ion-label>Cycles</ion-label></ion-segment-button>
      <ion-segment-button value="archived"><ion-label>Archived</ion-label></ion-segment-button>
    </ion-segment></ion-toolbar></ion-header>
  <ion-content><div class="wrap">
    @if (tab() === 'log') {
      <ion-item><ion-select label="Alkansya" interface="popover" [value]="filter().alkansyaId ?? ''" (ionChange)="set({ alkansyaId: $event.detail.value })">
        <ion-select-option value="">Lahat</ion-select-option>
        @for (a of alkansyas(); track a.id) { <ion-select-option [value]="a.id">{{ a.name }}</ion-select-option> }</ion-select></ion-item>
      <ion-item><ion-select label="Uri" interface="popover" [value]="filter().type ?? ''" (ionChange)="set({ type: $event.detail.value })">
        <ion-select-option value="">Lahat</ion-select-option><ion-select-option value="hulog">Hulog</ion-select-option>
        <ion-select-option value="bawas">Bawas</ion-select-option><ion-select-option value="harvest">Harvest</ion-select-option></ion-select></ion-item>
      <ion-item><ion-input label="Mula" type="date" [value]="filter().from" (ionChange)="set({ from: $any($event.detail.value) })"></ion-input></ion-item>
      <ion-item><ion-input label="Hanggang" type="date" [value]="filter().to" (ionChange)="set({ to: $any($event.detail.value) })"></ion-input></ion-item>
      <div class="chips" style="margin-bottom:12px">
        <button class="chip" [class.on]="!filter().oldestFirst" (click)="set({ oldestFirst: false })">Pinakabago</button>
        <button class="chip" [class.on]="filter().oldestFirst" (click)="set({ oldestFirst: true })">Pinakaluma</button>
        @if (filtered()) { <button class="chip" (click)="clear()">Clear filters</button> }
      </div>
      @for (e of entries(); track e.id) { <kc-entry [entry]="e"></kc-entry> }
      @empty {
        @if (filtered()) { <kc-empty art="no-results" title="Walang nahanap" text="Subukan ang ibang filter."></kc-empty> }
        @else { <kc-empty art="no-history" title="Wala pang history" text="Lalabas dito ang bawat Hulog at Bawas mo."></kc-empty> }
      }
    } @else if (tab() === 'cycles') {
      @for (c of cycles(); track c.id) {
        <div class="card"><b>{{ c.alkansya_name }}</b> <span class="muted">({{ c.status === 'completed' ? 'completed' : 'archived' }})</span>
          <div class="muted">{{ c.started_at | date: 'mediumDate' }} – {{ c.completed_at | date: 'mediumDate' }}</div>
          <div class="row between"><span>Recorded</span><b>{{ c.final_recorded_balance ?? 0 | money: store.hidden() }}</b></div>
          @if (c.actual_cash !== null) {
            <div class="row between"><span>Actual</span><b>{{ c.actual_cash | money: store.hidden() }}</b></div>
            <div class="row between"><span>Difference</span><b>{{ c.difference! | money: store.hidden() }}</b></div> }
        </div>
      } @empty { <kc-empty art="no-harvest" title="Wala pang harvest" text="Kapag binuksan mo ang alkansya, dito mase-save."></kc-empty> }
    } @else {
      @for (a of archived(); track a.id) {
        <a class="card row" [routerLink]="['/alkansya', a.id]"><img class="thumb" [src]="src(a.cover_image)" alt="">
          <div class="grow"><b>{{ a.name }}</b><div>{{ a.current_balance | money: store.hidden() }}</div></div></a>
      } @empty { <kc-empty art="no-history" title="Walang naka-archive" text="Ang mga na-archive na alkansya ay nandito."></kc-empty> }
    }
  </div></ion-content>`,
})
export class HistoryPage {
  store = inject(Store);
  src = coverSrc;
  tab = signal<'log' | 'cycles' | 'archived'>('log');
  filter = signal<HistoryFilter>({});
  entries = signal<HistoryEntry[]>([]);
  alkansyas = signal<Alkansya[]>([]);
  cycles = signal<(Cycle & { alkansya_name: string })[]>([]);
  archived = computed(() => this.alkansyas().filter((a) => a.status === 'archived'));
  filtered = computed(() => { const f = this.filter(); return !!(f.alkansyaId || f.type || f.from || f.to); });
  async ionViewWillEnter() {
    this.alkansyas.set(await this.store.repo.alkansyas()); this.cycles.set(await this.store.repo.cycles()); await this.query();
  }
  async set(patch: HistoryFilter) { this.filter.update((f) => ({ ...f, ...patch })); await this.query(); }
  clear() { return this.set({ alkansyaId: '', type: '', from: '', to: '' }); }
  private async query() { this.entries.set(await this.store.repo.history(this.filter())); }
}
