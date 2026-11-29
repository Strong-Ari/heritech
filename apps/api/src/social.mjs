// Réseaux sociaux : connexion de la page Facebook de LEA (et du compte Instagram relié), publication réelle.
//
// Ce qu'il faut sur le serveur :
//   META_APP_ID, META_APP_SECRET  application Meta (developers.facebook.com), produit « Facebook Login »
//   PUBLIC_URL                    adresse publique de cette API, ex. https://heritech.onrender.com
//                                 (Instagram va chercher l'image ou la vidéo à cette adresse)
//   SIEGE_URL                     adresse de la plateforme du siège, pour revenir après la connexion
//   META_LOGIN_CONFIG_ID          (facultatif) configuration « Facebook Login for Business », si l'application en demande une
//
// Le jeton de la page reste sur le serveur : il n'est jamais envoyé au navigateur.
import { randomBytes, randomUUID } from 'node:crypto';

const SCOPES = ['pages_show_list', 'pages_manage_posts', 'pages_read_engagement', 'business_management', 'instagram_basic', 'instagram_content_publish'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function createSocial({ db, env, fetchFn, log, now, fail }) {
  const rows = async (sql, params = []) => (await db.query(sql, params)).rows;
  const one = async (sql, params = []) => (await rows(sql, params))[0];
  const graph = () => env.META_GRAPH_URL ?? 'https://graph.facebook.com/v21.0';
  const port = env.PORT || 4000;
  const publicUrl = () => String(env.PUBLIC_URL || `http://localhost:${port}`).replace(/\/+$/, '');
  const siegeUrl = () => String(env.SIEGE_URL || 'http://localhost:5173').replace(/\/+$/, '');
  const enabled = () => Boolean(env.META_APP_ID && env.META_APP_SECRET);
  const redirectUri = () => `${publicUrl()}/api/v1/social/callback`;

  // ───── comptes ─────
  const strip = ({ token, ...rest }) => rest; // le jeton ne sort jamais du serveur
  const listAccounts = async () => (await rows("select data from public.social_accounts order by data->>'network', data->>'name'")).map((r) => strip(r.data));
  const account = async (id) => (await one('select data from public.social_accounts where id = $1', [id]))?.data;
  const saveAccount = (a) => db.query('insert into public.social_accounts (id, data, updated_at) values ($1, $2::jsonb, $3) on conflict (id) do update set data = excluded.data, updated_at = excluded.updated_at', [a.id, JSON.stringify(a), now()]);

  async function disconnect(user, id) {
    const r = await db.query('delete from public.social_accounts where id = $1', [id]);
    if (!r.count) fail(404, 'Compte introuvable');
    // Une page Facebook déconnectée emporte le compte Instagram relié.
    if (id.startsWith('fb-')) await db.query("delete from public.social_accounts where data->>'pageId' = $1", [id.slice(3)]);
    await log(user.name, 'Compte réseau déconnecté');
    return { ok: true };
  }

  // ───── connexion « Se connecter avec Facebook » ─────
  const states = new Map(); // état OAuth -> { user, exp }
  function connectUrl(user) {
    if (!enabled()) fail(503, 'La connexion Facebook n’est pas configurée sur le serveur (META_APP_ID, META_APP_SECRET).');
    const state = randomBytes(16).toString('hex');
    states.set(state, { user: user.name, exp: Date.now() + 10 * 60e3 });
    // Application Meta de type « Entreprise » (Facebook Login for Business) : les autorisations viennent d'une configuration.
    const perms = env.META_LOGIN_CONFIG_ID ? { config_id: env.META_LOGIN_CONFIG_ID } : { scope: SCOPES.join(',') };
    const q = new URLSearchParams({ client_id: env.META_APP_ID, redirect_uri: redirectUri(), state, response_type: 'code', ...perms });
    return { url: `https://www.facebook.com/v21.0/dialog/oauth?${q}` };
  }

  const getJson = async (url) => {
    const r = await fetchFn(url);
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.error) throw new Error(j?.error?.message ?? `Erreur ${r.status}`);
    return j;
  };

  /** Retour de Facebook après connexion : on garde chaque page et son compte Instagram, puis on revient au siège. */
  async function callback(url) {
    const back = (status, msg) => `${siegeUrl()}/reseaux/comptes?connexion=${status}${msg ? '&msg=' + encodeURIComponent(msg) : ''}`;
    const st = states.get(url.searchParams.get('state') ?? '');
    states.delete(url.searchParams.get('state') ?? '');
    if (!st || st.exp < Date.now()) return back('erreur', 'Lien de connexion expiré, recommencez.');
    if (url.searchParams.get('error')) return back('annulee');
    try {
      const q = (p) => new URLSearchParams({ client_id: env.META_APP_ID, client_secret: env.META_APP_SECRET, ...p });
      const short = await getJson(`${graph()}/oauth/access_token?${q({ redirect_uri: redirectUri(), code: url.searchParams.get('code') ?? '' })}`);
      // Jeton longue durée : les jetons de page qui en découlent n'expirent pas.
      const long = await getJson(`${graph()}/oauth/access_token?${q({ grant_type: 'fb_exchange_token', fb_exchange_token: short.access_token })}`);
      const pages = await getJson(`${graph()}/me/accounts?${new URLSearchParams({ fields: 'id,name,access_token,instagram_business_account{id,username}', access_token: long.access_token })}`);
      const list = pages.data ?? [];
      if (!list.length) return back('erreur', 'Aucune page Facebook trouvée sur ce compte. Il faut être administrateur de la page de LEA.');
      for (const p of list) {
        await saveAccount({ id: `fb-${p.id}`, network: 'facebook', name: p.name, pageId: p.id, token: p.access_token, connectedAt: now(), connectedBy: st.user });
        const ig = p.instagram_business_account;
        if (ig?.id) await saveAccount({ id: `ig-${ig.id}`, network: 'instagram', name: ig.username ? `@${ig.username}` : p.name, igId: ig.id, pageId: p.id, token: p.access_token, connectedAt: now(), connectedBy: st.user });
      }
      await log(st.user, `Page Facebook connectée : ${list.map((p) => p.name).join(', ')}`);
      return back('ok');
    } catch (e) {
      return back('erreur', e.message);
    }
  }

  // ───── médias : l'affiche ou la vidéo, créée au siège, gardée ici ─────
  async function saveMedia(postId, body) {
    const bytes = Buffer.from(String(body?.data ?? ''), 'base64');
    const mime = String(body?.mime ?? '').split(';')[0];
    if (!['image/jpeg', 'image/png', 'video/mp4', 'video/webm'].includes(mime)) fail(400, 'Format de média non accepté');
    if (!bytes.length || bytes.length > 15e6) fail(400, 'Média vide ou trop gros');
    const token = randomUUID();
    await db.query('insert into public.post_media (post_id, token, mime, bytes, created_at) values ($1, $2, $3, $4, $5) on conflict (post_id) do update set token = excluded.token, mime = excluded.mime, bytes = excluded.bytes, created_at = excluded.created_at', [postId, token, mime, bytes, now()]);
    return { ok: true, size: bytes.length };
  }
  /** Lecture publique par jeton (Instagram télécharge le média à cette adresse). */
  async function readMedia(token) {
    const m = await one('select mime, bytes from public.post_media where token = $1', [token]);
    if (!m) fail(404, 'Introuvable');
    return { mime: m.mime, bytes: Buffer.from(m.bytes) };
  }

  // ───── publication ─────
  const postForm = async (url, fields, file) => {
    const form = new FormData();
    for (const [k, v] of Object.entries(fields)) form.append(k, v);
    if (file) form.append('source', new Blob([file.bytes], { type: file.mime }), file.name);
    const r = await fetchFn(url, { method: 'POST', body: form });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.error) throw new Error(j?.error?.error_user_msg ?? j?.error?.message ?? `Erreur ${r.status}`);
    return j;
  };

  async function toFacebook(acc, post, media) {
    const video = media.mime.startsWith('video/');
    const base = video ? graph().replace('graph.facebook.com', 'graph-video.facebook.com') : graph();
    const ext = media.mime.split('/')[1].replace('jpeg', 'jpg');
    const j = await postForm(`${base}/${acc.pageId}/${video ? 'videos' : 'photos'}`, { access_token: acc.token, [video ? 'description' : 'message']: post.caption }, { ...media, name: `lea.${ext}` });
    const id = j.post_id ?? j.id;
    return video ? `https://www.facebook.com/${acc.pageId}/videos/${j.id}` : `https://www.facebook.com/${id}`;
  }

  async function toInstagram(acc, post, media, mediaToken) {
    const video = media.mime.startsWith('video/');
    if (!video && media.mime !== 'image/jpeg') throw new Error('Instagram n’accepte que les images JPEG');
    const src = `${publicUrl()}/api/v1/public/media/${mediaToken}`;
    if (/localhost|127\.0\.0\.1/.test(src) && !env.ALLOW_LOCAL_MEDIA_URL) throw new Error('Instagram doit pouvoir télécharger le média : l’API doit être en ligne (PUBLIC_URL), pas sur localhost.');
    const c = await postForm(`${graph()}/${acc.igId}/media`, { access_token: acc.token, caption: post.caption.slice(0, 2200), ...(video ? { media_type: 'REELS', video_url: src } : { image_url: src }) });
    // Instagram prépare le média de son côté : on attend qu'il soit prêt (jusqu'à 5 minutes pour une vidéo).
    for (let i = 0; i < (video ? 60 : 12); i++) {
      const s = await getJson(`${graph()}/${c.id}?${new URLSearchParams({ fields: 'status_code,status', access_token: acc.token })}`);
      if (s.status_code === 'FINISHED') break;
      if (s.status_code === 'ERROR' || s.status_code === 'EXPIRED') throw new Error(`Instagram a refusé le média${s.status ? ' : ' + s.status : ''}`);
      await sleep(Number(env.SOCIAL_POLL_MS ?? 5000));
    }
    const p = await postForm(`${graph()}/${acc.igId}/media_publish`, { access_token: acc.token, creation_id: c.id });
    const link = await getJson(`${graph()}/${p.id}?${new URLSearchParams({ fields: 'permalink', access_token: acc.token })}`).catch(() => ({}));
    return link.permalink ?? 'https://www.instagram.com/';
  }

  const busy = new Set();
  /** Publie la publication sur chaque compte où elle n'est pas encore. Une erreur sur un compte n'empêche pas les autres. */
  async function publish(postId, who = 'Programmation') {
    if (busy.has(postId)) return { busy: true };
    busy.add(postId);
    try {
      const post = (await one('select data from public.posts where id = $1', [postId]))?.data;
      if (!post) fail(404, 'Publication introuvable');
      if (post.status !== 'planifie') fail(409, 'La publication doit d’abord être validée');
      const m = await one('select token, mime, bytes from public.post_media where post_id = $1', [postId]);
      if (!m) fail(409, 'L’image ou la vidéo manque : recréez la publication.');
      const media = { mime: m.mime, bytes: Buffer.from(m.bytes) };
      const published = { ...(post.published ?? {}) };
      const errors = {};
      for (const id of post.accounts ?? []) {
        if (published[id]) continue;
        const acc = await account(id);
        try {
          if (!acc) throw new Error('Compte déconnecté');
          const link = acc.network === 'facebook' ? await toFacebook(acc, post, media) : await toInstagram(acc, post, media, m.token);
          published[id] = { at: now(), link };
          await log(who, `Publiée sur ${acc.network === 'facebook' ? 'Facebook' : 'Instagram'} : « ${post.headline} »`);
        } catch (e) {
          errors[id] = e.message;
        }
      }
      const done = (post.accounts ?? []).every((id) => published[id]);
      const next = { ...post, published, errors: Object.keys(errors).length ? errors : undefined, status: done ? 'publie' : 'planifie', failedAt: Object.keys(errors).length ? now() : undefined };
      await db.query('update public.posts set data = $1::jsonb, updated_at = $2 where id = $3', [JSON.stringify(next), now(), postId]);
      return next;
    } finally {
      busy.delete(postId);
    }
  }

  /** Programmation : chaque minute, publie ce qui est validé et dont l'heure est passée. Pas de nouvel essai automatique après une erreur. */
  async function tick() {
    const due = await rows("select id from public.posts where data->>'status' = 'planifie' and data->>'publishAt' <= $1 and data->>'failedAt' is null", [now()]);
    for (const { id } of due) await publish(id).catch((e) => console.error('Publication programmée', id, e.message));
    return due.length;
  }

  return { enabled, listAccounts, disconnect, connectUrl, callback, saveMedia, readMedia, publish, tick };
}
