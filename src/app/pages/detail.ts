import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ActionSheetController, IonBackButton, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonTitle, IonToolbar, NavController } from '@ionic/angular';
import { percent, remaining } from '../core/money';
import { ACHIEVEMENTS, Alkansya, Counts, DENOMINATIONS } from '../core/models';
import { HistoryEntry } from '../core/repository';
import { Store } from '../services/store';
import { Ui } from '../services/ui';
import { coverSrc, currencySrc, Empty, MoneyPipe, Progress } from '../shared/ui';
import { EntryRow } from '../shared/entry';

@Component({
  selector: 'kc-detail',
  imports: [RouterLink, IonHeader, IonToolbar, IonTitle, IonButtons, IonBackButton, IonButton, IonIcon, IonContent, MoneyPipe, Progress, Empty, EntryRow],
  template: `
  <ion-header><ion-toolbar>
    <ion-buttons slot="start"><ion-back-button defaultHref="/tabs/home"></ion-back-button></ion-buttons>
    <ion-title>{{ a()?.name }}</ion-title>
    <ion-buttons slot="end">
      <ion-button (click)="store.toggleHidden()" aria-label="Hide or show balance"><ion-icon slot="icon-only" [name]="store.hidden() ? 'eye-off' : 'eye'"></ion-icon></ion-button>
      <ion-button (click)="more()" aria-label="More options"><ion-icon slot="icon-only" name="ellipsis-horizontal"></ion-icon></ion-button>
    </ion-buttons>
  </ion-toolbar></ion-header>
  <ion-content><div class="wrap">
  @if (a(); as a) {
    <div class="card" style="text-align:center">
      <img [src]="src(a.cover_image)" [class.photo]="!a.cover_image.startsWith('illus:')" alt="" style="height:140px;max-width:100%;border-radius:18px">
      @if (a.description) { <p class="muted">{{ a.description }}</p> }
      <div class="amount">{{ a.current_balance | money: store.hidden() }}</div>
      <p class="muted">Target {{ a.target_amount | money: store.hidden() }} · Kulang pa {{ left() | money: store.hidden() }}</p>
      <kc-progress [value]="pct()"></kc-progress>
      @if (a.status === 'completed') { <p><b>Goal reached! Deserve mo 'yan!</b></p> }
      @if (a.status === 'archived') { <p><b>Naka-archive</b></p> }
      @if (badges().length) { <div class="chips" style="justify-content:center">
        @for (b of badges(); track b) { <img [src]="'assets/illustrations/achievements/' + b + '.svg'" [alt]="info[b].title" [title]="info[b].title" style="width:48px"> } </div> }
    </div>
    @if (a.status !== 'archived') {
      <div class="row">
        <ion-button class="grow" [routerLink]="['/alkansya', a.id, 'hulog']"><ion-icon slot="start" name="add"></ion-icon>Hulog</ion-button>
        <ion-button class="grow" color="secondary" [disabled]="!a.current_balance" [routerLink]="['/alkansya', a.id, 'bawas']"><ion-icon slot="start" name="remove"></ion-icon>Bawas</ion-button>
      </div>
      <ion-button expand="block" color="warning" [routerLink]="['/alkansya', a.id, 'harvest']"><ion-icon slot="start" name="gift"></ion-icon>Buksan na ang Alkansya</ion-button>
    } @else { <ion-button expand="block" (click)="restore()">Ibalik sa active</ion-button> }
    <ion-button expand="block" fill="outline" [routerLink]="['/edit', a.id]"><ion-icon slot="start" name="create"></ion-icon>Edit Alkansya</ion-button>

    @for (g of groups(); track g.title) {
      <h2><ion-icon [name]="g.icon"></ion-icon> {{ g.title }}</h2>
      <div class="card">
        @for (r of g.rows; track r.d.id) {
          <div class="row" style="padding:4px 0" [style.opacity]="!store.hidden() && !r.q ? .45 : 1">
            <img [src]="img(r.d)" alt="" style="width:48px;height:36px;object-fit:contain">
            <span class="grow">{{ r.d.name }} × {{ store.hidden() ? '•' : r.q }}</span><b>{{ r.d.value * r.q | money: store.hidden() }}</b></div>
        }
        <div class="row between" style="border-top:2px solid var(--kc-line);padding-top:8px"><b>{{ g.pieces }} piraso</b><b>{{ g.total | money: store.hidden() }}</b></div>
      </div>
    }
    <h2>Recent na galaw</h2>
    @for (e of recent(); track e.id) { <kc-entry [entry]="e"></kc-entry> }
    @empty { <kc-empty art="no-transactions" title="Wala pang transaction" text="Hulog na!"></kc-empty> }
  }
  </div></ion-content>`,
})
export class DetailPage {
  store = inject(Store);
  private ui = inject(Ui);
  private nav = inject(NavController);
  private sheet = inject(ActionSheetController);
  private id = inject(ActivatedRoute).snapshot.paramMap.get('id')!;
  info = ACHIEVEMENTS; src = coverSrc; img = currencySrc;
  a = signal<Alkansya | null>(null);
  inv = signal<Counts>({});
  recent = signal<HistoryEntry[]>([]);
  badges = signal<string[]>([]);
  pct = computed(() => percent(this.a()?.current_balance ?? 0, this.a()?.target_amount ?? 1));
  left = computed(() => remaining(this.a()?.current_balance ?? 0, this.a()?.target_amount ?? 0));
  groups = computed(() => (['coin', 'bill'] as const).map((type) => {
    const rows = DENOMINATIONS.filter((d) => d.type === type).map((d) => ({ d, q: this.inv()[d.id] ?? 0 }));
    const hide = this.store.hidden();
    return { title: type === 'coin' ? 'Barya (coins)' : 'Papel (bills)', icon: type === 'coin' ? 'ellipse' : 'cash', rows,
      pieces: hide ? '•' : rows.reduce((s, r) => s + r.q, 0), total: rows.reduce((s, r) => s + r.q * r.d.value, 0) };
  }));

  async ionViewWillEnter() { await this.load(); }
  private async load() {
    try {
      const r = this.store.repo;
      this.a.set(await r.alkansya(this.id)); this.inv.set(await r.inventory(this.id));
      this.recent.set((await r.history({ alkansyaId: this.id })).slice(0, 5)); this.badges.set(await r.achievements(this.id));
    } catch (e) { this.ui.error(e); this.nav.navigateRoot('/tabs/home'); }
  }
  async restore() { try { await this.store.repo.unarchive(this.id); await this.load(); } catch (e) { this.ui.error(e); } }
  async more() {
    const records = await this.store.repo.hasRecords(this.id);
    const s = await this.sheet.create({ header: 'More options', buttons: [
      ...(this.a()?.status !== 'archived' ? [{ text: 'I-archive', icon: 'archive', handler: () => { this.archive(); } }] : []),
      ...(!records ? [{ text: 'Delete (walang records)', icon: 'trash', role: 'destructive', handler: () => { this.remove(); } }] : []),
      { text: 'Close', icon: 'close', role: 'cancel' }] });
    await s.present();
  }
  private async archive() {
    if (!(await this.ui.confirm('I-archive?', 'Mananatili ang balance, laman, at history.', 'I-archive'))) return;
    try { await this.store.repo.archive(this.id); await this.load(); this.ui.toast('Na-archive na.'); } catch (e) { this.ui.error(e); }
  }
  private async remove() {
    if (!(await this.ui.confirm('Burahin?', 'Permanenteng mawawala ang alkansyang ito.', 'Delete', true))) return;
    try { await this.store.repo.remove(this.id); this.nav.navigateRoot('/tabs/home'); } catch (e) { this.ui.error(e); }
  }
}
