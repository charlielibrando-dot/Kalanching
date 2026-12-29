import { computed, Injectable, signal } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { Auth } from '../core/auth';
import { Db } from '../core/db/driver';
import { Repository } from '../core/repository';
import { Settings } from '../core/models';

/** Holds the repository and the reactive settings. */
@Injectable({ providedIn: 'root' })
export class Store {
  repo!: Repository;
  auth!: Auth;
  readonly hasAccount = signal(false);
  readonly locked = signal(true);
  /** stays true after the first unlock, so re-locking keeps the current screen underneath */
  readonly opened = signal(false);
  readonly ready = signal(false);
  readonly failed = signal('');
  readonly settings = signal<Settings>({ theme: 'system', hide_balance: 0, reminders_enabled: 0, reminder_frequency: 'daily', reminder_time: '19:00', reminder_weekday: 1, sounds_enabled: 1, user_name: '' });
  readonly hidden = computed(() => !!this.settings().hide_balance);
  private media = window.matchMedia('(prefers-color-scheme: dark)');

  async init(): Promise<void> {
    try {
      const db: Db = Capacitor.isNativePlatform()
        ? await (await import('../core/db/capacitor-driver')).CapacitorDb.open()
        : await openWebDb();
      this.repo = new Repository(db);
      await this.repo.init();
      await this.reload();
      this.auth = new Auth(db);
      this.hasAccount.set(await this.auth.exists());
      this.watchBackground();
      this.media.addEventListener('change', () => this.applyTheme());
      this.ready.set(true);
    } catch (e) {
      this.failed.set(e instanceof Error ? e.message : String(e));
    }
  }
  async unlock() {
    await this.reload(); this.hasAccount.set(true); this.locked.set(false); this.opened.set(true);
  }
  lock() {
    (document.activeElement as HTMLElement | null)?.blur();
    this.locked.set(true);
    // close any open dialog so it cannot be used while locked
    document.querySelectorAll<HTMLElement & { dismiss(): Promise<unknown> }>('ion-alert, ion-action-sheet, ion-popover').forEach((o) => o.dismiss());
  }
  /** Lock again after 30s away; shorter trips (photo picker, share sheet) stay open. */
  private watchBackground() {
    let left = 0;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) left = Date.now();
      else if (left && Date.now() - left > 30_000 && !this.locked()) this.lock();
    });
  }
  async reload() { this.settings.set(await this.repo.settings()); this.applyTheme(); }
  async save(patch: Partial<Settings>) { await this.repo.saveSettings(patch); await this.reload(); }
  toggleHidden() { return this.save({ hide_balance: this.hidden() ? 0 : 1 }); }
  private applyTheme() {
    const t = this.settings().theme;
    document.documentElement.classList.toggle('ion-palette-dark', t === 'dark' || (t === 'system' && this.media.matches));
  }
}

/** Browser build: SQLite via sql.js, file persisted in IndexedDB. */
async function openWebDb(): Promise<Db> {
  const [{ default: initSqlJs }, { SqlJsDb }] = await Promise.all([import('sql.js'), import('../core/db/sqljs-driver')]);
  const SQL = await initSqlJs({ locateFile: (f: string) => `assets/wasm/${f}` });
  const idb = await new Promise<IDBDatabase>((ok, fail) => {
    const r = indexedDB.open('kalanching', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('files');
    r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error);
  });
  const bytes = await new Promise<Uint8Array | undefined>((ok, fail) => {
    const r = idb.transaction('files').objectStore('files').get('db');
    r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error);
  });
  return new SqlJsDb(new SQL.Database(bytes), (data) => new Promise((ok, fail) => {
    const t = idb.transaction('files', 'readwrite'); t.objectStore('files').put(data, 'db');
    t.oncomplete = () => ok(); t.onerror = () => fail(t.error);
  }));
}
