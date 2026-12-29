import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { IonBackButton, IonButton, IonButtons, IonContent, IonHeader, IonInput, IonItem, IonTextarea, IonTitle, IonToolbar, NavController } from '@ionic/angular';
import { COVER_LABELS, COVERS } from '../core/models';
import { Store } from '../services/store';
import { Ui } from '../services/ui';
import { toCover } from '../services/files';

@Component({
  selector: 'kc-form',
  imports: [FormsModule, IonHeader, IonToolbar, IonTitle, IonButtons, IonBackButton, IonContent, IonItem, IonInput, IonTextarea, IonButton],
  template: `
  <ion-header><ion-toolbar><ion-buttons slot="start"><ion-back-button defaultHref="/tabs/home"></ion-back-button></ion-buttons>
    <ion-title>{{ id ? 'Edit Alkansya' : 'Create Alkansya' }}</ion-title></ion-toolbar></ion-header>
  <ion-content><div class="wrap">
    <ion-item><ion-input label="Pangalan ng alkansya" labelPlacement="stacked" maxlength="60" placeholder="hal. New Phone Fund" [ngModel]="name()" (ngModelChange)="name.set($event)"></ion-input></ion-item>
    <ion-item><ion-textarea label="Description (optional)" labelPlacement="stacked" maxlength="200" [autoGrow]="true" [ngModel]="description()" (ngModelChange)="description.set($event)"></ion-textarea></ion-item>
    <ion-item><ion-input label="Target na ipon (₱)" labelPlacement="stacked" type="number" inputmode="numeric" min="1" placeholder="15000" [ngModel]="target()" (ngModelChange)="target.set($event)"></ion-input></ion-item>
    <h2>Pumili ng cover</h2>
    <div class="covers">
      @for (c of covers; track c) {
        <button type="button" class="cover" [class.on]="cover() === 'illus:' + c" [attr.aria-pressed]="cover() === 'illus:' + c" (click)="cover.set('illus:' + c)">
          <img [src]="'assets/illustrations/alkansya/' + c + '.svg'" alt="">{{ labels[c] }}</button>
      }
      @if (!cover().startsWith('illus:')) { <button type="button" class="cover on"><img class="photo" [src]="cover()" alt="">Sariling photo</button> }
    </div>
    <ion-button fill="outline" expand="block" (click)="picker.click()">Gumamit ng sariling photo (optional)</ion-button>
    <input #picker type="file" accept="image/*" hidden (change)="photo($event)">
    <ion-button expand="block" [disabled]="busy()" (click)="save()">Save</ion-button>
  </div></ion-content>`,
})
export class FormPage {
  private store = inject(Store);
  private ui = inject(Ui);
  private nav = inject(NavController);
  id = inject(ActivatedRoute).snapshot.paramMap.get('id');
  covers = COVERS; labels = COVER_LABELS;
  name = signal(''); description = signal(''); target = signal<number | string>(''); cover = signal('illus:clay'); busy = signal(false);

  async ngOnInit() {
    if (!this.id) return;
    try {
      const a = await this.store.repo.alkansya(this.id);
      this.name.set(a.name); this.description.set(a.description); this.target.set(a.target_amount); this.cover.set(a.cover_image);
    } catch (e) { this.ui.error(e); this.nav.navigateRoot('/tabs/home'); }
  }
  async photo(ev: Event) {
    const input = ev.target as HTMLInputElement; const f = input.files?.[0]; input.value = '';
    if (f) try { this.cover.set(await toCover(f)); } catch { this.ui.toast('Hindi mabasa ang picture na iyan.', 'danger'); }
  }
  async save() {
    if (this.busy()) return;
    this.busy.set(true);
    const data = { name: this.name(), description: this.description(), target_amount: Number(this.target()), cover_image: this.cover() };
    try {
      if (this.id) { await this.store.repo.update(this.id, data); this.ui.toast('Na-update na!'); this.nav.back(); }
      else {
        const id = await this.store.repo.create(data); this.ui.sound('confirm'); this.ui.toast('May bago ka nang alkansya!');
        this.nav.navigateForward(['/alkansya', id], { replaceUrl: true });
      }
    } catch (e) { this.ui.error(e); this.busy.set(false); }
  }
}
