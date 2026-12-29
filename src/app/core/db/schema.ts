import { DENOMINATIONS } from '../models';
import { Stmt } from './driver';

export const SCHEMA_VERSION = 1;

const DDL = [
  `CREATE TABLE IF NOT EXISTS denominations (id TEXT PRIMARY KEY, name TEXT NOT NULL, value INTEGER NOT NULL CHECK(value>0), type TEXT NOT NULL CHECK(type IN ('coin','bill')))`,
  `CREATE TABLE IF NOT EXISTS alkansyas (id TEXT PRIMARY KEY, name TEXT NOT NULL CHECK(length(trim(name))>0), description TEXT NOT NULL DEFAULT '',
    target_amount INTEGER NOT NULL CHECK(target_amount>0), current_balance INTEGER NOT NULL DEFAULT 0 CHECK(current_balance>=0),
    cover_image TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('active','completed','archived')), created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS savings_cycles (id TEXT PRIMARY KEY, alkansya_id TEXT NOT NULL REFERENCES alkansyas(id) ON DELETE CASCADE,
    starting_balance INTEGER NOT NULL DEFAULT 0, final_recorded_balance INTEGER, actual_cash INTEGER, difference INTEGER,
    status TEXT NOT NULL CHECK(status IN ('open','completed','archived')), started_at TEXT NOT NULL, completed_at TEXT)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS one_open_cycle ON savings_cycles(alkansya_id) WHERE status='open'`,
  `CREATE TABLE IF NOT EXISTS alkansya_inventory (id INTEGER PRIMARY KEY, alkansya_id TEXT NOT NULL REFERENCES alkansyas(id) ON DELETE CASCADE,
    denomination_id TEXT NOT NULL REFERENCES denominations(id), quantity INTEGER NOT NULL DEFAULT 0 CHECK(quantity>=0), UNIQUE(alkansya_id, denomination_id))`,
  `CREATE TABLE IF NOT EXISTS transactions (id TEXT PRIMARY KEY, alkansya_id TEXT NOT NULL REFERENCES alkansyas(id) ON DELETE RESTRICT,
    cycle_id TEXT NOT NULL REFERENCES savings_cycles(id), transaction_type TEXT NOT NULL CHECK(transaction_type IN ('hulog','bawas')),
    total_amount INTEGER NOT NULL CHECK(total_amount>0), note TEXT NOT NULL DEFAULT '', transaction_date TEXT NOT NULL, voided_at TEXT)`,
  `CREATE TABLE IF NOT EXISTS transaction_items (id INTEGER PRIMARY KEY, transaction_id TEXT NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
    denomination_id TEXT NOT NULL REFERENCES denominations(id), quantity INTEGER NOT NULL CHECK(quantity>0), denomination_value INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS harvest_records (id TEXT PRIMARY KEY, alkansya_id TEXT NOT NULL REFERENCES alkansyas(id) ON DELETE RESTRICT,
    cycle_id TEXT NOT NULL REFERENCES savings_cycles(id), recorded_balance INTEGER NOT NULL, actual_cash INTEGER NOT NULL CHECK(actual_cash>=0),
    difference INTEGER NOT NULL CHECK(difference = actual_cash - recorded_balance), notes TEXT NOT NULL DEFAULT '', harvest_date TEXT NOT NULL)`,
  // never included in backups, so a backup file carries no PIN
  `CREATE TABLE IF NOT EXISTS account (id INTEGER PRIMARY KEY CHECK(id=1), salt TEXT NOT NULL, pin_hash TEXT NOT NULL, question TEXT NOT NULL,
    answer_hash TEXT NOT NULL, fails INTEGER NOT NULL DEFAULT 0, locked_until INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS achievements (code TEXT NOT NULL, alkansya_id TEXT NOT NULL DEFAULT '', unlocked_at TEXT NOT NULL, PRIMARY KEY(code, alkansya_id))`,
  `CREATE TABLE IF NOT EXISTS settings (id INTEGER PRIMARY KEY CHECK(id=1), theme TEXT NOT NULL DEFAULT 'system' CHECK(theme IN ('system','light','dark')),
    hide_balance INTEGER NOT NULL DEFAULT 0, reminders_enabled INTEGER NOT NULL DEFAULT 0,
    reminder_frequency TEXT NOT NULL DEFAULT 'daily' CHECK(reminder_frequency IN ('daily','weekly')),
    reminder_time TEXT NOT NULL DEFAULT '19:00', reminder_weekday INTEGER NOT NULL DEFAULT 1, sounds_enabled INTEGER NOT NULL DEFAULT 1, user_name TEXT NOT NULL DEFAULT '')`,
];

export const schemaStatements = (): Stmt[] => [
  ...DDL.map((sql) => ({ sql })),
  ...DENOMINATIONS.map((d) => ({ sql: 'INSERT OR IGNORE INTO denominations(id,name,value,type) VALUES (?,?,?,?)', values: [d.id, d.name, d.value, d.type] })),
  { sql: 'INSERT OR IGNORE INTO settings(id) VALUES (1)' },
];
