import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: 'tabs', loadComponent: () => import('./pages/tabs').then((m) => m.TabsPage), children: [
    { path: 'home', loadComponent: () => import('./pages/home').then((m) => m.HomePage) },
    { path: 'history', loadComponent: () => import('./pages/history').then((m) => m.HistoryPage) },
    { path: 'settings', loadComponent: () => import('./pages/settings').then((m) => m.SettingsPage) },
    { path: '', redirectTo: 'home', pathMatch: 'full' },
  ] },
  { path: 'new', loadComponent: () => import('./pages/form').then((m) => m.FormPage) },
  { path: 'edit/:id', loadComponent: () => import('./pages/form').then((m) => m.FormPage) },
  { path: 'alkansya/:id', loadComponent: () => import('./pages/detail').then((m) => m.DetailPage) },
  { path: 'alkansya/:id/hulog', data: { type: 'hulog' }, loadComponent: () => import('./pages/move').then((m) => m.MovePage) },
  { path: 'alkansya/:id/bawas', data: { type: 'bawas' }, loadComponent: () => import('./pages/move').then((m) => m.MovePage) },
  { path: 'alkansya/:id/harvest', loadComponent: () => import('./pages/harvest').then((m) => m.HarvestPage) },
  { path: 'transaction/:id', loadComponent: () => import('./pages/transaction').then((m) => m.TransactionPage) },
  { path: '**', redirectTo: 'tabs/home' },
];
