import { Db } from './db/driver';
import { AppError } from './repository';

/** Local-only account for one person per phone. It is a screen lock, not encryption. */
interface Row { salt: string; pin_hash: string; question: string; answer_hash: string; fails: number; locked_until: number }

export const QUESTIONS = ['Ano ang pangalan ng una mong alaga?', 'Ano ang paborito mong ulam?', 'Saan ka nag-elementary?', 'Ano ang palayaw mo noong bata?'];
const MAX_FAILS = 5;
const WAIT_MS = 30_000;

const hex = (b: ArrayBuffer | Uint8Array) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('');
async function hash(secret: string, salt: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 100_000 }, key, 256));
}
const clean = (answer: string) => answer.trim().toLowerCase().replace(/\s+/g, ' ');
function checkPin(pin: string) { if (!/^\d{4,6}$/.test(pin)) throw new AppError('Ang PIN ay 4 hanggang 6 na numero.'); }

export class Auth {
  constructor(private db: Db, private clock: () => number = Date.now) {}

  private async row(): Promise<Row | undefined> {
    return (await this.db.query<Row>('SELECT * FROM account WHERE id=1'))[0];
  }
  async exists() { return !!(await this.row()); }
  async question() { return (await this.row())?.question ?? ''; }

  async register(name: string, pin: string, question: string, answer: string): Promise<void> {
    if (!name.trim()) throw new AppError('Ilagay ang pangalan mo.');
    checkPin(pin);
    if (!QUESTIONS.includes(question) || clean(answer).length < 2) throw new AppError('Sagutin ang security question.');
    if (await this.exists()) throw new AppError('May account na sa phone na ito.');
    const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
    await this.db.batch([
      { sql: 'INSERT INTO account(id,salt,pin_hash,question,answer_hash) VALUES (1,?,?,?,?)', values: [salt, await hash(pin, salt), question, await hash(clean(answer), salt)] },
      { sql: 'UPDATE settings SET user_name=? WHERE id=1', values: [name.trim().slice(0, 30)] },
    ]);
  }

  /** Counts wrong tries (saved, so restarting the app does not reset them). */
  private async attempt(secret: string, column: 'pin_hash' | 'answer_hash'): Promise<Row> {
    const r = await this.row();
    if (!r) throw new AppError('Wala pang account.');
    const wait = Math.ceil((r.locked_until - this.clock()) / 1000);
    if (wait > 0) throw new AppError(`Sobrang daming mali. Subukan ulit after ${wait} seconds.`);
    if ((await hash(secret, r.salt)) === r[column]) {
      await this.db.batch([{ sql: 'UPDATE account SET fails=0, locked_until=0 WHERE id=1' }]);
      return r;
    }
    const fails = r.fails + 1;
    await this.db.batch([{ sql: 'UPDATE account SET fails=?, locked_until=? WHERE id=1', values: [fails % MAX_FAILS, fails >= MAX_FAILS ? this.clock() + WAIT_MS : 0] }]);
    throw new AppError(column === 'pin_hash' ? 'Maling PIN.' : 'Maling sagot.');
  }
  async login(pin: string): Promise<void> { await this.attempt(pin, 'pin_hash'); }

  private async setPin(r: Row, pin: string) {
    await this.db.batch([{ sql: 'UPDATE account SET pin_hash=? WHERE id=1', values: [await hash(pin, r.salt)] }]);
  }
  async changePin(oldPin: string, pin: string) { checkPin(pin); await this.setPin(await this.attempt(oldPin, 'pin_hash'), pin); }
  async resetPin(answer: string, pin: string) { checkPin(pin); await this.setPin(await this.attempt(clean(answer), 'answer_hash'), pin); }
}
