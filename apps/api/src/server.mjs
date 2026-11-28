// API du siège HeriTech : http + PostgreSQL (Supabase).
//   POST /api/v1/auth/login            { username, password }  -> { token, user }
//   POST /api/v1/sync/push             fiches de la tablette (idempotent)
//   GET  /api/v1/sync/pull?since=N     décisions du superviseur sur les fiches de l'équipe
//   GET  /api/v1/points                (siège) toutes les fiches
//   POST /api/v1/points/validate       (superviseur) { ids }
//   POST /api/v1/points/:id/fix        (superviseur) { comment }
//   GET  /api/v1/villages | contacts | campaigns | posts | activity | reports   (siège)
//   PUT  /api/v1/contacts/:id | campaigns/:id | posts/:id          (siège)
//   DELETE /api/v1/contacts/:id                                    (siège)
//   GET  /api/v1/whatsapp/status | POST /api/v1/whatsapp/send      (siège) envoi WhatsApp Business
//   POST /api/v1/public/reports        (public) signalement du site
import { createServer } from 'node:http';
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { openDb } from './db.mjs';

const STAFF = ['superviseur', 'communication', 'admin'];
const VALIDATORS = ['superviseur', 'admin'];
const SESSION_DAYS = 90; // une tablette doit rester connectée longtemps hors réseau
const SEQ = `nextval('public.sync_seq')::int`;

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const fail = (status, message) => {
  throw new HttpError(status, message);
};

export function createApp(db, { fetchFn = fetch, env = process.env } = {}) {
  const rows = async (sql, params = [], c = db) => (await c.query(sql, params)).rows;
  const one = async (sql, params = [], c = db) => (await rows(sql, params, c))[0];
  const now = () => new Date().toISOString();
  const epoch = async () => (await one("select v from public.info where k = 'epoch'")).v;
  const serverSeq = async () => (await one('select case when is_called then last_value else 0 end::int as v from public.sync_seq')).v;
  const log = (who, what) => db.query('insert into public.activity (id, at, who, what) values ($1, $2, $3, $4)', [randomUUID(), now(), who, what]);

  // ───── authentification ─────
  const publicUser = (u) => ({ id: u.id, username: u.username, name: u.name, team: u.team, role: u.role });

  async function login({ username, password }) {
    const u = await one('select * from public.users where username = $1', [String(username ?? '').trim().toLowerCase()]);
    const expected = u ? Buffer.from(u.pw_hash, 'hex') : Buffer.alloc(32);
    const given = scryptSync(String(password ?? ''), u ? u.pw_salt : 'x', 32);
    if (!u || !timingSafeEqual(expected, given)) fail(401, 'Identifiant ou mot de passe incorrect');
    const token = randomBytes(32).toString('hex');
    await db.query('insert into public.sessions (token, user_id, created_at) values ($1, $2, $3)', [token, u.id, now()]);
    return { token, user: publicUser(u) };
  }

  async function auth(req) {
    const m = /^Bearer (.+)$/.exec(req.headers.authorization ?? '');
    if (!m) fail(401, 'Connexion requise');
    const row = await one('select u.*, s.created_at as since from public.sessions s join public.users u on u.id = s.user_id where s.token = $1', [m[1]]);
    if (!row) fail(401, 'Session expirée, reconnectez-vous');
    if (Date.now() - Date.parse(row.since) > SESSION_DAYS * 864e5) {
      await db.query('delete from public.sessions where token = $1', [m[1]]);
      fail(401, 'Session expirée, reconnectez-vous');
    }
    return row;
  }
  const allow = (u, roles) => {
    if (!roles.includes(u.role)) fail(403, 'Action non autorisée pour ce compte');
  };

  // ───── fiches ─────
  const toPoint = (r) => ({
    ...r.data,
    version: r.version,
    sync: 'envoyee',
    validation: r.validation,
    supervisorComment: r.supervisor_comment,
  });

  /** Réception des fiches : fiche inconnue créée, même version ignorée, version plus récente remplace (RG9, RG10). */
  async function push(user, body) {
    allow(user, ['geologue', 'superviseur', 'admin']);
    const points = Array.isArray(body.points) ? body.points : [];
    const audit = Array.isArray(body.audit) ? body.audit : [];
    if (points.length > 500 || audit.length > 5000) fail(413, 'Lot trop gros, envoyez par paquets plus petits');
    const accepted = [];
    const unchanged = [];
    const rejected = [];

    await db.tx(async (t) => {
      for (const p of points) {
        // Un point de reprise par fiche : une fiche refusée n'annule pas les autres.
        await t.query('savepoint fiche');
        try {
          if (!p || typeof p.id !== 'string' || !p.reference || !p.siteId || !p.position || !p.team) throw new Error('Fiche incomplète');
          if (!['prelevement', 'affleurement'].includes(p.kind)) throw new Error('Type de fiche inconnu');
          if (user.role === 'geologue' && p.team !== user.team) throw new Error('Fiche d’une autre équipe');
          const version = Number.isInteger(p.version) && p.version >= 1 ? p.version : 1;
          // Les champs décidés au siège ne viennent jamais de la tablette.
          const { sync, validation, supervisorComment, ...clean } = p;
          const json = JSON.stringify({ ...clean, version });
          const ex = await one('select version from public.geo_points where id = $1', [p.id], t);
          if (!ex) {
            if (p.kind === 'prelevement' && (await one(`select 1 as x from public.geo_points where site_id = $1 and reference = $2 and kind = 'prelevement'`, [p.siteId, p.reference], t))) {
              throw new Error(`Référence ${p.reference} déjà utilisée par une autre fiche`);
            }
            await t.query(`insert into public.geo_points (id, reference, kind, site_id, team, version, data, device_id, received_at, seq) values ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9, ${SEQ})`, [p.id, p.reference, p.kind, p.siteId, p.team, version, json, body.device ?? null, now()]);
            accepted.push(p.id);
          } else if (version > ex.version) {
            await t.query(`update public.geo_points set reference = $1, version = $2, data = $3::jsonb, validation = 'en_attente', supervisor_comment = null, device_id = $4, received_at = $5, seq = ${SEQ} where id = $6`, [p.reference, version, json, body.device ?? null, now(), p.id]);
            accepted.push(p.id);
          } else {
            unchanged.push(p.id);
          }
          await t.query('release savepoint fiche');
        } catch (e) {
          await t.query('rollback to savepoint fiche');
          rejected.push({ id: p?.id ?? null, reason: e.code === '23505' ? `Référence ${p?.reference} déjà utilisée par une autre fiche` : e.message });
        }
      }
      for (const a of audit) {
        if (a && a.id && a.pointId && a.action && a.at) {
          await t.query('insert into public.audit_log (id, point_id, action, at, device, before, after, actor) values ($1, $2, $3, $4, $5, $6, $7, $8) on conflict (id) do nothing', [String(a.id), String(a.pointId), String(a.action), String(a.at), a.device ?? null, a.before ?? null, a.after ?? null, user.username]);
        }
      }
    });
    if (accepted.length) await log(`Tablette ${body.device ?? user.team ?? ''}`.trim(), `${accepted.length} fiche${accepted.length > 1 ? 's' : ''} reçue${accepted.length > 1 ? 's' : ''} de ${user.name}`);
    return { accepted, unchanged, rejected, serverSeq: await serverSeq(), epoch: await epoch() };
  }

  /** Retours du siège pour la tablette : décisions des fiches de son équipe changées depuis `since`. */
  async function pull(user, url) {
    const since = Number(url.searchParams.get('since') ?? 0) || 0;
    const cols = 'select id, version, validation, supervisor_comment from public.geo_points';
    const list = user.role === 'geologue' ? await rows(`${cols} where team = $1 and seq > $2 order by seq`, [user.team, since]) : await rows(`${cols} where seq > $1 order by seq`, [since]);
    return { decisions: list.map((r) => ({ id: r.id, version: r.version, validation: r.validation, supervisorComment: r.supervisor_comment })), serverSeq: await serverSeq(), epoch: await epoch() };
  }

  const listPoints = async () => (await rows(`select * from public.geo_points order by data->>'collectedAt' desc`)).map(toPoint);

  async function validate(user, { ids }) {
    allow(user, VALIDATORS);
    if (!Array.isArray(ids) || !ids.length) fail(400, 'Aucune fiche choisie');
    let n = 0;
    await db.tx(async (t) => {
      for (const id of ids) {
        const r = await t.query(`update public.geo_points set validation = 'validee', supervisor_comment = null, seq = ${SEQ} where id = $1 and validation != 'validee'`, [String(id)]);
        if (r.count) {
          n += 1;
          await t.query('insert into public.audit_log (id, point_id, action, at, device, actor) values ($1, $2, $3, $4, $5, $6)', [randomUUID(), String(id), 'validation', now(), 'siege', user.username]);
        }
      }
    });
    if (n) await log(user.name, n > 1 ? `${n} fiches validées` : `Fiche ${(await one('select reference from public.geo_points where id = $1', [String(ids[0])]))?.reference ?? ''} validée`);
    return { validated: n };
  }

  async function requestFix(user, id, { comment }) {
    allow(user, VALIDATORS);
    const c = String(comment ?? '').trim();
    if (!c) fail(400, 'Écrivez le message pour le géologue');
    const r = await db.query(`update public.geo_points set validation = 'a_corriger', supervisor_comment = $1, seq = ${SEQ} where id = $2 returning reference`, [c, id]);
    if (!r.count) fail(404, 'Fiche introuvable');
    await db.query('insert into public.audit_log (id, point_id, action, at, device, actor) values ($1, $2, $3, $4, $5, $6)', [randomUUID(), id, 'validation', now(), 'siege', user.username]);
    await log(user.name, `Correction demandée sur ${r.rows[0].reference}`);
    return { ok: true };
  }

  // ───── collections du siège (villages, campagnes, publications) ─────
  const docs = async (sql) => (await rows(sql)).map((r) => r.data);
  const TABLES = ['campaigns', 'posts', 'contacts'];
  /** Numéro au format international sans « + » (ex. 2250700000000), ou null s'il est invalide. */
  const cleanPhone = (v) => {
    let d = String(v ?? '').replace(/\D/g, '');
    if (d.startsWith('00')) d = d.slice(2);
    else if (d.length === 10 && d.startsWith('0')) d = '225' + d; // Côte d'Ivoire : 07 00 00 00 00
    return d.length >= 8 && d.length <= 15 ? d : null;
  };
  async function saveDoc(user, table, id, body, roles) {
    allow(user, roles);
    if (!TABLES.includes(table)) fail(404, 'Introuvable');
    if (!body || body.id !== id) fail(400, 'Identifiant incohérent');
    if (table === 'contacts') {
      const phone = cleanPhone(body.whatsapp);
      if (!phone) fail(400, 'Numéro WhatsApp invalide');
      for (const k of ['locality', 'title', 'name']) if (String(body[k] ?? '').trim().length < 2) fail(400, 'Renseignez la localité, la fonction et le nom');
      body = { id, locality: String(body.locality).trim().slice(0, 80), title: String(body.title).trim().slice(0, 120), name: String(body.name).trim().slice(0, 120), whatsapp: phone, createdAt: body.createdAt ?? now() };
    }
    const before = table === 'campaigns' ? await one("select data->>'status' as s from public.campaigns where id = $1", [id]) : null;
    await db.query(`insert into public.${table} (id, data, updated_at) values ($1, $2::jsonb, $3) on conflict (id) do update set data = excluded.data, updated_at = excluded.updated_at`, [id, JSON.stringify(body), now()]);
    if (table === 'campaigns' && body.status === 'envoyee' && before?.s !== 'envoyee') {
      const n = body.recipients?.length ?? 0;
      await log(user.name, `Message WhatsApp préparé pour ${n} relais`);
    }
    return body;
  }
  async function removeDoc(user, table, id) {
    allow(user, STAFF);
    if (table !== 'contacts') fail(404, 'Introuvable');
    const r = await db.query(`delete from public.${table} where id = $1`, [id]);
    if (!r.count) fail(404, 'Introuvable');
    return { ok: true };
  }

  // ───── WhatsApp Business (API Cloud de Meta) ─────
  // Actif seulement si WHATSAPP_TOKEN et WHATSAPP_PHONE_ID sont définis ; sinon l'interface propose les liens wa.me.
  const waEnabled = () => Boolean(env.WHATSAPP_TOKEN && env.WHATSAPP_PHONE_ID);
  async function waSend(user, body) {
    allow(user, STAFF);
    if (!waEnabled()) fail(503, 'Envoi WhatsApp automatique non activé sur le serveur');
    const list = Array.isArray(body.messages) ? body.messages : [];
    if (!list.length || list.length > 100) fail(400, 'Entre 1 et 100 messages par envoi');
    const results = [];
    for (const m of list) {
      const to = cleanPhone(m?.to);
      const text = String(m?.text ?? '').trim();
      if (!to || text.length < 2 || text.length > 4000) {
        results.push({ to: m?.to ?? null, ok: false, error: 'Numéro ou texte invalide' });
        continue;
      }
      try {
        const r = await fetchFn(`https://graph.facebook.com/v21.0/${env.WHATSAPP_PHONE_ID}/messages`, {
          method: 'POST',
          headers: { authorization: `Bearer ${env.WHATSAPP_TOKEN}`, 'content-type': 'application/json' },
          body: JSON.stringify({ messaging_product: 'whatsapp', to, type: 'text', text: { body: text, preview_url: false } }),
        });
        const j = await r.json().catch(() => ({}));
        results.push(r.ok ? { to, ok: true } : { to, ok: false, error: j?.error?.message ?? `Erreur ${r.status}` });
      } catch {
        results.push({ to, ok: false, error: 'WhatsApp injoignable' });
      }
    }
    const n = results.filter((x) => x.ok).length;
    if (n) await log(user.name, `${n} message${n > 1 ? 's' : ''} WhatsApp envoyé${n > 1 ? 's' : ''}`);
    return { results };
  }

  // ───── signalements publics ─────
  const hits = new Map();
  async function publicReport(ip, body) {
    const recent = (hits.get(ip) ?? []).filter((t) => Date.now() - t < 3600e3);
    if (recent.length >= 10) fail(429, 'Trop de signalements depuis cette connexion. Réessayez plus tard.');
    const village = String(body.village ?? '').trim();
    const message = String(body.message ?? '').trim();
    if (village.length < 2 || village.length > 120) fail(400, 'Indiquez votre village');
    if (message.length < 10 || message.length > 2000) fail(400, 'Décrivez le problème en quelques phrases');
    recent.push(Date.now());
    hits.set(ip, recent);
    // Le numéro de suivi vient de l'identifiant auto-incrémenté : jamais deux signalements avec le même numéro.
    const no = await db.tx(async (t) => {
      const { id } = await one('insert into public.reports (tracking_no, village, reporter_name, reporter_phone, message, created_at) values ($1, $2, $3, $4, $5, $6) returning id', [randomUUID(), village, String(body.name ?? '').trim().slice(0, 120) || null, String(body.phone ?? '').trim().slice(0, 40) || null, message, now()], t);
      const tracking = `SIG-${1000 + id}`;
      await t.query('update public.reports set tracking_no = $1 where id = $2', [tracking, id]);
      return tracking;
    });
    await log('Site public', `Nouveau signalement ${no} (${village})`);
    return { trackingNo: no };
  }

  // ───── routage ─────
  async function handle(req, res) {
    const url = new URL(req.url, 'http://x');
    const path = url.pathname.replace(/\/+$/, '');
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'GET, POST, PUT, DELETE, OPTIONS' };
    const send = (status, body) => {
      res.writeHead(status, { ...cors, 'content-type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(body));
    };
    if (req.method === 'OPTIONS') return send(204, {});
    try {
      let body = {};
      if (req.method === 'POST' || req.method === 'PUT') {
        const chunks = [];
        let size = 0;
        for await (const c of req) {
          size += c.length;
          if (size > 20e6) fail(413, 'Requête trop grosse');
          chunks.push(c);
        }
        try {
          body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {};
        } catch {
          fail(400, 'JSON invalide');
        }
      }
      const m = (method, re) => (req.method === method ? re.exec(path) : null);
      let r;

      if (path === '/api/v1/health') return send(200, { ok: true, time: now() });
      if (m('POST', /^\/api\/v1\/auth\/login$/)) return send(200, await login(body));
      if (m('POST', /^\/api\/v1\/public\/reports$/)) return send(201, await publicReport(req.socket.remoteAddress ?? '?', body));

      if (!path.startsWith('/api/v1/')) fail(404, 'Introuvable');
      const user = await auth(req);

      if (m('GET', /^\/api\/v1\/me$/)) return send(200, publicUser(user));
      if (m('GET', /^\/api\/v1\/reference$/)) return send(200, { site: (await docs('select data from public.sites'))[0], missions: await docs('select data from public.missions') });
      if (m('POST', /^\/api\/v1\/sync\/push$/)) return send(200, await push(user, body));
      if (m('GET', /^\/api\/v1\/sync\/pull$/)) return send(200, await pull(user, url));

      // Tout le reste est réservé au siège.
      allow(user, STAFF);
      if (m('GET', /^\/api\/v1\/points$/)) return send(200, await listPoints());
      if (m('POST', /^\/api\/v1\/points\/validate$/)) return send(200, await validate(user, body));
      if ((r = m('POST', /^\/api\/v1\/points\/([^/]+)\/fix$/))) return send(200, await requestFix(user, decodeURIComponent(r[1]), body));
      if (m('GET', /^\/api\/v1\/villages$/)) return send(200, await docs('select data from public.villages'));
      if (m('GET', /^\/api\/v1\/whatsapp\/status$/)) return send(200, { enabled: waEnabled() });
      if (m('POST', /^\/api\/v1\/whatsapp\/send$/)) return send(200, await waSend(user, body));
      if (m('GET', /^\/api\/v1\/contacts$/)) return send(200, await docs("select data from public.contacts order by data->>'locality', data->>'name'"));
      if ((r = m('PUT', /^\/api\/v1\/contacts\/([^/]+)$/))) return send(200, await saveDoc(user, 'contacts', decodeURIComponent(r[1]), body, STAFF));
      if ((r = m('DELETE', /^\/api\/v1\/contacts\/([^/]+)$/))) return send(200, await removeDoc(user, 'contacts', decodeURIComponent(r[1])));
      if (m('GET', /^\/api\/v1\/campaigns$/)) return send(200, await docs('select data from public.campaigns order by updated_at desc'));
      if (m('GET', /^\/api\/v1\/posts$/)) return send(200, await docs('select data from public.posts order by updated_at desc'));
      if (m('GET', /^\/api\/v1\/activity$/)) return send(200, await rows('select id, at, who, what from public.activity order by at desc limit 60'));
      if (m('GET', /^\/api\/v1\/reports$/)) return send(200, await rows('select id, tracking_no as "trackingNo", village, reporter_name as name, reporter_phone as phone, message, status, created_at as "createdAt" from public.reports order by id desc'));
      if ((r = m('PUT', /^\/api\/v1\/campaigns\/([^/]+)$/))) return send(200, await saveDoc(user, 'campaigns', decodeURIComponent(r[1]), body, STAFF));
      if ((r = m('PUT', /^\/api\/v1\/posts\/([^/]+)$/))) return send(200, await saveDoc(user, 'posts', decodeURIComponent(r[1]), body, STAFF));
      fail(404, 'Introuvable');
    } catch (e) {
      if (e instanceof HttpError) return send(e.status, { error: e.message });
      console.error(e);
      return send(500, { error: 'Erreur du serveur' });
    }
  }

  return createServer((req, res) => void handle(req, res));
}

// Lancement direct : node src/server.mjs
if (process.argv[1]?.endsWith('server.mjs')) {
  const port = Number(process.env.PORT || 4000);
  const db = await openDb();
  createApp(db).listen(port, '0.0.0.0', () => console.log(`API HeriTech sur http://localhost:${port}/api/v1 (base : PostgreSQL / Supabase)`));
}
