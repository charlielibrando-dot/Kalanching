import { test } from 'node:test';
import assert from 'node:assert/strict';
import initSqlJs from 'sql.js';
import { SqlJsDb } from '../src/app/core/db/sqljs-driver';
import { Repository } from '../src/app/core/repository';
import { Auth, QUESTIONS } from '../src/app/core/auth';
import { percent, verdict } from '../src/app/core/money';

async function setup(persist = false) {
  const SQL = await initSqlJs();
  let saved: Uint8Array | undefined;
  const repo = new Repository(new SqlJsDb(new SQL.Database(), persist ? async (b) => { saved = b; } : undefined));
  await repo.init();
  const id = await repo.create({ name: 'Phone Fund', description: '', target_amount: 1000, cover_image: 'illus:clay' });
  const balance = async () => (await repo.alkansya(id)).current_balance;
  const reopen = async () => { const r = new Repository(new SqlJsDb(new SQL.Database(saved))); await r.init(); return r; };
  return { repo, id, balance, reopen };
}
const txs = async (repo: Repository) => (await repo.history()).filter((e) => e.kind === 'tx');

test('hulog: single and mixed denominations; ₱20 coin and bill stay separate', async () => {
  const { repo, id, balance } = await setup();
  await repo.record(id, 'hulog', { c1: 1 });
  await repo.record(id, 'hulog', { c20: 1 });
  await repo.record(id, 'hulog', { b20: 1 });
  assert.equal(await balance(), 41);
  await repo.record(id, 'hulog', { c20: 3, b50: 2, b100: 1 });
  assert.equal(await balance(), 301);
  const inv = await repo.inventory(id);
  assert.equal(inv['c20'], 4); assert.equal(inv['b20'], 1);
});

test('bawas: valid, over-limit, wrong denomination, invalid quantities', async () => {
  const { repo, id, balance } = await setup();
  await repo.record(id, 'hulog', { c20: 2, b100: 1 });
  await repo.record(id, 'bawas', { c20: 1 });
  assert.equal(await balance(), 120);
  await assert.rejects(repo.record(id, 'bawas', { c20: 2 }));
  await assert.rejects(repo.record(id, 'bawas', { b20: 1 }));
  for (const q of [-1, 1.5, NaN]) await assert.rejects(repo.record(id, 'hulog', { c1: q }));
  await assert.rejects(repo.record(id, 'hulog', {}));
  assert.equal(await balance(), 120);
  assert.equal((await txs(repo)).length, 2);
});

test('same submission id is saved once, even when fired together', async () => {
  const { repo, id, balance } = await setup();
  await Promise.all([repo.record(id, 'hulog', { b100: 1 }, '', 'x'), repo.record(id, 'hulog', { b100: 1 }, '', 'x')]);
  assert.equal(await balance(), 100);
});

test('undo restores inventory; refused when the money was already removed', async () => {
  const { repo, id, balance } = await setup();
  await repo.record(id, 'hulog', { b100: 1 }, '', 'h');
  await repo.record(id, 'bawas', { b100: 1 }, '', 'b');
  await assert.rejects(repo.undo('h'));
  await repo.undo('b'); assert.equal(await balance(), 100);
  await repo.undo('h'); assert.equal(await balance(), 0);
  await assert.rejects(repo.undo('h'));
  assert.equal((await txs(repo)).length, 2, 'records are kept');
});

test('harvest: sakto/sobra/kulang, archive only keeps inventory, unarchive works', async () => {
  for (const [actual, label] of [[500, 'SAKTO'], [520, 'SOBRA'], [450, 'KULANG']] as const) {
    const { repo, id, balance } = await setup();
    await repo.record(id, 'hulog', { b500: 1 });
    await repo.harvest(id, actual, 'archive');
    const h = (await repo.history({ type: 'harvest' }))[0] as any;
    assert.equal(h.difference, actual - 500); assert.equal(verdict(h.difference), label);
    assert.equal(await balance(), 500); assert.equal((await repo.inventory(id))['b500'], 1);
    assert.equal((await repo.alkansya(id)).status, 'archived');
    await assert.rejects(repo.record(id, 'hulog', { c1: 1 }));
    await repo.unarchive(id);
    await repo.record(id, 'hulog', { c1: 1 });
    assert.equal(await balance(), 501);
  }
});

test('new cycle zeroes inventory, keeps history, blocks undo of old cycle', async () => {
  const { repo, id, balance } = await setup();
  await repo.record(id, 'hulog', { b500: 2 }, '', 'old');
  assert.equal((await repo.alkansya(id)).status, 'completed');
  await repo.harvest(id, 1000, 'new-cycle');
  assert.equal(await balance(), 0);
  assert.ok(Object.values(await repo.inventory(id)).every((q) => q === 0));
  assert.equal((await repo.alkansya(id)).status, 'active');
  assert.equal((await repo.history()).length, 2);
  assert.equal((await repo.cycles()).length, 1);
  await assert.rejects(repo.undo('old'));
  await assert.rejects(repo.remove(id));
});

test('progress is uncapped and floored; achievements unlock once', async () => {
  assert.equal(percent(9999, 10000), 99); assert.equal(percent(1500, 1000), 150);
  const { repo, id } = await setup();
  assert.deepEqual(await repo.record(id, 'hulog', { b500: 1 }), ['first-hulog', 'save-100', 'p25', 'p50']);
  assert.deepEqual(await repo.record(id, 'hulog', { b500: 1 }), ['save-1000', 'p75', 'goal']);
  assert.deepEqual(await repo.record(id, 'hulog', { b500: 1 }), []);
});

test('backup round-trips; tampered backups change nothing', async () => {
  const { repo, id, balance } = await setup();
  await repo.record(id, 'hulog', { b100: 3 });
  const json = await repo.exportBackup();
  await repo.record(id, 'hulog', { b100: 1 });
  await repo.restore(json);
  assert.equal(await balance(), 300);
  const tamper = (fn: (d: any) => void) => { const j = JSON.parse(json); fn(j.data); return JSON.stringify(j); };
  for (const evil of ['nope', '{}',
    tamper((d) => { d.alkansyas[0].current_balance = 99999; }),
    tamper((d) => { d.alkansyas[0].cover_image = 'https://evil.example/x.png'; }),
    tamper((d) => { d.transactions[0].alkansya_id = 'ghost'; }),
    tamper((d) => { d.settings[0].theme = 'neon'; })]) {
    await assert.rejects(repo.restore(evil));
    assert.equal(await balance(), 300);
  }
});

test('data persists across reopen, and foreign keys stay on after saving', async () => {
  const { repo, id, reopen } = await setup(true);
  await repo.record(id, 'hulog', { c10: 7 });
  assert.equal((await (await reopen()).alkansya(id)).current_balance, 70);
  await assert.rejects((repo as any).db.batch([{ sql: "INSERT INTO alkansya_inventory(alkansya_id,denomination_id,quantity) VALUES ('ghost','c1',1)" }]));
});

test('history filters by type and date', async () => {
  const { repo, id } = await setup();
  await repo.record(id, 'hulog', { c10: 1 }); await repo.record(id, 'bawas', { c10: 1 });
  assert.equal((await repo.history({ type: 'bawas' })).length, 1);
  assert.equal((await repo.history({ from: '2999-01-01' })).length, 0);
});

test('name is saved, survives backup, and old data without the column still works', async () => {
  const { repo } = await setup();
  await repo.saveSettings({ user_name: '  Juan  ' });
  assert.equal((await repo.settings()).user_name, 'Juan');
  const j = JSON.parse(await repo.exportBackup());
  delete j.data.settings[0].user_name;
  await repo.restore(JSON.stringify(j));
  assert.equal((await repo.settings()).user_name, '');
  const SQL = await initSqlJs(); const raw = new SQL.Database();
  const old = new Repository(new SqlJsDb(raw));
  await old.init();
  raw.run('ALTER TABLE settings DROP COLUMN user_name');
  await old.init();
  assert.equal((await old.settings()).user_name, '');
});

test('register, PIN login, lockout, recovery; PIN never leaves in backups', async () => {
  const SQL = await initSqlJs(); const db = new SqlJsDb(new SQL.Database());
  const repo = new Repository(db); await repo.init();
  let time = 1_000_000; const auth = new Auth(db, () => time);
  await assert.rejects(auth.register('Juan', '12', QUESTIONS[0], 'bantay'));
  await auth.register('Juan', '1234', QUESTIONS[0], ' Bantay ');
  await assert.rejects(auth.register('Iba', '9999', QUESTIONS[0], 'xx'));
  assert.equal((await repo.settings()).user_name, 'Juan');
  await auth.login('1234');
  for (let i = 0; i < 5; i++) await assert.rejects(auth.login('0000'), /Maling PIN/);
  await assert.rejects(auth.login('1234'), /Sobrang daming mali/);
  time += 31_000; await auth.login('1234');
  await assert.rejects(auth.resetPin('muning', '5678'));
  await auth.resetPin('BANTAY', '5678');
  await assert.rejects(auth.login('1234')); await auth.login('5678');
  await auth.changePin('5678', '246810'); await auth.login('246810');
  const backup = await repo.exportBackup();
  assert.ok(!/pin_hash|answer_hash|246810/.test(backup));
  await repo.restore(backup); await auth.login('246810');
});
