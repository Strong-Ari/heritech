// Base de données du siège : un seul fichier SQLite (node:sqlite, intégré à Node 22+).
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes, scryptSync } from 'node:crypto';

const here = dirname(fileURLToPath(import.meta.url));

export function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  return { salt, hash: scryptSync(password, salt, 32).toString('hex') };
}

export function openDb(file = process.env.DB_FILE || resolve(here, '../data/heritech.db')) {
  if (file !== ':memory:') {
    try {
      mkdirSync(dirname(file), { recursive: true });
    } catch (e) {
      // Pas de disque persistant (ex. offre gratuite Render) : on démarre quand même, mais les données
      // seront perdues à chaque redémarrage ou redéploiement.
      const fallback = resolve(here, '../data/heritech.db');
      console.warn(`ATTENTION : impossible d'écrire dans ${dirname(file)} (${e.code}). Base temporaire dans ${fallback} : les données seront PERDUES au redémarrage. Attachez un disque persistant.`);
      file = fallback;
      mkdirSync(dirname(file), { recursive: true });
    }
  }
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v INTEGER NOT NULL);
    INSERT OR IGNORE INTO meta (k, v) VALUES ('seq', 0);
    CREATE TABLE IF NOT EXISTS info (k TEXT PRIMARY KEY, v TEXT NOT NULL);

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      team TEXT,
      role TEXT NOT NULL CHECK (role IN ('geologue','superviseur','communication','admin')),
      pw_salt TEXT NOT NULL,
      pw_hash TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sites (id TEXT PRIMARY KEY, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS missions (id TEXT PRIMARY KEY, data TEXT NOT NULL);

    -- Une ligne par fiche (dernière version). 'data' garde la fiche complète telle que la tablette l'a envoyée.
    CREATE TABLE IF NOT EXISTS geo_points (
      id TEXT PRIMARY KEY,
      reference TEXT NOT NULL,
      kind TEXT NOT NULL,
      site_id TEXT NOT NULL,
      team TEXT NOT NULL,
      version INTEGER NOT NULL,
      validation TEXT NOT NULL DEFAULT 'en_attente' CHECK (validation IN ('en_attente','validee','a_corriger')),
      supervisor_comment TEXT,
      data TEXT NOT NULL,
      device_id TEXT,
      received_at TEXT NOT NULL,
      seq INTEGER NOT NULL            -- curseur de synchro : augmente à chaque changement
    );
    CREATE INDEX IF NOT EXISTS geo_points_team ON geo_points (team, seq);
    CREATE UNIQUE INDEX IF NOT EXISTS geo_points_ref ON geo_points (site_id, reference) WHERE kind = 'prelevement';

    CREATE TABLE IF NOT EXISTS audit_log (
      id TEXT PRIMARY KEY,
      point_id TEXT NOT NULL,
      action TEXT NOT NULL,
      at TEXT NOT NULL,
      device TEXT,
      before TEXT,
      after TEXT,
      actor TEXT
    );
    CREATE INDEX IF NOT EXISTS audit_point ON audit_log (point_id);

    CREATE TABLE IF NOT EXISTS villages (id TEXT PRIMARY KEY, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS campaigns (id TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS posts (id TEXT PRIMARY KEY, data TEXT NOT NULL, updated_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS activity (id TEXT PRIMARY KEY, at TEXT NOT NULL, who TEXT NOT NULL, what TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS activity_at ON activity (at DESC);

    CREATE TABLE IF NOT EXISTS reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tracking_no TEXT NOT NULL UNIQUE,
      village TEXT NOT NULL,
      reporter_name TEXT,
      reporter_phone TEXT,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'nouveau',
      created_at TEXT NOT NULL
    );
  `);
  // Identifiant de cette base : si le serveur repart d'une base vide, les tablettes le voient et renvoient leurs fiches.
  db.prepare("INSERT OR IGNORE INTO info (k, v) VALUES ('epoch', ?)").run(randomBytes(8).toString('hex'));
  seed(db);
  return db;
}

export function nextSeq(db) {
  db.exec(`UPDATE meta SET v = v + 1 WHERE k = 'seq'`);
  return db.prepare(`SELECT v FROM meta WHERE k = 'seq'`).get().v;
}

/** Transaction : tout ou rien. */
export function tx(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const r = fn();
    db.exec('COMMIT');
    return r;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

function seed(db) {
  const data = JSON.parse(readFileSync(resolve(here, 'seed-data.json'), 'utf8'));
  const has = (t) => db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get().n > 0;
  if (!has('sites')) {
    db.prepare('INSERT INTO sites (id, data) VALUES (?, ?)').run(data.site.id, JSON.stringify(data.site));
    for (const m of data.missions) db.prepare('INSERT INTO missions (id, data) VALUES (?, ?)').run(m.id, JSON.stringify(m));
  }
  if (!has('villages')) for (const v of data.villages) db.prepare('INSERT INTO villages (id, data) VALUES (?, ?)').run(v.id, JSON.stringify(v));
  if (!has('users')) {
    // Comptes de démonstration. En production : définir SEED_PASSWORD, ou changer les mots de passe.
    const pw = process.env.SEED_PASSWORD || 'heritech2026';
    const users = [
      ['yao', 'K. Yao', 'E1', 'geologue'],
      ['koffi', 'A. Koffi', 'E2', 'geologue'],
      ['traore', 'M. Traoré', 'E3', 'geologue'],
      ['nguessan', 'S. N’Guessan', 'E4', 'geologue'],
      ['kouame', 'Dr S. Kouamé', null, 'superviseur'],
      ['bamba', 'A. Bamba', null, 'communication'],
      ['admin', 'Administrateur', null, 'admin'],
    ];
    for (const [username, name, team, role] of users) {
      const { salt, hash } = hashPassword(pw);
      db.prepare('INSERT INTO users (username, name, team, role, pw_salt, pw_hash) VALUES (?, ?, ?, ?, ?, ?)').run(username, name, team, role, salt, hash);
    }
  }
}
