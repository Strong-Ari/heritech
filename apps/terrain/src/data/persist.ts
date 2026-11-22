import * as SQLite from 'expo-sqlite';

/**
 * Local storage on the tablet: one SQLite database, key/value rows holding JSON.
 * Works fully offline. Prototype: not encrypted (Expo Go). Pilot: SQLCipher build.
 */
let db: SQLite.SQLiteDatabase | null = null;

function open() {
  if (!db) {
    db = SQLite.openDatabaseSync('heritech.db');
    db.execSync('CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY NOT NULL, v TEXT NOT NULL);');
  }
  return db;
}

export function loadKey<T>(key: string): T | null {
  const row = open().getFirstSync<{ v: string }>('SELECT v FROM kv WHERE k = ?', key);
  return row ? (JSON.parse(row.v) as T) : null;
}

export function saveKey(key: string, value: unknown): void {
  open().runSync('INSERT OR REPLACE INTO kv (k, v) VALUES (?, ?)', key, JSON.stringify(value));
}

export function clearAll(): void {
  open().execSync('DELETE FROM kv;');
}
