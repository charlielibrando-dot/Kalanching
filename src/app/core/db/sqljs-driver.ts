import { Db, Stmt, Val } from './driver';

/** Real SQLite compiled to JS/WASM. Used for browser development and automated tests. */
export class SqlJsDb implements Db {
  constructor(private db: any, private persist?: (bytes: Uint8Array) => Promise<void>) {
    db.run('PRAGMA foreign_keys = ON');
  }
  async query<T>(sql: string, values: Val[] = []): Promise<T[]> {
    const st = this.db.prepare(sql);
    try {
      st.bind(values);
      const rows: T[] = [];
      while (st.step()) rows.push(st.getAsObject() as T);
      return rows;
    } finally { st.free(); }
  }
  async batch(statements: Stmt[]): Promise<void> {
    this.db.run('BEGIN');
    try {
      for (const s of statements) this.db.run(s.sql, s.values ?? []);
      this.db.run('COMMIT');
    } catch (e) {
      this.db.run('ROLLBACK');
      throw e;
    }
    if (this.persist) {
      const bytes = this.db.export();
      this.db.run('PRAGMA foreign_keys = ON'); // export() reopens the file and resets pragmas
      await this.persist(bytes);
    }
  }
}
