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
ok((await call('GET', '/villages', null, kouame)).body.length === 5, '5 villages');
// Réseaux sociaux : Facebook et Instagram
{
  const later = new Date(Date.now() + 864e5).toISOString();
  const sp = { id: 'p-9', accounts: ['fb-1'], kind: 'affiche', template: 'chiffre', headline: 'Une semaine', figure: '42', caption: 'Texte', status: 'a_valider', publishAt: later };
  ok((await call('PUT', '/posts/p-9', sp, kouame)).status === 200, 'le superviseur propose une publication');
  ok((await call('PUT', '/posts/p-9', { ...sp, status: 'planifie' }, kouame)).status === 200, 'le superviseur peut aussi valider une publication');
  ok((await call('PUT', '/posts/p-8', { ...sp, id: 'p-8', accounts: [] }, bamba)).status === 400, 'au moins un réseau');
  ok((await call('PUT', '/posts/p-8', { ...sp, id: 'p-8', caption: 'x'.repeat(2300) }, bamba)).status === 400, 'texte trop long pour Instagram refusé');
  const acc = (await call('GET', '/social/accounts', null, bamba)).body;
  ok(acc.enabled === false && acc.accounts.length === 0, 'aucun compte, connexion non configurée');
  ok((await call('GET', '/social/connect', null, bamba)).status === 503, 'connexion Facebook refusée proprement sans application Meta');
  ok((await call('GET', '/social/accounts', null, koffi)).status === 403, 'géologue ne voit pas les comptes réseaux');
  ok((await call('DELETE', '/posts/p-9', null, bamba)).status === 200, 'publication supprimée');
}
{
  // Fausse API Meta : connexion, page avec Instagram relié, publication photo/vidéo, préparation Instagram.
  const meta = [];
  let igPolls = 0;
  const deletedOnMeta = [];
  const res = (j, status = 200) => ({ ok: status < 400, status, json: async () => j });
  const fake = async (url, o = {}) => {
    meta.push({ url, o });
    if (url.includes('/oauth/access_token') && url.includes('code=')) return res({ access_token: 'court' });
    if (url.includes('/oauth/access_token')) return res({ access_token: 'long' });
    if (url.includes('/me/accounts')) return res({ data: [{ id: '777', name: 'Lagune Exploration Afrique', access_token: 'page-tok', instagram_business_account: { id: '888', username: 'lagune.exploration' } }] });
    if (url.endsWith('/777/photos')) return res({ id: 'ph1', post_id: '777_11' });
    if (url.endsWith('/777/videos')) return res({ id: 'v1' });
    if (url.endsWith('/888/media')) return res({ id: 'cont1' });
    if (url.includes('/cont1?')) return res({ status_code: ++igPolls < 2 ? 'IN_PROGRESS' : 'FINISHED' });
    if (url.endsWith('/888/media_publish')) return res({ id: 'igm1' });
    // Après la publication : interactions, réponses, modification, suppression.
    const method = o.method ?? 'GET';
    if (deletedOnMeta.some((x) => url.includes(`/${x}?`) || url.endsWith(`/${x}`))) return res({ error: { code: 100, error_subcode: 33, message: 'Unsupported get request. Object does not exist' } }, 400);
    if (/\/(777|888)\?fields=id/.test(url)) return res({ id: 'ok' });
    if (url.includes('/777_11/reactions')) return res({ data: [], summary: { total_count: 5 } });
    if (url.includes('/777_11/comments')) return res({ data: [{ id: 'c1', from: { name: 'Awa K.' }, message: 'Bravo à l’équipe', created_time: '2026-11-29T20:10:00+0000', like_count: 2, comments: { data: [] } }], summary: { total_count: 1 } });
    if (url.includes('/777_11?')) return res({ id: '777_11' });
    if (url.endsWith('/777_11') && method === 'POST') return res({ success: true, body: o.body.get('message') });
    if (url.includes('/igm1/comments')) return res({ data: [{ id: 'ic1', username: 'koffi', text: 'Super', timestamp: '2026-11-29T20:11:00+0000' }] });
    if (url.includes('/igm1?')) return res({ permalink: 'https://www.instagram.com/p/abc/', like_count: 3, comments_count: 1 });
    if (url.endsWith('/c1/comments') && method === 'POST') return res({ id: 'r1' });
    if (url.endsWith('/ic1/replies') && method === 'POST') return res({ id: 'r2' });
    if (method === 'DELETE') return res({ success: true });
    return res({ error: { message: 'inconnu' } }, 400);
  };
  const env = { META_APP_ID: 'app', META_APP_SECRET: 'secret', PUBLIC_URL: 'https://api.lea.test', SIEGE_URL: 'https://siege.lea.test', SOCIAL_POLL_MS: '1' };
  const app = createApp(await openDb({ memory: true }), { env, fetchFn: fake });
  await new Promise((r) => app.listen(0, r));
  const b5 = `http://localhost:${app.address().port}/api/v1`;
  const req = async (method, path, body, tk) => {
    const x = await fetch(b5 + path, { method, redirect: 'manual', headers: { 'content-type': 'application/json', ...(tk ? { authorization: 'Bearer ' + tk } : {}) }, body: body ? JSON.stringify(body) : undefined });
    return { status: x.status, headers: x.headers, body: await x.json().catch(() => null) };
  };
  const tk = (await req('POST', '/auth/login', { username: 'bamba', password: 'heritech2026' })).body.token;
  const sup = (await req('POST', '/auth/login', { username: 'kouame', password: 'heritech2026' })).body.token;

  ok((await req('GET', '/social/connect', null, sup)).status === 200, 'le superviseur peut aussi connecter les comptes');
  const { url } = (await req('GET', '/social/connect', null, tk)).body;
  const state = new URL(url).searchParams.get('state');
  ok(url.startsWith('https://www.facebook.com/') && url.includes('instagram_content_publish') && url.includes(encodeURIComponent('https://api.lea.test/api/v1/social/callback')), 'lien « Se connecter avec Facebook »');
  let cb = await req('GET', '/social/callback?code=abc&state=faux');
  ok(cb.status === 302 && cb.headers.get('location').includes('connexion=erreur'), 'retour Facebook avec un état inconnu : refusé');
  cb = await req('GET', `/social/callback?code=abc&state=${state}`);
  ok(cb.status === 302 && cb.headers.get('location') === 'https://siege.lea.test/reseaux/comptes?connexion=ok', 'retour Facebook : connexion réussie, retour au siège');
  const accs = (await req('GET', '/social/accounts', null, tk)).body.accounts;
  ok(accs.length === 2 && accs.some((a) => a.id === 'fb-777' && a.name === 'Lagune Exploration Afrique') && accs.some((a) => a.id === 'ig-888' && a.name === '@lagune.exploration'), 'page Facebook et compte Instagram relié enregistrés');
  ok(accs.every((a) => !('token' in a)), 'le jeton de la page ne sort jamais du serveur');
  ok(meta.some((c) => c.url.includes('fb_exchange_token')), 'jeton longue durée demandé');

  const jpg = Buffer.from('ffd8ffe000104a464946', 'hex').toString('base64');
  const post = { id: 'p-1', accounts: ['fb-777', 'ig-888'], kind: 'affiche', template: 'chiffre', headline: 'Une semaine', figure: '42', caption: 'Une semaine de terrain #LEA', status: 'planifie', publishAt: new Date().toISOString() };
  ok((await req('PUT', '/posts/p-1', post, tk)).status === 200, 'la communication programme directement');
  ok((await req('POST', '/posts/p-1/publish', null, tk)).status === 409, 'pas de publication sans image');
  ok((await req('PUT', '/posts/p-1/media', { mime: 'text/html', data: jpg }, tk)).status === 400, 'format de média refusé');
  ok((await req('PUT', '/posts/p-1/media', { mime: 'image/jpeg', data: jpg }, tk)).status === 200, 'affiche envoyée au serveur');
  ok((await call('POST', '/posts/p-1/publish', null, koffi)).status !== 200, 'un géologue ne publie pas');
  const before = meta.length;
  const pub = (await req('POST', '/posts/p-1/publish', null, tk)).body;
  const calls = meta.slice(before);
  const photo = calls.find((c) => c.url.endsWith('/777/photos'));
  ok(photo && photo.o.body.get('access_token') === 'page-tok' && photo.o.body.get('message') === 'Une semaine de terrain #LEA' && photo.o.body.get('source').size === 10, 'Facebook : photo envoyée sur la page avec le texte');
  const cont = calls.find((c) => c.url.endsWith('/888/media'));
  const imageUrl = cont?.o.body.get('image_url') ?? '';
  ok(imageUrl.startsWith('https://api.lea.test/api/v1/public/media/') && cont.o.body.get('caption') === 'Une semaine de terrain #LEA', 'Instagram : conteneur créé avec l’adresse publique de l’image');
  ok(calls.some((c) => c.url.endsWith('/888/media_publish') && c.o.body.get('creation_id') === 'cont1') && igPolls >= 2, 'Instagram : attend que le média soit prêt, puis publie');
  ok(pub.status === 'publie' && pub.published['fb-777'].link === 'https://www.facebook.com/777_11' && pub.published['ig-888'].link === 'https://www.instagram.com/p/abc/', 'publication en ligne sur les deux comptes, avec les liens');
  const media = await fetch(b5 + imageUrl.replace('https://api.lea.test/api/v1', ''));
  ok(media.status === 200 && media.headers.get('content-type') === 'image/jpeg' && (await media.arrayBuffer()).byteLength === 10, 'Instagram peut télécharger l’image sans connexion');
  ok((await fetch(b5 + '/public/media/00000000-0000-0000-0000-000000000000')).status === 404, 'jeton de média inconnu : 404');
  ok((await req('PUT', '/posts/p-1', post, tk)).status === 409, 'publication en ligne : plus modifiable');

  // Programmation : une vidéo pour plus tard, puis l'heure arrive.
  const vid = { ...post, id: 'p-2', kind: 'video', accounts: ['fb-777'], publishAt: new Date(Date.now() + 3600e3).toISOString() };
  await req('PUT', '/posts/p-2', vid, tk);
  await req('PUT', '/posts/p-2/media', { mime: 'video/mp4', data: jpg }, tk);
  ok((await app.social.tick()) === 0, 'programmation : rien avant l’heure');
  await req('PUT', '/posts/p-2', { ...vid, publishAt: new Date(Date.now() - 1000).toISOString() }, tk);
  ok((await app.social.tick()) === 1, 'programmation : publiée à l’heure prévue');
  const v = meta.find((c) => c.url.endsWith('/777/videos'));
  ok(v && v.url.includes('graph-video.facebook.com') && v.o.body.get('description') === post.caption, 'Facebook : vidéo envoyée au point vidéo');
  const list = (await req('GET', '/posts', null, tk)).body;
  ok(list.find((p) => p.id === 'p-2').status === 'publie', 'vidéo programmée : en ligne');

  // Erreur Facebook : message clair, pas de nouvel essai automatique.
  const bad = { ...post, id: 'p-3', accounts: ['fb-777', 'ig-999'], publishAt: new Date(Date.now() - 1000).toISOString() };
  await req('PUT', '/posts/p-3', bad, tk);
  await req('PUT', '/posts/p-3/media', { mime: 'image/jpeg', data: jpg }, tk);
  await app.social.tick();
  const p3 = (await req('GET', '/posts', null, tk)).body.find((p) => p.id === 'p-3');
  ok(p3.status === 'planifie' && p3.published['fb-777'] && p3.errors['ig-999'] === 'Compte déconnecté' && p3.failedAt, 'un compte en échec n’empêche pas les autres');
  ok((await app.social.tick()) === 0, 'après une erreur : pas de nouvel essai automatique');

  // Interactions, réponses, modification du texte, suppression.
  let eg = (await req('GET', '/posts/p-1/engagement', null, tk)).body;
  ok(eg.accounts['fb-777'].likes === 5 && eg.accounts['fb-777'].comments[0].author === 'Awa K.' && eg.accounts['ig-888'].likes === 3 && eg.accounts['ig-888'].comments[0].author === '@koffi', 'interactions et commentaires lus sur Facebook et Instagram');
  ok((await req('POST', '/posts/p-1/reply', { accountId: 'fb-777', commentId: 'c1', message: 'Merci !' }, tk)).body.id === 'r1', 'réponse à un commentaire Facebook');
  ok((await req('POST', '/posts/p-1/reply', { accountId: 'ig-888', commentId: 'ic1', message: 'Merci !' }, tk)).body.id === 'r2' && meta.some((c) => c.url.endsWith('/ic1/replies')), 'réponse à un commentaire Instagram');
  ok((await req('POST', '/posts/p-1/reply', { accountId: 'fb-777', commentId: 'c1', message: '' }, tk)).status === 400, 'réponse vide refusée');
  const ed = (await req('POST', '/posts/p-1/caption', { caption: 'Nouveau texte' }, tk)).body;
  ok(ed.results['fb-777'] === 'ok' && /Instagram/.test(ed.results['ig-888']) && meta.some((c) => c.url.endsWith('/777_11') && c.o.method === 'POST' && c.o.body.get('message') === 'Nouveau texte'), 'texte modifié sur Facebook ; Instagram : message clair');
  ok((await req('GET', '/posts', null, tk)).body.find((p) => p.id === 'p-1').caption === 'Nouveau texte', 'nouveau texte gardé au siège');
  deletedOnMeta.push('igm1');
  eg = (await req('GET', '/posts/p-1/engagement', null, tk)).body;
  const p1 = (await req('GET', '/posts', null, tk)).body.find((p) => p.id === 'p-1');
  ok(eg.accounts['ig-888'].deleted && p1 && p1.accounts.length === 1 && !p1.published['ig-888'], 'supprimée sur Instagram : retirée d’ici pour Instagram seulement');
  deletedOnMeta.push('777_11');
  eg = (await req('GET', '/posts/p-1/engagement', null, tk)).body;
  ok(eg.deleted && !(await req('GET', '/posts', null, tk)).body.some((p) => p.id === 'p-1'), 'supprimée sur tous les réseaux : disparaît du siège');
  const before2 = meta.length;
  const del = (await req('DELETE', '/posts/p-2', null, tk)).body;
  ok(del.results['fb-777'] === 'ok' && meta.slice(before2).some((c) => c.url.endsWith('/v1') && c.o.method === 'DELETE') && !(await req('GET', '/posts', null, tk)).body.some((p) => p.id === 'p-2'), 'supprimer : retirée de Facebook et du siège');

  ok((await req('DELETE', '/social/accounts/fb-777', null, tk)).status === 200 && (await req('GET', '/social/accounts', null, tk)).body.accounts.length === 0, 'déconnecter la page retire aussi Instagram');
  app.close();
}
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
ok((await call('POST', '/voice/translate', { text: 'Bonjour' }, bamba)).status === 503, 'voix refusée proprement sans clé Djelia');
{
  const calls = [];
  const fake = async (url, o) => {
    calls.push({ url, o });
    if (url.includes('api.djelia.cloud') && url.endsWith('/chat/completions')) return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: 'I ni ce' } }] }) };
    if (url.includes('api.djelia.cloud') && url.endsWith('/audio/speech')) return { ok: true, status: 200, arrayBuffer: async () => (JSON.parse(o.body).response_format === 'opus' ? Buffer.from('OggS-voix') : Buffer.from('ID3-audio')) };
    if (url.endsWith('/media')) return { ok: true, status: 200, json: async () => ({ id: 'media-1' }) };
    return { ok: true, status: 200, json: async () => ({}) };
  };
  const voice = createApp(await openDb({ memory: true }), { env: { WHATSAPP_TOKEN: 't', WHATSAPP_PHONE_ID: '123', DJELIA_API_KEY: 'k' }, fetchFn: fake });
  await new Promise((r) => voice.listen(0, r));
  const b3 = `http://localhost:${voice.address().port}/api/v1`;
  const tk3 = (await (await fetch(b3 + '/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: 'bamba', password: 'heritech2026' }) })).json()).token;
  const post = async (p, b) => ({ status: 0, body: null, ...(await (async () => { const x = await fetch(b3 + p, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + tk3 }, body: JSON.stringify(b) }); return { status: x.status, body: await x.json() }; })()) });
  ok((await (await fetch(b3 + '/whatsapp/status', { headers: { authorization: 'Bearer ' + tk3 } })).json()).voice === true, 'état : voix activée avec la clé Djelia');
  let v = await post('/voice/translate', { text: 'Bonjour. Une équipe passera.' });
  ok(v.status === 200 && v.body.text === 'I ni ce' && JSON.parse(calls.at(-1).o.body).djelia.target_language === 'bam_Latn', 'traduction français vers bambara');
  ok((await post('/voice/translate', { text: '' })).status === 400, 'texte vide refusé');
  v = await post('/voice/speak', { text: 'I ni ce' });
  ok(v.status === 200 && Buffer.from(v.body.audio, 'base64').toString() === 'OggS-voix' && v.body.mime.startsWith('audio/ogg') && JSON.parse(calls.at(-1).o.body).voice === 'moussa', 'voix : note vocale ogg/opus renvoyée en base64');
  const before = calls.length;
  v = await post('/whatsapp/send', { audios: { Kouassikro: { data: Buffer.from('OggS-voix').toString('base64'), mime: 'audio/ogg; codecs=opus' } }, messages: [{ to: '07 00 00 00 01', audio: 'Kouassikro' }, { to: '07 00 00 00 02', audio: 'Kouassikro' }, { to: '07 00 00 00 03', text: 'Par écrit' }] });
  const sent = calls.slice(before);
  const sentMsgs = sent.filter((c) => c.url.endsWith('/messages')).map((c) => JSON.parse(c.o.body));
  ok(v.body.results.every((x) => x.ok) && sent.filter((c) => c.url.endsWith('/media')).length === 1 && sentMsgs.length === 3 && sentMsgs.filter((x) => x.type === 'audio').length === 2 && sentMsgs.filter((x) => x.type === 'text').length === 1 && sentMsgs.filter((x) => x.type === 'audio').every((x) => x.audio.id === 'media-1'), 'chaque personne reçoit soit la note vocale, soit le texte, jamais les deux');
  ok(sent.find((c) => c.url.endsWith('/media')).o.body.get('type') === 'audio/ogg', 'audio déposé chez WhatsApp au format note vocale (ogg)');
  v = await post('/whatsapp/send', { messages: [{ to: '07 00 00 00 01', audio: 'inconnue' }] });
  ok(v.body.results[0].ok === false && /Audio/.test(v.body.results[0].error), 'audio manquant : erreur claire, rien n’est envoyé');
  {
    const b4 = calls.length;
    v = await post('/whatsapp/send', { messages: [{ to: '07 00 00 00 01', voiceText: 'Bonjour Yao. Une équipe passera.' }] });
    v = await post('/whatsapp/send', { messages: [{ to: '07 00 00 00 02', voiceText: 'Bonjour Awa. Une équipe passera.' }] });
    const mine = calls.slice(b4);
    const asked = mine.filter((c) => c.url.endsWith('/chat/completions')).map((c) => JSON.parse(c.o.body).messages[0].content);
    const audioSent = mine.filter((c) => c.url.endsWith('/messages')).map((c) => JSON.parse(c.o.body));
    ok(v.body.results[0].ok && asked.length === 2 && asked[0].includes('Yao') && asked[1].includes('Awa') && audioSent.length === 2 && audioSent.every((x) => x.type === 'audio' && x.to), 'note vocale personnalisée : traduite, mise en voix et envoyée pour chaque personne');
    ok(!mine.some((c) => c.url.endsWith('/messages') && JSON.parse(c.o.body).type === 'text'), 'en note vocale, aucun texte n’est envoyé');
  }
  voice.close();
}
ok((await call('GET', '/reports', null, kouame)).body.length === 1, 'superviseur lit les signalements');
ok((await call('GET', '/reports')).status === 401, 'signalements non publics');
ok((await call('GET', '/activity', null, kouame)).body.length >= 4, 'journal d’activité alimenté');

server.close();
console.log(failed ? `\n${failed} test(s) en échec` : '\nTous les tests passent');
process.exit(failed ? 1 : 0);
