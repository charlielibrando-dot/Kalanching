import { Db, Stmt, Val } from './db/driver';
import { schemaStatements, SCHEMA_VERSION } from './db/schema';
import { percent, sumCounts } from './money';
import { Alkansya, Counts, COVERS, Cycle, DENOMINATIONS, Harvest, Settings, Tx, TxItem, TxType } from './models';

export class AppError extends Error {}

export const MAX_AMOUNT = 100_000_000;
export const MAX_QTY = 10_000;

export const newId = (): string =>
  globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
const now = () => new Date().toISOString();

export interface AlkansyaInput { name: string; description: string; target_amount: number; cover_image: string }
export interface HistoryFilter { alkansyaId?: string; type?: TxType | 'harvest' | ''; from?: string; to?: string; oldestFirst?: boolean }
export type HistoryEntry =
  | ({ kind: 'tx'; date: string; alkansya_name: string } & Tx)
  | ({ kind: 'harvest'; date: string; alkansya_name: string } & Harvest);

export const validCover = (s: unknown): boolean =>
  typeof s === 'string' &&
  (COVERS.some((c) => s === `illus:${c}`) || /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(s));

const isWhole = (n: unknown, min: number, max: number): boolean => Number.isInteger(n) && (n as number) >= min && (n as number) <= max;

export class Repository {
  private queue: Promise<unknown> = Promise.resolve();
  constructor(private db: Db) {}

  /** Writes run one at a time so balance checks can't race each other. */
  private lock<T>(job: () => Promise<T>): Promise<T> {
    const next = this.queue.then(job, job);
    this.queue = next.catch(() => undefined);
    return next;
  }

  async init(): Promise<void> {
    await this.db.batch(schemaStatements());
    // installs made before user_name existed keep their data; only the column is added
    const cols = await this.db.query<{ name: string }>('PRAGMA table_info(settings)');
    if (!cols.some((c) => c.name === 'user_name')) {
      await this.db.batch([{ sql: "ALTER TABLE settings ADD COLUMN user_name TEXT NOT NULL DEFAULT ''" }]);
    }
  }

  // ---------- reads ----------
  alkansyas(): Promise<Alkansya[]> {
    return this.db.query<Alkansya>('SELECT * FROM alkansyas ORDER BY created_at DESC');
  }
  async alkansya(id: string): Promise<Alkansya> {
    const [a] = await this.db.query<Alkansya>('SELECT * FROM alkansyas WHERE id=?', [id]);
    if (!a) throw new AppError('Hindi makita ang alkansya.');
    return a;
  }
  async inventory(id: string): Promise<Counts> {
    const rows = await this.db.query<{ denomination_id: string; quantity: number }>(
      'SELECT denomination_id, quantity FROM alkansya_inventory WHERE alkansya_id=?', [id]);
    return Object.fromEntries(rows.map((r) => [r.denomination_id, r.quantity]));
  }
  async transaction(id: string): Promise<{ tx: Tx; items: TxItem[]; canUndo: boolean }> {
    const [tx] = await this.db.query<Tx>('SELECT * FROM transactions WHERE id=?', [id]);
    if (!tx) throw new AppError('Hindi makita ang transaction.');
    const items = await this.db.query<TxItem>('SELECT * FROM transaction_items WHERE transaction_id=? ORDER BY denomination_value', [id]);
    const [c] = await this.db.query<Cycle>('SELECT * FROM savings_cycles WHERE id=?', [tx.cycle_id]);
    return { tx, items, canUndo: !tx.voided_at && c?.status === 'open' };
  }
  cycles(): Promise<(Cycle & { alkansya_name: string })[]> {
    return this.db.query(`SELECT c.*, a.name AS alkansya_name FROM savings_cycles c JOIN alkansyas a ON a.id=c.alkansya_id
      WHERE c.status<>'open' ORDER BY c.completed_at DESC`);
  }

  async history(f: HistoryFilter = {}): Promise<HistoryEntry[]> {
    // from/to are local calendar dates (YYYY-MM-DD)
    const from = f.from ? new Date(`${f.from}T00:00:00`).toISOString() : null;
    const to = f.to ? new Date(`${f.to}T23:59:59.999`).toISOString() : null;
    const where = (dateCol: string) => {
      const w: string[] = []; const v: Val[] = [];
      if (f.alkansyaId) { w.push('r.alkansya_id=?'); v.push(f.alkansyaId); }
      if (from) { w.push(`r.${dateCol}>=?`); v.push(from); }
      if (to) { w.push(`r.${dateCol}<=?`); v.push(to); }
      return { w, v };
    };
    const out: HistoryEntry[] = [];
    if (f.type !== 'harvest') {
      const { w, v } = where('transaction_date');
      if (f.type) { w.push('r.transaction_type=?'); v.push(f.type); }
      const rows = await this.db.query<any>(`SELECT r.*, a.name AS alkansya_name FROM transactions r JOIN alkansyas a ON a.id=r.alkansya_id
        ${w.length ? 'WHERE ' + w.join(' AND ') : ''}`, v);
      out.push(...rows.map((r) => ({ ...r, kind: 'tx' as const, date: r.transaction_date })));
    }
    if (!f.type || f.type === 'harvest') {
      const { w, v } = where('harvest_date');
      const rows = await this.db.query<any>(`SELECT r.*, a.name AS alkansya_name FROM harvest_records r JOIN alkansyas a ON a.id=r.alkansya_id
        ${w.length ? 'WHERE ' + w.join(' AND ') : ''}`, v);
      out.push(...rows.map((r) => ({ ...r, kind: 'harvest' as const, date: r.harvest_date })));
    }
    const dir = f.oldestFirst ? 1 : -1;
    return out.sort((a, b) => dir * a.date.localeCompare(b.date));
  }

  // ---------- alkansya management ----------
  private check(input: AlkansyaInput): AlkansyaInput {
    const name = input.name.trim();
    if (!name || name.length > 60) throw new AppError('Lagyan ng pangalan (hanggang 60 letters).');
    if (!isWhole(input.target_amount, 1, MAX_AMOUNT)) throw new AppError('Ang target ay dapat buong piso, ₱1 pataas.');
    if (!validCover(input.cover_image)) throw new AppError('Hindi supported ang cover image.');
    return { ...input, name, description: input.description.trim().slice(0, 200) };
  }

  create(input: AlkansyaInput): Promise<string> {
    return this.lock(async () => {
      const a = this.check(input); const id = newId(); const t = now();
      await this.db.batch([
        { sql: `INSERT INTO alkansyas(id,name,description,target_amount,current_balance,cover_image,status,created_at,updated_at) VALUES (?,?,?,?,0,?,'active',?,?)`,
          values: [id, a.name, a.description, a.target_amount, a.cover_image, t, t] },
        { sql: `INSERT INTO savings_cycles(id,alkansya_id,starting_balance,status,started_at) VALUES (?,?,0,'open',?)`, values: [newId(), id, t] },
        ...DENOMINATIONS.map((d) => ({ sql: 'INSERT INTO alkansya_inventory(alkansya_id,denomination_id,quantity) VALUES (?,?,0)', values: [id, d.id] })),
      ]);
      return id;
    });
  }

  update(id: string, input: AlkansyaInput): Promise<void> {
    return this.lock(async () => {
      const a = this.check(input);
      await this.db.batch([
        { sql: 'UPDATE alkansyas SET name=?, description=?, target_amount=?, cover_image=?, updated_at=? WHERE id=?',
          values: [a.name, a.description, a.target_amount, a.cover_image, now(), id] },
        this.refresh(id),
      ]);
    });
  }

  /** Balance is always derived from inventory; status follows the goal unless archived. */
  private refresh(id: string): Stmt {
    const sum = `(SELECT COALESCE(SUM(i.quantity*d.value),0) FROM alkansya_inventory i JOIN denominations d ON d.id=i.denomination_id WHERE i.alkansya_id=alkansyas.id)`;
    return { sql: `UPDATE alkansyas SET current_balance=${sum},
      status=CASE WHEN status='archived' THEN 'archived' WHEN ${sum}>=target_amount THEN 'completed' ELSE 'active' END,
      updated_at=? WHERE id=?`, values: [now(), id] };
  }

  archive(id: string): Promise<void> {
    return this.lock(() => this.db.batch([
      { sql: `UPDATE savings_cycles SET status='archived', completed_at=?, final_recorded_balance=(SELECT current_balance FROM alkansyas WHERE id=?) WHERE alkansya_id=? AND status='open'`, values: [now(), id, id] },
      { sql: `UPDATE alkansyas SET status='archived', updated_at=? WHERE id=?`, values: [now(), id] },
    ]));
  }

  unarchive(id: string): Promise<void> {
    return this.lock(async () => {
      if ((await this.alkansya(id)).status !== 'archived') return;
      await this.db.batch([
        { sql: `UPDATE savings_cycles SET status='open', completed_at=NULL, final_recorded_balance=NULL, actual_cash=NULL, difference=NULL
            WHERE id=(SELECT id FROM savings_cycles WHERE alkansya_id=? AND status='archived' ORDER BY completed_at DESC LIMIT 1)`, values: [id] },
        { sql: `UPDATE alkansyas SET status='active' WHERE id=?`, values: [id] },
        this.refresh(id),
      ]);
    });
  }

  async hasRecords(id: string): Promise<boolean> {
    const [r] = await this.db.query<{ n: number }>(
      'SELECT (SELECT COUNT(*) FROM transactions WHERE alkansya_id=?)+(SELECT COUNT(*) FROM harvest_records WHERE alkansya_id=?) AS n', [id, id]);
    return r.n > 0;
  }

  /** Only alkansyas with no records can be deleted; others are archived so history survives. */
  remove(id: string): Promise<void> {
    return this.lock(async () => {
      if (await this.hasRecords(id)) throw new AppError('May records na ito. I-archive na lang para hindi mawala ang history.');
      await this.db.batch([
        { sql: 'DELETE FROM achievements WHERE alkansya_id=?', values: [id] },
        { sql: 'DELETE FROM alkansyas WHERE id=?', values: [id] },
      ]);
    });
  }

  // ---------- hulog / bawas ----------
  /** txId is created when the form opens, so a double tap can never save twice. */
  record(alkansyaId: string, type: TxType, counts: Counts, note = '', txId = newId()): Promise<string[]> {
    return this.lock(async () => {
      const lines = Object.entries(counts).filter(([, q]) => q !== 0);
      for (const [d, q] of lines) {
        if (!DENOMINATIONS.some((x) => x.id === d) || !isWhole(q, 1, MAX_QTY)) throw new AppError('Hindi valid ang bilang.');
      }
      const total = sumCounts(counts);
      if (!lines.length || total <= 0) throw new AppError('Pumili muna ng barya o bill.');
      const a = await this.alkansya(alkansyaId);
      if (a.status === 'archived') throw new AppError('Naka-archive ang alkansyang ito.');
      const [dupe] = await this.db.query('SELECT id FROM transactions WHERE id=?', [txId]);
      if (dupe) return [];
      const inv = await this.inventory(alkansyaId);
      if (type === 'bawas' && lines.some(([d, q]) => q > (inv[d] ?? 0))) throw new AppError('Kulang ang laman para sa babawasin mo.');
      if (type === 'hulog' && a.current_balance + total > MAX_AMOUNT) throw new AppError('Sobrang laki na ng halaga.');
      const sign = type === 'hulog' ? '+' : '-';
      await this.db.batch([
        { sql: `INSERT INTO transactions(id,alkansya_id,cycle_id,transaction_type,total_amount,note,transaction_date)
            VALUES (?,?,(SELECT id FROM savings_cycles WHERE alkansya_id=? AND status='open'),?,?,?,?)`,
          values: [txId, alkansyaId, alkansyaId, type, total, note.trim().slice(0, 200), now()] },
        ...lines.flatMap(([d, q]) => [
          { sql: 'INSERT INTO transaction_items(transaction_id,denomination_id,quantity,denomination_value) VALUES (?,?,?,(SELECT value FROM denominations WHERE id=?))', values: [txId, d, q, d] },
          { sql: `UPDATE alkansya_inventory SET quantity=quantity${sign}? WHERE alkansya_id=? AND denomination_id=?`, values: [q, alkansyaId, d] },
        ]),
        this.refresh(alkansyaId),
      ]);
      return type === 'hulog' ? this.unlock(alkansyaId) : [];
    });
  }

  /** Undo / delete: reverses the exact original items. The row stays, marked as binawi. */
  undo(txId: string): Promise<void> {
    return this.lock(async () => {
      const { tx, items, canUndo } = await this.transaction(txId);
      if (!canUndo) throw new AppError('Hindi na ito puwedeng i-undo (binawi na, o sarado na ang cycle).');
      const inv = await this.inventory(tx.alkansya_id);
      if (tx.transaction_type === 'hulog' && items.some((i) => i.quantity > (inv[i.denomination_id] ?? 0)))
        throw new AppError('Nabawas na ang ilan sa perang ito. I-undo muna ang mas bagong Bawas.');
      const sign = tx.transaction_type === 'hulog' ? '-' : '+';
      await this.db.batch([
        { sql: 'UPDATE transactions SET voided_at=? WHERE id=? AND voided_at IS NULL', values: [now(), txId] },
        ...items.map((i) => ({ sql: `UPDATE alkansya_inventory SET quantity=quantity${sign}? WHERE alkansya_id=? AND denomination_id=?`, values: [i.quantity, tx.alkansya_id, i.denomination_id] })),
        this.refresh(tx.alkansya_id),
      ]);
    });
  }

  // ---------- harvest ----------
  harvest(alkansyaId: string, actual: number, mode: 'archive' | 'new-cycle', notes = '', expectedBalance?: number): Promise<string[]> {
    return this.lock(async () => {
      if (!isWhole(actual, 0, MAX_AMOUNT)) throw new AppError('Ilagay ang nabilang na cash (buong piso).');
      const a = await this.alkansya(alkansyaId);
      if (a.status === 'archived') throw new AppError('Naka-archive na ito.');
      if (expectedBalance !== undefined && expectedBalance !== a.current_balance) throw new AppError('Nagbago ang balance. Buksan ulit ang screen.');
      const t = now(); const diff = actual - a.current_balance;
      const open = `(SELECT id FROM savings_cycles WHERE alkansya_id=? AND status='open')`;
      const stmts: Stmt[] = [
        { sql: `INSERT INTO harvest_records(id,alkansya_id,cycle_id,recorded_balance,actual_cash,difference,notes,harvest_date) VALUES (?,?,${open},?,?,?,?,?)`,
          values: [newId(), alkansyaId, alkansyaId, a.current_balance, actual, diff, notes.trim().slice(0, 200), t] },
        { sql: `UPDATE savings_cycles SET status=?, final_recorded_balance=?, actual_cash=?, difference=?, completed_at=? WHERE alkansya_id=? AND status='open'`,
          values: [mode === 'archive' ? 'archived' : 'completed', a.current_balance, actual, diff, t, alkansyaId] },
      ];
      if (mode === 'archive') {
        stmts.push({ sql: `UPDATE alkansyas SET status='archived', updated_at=? WHERE id=?`, values: [t, alkansyaId] });
      } else {
        stmts.push(
          { sql: 'UPDATE alkansya_inventory SET quantity=0 WHERE alkansya_id=?', values: [alkansyaId] },
          { sql: `INSERT INTO savings_cycles(id,alkansya_id,starting_balance,status,started_at) VALUES (?,?,0,'open',?)`, values: [newId(), alkansyaId, t] },
          this.refresh(alkansyaId));
      }
      await this.db.batch(stmts);
      return this.unlockCodes([['first-harvest', '']]);
    });
  }

  // ---------- achievements ----------
  private async unlockCodes(wanted: [string, string][]): Promise<string[]> {
    const fresh: [string, string][] = [];
    for (const [code, a] of wanted) {
      const [has] = await this.db.query('SELECT 1 AS x FROM achievements WHERE code=? AND alkansya_id=?', [code, a]);
      if (!has) fresh.push([code, a]);
    }
    if (fresh.length) await this.db.batch(fresh.map(([c, a]) => ({ sql: 'INSERT OR IGNORE INTO achievements(code,alkansya_id,unlocked_at) VALUES (?,?,?)', values: [c, a, now()] })));
    return fresh.map(([c]) => c);
  }
  private async unlock(id: string): Promise<string[]> {
    const a = await this.alkansya(id);
    const [{ total }] = await this.db.query<{ total: number }>('SELECT COALESCE(SUM(current_balance),0) AS total FROM alkansyas');
    const p = percent(a.current_balance, a.target_amount);
    const wanted: [string, string][] = [['first-hulog', '']];
    if (total >= 100) wanted.push(['save-100', '']);
    if (total >= 1000) wanted.push(['save-1000', '']);
    for (const [min, code] of [[25, 'p25'], [50, 'p50'], [75, 'p75'], [100, 'goal']] as const) if (p >= min) wanted.push([code, id]);
    return this.unlockCodes(wanted);
  }
  async achievements(alkansyaId: string): Promise<string[]> {
    const rows = await this.db.query<{ code: string }>(`SELECT code FROM achievements WHERE alkansya_id IN ('', ?) ORDER BY unlocked_at`, [alkansyaId]);
    return rows.map((r) => r.code);
  }

  // ---------- settings ----------
  async settings(): Promise<Settings> {
    const [s] = await this.db.query<Settings & { id?: number }>('SELECT theme,hide_balance,reminders_enabled,reminder_frequency,reminder_time,reminder_weekday,sounds_enabled,user_name FROM settings WHERE id=1');
    return s;
  }
  saveSettings(patch: Partial<Settings>): Promise<void> {
    return this.lock(() => {
      if (patch.user_name !== undefined) patch = { ...patch, user_name: patch.user_name.trim().slice(0, 30) };
      const keys = (Object.keys(patch) as (keyof Settings)[]).filter((k) => SETTING_KEYS.includes(k));
      return this.db.batch([{ sql: `UPDATE settings SET ${keys.map((k) => `${k}=?`).join(',')} WHERE id=1`, values: keys.map((k) => patch[k] as Val) }]);
    });
  }

  // ---------- backup / restore ----------
  async exportBackup(): Promise<string> {
    const data: Record<string, unknown[]> = {};
    for (const [table, cols] of Object.entries(TABLES)) data[table] = await this.db.query(`SELECT ${cols.join(',')} FROM ${table}`);
    return JSON.stringify({ app: 'kalanching', version: SCHEMA_VERSION, exportedAt: now(), data }, null, 2);
  }

  /** Throws AppError if the file is not a sound Kalanching backup. Writes nothing. */
  parseBackup(text: string): Record<string, any[]> {
    const bad = (why: string) => new AppError(`Hindi valid ang backup: ${why}`);
    if (text.length > 30_000_000) throw bad('masyadong malaki ang file.');
    let j: any;
    try { j = JSON.parse(text); } catch { throw bad('hindi ito JSON.'); }
    if (j?.app !== 'kalanching' || j.version !== SCHEMA_VERSION) throw bad('hindi ito Kalanching backup.');
    const d = j.data;
    // backups made before names were added
    if (d?.settings?.[0] && d.settings[0].user_name === undefined) d.settings[0].user_name = '';
    for (const [table, cols] of Object.entries(TABLES)) {
      if (!Array.isArray(d?.[table])) throw bad(`kulang ang ${table}.`);
      for (const row of d[table]) {
        for (const c of cols) {
          const v = row?.[c];
          if (v === undefined || !(v === null || typeof v === 'string' || Number.isSafeInteger(v))) throw bad(`maling value sa ${table}.${c}.`);
          if (NUMERIC.includes(c) && v !== null && !Number.isSafeInteger(v)) throw bad(`dapat numero ang ${table}.${c}.`);
        }
      }
    }
    if (d.settings.length !== 1 || typeof d.settings[0].user_name !== 'string' || d.settings[0].user_name.length > 30) throw bad('maling settings.');
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(d.settings[0].reminder_time) || !isWhole(d.settings[0].reminder_weekday, 1, 7)) throw bad('maling reminder.');
    const value = Object.fromEntries(DENOMINATIONS.map((x) => [x.id, x.value]));
    for (const a of d.alkansyas) {
      if (!validCover(a.cover_image)) throw bad('hindi ligtas ang cover image.');
      const counts: Counts = {};
      for (const i of d.alkansya_inventory) if (i.alkansya_id === a.id) counts[i.denomination_id] = i.quantity;
      if (Object.keys(counts).length !== DENOMINATIONS.length || sumCounts(counts) !== a.current_balance) throw bad('hindi tugma ang balance sa laman.');
      if (a.status !== 'archived' && d.savings_cycles.filter((c: Cycle) => c.alkansya_id === a.id && c.status === 'open').length !== 1) throw bad('maling savings cycle.');
    }
    for (const t of d.transactions) {
      const items = d.transaction_items.filter((i: TxItem) => i.transaction_id === t.id);
      if (items.some((i: TxItem) => value[i.denomination_id] !== i.denomination_value) ||
          items.reduce((s: number, i: TxItem) => s + i.quantity * i.denomination_value, 0) !== t.total_amount) throw bad('hindi tugma ang transaction total.');
    }
    return d;
  }

  restore(text: string): Promise<void> {
    return this.lock(async () => {
      const d = this.parseBackup(text);
      const stmts: Stmt[] = Object.keys(TABLES).reverse().map((t) => ({ sql: `DELETE FROM ${t}` }));
      for (const [table, cols] of Object.entries(TABLES)) {
        for (const row of d[table]) stmts.push({ sql: `INSERT INTO ${table}(${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`, values: cols.map((c) => row[c]) });
      }
      try { await this.db.batch(stmts); } catch { throw new AppError('Sira ang backup file. Walang binago sa records mo.'); }
    });
  }
}

const SETTING_KEYS = ['user_name', 'theme', 'hide_balance', 'reminders_enabled', 'reminder_frequency', 'reminder_time', 'reminder_weekday', 'sounds_enabled'];
const NUMERIC = ['target_amount', 'current_balance', 'quantity', 'total_amount', 'denomination_value', 'recorded_balance', 'actual_cash', 'difference', 'starting_balance', 'final_recorded_balance', 'hide_balance', 'reminders_enabled', 'reminder_weekday', 'sounds_enabled'];

/** Parent tables first (insert order); delete order is the reverse. Also a column whitelist for restore. */
const TABLES: Record<string, string[]> = {
  alkansyas: ['id', 'name', 'description', 'target_amount', 'current_balance', 'cover_image', 'status', 'created_at', 'updated_at'],
  savings_cycles: ['id', 'alkansya_id', 'starting_balance', 'final_recorded_balance', 'actual_cash', 'difference', 'status', 'started_at', 'completed_at'],
  alkansya_inventory: ['alkansya_id', 'denomination_id', 'quantity'],
  transactions: ['id', 'alkansya_id', 'cycle_id', 'transaction_type', 'total_amount', 'note', 'transaction_date', 'voided_at'],
  transaction_items: ['transaction_id', 'denomination_id', 'quantity', 'denomination_value'],
  harvest_records: ['id', 'alkansya_id', 'cycle_id', 'recorded_balance', 'actual_cash', 'difference', 'notes', 'harvest_date'],
  achievements: ['code', 'alkansya_id', 'unlocked_at'],
  settings: ['id', 'theme', 'hide_balance', 'reminders_enabled', 'reminder_frequency', 'reminder_time', 'reminder_weekday', 'sounds_enabled', 'user_name'],
};
