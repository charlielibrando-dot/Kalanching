import { Component, computed, input, Pipe, PipeTransform } from '@angular/core';
import { IonProgressBar } from '@ionic/angular';
import { MASK, peso } from '../core/money';
import { Denomination } from '../core/models';

@Pipe({ name: 'money' })
export class MoneyPipe implements PipeTransform {
  transform(n: number, hidden = false): string { return hidden ? MASK : peso(n); }
}

export const coverSrc = (cover: string): string => (cover.startsWith('illus:') ? `assets/illustrations/alkansya/${cover.slice(6)}.svg` : cover);
export const currencySrc = (d: Denomination): string => `assets/currency/${d.type}s/${d.type}-${d.value}.svg`;

@Component({
  selector: 'kc-progress',
  imports: [IonProgressBar],
  template: `<div class="row" style="gap:10px"><ion-progress-bar class="grow" [value]="bar()" [attr.aria-label]="'Progress ' + value() + '%'"></ion-progress-bar><b>{{ value() }}%</b></div>`,
  styles: `ion-progress-bar { height: 14px; border-radius: 99px; --background: var(--kc-line); --progress-background: #8BCB88; }`,
})
export class Progress {
  value = input.required<number>();
  bar = computed(() => Math.min(1, this.value() / 100));
}

@Component({
  selector: 'kc-empty',
  template: `<img [src]="'assets/illustrations/empty-states/' + art() + '.svg'" alt=""><h3>{{ title() }}</h3><p class="muted">{{ text() }}</p><ng-content />`,
  styles: `:host { display: block; text-align: center; padding: 24px 12px; } img { width: 170px; max-width: 60%; } h3 { margin: 8px 0 4px; }`,
})
export class Empty { art = input.required<string>(); title = input.required<string>(); text = input(''); }
