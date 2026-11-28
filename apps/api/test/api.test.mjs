// Test de bout en bout de l'API sur une base en mémoire : node test/api.test.mjs
import { openDb } from '../src/db.mjs';
import { createApp } from '../src/server.mjs';

const server = createApp(await openDb({ memory: true }));
await new Promise((r) => server.listen(0, r));
const base = `http://localhost:${server.address().port}/api/v1`;

let failed = 0;
const ok = (c, m) => {
  console.log((c ? 'OK   ' : 'FAIL ') + m);
  if (!c) failed++;
};
const call = async (method, path, body, token) => {
  const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json().catch(() => null) };
};
const login = async (u) => (await call('POST', '/auth/login', { username: u, password: 'heritech2026' })).body.token;

const koffi = await login('koffi');
const traore = await login('traore');
const kouame = await login('kouame');
const bamba = await login('bamba');
ok((await call('POST', '/auth/login', { username: 'koffi', password: 'faux' })).status === 401, 'mauvais mot de passe refusé');

const pt = (id, extra = {}) => ({ id, reference: 'ANT-E2-' + id, kind: 'prelevement', missionId: 'm-geo-07', siteId: 'site-anta', team: 'E2', geologist: 'A. Koffi', collectedAt: '2026-11-20T09:00:00Z', position: { easting: 1, northing: 2 }, soil: { depthCm: 60 }, comment: '', photos: [], version: 1, sync: 'a_synchroniser', validation: 'validee', ...extra });
const audit = [{ id: 'au1', pointId: 'a', action: 'creation', at: '2026-11-20T09:05:00Z', device: 'TAB', before: null, after: '{}' }];

let r = await call('POST', '/sync/push', { device: 'TAB-E2-01', points: [pt('a'), pt('b')], audit }, koffi);
ok(r.body.accepted.length === 2, 'push initial : 2 fiches');
r = await call('POST', '/sync/push', { device: 'TAB-E2-01', points: [pt('a'), pt('b')], audit }, koffi);
ok(r.body.accepted.length === 0 && r.body.unchanged.length === 2, 'push répété : idempotent');
let all = (await call('GET', '/points', null, kouame)).body;
ok(all.length === 2, 'pas de doublon');
ok(all.every((p) => p.validation === 'en_attente'), 'la tablette ne peut pas se valider elle-même');

r = await call('POST', '/sync/push', { points: [pt('c', { team: 'E3', reference: 'X' })] }, koffi);
ok(r.body.rejected.length === 1, 'autre équipe refusée');
r = await call('POST', '/sync/push', { points: [pt('d', { reference: 'ANT-E2-a' })] }, koffi);
ok(r.body.rejected.length === 1, 'référence en double refusée');

ok((await call('POST', '/points/validate', { ids: ['a'] }, koffi)).status === 403, 'géologue ne peut pas valider');
ok((await call('POST', '/points/validate', { ids: ['a'] }, kouame)).body.validated === 1, 'superviseur valide');
ok((await call('POST', '/points/b/fix', { comment: 'Profondeur à confirmer' }, kouame)).status === 200, 'superviseur demande une correction');

r = await call('GET', '/sync/pull?since=0', null, koffi);
const dec = Object.fromEntries(r.body.decisions.map((d) => [d.id, d]));
ok(dec.a.validation === 'validee' && dec.b.validation === 'a_corriger' && dec.b.supervisorComment === 'Profondeur à confirmer', 'pull : décisions reçues par la tablette');
const cursor = r.body.serverSeq;
ok(typeof r.body.epoch === 'string' && r.body.epoch.length > 8, 'pull donne l’identifiant de la base');
ok((await call('GET', '/sync/pull?since=' + cursor, null, koffi)).body.decisions.length === 0, 'pull incrémental : rien de neuf');
ok((await call('GET', '/sync/pull?since=0', null, traore)).body.decisions.length === 0, 'autre équipe ne voit rien');

await call('POST', '/sync/push', { points: [pt('a'), pt('b')] }, koffi);
all = (await call('GET', '/points', null, kouame)).body;
ok(all.find((p) => p.id === 'a').validation === 'validee', 'renvoi même version : décision conservée');
await call('POST', '/sync/push', { points: [pt('b', { version: 2, soil: { depthCm: 80 } })] }, koffi);
const b = (await call('GET', '/points', null, kouame)).body.find((p) => p.id === 'b');
ok(b.version === 2 && b.validation === 'en_attente' && b.supervisorComment === null && b.soil.depthCm === 80, 'version 2 : à revalider');
ok((await call('GET', '/sync/pull?since=' + cursor, null, koffi)).body.decisions.some((d) => d.id === 'b' && d.version === 2), 'pull voit la nouvelle version');

ok((await call('GET', '/points', null, koffi)).status === 403, 'géologue ne lit pas toutes les fiches');
ok((await call('GET', '/points')).status === 401, 'sans connexion : 401');
ok((await call('POST', '/sync/push', { points: [pt('z')] }, bamba)).status === 403, 'communication ne peut pas envoyer de fiches');

const camp = { id: 'c-1', title: 'Passage', message: 'Bonjour', date: '2026-12-01', status: 'envoyee', recipients: [{ contactId: 'k-1', name: 'M. Yao', locality: 'Kouassikro', whatsapp: '2250700000001', sentAt: '2026-11-28T10:00:00Z' }] };
ok((await call('PUT', '/campaigns/c-1', camp, bamba)).status === 200 && (await call('GET', '/campaigns', null, kouame)).body.length === 1, 'la communication enregistre un envoi WhatsApp');
ok((await call('PUT', '/campaigns/c-1', camp, koffi)).status === 403, 'géologue ne peut pas écrire aux relais');
const ct = { id: 'k-1', locality: 'Kouassikro', title: 'Président des jeunes', name: 'M. Yao B.', whatsapp: '07 00 00 00 01' };
r = await call('PUT', '/contacts/k-1', ct, bamba);
ok(r.status === 200 && r.body.whatsapp === '2250700000001', 'relais enregistré, numéro mis au format international');
ok((await call('PUT', '/contacts/k-2', { ...ct, id: 'k-2', whatsapp: '12' }, bamba)).status === 400, 'numéro invalide refusé');
ok((await call('PUT', '/contacts/k-3', { ...ct, id: 'k-3', name: '' }, bamba)).status === 400, 'nom obligatoire');
ok((await call('GET', '/contacts', null, kouame)).body.length === 1, 'liste des relais');
ok((await call('GET', '/contacts', null, koffi)).status === 403, 'géologue ne lit pas les relais');
ok((await call('DELETE', '/contacts/k-1', null, bamba)).status === 200 && (await call('GET', '/contacts', null, kouame)).body.length === 0, 'relais supprimé');
ok((await call('PUT', '/posts/p-1', { id: 'p-1', network: 'linkedin', headline: 'x' }, bamba)).status === 200, 'communication enregistre une publication');
ok((await call('GET', '/villages', null, kouame)).body.length === 5, '5 villages');
ok((await call('GET', '/reference', null, koffi)).body.missions.length === 2, 'référentiel site et missions');

r = await call('POST', '/public/reports', { village: 'Kouassikro', message: 'Une fosse non rebouchée près de mon champ' });
ok(r.status === 201 && /^SIG-\d{4}$/.test(r.body.trackingNo), 'signalement public : ' + r.body.trackingNo);
ok((await call('POST', '/public/reports', { village: 'K', message: 'court' })).status === 400, 'signalement invalide refusé');
ok((await call('GET', '/whatsapp/status', null, bamba)).body.enabled === false, 'WhatsApp automatique désactivé sans clés');
ok((await call('POST', '/whatsapp/send', { messages: [{ to: '0700000001', text: 'Bonjour' }] }, bamba)).status === 503, 'envoi refusé proprement sans clés');
{
  const sent = [];
  const mock = createApp(await openDb({ memory: true }), { env: { WHATSAPP_TOKEN: 't', WHATSAPP_PHONE_ID: '123' }, fetchFn: async (url, o) => { sent.push({ url, body: JSON.parse(o.body) }); return { ok: true, status: 200, json: async () => ({}) }; } });
  await new Promise((r) => mock.listen(0, r));
  const b2 = `http://localhost:${mock.address().port}/api/v1`;
  const tk = (await (await fetch(b2 + '/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: 'bamba', password: 'heritech2026' }) })).json()).token;
  const rs = await (await fetch(b2 + '/whatsapp/send', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + tk }, body: JSON.stringify({ messages: [{ to: '07 00 00 00 01', text: 'Bonjour Yao' }, { to: '1', text: 'x' }] }) })).json();
  ok(rs.results[0].ok && sent.length === 1 && sent[0].body.to === '2250700000001' && sent[0].url.includes('/123/messages') && !rs.results[1].ok, 'envoi WhatsApp via l’API Cloud (simulée) : numéro normalisé, invalide refusé');
  mock.close();
}
ok((await call('GET', '/reports', null, kouame)).body.length === 1, 'superviseur lit les signalements');
ok((await call('GET', '/reports')).status === 401, 'signalements non publics');
ok((await call('GET', '/activity', null, kouame)).body.length >= 4, 'journal d’activité alimenté');

server.close();
console.log(failed ? `\n${failed} test(s) en échec` : '\nTous les tests passent');
process.exit(failed ? 1 : 0);
