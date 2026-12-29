import { inject, Injectable, signal } from '@angular/core';
import { AlertController, ToastController } from '@ionic/angular';
import { AppError } from '../core/repository';
import { Store } from './store';

@Injectable({ providedIn: 'root' })
export class Ui {
  private alerts = inject(AlertController);
  private toasts = inject(ToastController);
  private store = inject(Store);
  readonly coin = signal(0);
  readonly celebrate = signal<string[]>([]);

  sound(name: 'coin' | 'confirm' | 'achievement') {
    if (this.store.settings().sounds_enabled) {
      const a = new Audio(`assets/sounds/${name}.wav`); a.volume = 0.6; a.play().catch(() => undefined);
    }
  }
  dropCoin() { this.coin.update((n) => n + 1); }
  achieved(codes: string[]) { if (codes.length) { this.celebrate.set(codes); this.sound('achievement'); } }

  async toast(message: string, color: 'success' | 'danger' | 'warning' = 'success') {
    const icon = color === 'success' ? 'checkmark-circle' : color === 'danger' ? 'alert-circle' : 'warning';
    const t = await this.toasts.create({ message, color, icon, duration: 2600, position: 'top' });
    await t.present();
  }
  error(e: unknown) {
    return this.toast(e instanceof AppError ? e.message : 'May nagkaproblema. Walang binago, subukan ulit.', 'danger');
  }
  async confirm(header: string, message: string, ok: string, destructive = false): Promise<boolean> {
    const a = await this.alerts.create({ header, message, buttons: [
      { text: 'Huwag muna', role: 'cancel' }, { text: ok, role: destructive ? 'destructive' : 'confirm' }] });
    await a.present();
    const { role } = await a.onDidDismiss();
    return role === 'confirm' || role === 'destructive';
  }
}
