import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { IonBackButton, IonButton, IonButtons, IonContent, IonHeader, IonIcon, IonInput, IonItem, IonTitle, IonToolbar, NavController } from '@ionic/angular';
import { verdict } from '../core/money';
import { Alkansya } from '../core/models';
import { Store } from '../services/store';
import { Ui } from '../services/ui';
import { coverSrc, MoneyPipe } from '../shared/ui';

@Component({
  selector: 'kc-harvest',
  imports: [FormsModule, IonHeader, IonToolbar, IonTitle, IonButtons, IonBackButton, IonContent, IonItem, IonInput, IonButton, IonIcon, MoneyPipe],
  template: `
  <ion-header><ion-toolbar><ion-buttons slot="start"><ion-back-button [defaultHref]="'/alkansya/' + id"></ion-back-button></ion-buttons>
    <ion-title>Buksan na ang Alkansya</ion-title>
    <ion-buttons slot="end"><ion-button (click)="store.toggleHidden()" aria-label="Hide or show balance"><ion-icon slot="icon-only" [name]="store.hidden() ? 'eye-off' : 'eye'"></ion-icon></ion-button></ion-buttons>
  </ion-toolbar></ion-header>
  <ion-content><div class="wrap">
    @if (a(); as a) {
      <div class="card" style="text-align:center"><img [src]="src(a.cover_image)" alt="" style="height:110px;max-width:100%">
        <div class="muted">Recorded balance ng {{ a.name }}</div><div class="amount">{{ a.current_balance | money: store.hidden() }}</div></div>
      <ion-item><ion-input label="Nabilang na cash (₱)" labelPlacement="stacked" type="number" inputmode="numeric" min="0" placeholder="Bilangin muna, saka i-type" [ngModel]="actual()" (ngModelChange)="actual.set($event)"></ion-input></ion-item>
      @if (diff() !== null) {
        <div class="total" style="text-align:center">
          @if (store.hidden()) { <div>I-tap ang mata sa taas para makita ang resulta.</div> }
          @else {
            <div class="amount">{{ label(diff()!) }}</div>
            <div>Difference: {{ diff()! | money }}</div>
            <div class="muted">{{ diff() === 0 ? 'Tugma ang bilang. Galing!' : diff()! > 0 ? 'May extra kang hindi na-record.' : 'Mas kaunti kaysa sa na-record.' }}</div>
          }
        </div>
      }
      <ion-item style="margin-top:12px"><ion-input label="Notes (optional)" labelPlacement="stacked" maxlength="200" [ngModel]="notes()" (ngModelChange)="notes.set($event)"></ion-input></ion-item>
      <ion-button expand="block" fill="outline" [disabled]="diff() === null || busy()" (click)="finish('archive')">Archive Only</ion-button>
      <p class="muted">Itatago ang alkansya. Mananatili ang balance at laman.</p>
      <ion-button expand="block" [disabled]="diff() === null || busy()" (click)="finish('new-cycle')">Archive and Start New Cycle</ion-button>
      <p class="muted">Ise-save ang cycle na ito, tapos babalik sa zero ang alkansya.</p>
    }
  </div></ion-content>`,
})
export class HarvestPage {
  store = inject(Store);
  private ui = inject(Ui);
  private nav = inject(NavController);
  id = inject(ActivatedRoute).snapshot.paramMap.get('id')!;
  src = coverSrc; label = verdict;
  a = signal<Alkansya | null>(null);
  actual = signal<number | string | null>(null);
  notes = signal('');
  busy = signal(false);
  diff = computed(() => {
    const v = this.actual(); const n = Number(v); const a = this.a();
    return a && v !== null && v !== '' && Number.isInteger(n) && n >= 0 ? n - a.current_balance : null;
  });
  async ionViewWillEnter() {
    try { this.a.set(await this.store.repo.alkansya(this.id)); } catch (e) { this.ui.error(e); this.nav.navigateRoot('/tabs/home'); }
  }
  async finish(mode: 'archive' | 'new-cycle') {
    if (this.busy() || this.diff() === null) return;
    this.busy.set(true);
    try {
      const reset = mode === 'new-cycle';
      const ok = await this.ui.confirm(reset ? 'I-reset sa zero?' : 'I-archive?',
        reset ? 'Mase-save ang cycle sa history, pero magiging ₱0 ang balance at laman ng alkansya.' : 'Mase-save ang harvest at maa-archive ang alkansya.',
        reset ? 'Oo, start new cycle' : 'Archive', reset);
      if (!ok) { this.busy.set(false); return; }
      const unlocked = await this.store.repo.harvest(this.id, Number(this.actual()), mode, this.notes(), this.a()!.current_balance);
      this.ui.sound('confirm'); this.ui.toast('Harvest saved!'); this.ui.achieved(unlocked);
      this.nav.navigateBack(['/alkansya', this.id]);
    } catch (e) { this.ui.error(e); this.busy.set(false); }
  }
}
