import { DatePipe } from '@angular/common';
import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonIcon } from '@ionic/angular';
import { verdict } from '../core/money';
import { HistoryEntry } from '../core/repository';
import { Store } from '../services/store';
import { MoneyPipe } from './ui';

/** One row of history: a Hulog, a Bawas, or a harvest. */
@Component({
  selector: 'kc-entry',
  imports: [DatePipe, RouterLink, IonIcon, MoneyPipe],
  template: `
  @if (entry(); as e) {
    @if (e.kind === 'tx') {
      <a class="card row" [routerLink]="['/transaction', e.id]" [style.opacity]="e.voided_at ? .55 : 1">
        <ion-icon size="large" [name]="e.transaction_type === 'hulog' ? 'arrow-down-circle' : 'arrow-up-circle'" [color]="e.transaction_type === 'hulog' ? 'primary' : 'danger'"></ion-icon>
        <div class="grow"><b>{{ e.transaction_type === 'hulog' ? 'Hulog' : 'Bawas' }}{{ e.voided_at ? ' (binawi)' : '' }}</b>
          <div class="muted">{{ e.alkansya_name }} · {{ e.date | date: 'MMM d, y, h:mm a' }}</div></div>
        <b [style.text-decoration]="e.voided_at ? 'line-through' : 'none'">{{ e.transaction_type === 'hulog' ? '+' : '−' }}{{ e.total_amount | money: store.hidden() }}</b>
      </a>
    } @else {
      <div class="card row"><ion-icon size="large" name="gift" color="secondary"></ion-icon>
        <div class="grow"><b>Harvest{{ store.hidden() ? '' : ': ' + label(e.difference) }}</b>
          <div class="muted">{{ e.alkansya_name }} · {{ e.date | date: 'MMM d, y' }}</div>
          <div class="muted">Recorded {{ e.recorded_balance | money: store.hidden() }} · Difference {{ e.difference | money: store.hidden() }}</div>
          @if (e.notes) { <div>{{ e.notes }}</div> }</div>
        <b>{{ e.actual_cash | money: store.hidden() }}</b></div>
    }
  }`,
  styles: `.card { margin-bottom: 8px; padding: 12px 14px; }`,
})
export class EntryRow {
  store = inject(Store);
  entry = input.required<HistoryEntry>();
  label = verdict;
}
