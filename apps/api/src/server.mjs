// API du siège HeriTech : http + SQLite, sans dépendance.
//   POST /api/v1/auth/login            { username, password }  -> { token, user }
//   POST /api/v1/sync/push             fiches de la tablette (idempotent)
//   GET  /api/v1/sync/pull?since=N     décisions du superviseur sur les fiches de l'équipe
//   GET  /api/v1/points                (siège) toutes les fiches
//   POST /api/v1/points/validate       (superviseur) { ids }
//   POST /api/v1/points/:id/fix        (superviseur) { comment }
//   GET  /api/v1/villages | campaigns | posts | activity | reports   (siège)
//   PUT  /api/v1/campaigns/:id | posts/:id                         (siège)
//   POST /api/v1/public/reports        (public) signalement du site
import { createServer } from 'node:http';
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { openDb, nextSeq, tx } from './db.mjs';

const STAFF = ['superviseur', 'communication', 'admin'];
const VALIDATORS = ['superviseur', 'admin'];
const SESSION_DAYS = 90; // une tablette doit rester connectée longtemps hors réseau

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const fail = (status, message) => {
  throw new HttpError(status, message);
};

export function createApp(db = openDb()) {
  const q = (sql) => db.prepare(sql);
  const now = () => new Date().toISOString();
  const epoch = () => q("SELECT v FROM info WHERE k = 'epoch'").get().v;
  const log = (who, what) => q('INSERT INTO activity (id, at, who, what) VALUES (?, ?, ?, ?)').run(randomUUID(), now(), who, what);

  // ───── authentification ─────
  function login({ username, password }) {
    const u = q('SELECT * FROM users WHERE username = ?').get(String(username ?? '').trim().toLowerCase());
    const expected = u ? Buffer.from(u.pw_hash, 'hex') : Buffer.alloc(32);
    const given = scryptSync(String(password ?? ''), u ? u.pw_salt : 'x', 32);
    if (!u || !timingSafeEqual(expected, given)) fail(401, 'Identifiant ou mot de passe incorrect');
    const token = randomBytes(32).toString('hex');
    q('INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)').run(token, u.id, now());
    return { token, user: publicUser(u) };
  }
  const publicUser = (u) => ({ id: u.id, username: u.username, name: u.name, team: u.team, role: u.role });

  function auth(req) {
    const m = /^Bearer (.+)$/.exec(req.headers.authorization ?? '');
    if (!m) fail(401, 'Connexion requise');
    const row = q('SELECT u.*, s.created_at AS since FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?').get(m[1]);
    if (!row) fail(401, 'Session expirée, reconnectez-vous');
    if (Date.now() - Date.parse(row.since) > SESSION_DAYS * 864e5) {
      q('DELETE FROM sessions WHERE token = ?').run(m[1]);
      fail(401, 'Session expirée, reconnectez-vous');
    }
    return row;
  }
  const need = (u, roles) => {
    if (!roles.includes(u.role)) fail(403, 'Action non autorisée pour ce compte');
  };

  // ───── fiches ─────
  const toPoint = (r) => ({
    ...JSON.parse(r.data),
    version: r.version,
    sync: 'envoyee',
    validation: r.validation,
    supervisorComment: r.supervisor_comment,
  });

  /** Réception des fiches : fiche inconnue créée, même version ignorée, version plus récente remplace (RG9, RG10). */
  function push(user, body) {
    need(user, ['geologue', 'superviseur', 'admin']);
    const points = Array.isArray(body.points) ? body.points : [];
    const audit = Array.isArray(body.audit) ? body.audit : [];
    if (points.length > 500 || audit.length > 5000) fail(413, 'Lot trop gros, envoyez par paquets plus petits');
    const accepted = [];
    const unchanged = [];
    const rejected = [];

    tx(db, () => {
      for (const p of points) {
        try {
          if (!p || typeof p.id !== 'string' || !p.reference || !p.siteId || !p.position || !p.team) throw new Error('Fiche incomplète');
          if (!['prelevement', 'affleurement'].includes(p.kind)) throw new Error('Type de fiche inconnu');
          if (user.role === 'geologue' && p.team !== user.team) throw new Error('Fiche d’une autre équipe');
          const version = Number.isInteger(p.version) && p.version >= 1 ? p.version : 1;
          // Les champs décidés au siège ne viennent jamais de la tablette.
          const { sync, validation, supervisorComment, ...clean } = p;
          const json = JSON.stringify({ ...clean, version });
          const ex = q('SELECT version FROM geo_points WHERE id = ?').get(p.id);
          if (!ex) {
            if (p.kind === 'prelevement' && q(`SELECT 1 FROM geo_points WHERE site_id = ? AND reference = ? AND kind = 'prelevement'`).get(p.siteId, p.reference)) {
              throw new Error(`Référence ${p.reference} déjà utilisée par une autre fiche`);
            }
            q('INSERT INTO geo_points (id, reference, kind, site_id, team, version, data, device_id, received_at, seq) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(p.id, p.reference, p.kind, p.siteId, p.team, version, json, body.device ?? null, now(), nextSeq(db));
            accepted.push(p.id);
          } else if (version > ex.version) {
            q(`UPDATE geo_points SET reference = ?, version = ?, data = ?, validation = 'en_attente', supervisor_comment = NULL, device_id = ?, received_at = ?, seq = ? WHERE id = ?`).run(p.reference, version, json, body.device ?? null, now(), nextSeq(db), p.id);
            accepted.push(p.id);
          } else {
            unchanged.push(p.id);
          }
        } catch (e) {
          rejected.push({ id: p?.id ?? null, reason: e.message });
        }
      }
      const ins = q('INSERT OR IGNORE INTO audit_log (id, point_id, action, at, device, before, after, actor) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
      for (const a of audit) {
        if (a && a.id && a.pointId && a.action && a.at) ins.run(String(a.id), String(a.pointId), String(a.action), String(a.at), a.device ?? null, a.before ?? null, a.after ?? null, user.username);
      }
    });
    if (accepted.length) log(`Tablette ${body.device ?? user.team ?? ''}`.trim(), `${accepted.length} fiche${accepted.length > 1 ? 's' : ''} reçue${accepted.length > 1 ? 's' : ''} de ${user.name}`);
    return { accepted, unchanged, rejected, serverSeq: q(`SELECT v FROM meta WHERE k = 'seq'`).get().v, epoch: epoch() };
  }

  /** Retours du siège pour la tablette : décisions des fiches de son équipe changées depuis `since`. */
  function pull(user, url) {
    const since = Number(url.searchParams.get('since') ?? 0) || 0;
    const rows = user.role === 'geologue' ? q('SELECT id, version, validation, supervisor_comment, seq FROM geo_points WHERE team = ? AND seq > ? ORDER BY seq').all(user.team, since) : q('SELECT id, version, validation, supervisor_comment, seq FROM geo_points WHERE seq > ? ORDER BY seq').all(since);
    const serverSeq = q(`SELECT v FROM meta WHERE k = 'seq'`).get().v;
    return { decisions: rows.map((r) => ({ id: r.id, version: r.version, validation: r.validation, supervisorComment: r.supervisor_comment })), serverSeq, epoch: epoch() };
  }

  const listPoints = () => q('SELECT * FROM geo_points ORDER BY json_extract(data, \'$.collectedAt\') DESC').all().map(toPoint);

  function validate(user, { ids }) {
    need(user, VALIDATORS);
    if (!Array.isArray(ids) || !ids.length) fail(400, 'Aucune fiche choisie');
    let n = 0;
    tx(db, () => {
      for (const id of ids) {
        const r = q(`UPDATE geo_points SET validation = 'validee', supervisor_comment = NULL, seq = ? WHERE id = ? AND validation != 'validee'`).run(nextSeq(db), id);
        if (r.changes) {
          n += 1;
          q('INSERT INTO audit_log (id, point_id, action, at, device, actor) VALUES (?, ?, ?, ?, ?, ?)').run(randomUUID(), id, 'validation', now(), 'siege', user.username);
        }
      }
    });
    if (n) log(user.name, n > 1 ? `${n} fiches validées` : `Fiche ${q('SELECT reference FROM geo_points WHERE id = ?').get(ids[0])?.reference ?? ''} validée`);
    return { validated: n };
  }

  function requestFix(user, id, { comment }) {
    need(user, VALIDATORS);
    const c = String(comment ?? '').trim();
    if (!c) fail(400, 'Écrivez le message pour le géologue');
    const r = q(`UPDATE geo_points SET validation = 'a_corriger', supervisor_comment = ?, seq = ? WHERE id = ?`).run(c, nextSeq(db), id);
    if (!r.changes) fail(404, 'Fiche introuvable');
    q('INSERT INTO audit_log (id, point_id, action, at, device, actor) VALUES (?, ?, ?, ?, ?, ?)').run(randomUUID(), id, 'validation', now(), 'siege', user.username);
    log(user.name, `Correction demandée sur ${q('SELECT reference FROM geo_points WHERE id = ?').get(id).reference}`);
    return { ok: true };
  }

  // ───── collections du siège (villages, campagnes, publications) ─────
  const parse = (rows) => rows.map((r) => JSON.parse(r.data));
  function saveDoc(user, table, id, body, roles) {
    need(user, roles);
    if (!body || body.id !== id) fail(400, 'Identifiant incohérent');
    q(`INSERT INTO ${table} (id, data, updated_at) VALUES (?, ?, ?) ON CONFLICT (id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`).run(id, JSON.stringify(body), now());
    if (table === 'campaigns' && body.status === 'envoyee') log(user.name, `Message envoyé à ${body.villageIds?.length ?? 0} village${(body.villageIds?.length ?? 0) > 1 ? 's' : ''}`);
    return body;
  }

  // ───── signalements publics ─────
  const hits = new Map();
  function publicReport(ip, body) {
    const recent = (hits.get(ip) ?? []).filter((t) => Date.now() - t < 3600e3);
    if (recent.length >= 10) fail(429, 'Trop de signalements depuis cette connexion. Réessayez plus tard.');
    const village = String(body.village ?? '').trim();
    const message = String(body.message ?? '').trim();
    if (village.length < 2 || village.length > 120) fail(400, 'Indiquez votre village');
    if (message.length < 10 || message.length > 2000) fail(400, 'Décrivez le problème en quelques phrases');
    recent.push(Date.now());
    hits.set(ip, recent);
    const no = tx(db, () => {
      const n = 1001 + q('SELECT COUNT(*) AS n FROM reports').get().n;
      const t = `SIG-${n}`;
      q('INSERT INTO reports (tracking_no, village, reporter_name, reporter_phone, message, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(t, village, String(body.name ?? '').trim().slice(0, 120) || null, String(body.phone ?? '').trim().slice(0, 40) || null, message, now());
      return t;
    });
    log('Site public', `Nouveau signalement ${no} (${village})`);
    return { trackingNo: no };
  }

  // ───── routage ─────
  async function handle(req, res) {
    const url = new URL(req.url, 'http://x');
    const path = url.pathname.replace(/\/+$/, '');
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'GET, POST, PUT, OPTIONS' };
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
      if (m('POST', /^\/api\/v1\/auth\/login$/)) return send(200, login(body));
      if (m('POST', /^\/api\/v1\/public\/reports$/)) return send(201, publicReport(req.socket.remoteAddress ?? '?', body));

      if (!path.startsWith('/api/v1/')) fail(404, 'Introuvable');
      const user = auth(req);

      if (m('GET', /^\/api\/v1\/me$/)) return send(200, publicUser(user));
      if (m('GET', /^\/api\/v1\/reference$/)) return send(200, { site: parse(q('SELECT data FROM sites').all())[0], missions: parse(q('SELECT data FROM missions').all()) });
      if (m('POST', /^\/api\/v1\/sync\/push$/)) return send(200, push(user, body));
      if (m('GET', /^\/api\/v1\/sync\/pull$/)) return send(200, pull(user, url));

      // Tout le reste est réservé au siège.
      need(user, STAFF);
      if (m('GET', /^\/api\/v1\/points$/)) return send(200, listPoints());
      if (m('POST', /^\/api\/v1\/points\/validate$/)) return send(200, validate(user, body));
      if ((r = m('POST', /^\/api\/v1\/points\/([^/]+)\/fix$/))) return send(200, requestFix(user, decodeURIComponent(r[1]), body));
      if (m('GET', /^\/api\/v1\/villages$/)) return send(200, parse(q('SELECT data FROM villages').all()));
      if (m('GET', /^\/api\/v1\/campaigns$/)) return send(200, parse(q('SELECT data FROM campaigns ORDER BY updated_at DESC').all()));
      if (m('GET', /^\/api\/v1\/posts$/)) return send(200, parse(q('SELECT data FROM posts ORDER BY updated_at DESC').all()));
      if (m('GET', /^\/api\/v1\/activity$/)) return send(200, q('SELECT id, at, who, what FROM activity ORDER BY at DESC LIMIT 60').all());
      if (m('GET', /^\/api\/v1\/reports$/)) return send(200, q('SELECT id, tracking_no AS trackingNo, village, reporter_name AS name, reporter_phone AS phone, message, status, created_at AS createdAt FROM reports ORDER BY id DESC').all());
      if ((r = m('PUT', /^\/api\/v1\/campaigns\/([^/]+)$/))) return send(200, saveDoc(user, 'campaigns', decodeURIComponent(r[1]), body, VALIDATORS));
      if ((r = m('PUT', /^\/api\/v1\/posts\/([^/]+)$/))) return send(200, saveDoc(user, 'posts', decodeURIComponent(r[1]), body, STAFF));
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
  createApp().listen(port, '0.0.0.0', () => console.log(`API HeriTech sur http://localhost:${port}/api/v1 (base : ${process.env.DB_FILE || 'data/heritech.db'})`));
}
