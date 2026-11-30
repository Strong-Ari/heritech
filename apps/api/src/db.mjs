// Base de données du siège : PostgreSQL hébergé par Supabase (DATABASE_URL).
// Pour les tests : base PostgreSQL en mémoire (PGlite), même SQL.
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes, scryptSync } from 'node:crypto';

const here = dirname(fileURLToPath(import.meta.url));
const apiDir = resolve(here, '..');

export function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  return { salt, hash: scryptSync(password, salt, 32).toString('hex') };
}

/** Charge un paquet ; s'il manque (build Render sans `npm install`), l'installe une fois puis réessaie. */
async function need(name) {
  try {
    return await import(name);
  } catch (e) {
    if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e;
    console.warn(`Dépendance « ${name} » absente : installation (npm install)…`);
    execSync('npm install --omit=dev --no-audit --no-fund', { cwd: apiDir, stdio: 'inherit' });
    return await import(name);
  }
}

/**
 * Renvoie { query(sql, params) -> { rows, count }, tx(fn), close() }.
 * Dans tx, `t.query` fonctionne comme `query` et tout est validé ou annulé ensemble.
 */
export async function openDb({ url = process.env.DATABASE_URL, memory = false } = {}) {
  let db;
  if (memory) {
    const { PGlite } = await need('@electric-sql/pglite');
    const pg = new PGlite();
    const run = (c) => async (sql, params = []) => {
      const r = await c.query(sql, params);
      return { rows: r.rows, count: r.affectedRows ?? r.rows.length };
    };
    db = {
      query: run(pg),
      tx: (fn) => pg.transaction((t) => fn({ query: run(t) })),
      exec: (sql) => pg.exec(sql),
      close: () => pg.close(),
    };
  } else {
    if (!url) throw new Error('DATABASE_URL manquante : adresse de connexion PostgreSQL (Supabase, Project Settings > Database > Connection string).');
    const pg = (await need('pg')).default;
    const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
    const pool = new pg.Pool({ connectionString: url, max: 5, ssl: local ? false : { rejectUnauthorized: false }, idleTimeoutMillis: 30000 });
    pool.on('error', (e) => console.error('Connexion base inactive perdue :', e.message));
    const run = (c) => async (sql, params = []) => {
      const r = await c.query(sql, params);
      return { rows: r.rows, count: r.rowCount };
    };
    db = {
      query: run(pool),
      async tx(fn) {
        const c = await pool.connect();
        try {
          await c.query('BEGIN');
          const r = await fn({ query: run(c) });
          await c.query('COMMIT');
          return r;
        } catch (e) {
          await c.query('ROLLBACK').catch(() => {});
          throw e;
        } finally {
          c.release();
        }
      },
      exec: (sql) => pool.query(sql),
      close: () => pool.end(),
    };
  }
  // Le schéma n'est créé qu'une fois (le rôle de l'API n'est pas propriétaire des tables de Supabase).
  if (!(await db.query("select to_regclass('public.geo_points') as t")).rows[0].t) await db.exec(readFileSync(resolve(apiDir, 'schema.sql'), 'utf8'));
  // Tables ajoutées après la première mise en ligne : créées si elles manquent.
  const later = {
    social_accounts: 'create table if not exists public.social_accounts (id text primary key, data jsonb not null, updated_at text not null); alter table public.social_accounts enable row level security;',
    post_media: 'create table if not exists public.post_media (post_id text primary key, token text not null unique, mime text not null, bytes bytea not null, created_at text not null); alter table public.post_media enable row level security;',
  };
  for (const [t, sql] of Object.entries(later)) {
    try {
      if (!(await db.query(`select to_regclass('public.${t}') as t`)).rows[0].t) await db.exec(sql);
    } catch (e) {
      console.warn(`Table ${t} non créée :`, e.message);
    }
  }
  // Identifiant de cette base : si le serveur repart d'une base vide, les tablettes le voient et renvoient leurs fiches.
  await db.query("insert into public.info (k, v) values ('epoch', $1) on conflict (k) do nothing", [randomBytes(8).toString('hex')]);
  await seed(db);
  return db;
}

async function seed(db) {
  const data = JSON.parse(readFileSync(resolve(here, 'seed-data.json'), 'utf8'));
  const has = async (t) => (await db.query(`select count(*)::int as n from public.${t}`)).rows[0].n > 0;
  if (!(await has('sites'))) {
    await db.query('insert into public.sites (id, data) values ($1, $2::jsonb) on conflict do nothing', [data.site.id, JSON.stringify(data.site)]);
    for (const m of data.missions) await db.query('insert into public.missions (id, data) values ($1, $2::jsonb) on conflict do nothing', [m.id, JSON.stringify(m)]);
  }
  if (!(await has('villages'))) {
    for (const v of data.villages) await db.query('insert into public.villages (id, data) values ($1, $2::jsonb) on conflict do nothing', [v.id, JSON.stringify(v)]);
  }
  if (!(await has('users'))) {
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
      await db.query('insert into public.users (username, name, team, role, pw_salt, pw_hash) values ($1, $2, $3, $4, $5, $6) on conflict (username) do nothing', [username, name, team, role, salt, hash]);
    }
  }
}
