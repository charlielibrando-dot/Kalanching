import { Component } from '@angular/core';
import { IonIcon, IonLabel, IonTabBar, IonTabButton, IonTabs } from '@ionic/angular';

@Component({
  selector: 'kc-tabs',
  imports: [IonTabs, IonTabBar, IonTabButton, IonIcon, IonLabel],
  template: `<ion-tabs><ion-tab-bar slot="bottom">
    <ion-tab-button tab="home" href="/tabs/home"><ion-icon name="home"></ion-icon><ion-label>Home</ion-label></ion-tab-button>
    <ion-tab-button tab="history" href="/tabs/history"><ion-icon name="time"></ion-icon><ion-label>History</ion-label></ion-tab-button>
    <ion-tab-button tab="settings" href="/tabs/settings"><ion-icon name="settings"></ion-icon><ion-label>Settings</ion-label></ion-tab-button>
  </ion-tab-bar></ion-tabs>`,
})
export class TabsPage {}
