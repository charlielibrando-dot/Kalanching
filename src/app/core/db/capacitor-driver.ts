import { CapacitorSQLite, SQLiteConnection, SQLiteDBConnection } from '@capacitor-community/sqlite';
import { Db, Stmt, Val } from './driver';

const NAME = 'kalanching';

/** Native SQLite on Android / iOS. */
export class CapacitorDb implements Db {
  private constructor(private conn: SQLiteDBConnection) {}

  static async open(): Promise<CapacitorDb> {
    const sqlite = new SQLiteConnection(CapacitorSQLite);
    await sqlite.checkConnectionsConsistency();
    const exists = (await sqlite.isConnection(NAME, false)).result;
    const conn = exists
      ? await sqlite.retrieveConnection(NAME, false)
      : await sqlite.createConnection(NAME, false, 'no-encryption', 1, false);
    await conn.open();
    await conn.execute('PRAGMA foreign_keys = ON;', false);
    const check = await conn.query('PRAGMA quick_check');
    if (Object.values(check.values?.[0] ?? {})[0] !== 'ok') throw new Error('Database integrity check failed');
    return new CapacitorDb(conn);
  }
  async query<T>(sql: string, values: Val[] = []): Promise<T[]> {
    return ((await this.conn.query(sql, values)).values ?? []) as T[];
  }
  async batch(statements: Stmt[]): Promise<void> {
    await this.conn.executeSet(statements.map((s) => ({ statement: s.sql, values: s.values ?? [] })), true);
  }
}
