// Basen som en almindelig fil. Bruges af modtager.mjs og af testene.
import { DatabaseSync } from 'node:sqlite';
import { createStore } from './meld.mjs';
export function openStore(file = ':memory:', options) {
  const db = new DatabaseSync(file); db.exec('PRAGMA busy_timeout = 2000');   // vent lidt, hvis fx en backup har fat i basen
  const one = (f) => { db.exec('BEGIN IMMEDIATE'); try { const r = f(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } };
  const store = createStore({ exec: (s) => db.exec(s), prepare: (s) => db.prepare(s), one }, options);
  const timer = setInterval(() => store.tidy(new Date().toISOString().slice(0, 10)), 3600e3); timer.unref();
  return { ...store, close: () => { clearInterval(timer); db.close(); } };
}
