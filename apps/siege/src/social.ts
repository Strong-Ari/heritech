/**
 * Réseaux sociaux du siège : réseaux, formats, modèles d'affiche, rendu (image et vidéo).
 * Une seule fonction de dessin (`draw`) sert à l'affiche (image fixe) et à chaque image de la vidéo :
 * ce qu'on voit dans l'aperçu est exactement ce qui sera publié.
 */
import { SITE, MISSIONS } from '@/data/seed';

// ───── réseaux et formats ─────
export type NetworkId = 'facebook' | 'instagram';
export type FormatId = 'carre' | 'portrait' | 'story';
export type MediaKind = 'affiche' | 'video';

export const FORMATS: Record<FormatId, { label: string; w: number; h: number }> = {
  carre: { label: 'Carré', w: 1080, h: 1080 },
  portrait: { label: 'Portrait', w: 1080, h: 1350 },
  story: { label: 'Vertical', w: 1080, h: 1920 },
};

export const NETWORKS: Record<NetworkId, { label: string; color: string }> = {
  facebook: { label: 'Facebook', color: '#1877F2' },
  instagram: { label: 'Instagram', color: '#C13584' },
};

/** Page Facebook ou compte Instagram connecté (le jeton reste sur le serveur). */
export interface SocialAccount {
  id: string;
  network: NetworkId;
  name: string;
  connectedAt?: string;
  connectedBy?: string;
}

// ───── modèles d'affiche ─────
export type TemplateId = 'chiffre' | 'progression' | 'annonce' | 'photo';
export const TEMPLATES: Record<Exclude<TemplateId, 'progression'>, string> = { chiffre: 'Chiffre', annonce: 'Annonce', photo: 'Photo' };

export interface Design {
  template: TemplateId;
  format: FormatId;
  headline: string; // titre
  figure: string; // chiffre (chiffre, progression)
  sub: string; // phrase sous le chiffre, ou détail de l'annonce
  date?: string; // annonce : date affichée
  place?: string; // annonce : lieu
  photo?: string; // photo : image en data URL (réduite)
  progress?: number; // progression : 0..1
}

// ───── idées tirées des données ─────
export interface Fact {
  id: string;
  template: TemplateId;
  headline: string;
  figure: string;
  sub: string;
  caption: string;
  progress?: number;
  date?: string;
  place?: string;
}

export const HASHTAGS = '#Exploration #Géologie #CôteDIvoire #LEA';

export function buildFacts(input: { pct: number; samples: number; localities: number; nextVisit?: { date: string; places: string[] } }): Fact[] {
  const { pct, samples, localities, nextVisit } = input;
  const facts: Fact[] = [
    { id: 'avancement', template: 'progression', progress: pct / 100, headline: 'La campagne de géochimie avance', figure: `${pct} %`, sub: 'de la grille de prélèvement réalisée', caption: `La campagne de géochimie du permis d’${SITE.name} avance : ${pct} % de la grille est réalisée. Chaque échantillon est géolocalisé sur tablette et vérifié au siège le jour même.` },
    { id: 'echantillons', template: 'chiffre', headline: 'Une semaine de terrain', figure: `${samples}`, sub: 'échantillons de sol prélevés et tracés', caption: `${samples} échantillons de sol prélevés par nos quatre équipes de géologues à ${SITE.name}. Du terrain au laboratoire, chaque sac garde sa référence et sa position.` },
    { id: 'localites', template: 'chiffre', headline: 'Informer avant de prospecter', figure: `${localities}`, sub: 'localités prévenues avant le passage des équipes', caption: `Avant chaque passage d’équipe, les responsables des localités voisines du permis sont prévenus par WhatsApp, par écrit ou en note vocale dans leur langue. ${localities} localités ont déjà été informées.` },
  ];
  if (nextVisit) {
    const d = new Date(nextVisit.date + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
    facts.push({ id: 'passage', template: 'annonce', headline: 'Passage d’une équipe de LEA', figure: '', sub: 'Prélèvements de sol. Les trous sont rebouchés le jour même, les cultures sont respectées.', date: d, place: nextVisit.places.join(', '), caption: `Une équipe de LEA passera près de ${nextVisit.places.join(', ')} à partir du ${d}. Les trous sont rebouchés le jour même. Une question ? Contactez votre relais communautaire.` });
  }
  return facts;
}

export const designFromFact = (f: Fact, format: FormatId): Design => ({ template: f.template, format, headline: f.headline, figure: f.figure, sub: f.sub, progress: f.progress, date: f.date, place: f.place });

/** Confidentialité : jamais de coordonnées, de références d'échantillon, de noms d'agents ni de teneurs. */
export function risks(text: string): string[] {
  return [
    /\b\d{6}\b/.test(text) && 'Le texte contient un nombre à 6 chiffres : peut-être une coordonnée UTM.',
    /ANT-[A-Z0-9]+-\d+/.test(text) && 'Le texte contient une référence d’échantillon.',
    /(Koffi|Yao|Traoré|N’Guessan|N'Guessan)/.test(text) && 'Le texte cite un géologue : demandez son accord.',
    /(g\/t|ppm|ppb|teneur)/i.test(text) && 'Le texte parle de teneurs : information réservée, à faire valider par la direction.',
  ].filter(Boolean) as string[];
}

// ───── rendu ─────
const BLUE = '#075697';
const DEEP = '#042f55';
const YELLOW = '#FFC800';
const DISPLAY = '"Bricolage Grotesque", Figtree, sans-serif';
const BODY = 'Figtree, sans-serif';

export interface Assets {
  logo: HTMLImageElement | null;
  photo: HTMLImageElement | null;
}

const loadImage = (src: string) =>
  new Promise<HTMLImageElement | null>((ok) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => ok(null);
    i.src = src;
  });

let logoP: Promise<HTMLImageElement | null> | null = null;
export async function loadAssets(d: Design): Promise<Assets> {
  logoP ??= loadImage('/brand/lea-logo-dark.png');
  await Promise.all([document.fonts.load(`800 80px ${DISPLAY}`), document.fonts.load(`600 40px ${BODY}`)]).catch(() => {});
  return { logo: await logoP, photo: d.template === 'photo' && d.photo ? await loadImage(d.photo) : null };
}

/** Durée de la vidéo (secondes). Les 2,5 dernières secondes : logo et signature. */
export const VIDEO_SECONDS = 12;
const OUTRO = 2.5;

const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = (x: number) => 1 - Math.pow(1 - clamp(x), 3);
/** Apparition entre a et b secondes (0 → 1). */
const at = (t: number, a: number, b: number) => ease((t - a) / (b - a));

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? cur + ' ' + w : w;
    if (ctx.measureText(next).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}

/** Texte sur plusieurs lignes ; renvoie la hauteur utilisée. */
function para(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, size: number, lh = 1.2, maxLines = 6) {
  const lines = wrap(ctx, text, maxW).slice(0, maxLines);
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * size * lh));
  return lines.length * size * lh;
}

/** Chiffre affiché pendant le décompte : « 58 % » compte de 0 à 58. */
function countUp(figure: string, k: number) {
  const m = /^(\D*)(\d+(?:[.,]\d+)?)(.*)$/.exec(figure);
  if (!m || k >= 1) return figure;
  const n = Number(m[2].replace(',', '.'));
  const v = n * k;
  const s = m[2].includes(',') || m[2].includes('.') ? v.toFixed(1).replace('.', ',') : String(Math.round(v));
  return m[1] + s + m[3];
}

function background(ctx: CanvasRenderingContext2D, w: number, h: number, t: number) {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, BLUE);
  g.addColorStop(1, DEEP);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // Courbes de niveau qui glissent doucement : un clin d'œil aux cartes topographiques des géologues.
  ctx.lineWidth = Math.max(2, w / 540);
  for (let k = 0; k < 11; k++) {
    ctx.strokeStyle = `rgba(255,255,255,${0.06 + (k % 3) * 0.03})`;
    ctx.beginPath();
    for (let x = -20; x <= w + 20; x += 30) {
      const y = h * 0.08 + k * (h * 0.085) + Math.sin(x / (w / 7.7) + k * 0.7 + t * 0.25) * (h * 0.03) + Math.sin(x / (w / 19) + k) * (h * 0.01);
      if (x === -20) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

/** Petit plan du permis : contour, grille prévue, points réalisés (qui apparaissent un à un en vidéo). */
function permitMap(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, progress: number, k: number) {
  const out = SITE.outline;
  const es = out.map((p) => p[0]);
  const ns = out.map((p) => p[1]);
  const e0 = Math.min(...es), e1 = Math.max(...es), n0 = Math.min(...ns), n1 = Math.max(...ns);
  const s = size / Math.max(e1 - e0, n1 - n0);
  const px = (e: number) => x + (e - e0) * s;
  const py = (n: number) => y + size - (n - n0) * s;
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = Math.max(2, size / 220);
  ctx.beginPath();
  out.forEach((p, i) => (i ? ctx.lineTo(px(p[0]), py(p[1])) : ctx.moveTo(px(p[0]), py(p[1]))));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  const nodes = MISSIONS[0].planned;
  // Les rangées du sud sont faites en premier (comme sur le terrain).
  const sorted = [...nodes].sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  const done = Math.round(sorted.length * clamp(progress));
  const shown = Math.round(done * clamp(k));
  const r = Math.max(3, size / 120);
  sorted.forEach((n, i) => {
    ctx.beginPath();
    ctx.arc(px(n[0]), py(n[1]), r, 0, Math.PI * 2);
    if (i < shown) {
      ctx.fillStyle = YELLOW;
      ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = Math.max(1.5, r / 3);
      ctx.stroke();
    }
  });
  ctx.restore();
}

function cover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, w: number, h: number, zoom: number) {
  const s = Math.max(w / img.width, h / img.height) * zoom;
  const iw = img.width * s, ih = img.height * s;
  ctx.drawImage(img, (w - iw) / 2, (h - ih) / 2, iw, ih);
}

/**
 * Dessine l'affiche à l'instant t (secondes). t = null : image fixe (tout est visible, pas de signature finale).
 */
export function draw(ctx: CanvasRenderingContext2D, d: Design, a: Assets, t: number | null) {
  const { w, h } = FORMATS[d.format];
  const still = t === null;
  const T = still ? 99 : t;
  const outro = still ? 0 : at(T, VIDEO_SECONDS - OUTRO, VIDEO_SECONDS - OUTRO + 0.6);
  const vert = h / w > 1.2;
  const wide = w / h > 1.5;
  const u = Math.min(w, h) / 1080; // unité : 1 à 1080 px
  const m = Math.round(70 * u * (wide ? 1.05 : 1)); // marge
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  ctx.textBaseline = 'alphabetic';

  // Fond
  if (d.template === 'photo' && a.photo) {
    cover(ctx, a.photo, w, h, 1 + (still ? 0 : 0.08 * clamp(T / VIDEO_SECONDS)));
    const g = ctx.createLinearGradient(0, h * 0.25, 0, h);
    g.addColorStop(0, 'rgba(4,47,85,0)');
    g.addColorStop(1, 'rgba(4,47,85,0.92)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  } else background(ctx, w, h, T);

  const enter = (a0: number) => (still ? 1 : at(T, a0, a0 + 0.7));
  const slide = (k: number) => (1 - k) * 40 * u;

  // En-tête : nom du permis
  {
    const k = enter(0.2);
    ctx.globalAlpha = k * (1 - outro);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = `600 ${Math.round(30 * u)}px ${BODY}`;
    ctx.fillText(`Permis ${SITE.name}`.toUpperCase(), m, m + 30 * u + slide(k));
    ctx.fillStyle = YELLOW;
    ctx.fillRect(m, m + 48 * u + slide(k), 90 * u * k, 6 * u);
  }

  const maxW = w - m * 2;
  ctx.globalAlpha = 1 - outro;

  if (d.template === 'chiffre' || d.template === 'progression') {
    const map = d.template === 'progression';
    const mapSize = map ? (wide ? h - m * 2.6 : vert ? w - m * 2 : w * 0.5) : 0;
    const mapX = wide ? w - m - mapSize : vert ? m : w - m - mapSize;
    const mapY = wide ? (h - mapSize) / 2 + 10 * u : vert ? h * 0.42 : h - m * 2.2 - mapSize;
    if (map) {
      const k = enter(0.6);
      ctx.globalAlpha = k * (1 - outro);
      permitMap(ctx, mapX, mapY + slide(k), mapSize, d.progress ?? 0, still ? 1 : at(T, 1.2, 6));
      ctx.globalAlpha = 1 - outro;
    }
    const textW = map && !vert ? mapX - m * 2 : maxW;
    const figSize = Math.round((wide ? 190 : map && !vert ? 190 : vert ? 300 : 260) * u);
    const figY = wide ? h * 0.52 : vert ? (map ? h * 0.3 : h * 0.47) : map ? h * 0.45 : h * 0.52;
    const k1 = enter(0.6);
    ctx.globalAlpha = k1 * (1 - outro);
    ctx.fillStyle = '#fff';
    let fs = figSize;
    ctx.font = `800 ${fs}px ${DISPLAY}`;
    const fig = still ? d.figure : countUp(d.figure, at(T, 0.8, 4.2));
    while (ctx.measureText(d.figure).width > textW && fs > 60) {
      fs -= 10;
      ctx.font = `800 ${fs}px ${DISPLAY}`;
    }
    ctx.fillText(fig, m - 4 * u, figY + slide(k1));
    const k2 = enter(2.2);
    ctx.globalAlpha = k2 * (1 - outro);
    ctx.font = `500 ${Math.round((wide ? 38 : 46) * u)}px ${BODY}`;
    const subH = para(ctx, d.sub, m, figY + 66 * u + slide(k2), textW, Math.round((wide ? 38 : 46) * u), 1.25, 3);
    const k3 = enter(3.4);
    ctx.globalAlpha = k3 * (1 - outro);
    ctx.fillStyle = YELLOW;
    ctx.font = `800 ${Math.round((wide ? 40 : 52) * u)}px ${DISPLAY}`;
    const hy = vert && map ? mapY + mapSize + 110 * u : figY + 66 * u + subH + 50 * u;
    para(ctx, d.headline, m, hy + slide(k3), textW, Math.round((wide ? 40 : 52) * u), 1.15, 3);
  } else if (d.template === 'annonce') {
    const k1 = enter(0.5);
    ctx.globalAlpha = k1 * (1 - outro);
    ctx.fillStyle = YELLOW;
    const ts = Math.round((wide ? 110 : vert ? 112 : 96) * u);
    const vs = Math.round((wide ? 64 : vert ? 66 : 58) * u);
    const ls = Math.round((wide ? 28 : 30) * u);
    const ss = Math.round((wide ? 40 : vert ? 46 : 42) * u);
    // Mesure d'abord, pour centrer le bloc entre l'en-tête et le logo.
    ctx.font = `800 ${ts}px ${DISPLAY}`;
    const tLines = wrap(ctx, d.headline, maxW).slice(0, 3);
    ctx.font = `800 ${vs}px ${DISPLAY}`;
    const cards = ([['Quand', d.date ?? ''], ['Où', d.place ?? '']] as const).filter(([, v]) => v).map(([l, v]) => ({ l, lines: wrap(ctx, v, maxW - 60 * u).slice(0, 2) }));
    const cardH = (n: number) => ls + 40 * u + n * vs * 1.15 + 14 * u;
    ctx.font = `500 ${ss}px ${BODY}`;
    const sLines = wrap(ctx, d.sub, maxW).slice(0, 4);
    const total = tLines.length * ts * 1.05 + 30 * u + cards.reduce((n, c) => n + cardH(c.lines.length) + 22 * u, 0) + 20 * u + sLines.length * ss * 1.3;
    const top = m + 90 * u;
    const bottom = h - m * 0.7 - 170 * u;
    let y = Math.max(top, top + (bottom - top - total) / 2) + ts * 0.85;
    ctx.fillStyle = YELLOW;
    ctx.font = `800 ${ts}px ${DISPLAY}`;
    tLines.forEach((l, i) => ctx.fillText(l, m, y + i * ts * 1.05 + slide(k1)));
    y += (tLines.length - 1) * ts * 1.05 + ts * 0.3 + 30 * u;
    cards.forEach((c, ci) => {
      const k = enter(1.4 + ci * 0.8);
      ctx.globalAlpha = k * (1 - outro);
      const ch = cardH(c.lines.length);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.beginPath();
      ctx.roundRect(m, y + slide(k), maxW, ch, 22 * u);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.font = `700 ${ls}px ${BODY}`;
      ctx.fillText(c.l.toUpperCase(), m + 30 * u, y + 20 * u + ls + slide(k));
      ctx.fillStyle = '#fff';
      ctx.font = `800 ${vs}px ${DISPLAY}`;
      c.lines.forEach((l, i) => ctx.fillText(l, m + 30 * u, y + 30 * u + ls + (i + 0.85) * vs * 1.15 + slide(k)));
      y += ch + 22 * u;
    });
    const k4 = enter(3.2);
    ctx.globalAlpha = k4 * (1 - outro);
    ctx.fillStyle = '#fff';
    ctx.font = `500 ${ss}px ${BODY}`;
    sLines.forEach((l, i) => ctx.fillText(l, m, y + 20 * u + (i + 0.85) * ss * 1.3 + slide(k4)));
  } else if (d.template === 'photo') {
    if (!a.photo) {
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.font = `600 ${Math.round(36 * u)}px ${BODY}`;
      ctx.fillText('Ajoutez une photo du terrain', m, h / 2);
    }
    const k1 = enter(0.8);
    ctx.globalAlpha = k1 * (1 - outro);
    ctx.fillStyle = '#fff';
    const ts = Math.round((wide ? 56 : 76) * u);
    ctx.font = `800 ${ts}px ${DISPLAY}`;
    const lines = wrap(ctx, d.headline, maxW).slice(0, 3);
    ctx.font = `500 ${Math.round(40 * u)}px ${BODY}`;
    const subLines = wrap(ctx, d.sub, maxW).slice(0, 3);
    const block = lines.length * ts * 1.08 + subLines.length * 40 * u * 1.3 + 30 * u;
    let y = h - m * (wide ? 1.4 : 2.4) - block + ts;
    ctx.font = `800 ${ts}px ${DISPLAY}`;
    lines.forEach((l, i) => ctx.fillText(l, m, y + i * ts * 1.08 + slide(k1)));
    y += lines.length * ts * 1.08 + 20 * u;
    const k2 = enter(2);
    ctx.globalAlpha = k2 * (1 - outro);
    ctx.fillStyle = YELLOW;
    ctx.font = `600 ${Math.round(40 * u)}px ${BODY}`;
    subLines.forEach((l, i) => ctx.fillText(l, m, y + i * 40 * u * 1.3 + slide(k2)));
  }

  // Pied : bande jaune et logo
  ctx.globalAlpha = 1;
  ctx.fillStyle = YELLOW;
  ctx.fillRect(0, h - 12 * u, w, 12 * u);
  if (a.logo && outro < 1) {
    // Avec la carte, le logo passe en haut à droite pour ne jamais la cacher.
    const top = d.template === 'progression';
    const lw = (top ? 190 : wide ? 230 : 250) * u;
    const lh = lw * (a.logo.height / a.logo.width);
    ctx.globalAlpha = (still ? 1 : at(T, 0.3, 1)) * (1 - outro);
    ctx.drawImage(a.logo, w - m - lw, top ? m * 0.6 : h - m * 0.7 - lh, lw, lh);
  }

  // Signature finale de la vidéo
  if (outro > 0) {
    ctx.globalAlpha = outro;
    ctx.fillStyle = DEEP;
    ctx.fillRect(0, 0, w, h);
    background(ctx, w, h, T);
    if (a.logo) {
      const lw = Math.min(w * 0.6, 620 * u) * (0.9 + 0.1 * outro);
      const lh = lw * (a.logo.height / a.logo.width);
      ctx.drawImage(a.logo, (w - lw) / 2, h / 2 - lh / 2 - 40 * u, lw, lh);
    }
    ctx.fillStyle = '#fff';
    ctx.font = `600 ${Math.round(34 * u)}px ${BODY}`;
    ctx.textAlign = 'center';
    ctx.fillText('Explorer avec les localités, en toute transparence', w / 2, h / 2 + 150 * u);
    ctx.fillStyle = YELLOW;
    ctx.fillRect(w / 2 - 60 * u, h / 2 + 180 * u, 120 * u, 6 * u);
    ctx.fillRect(0, h - 12 * u, w, 12 * u);
    ctx.textAlign = 'left';
  }
  ctx.restore();
}

const canvasFor = (d: Design) => {
  const c = document.createElement('canvas');
  c.width = FORMATS[d.format].w;
  c.height = FORMATS[d.format].h;
  return c;
};

/** Affiche en JPEG (seul format d'image accepté par Instagram). */
export async function renderImage(d: Design, type: 'image/png' | 'image/jpeg' = 'image/jpeg'): Promise<Blob> {
  const a = await loadAssets(d);
  const c = canvasFor(d);
  draw(c.getContext('2d')!, d, a, null);
  return new Promise((ok, ko) => c.toBlob((b) => (b ? ok(b) : ko(new Error('Image non créée'))), type, 0.9));
}

/** Petite vignette JPEG pour le calendrier (quelques ko). */
export async function renderThumb(d: Design): Promise<string> {
  const a = await loadAssets(d);
  const big = canvasFor(d);
  draw(big.getContext('2d')!, d, a, null);
  const s = 240 / Math.max(big.width, big.height);
  const c = document.createElement('canvas');
  c.width = Math.round(big.width * s);
  c.height = Math.round(big.height * s);
  c.getContext('2d')!.drawImage(big, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.75);
}

/** Format vidéo enregistrable par ce navigateur (MP4 si possible, sinon WebM). */
export function videoMime(): { mime: string; ext: 'mp4' | 'webm' } | null {
  if (typeof MediaRecorder === 'undefined') return null;
  for (const [mime, ext] of [['video/mp4;codecs=avc1.42E01F', 'mp4'], ['video/mp4', 'mp4'], ['video/webm;codecs=vp9', 'webm'], ['video/webm;codecs=vp8', 'webm'], ['video/webm', 'webm']] as const) {
    if (MediaRecorder.isTypeSupported(mime)) return { mime, ext };
  }
  return null;
}

/**
 * Vidéo générée automatiquement à partir de l'affiche : le chiffre compte, la carte se remplit, le logo signe.
 * Enregistrée en temps réel (12 s) dans le navigateur, sans serveur.
 */
export async function renderVideo(d: Design, onProgress?: (k: number) => void): Promise<{ blob: Blob; ext: 'mp4' | 'webm' }> {
  const fmt = videoMime();
  if (!fmt) throw new Error('Ce navigateur ne sait pas créer de vidéo. Utilisez Chrome ou Edge.');
  const a = await loadAssets(d);
  const c = canvasFor(d);
  const ctx = c.getContext('2d')!;
  draw(ctx, d, a, 0);
  const stream = c.captureStream(30);
  const rec = new MediaRecorder(stream, { mimeType: fmt.mime, videoBitsPerSecond: 4_000_000 });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise<void>((ok) => (rec.onstop = () => ok()));
  rec.start(250);
  const t0 = performance.now();
  await new Promise<void>((ok) => {
    // setInterval plutôt que requestAnimationFrame : la vidéo continue même si l'onglet passe en arrière-plan.
    const id = setInterval(() => {
      const t = (performance.now() - t0) / 1000;
      draw(ctx, d, a, Math.min(t, VIDEO_SECONDS));
      onProgress?.(clamp(t / VIDEO_SECONDS));
      if (t >= VIDEO_SECONDS) {
        clearInterval(id);
        ok();
      }
    }, 1000 / 30);
  });
  rec.stop();
  await done;
  stream.getTracks().forEach((tr) => tr.stop());
  return { blob: new Blob(chunks, { type: fmt.mime.split(';')[0] }), ext: fmt.ext };
}

/** Réduit une photo choisie par l'utilisateur (max 1600 px, JPEG) pour la garder dans la publication. */
export async function shrinkPhoto(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    if (!img) throw new Error('Image illisible');
    const s = Math.min(1, 1600 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * s);
    c.height = Math.round(img.height * s);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export const blobToBase64 = (b: Blob) =>
  new Promise<string>((ok, ko) => {
    const fr = new FileReader();
    fr.onload = () => ok(String(fr.result).split(',')[1] ?? '');
    fr.onerror = () => ko(fr.error);
    fr.readAsDataURL(b);
  });
