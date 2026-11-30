import { DEMO, call } from '~/api';
import { useSiege, now, type Post } from '~/store';
import { blobToBase64, renderImage, renderVideo } from '~/social';

/** La publication doit-elle partir tout de suite ? */
export const isDue = (p: Post) => p.status === 'planifie' && Date.parse(p.publishAt) <= Date.now();

/**
 * Enregistre une publication : crée l'affiche ou la vidéo, l'envoie au serveur, et publie tout de suite si c'est l'heure.
 * En mode démo, rien ne part : la publication est marquée en ligne dans le navigateur.
 */
export async function submitPost(p: Post, step: (msg: string) => void): Promise<Post> {
  if (DEMO) {
    const done = isDue(p) ? { ...p, status: 'publie' as const, published: Object.fromEntries(p.accounts.map((a) => [a, { at: now() }])) } : p;
    useSiege.getState().savePost(done);
    return done;
  }
  let media: Blob;
  if (p.kind === 'video') {
    step('Création de la vidéo… 0 %');
    media = (await renderVideo(p.design, (k) => step(`Création de la vidéo… ${Math.round(k * 100)} %`))).blob;
  } else {
    step('Création de l’affiche…');
    media = await renderImage(p.design);
  }
  step('Envoi au serveur…');
  await call('PUT', `/posts/${encodeURIComponent(p.id)}`, p);
  await call('PUT', `/posts/${encodeURIComponent(p.id)}/media`, { mime: media.type, data: await blobToBase64(media) });
  let out = p;
  if (isDue(p)) {
    step(p.kind === 'video' ? 'Publication… (Instagram peut prendre une minute pour une vidéo)' : 'Publication…');
    out = await call<Post>('POST', `/posts/${encodeURIComponent(p.id)}/publish`);
  }
  await useSiege.getState().load();
  return out;
}

/** Valide une publication proposée, puis la publie si son heure est passée. */
export async function approve(p: Post): Promise<Post> {
  const next: Post = { ...p, status: 'planifie' };
  if (DEMO) return submitPost(next, () => {});
  await call('PUT', `/posts/${encodeURIComponent(p.id)}`, next);
  const out = isDue(next) ? await call<Post>('POST', `/posts/${encodeURIComponent(p.id)}/publish`) : next;
  await useSiege.getState().load();
  return out;
}

/** Publie maintenant (ou réessaie après une erreur). */
export async function publishNow(p: Post): Promise<Post> {
  if (DEMO) return submitPost({ ...p, publishAt: now() }, () => {});
  if (Date.parse(p.publishAt) > Date.now()) await call('PUT', `/posts/${encodeURIComponent(p.id)}`, { ...p, publishAt: now() });
  const out = await call<Post>('POST', `/posts/${encodeURIComponent(p.id)}/publish`);
  await useSiege.getState().load();
  return out;
}

export async function removePost(id: string) {
  if (DEMO) return useSiege.getState().deletePost(id);
  await call('DELETE', `/posts/${encodeURIComponent(id)}`);
  await useSiege.getState().load();
}
