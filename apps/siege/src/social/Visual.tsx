import { forwardRef, useId, useMemo, type ReactNode } from 'react';
import type { Content, Layout, Theme } from './presets';

/**
 * Le moteur de visuels. Tout est en SVG pour être exporté en PNG net, aux
 * dimensions exactes de chaque réseau. Identité : charte LEA (bleu, jaune),
 * courbes de niveau des cartes topographiques et strates de sol aux couleurs
 * du code LEA.
 */

interface Palette { bg1: string; bg2: string; glow: string; ink: string; soft: string; accent: string; onAccent: string; line: string; lineOp: number; card: string; cardLine: string; dark: boolean }

export const THEMES: Record<Theme, Palette & { label: string }> = {
  nuit: { label: 'Nuit LEA', bg1: '#0b4277', bg2: '#03172b', glow: '#1c7fd6', ink: '#ffffff', soft: 'rgba(255,255,255,0.74)', accent: '#ffc800', onAccent: '#0b1118', line: '#ffffff', lineOp: 0.09, card: 'rgba(255,255,255,0.07)', cardLine: 'rgba(255,255,255,0.16)', dark: true },
  soleil: { label: 'Soleil', bg1: '#ffd84a', bg2: '#ffb800', glow: '#fff3b0', ink: '#0b1118', soft: 'rgba(11,17,24,0.72)', accent: '#075697', onAccent: '#ffffff', line: '#0b1118', lineOp: 0.1, card: 'rgba(255,255,255,0.38)', cardLine: 'rgba(11,17,24,0.14)', dark: false },
  papier: { label: 'Carnet', bg1: '#fbf7ef', bg2: '#ece2cf', glow: '#ffffff', ink: '#14202c', soft: '#4d5867', accent: '#075697', onAccent: '#ffffff', line: '#7a4e2d', lineOp: 0.13, card: 'rgba(255,255,255,0.7)', cardLine: 'rgba(122,78,45,0.2)', dark: false },
  terre: { label: 'Latérite', bg1: '#7a3a22', bg2: '#24100a', glow: '#c2642f', ink: '#f8efe2', soft: 'rgba(248,239,226,0.76)', accent: '#ffc800', onAccent: '#24100a', line: '#ffc800', lineOp: 0.09, card: 'rgba(255,255,255,0.07)', cardLine: 'rgba(255,200,0,0.2)', dark: true },
};

const DISPLAY = "'Bricolage Grotesque', 'Figtree', sans-serif";
const BODY = "'Figtree', sans-serif";
// Couleurs de sol du code LEA, du haut vers le bas d'un profil d'altération.
const STRATA = ['#f1e6c8', '#dcc27c', '#d9782d', '#a8322a', '#8c3b23', '#7a4e2d'];

/** Découpe un texte en lignes qui tiennent dans une largeur, en réduisant la taille si besoin. */
export function fit(text: string, maxW: number, maxH: number, size: number, min: number, lh = 1.12, cw = 0.53) {
  for (let s = size; s >= min; s -= Math.max(1, s * 0.04)) {
    const per = Math.max(4, Math.floor(maxW / (s * cw)));
    const lines: string[] = [];
    let cur = '';
    for (const word of text.split(/\s+/).filter(Boolean)) {
      if (!cur) cur = word;
      else if ((cur + ' ' + word).length <= per) cur += ' ' + word;
      else { lines.push(cur); cur = word; }
    }
    if (cur) lines.push(cur);
    if (lines.length * s * lh <= maxH || s - Math.max(1, s * 0.04) < min) return { size: s, lines, h: lines.length * s * lh, lh };
  }
  return { size: min, lines: [text], h: min * lh, lh };
}

function T({ x, y, t, fill, family = BODY, weight = 500, anchor = 'start', ls = 0, op }: { x: number; y: number; t: ReturnType<typeof fit>; fill: string; family?: string; weight?: number; anchor?: 'start' | 'middle' | 'end'; ls?: number; op?: number }) {
  return (
    <text x={x} y={y + t.size * 0.86} fill={fill} fillOpacity={op} fontFamily={family} fontWeight={weight} fontSize={t.size} textAnchor={anchor} letterSpacing={ls * t.size}>
      {t.lines.map((l, i) => <tspan key={i} x={x} dy={i ? t.size * t.lh : 0}>{l}</tspan>)}
    </text>
  );
}

/** Courbes de niveau fermées autour d'un sommet, comme sur une carte topo. */
function contours(cx: number, cy: number, r0: number, step: number, k: number, seed: number) {
  const out: string[] = [];
  for (let i = 0; i < k; i++) {
    const r = r0 + i * step;
    let d = '';
    for (let a = 0; a <= 72; a++) {
      const t = (a / 72) * Math.PI * 2;
      const wob = 1 + 0.09 * Math.sin(3 * t + seed + i * 0.35) + 0.05 * Math.sin(5 * t - seed * 1.7 + i * 0.2) + 0.03 * Math.sin(9 * t + i);
      d += (a ? 'L' : 'M') + (cx + Math.cos(t) * r * wob * 1.12).toFixed(1) + ' ' + (cy + Math.sin(t) * r * wob * 0.86).toFixed(1);
    }
    out.push(d + 'Z');
  }
  return out;
}

function strata(w: number, h: number, band: number) {
  const layers: { d: string; c: string }[] = [];
  const th = band / STRATA.length;
  STRATA.forEach((c, i) => {
    const y0 = h - band + i * th;
    let d = `M0 ${h} L0 ${y0}`;
    for (let x = 0; x <= w; x += w / 24) d += ` L${x.toFixed(1)} ${(y0 + Math.sin(x / (w / 5) + i * 1.3) * th * 0.45).toFixed(1)}`;
    layers.push({ d: d + ` L${w} ${h} Z`, c });
  });
  return layers;
}

export interface VisualProps { layout: Layout; theme: Theme; w: number; h: number; c: Content; logo: { dark: string; light: string }; fontCss?: string }

export const Visual = forwardRef<SVGSVGElement, VisualProps>(function Visual({ layout, theme, w, h, c, logo, fontCss }, ref) {
  const id = 'v' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const p = THEMES[theme];
  const L = w / h > 1.4; // paysage (LinkedIn, Facebook)
  const u = L ? h / 700 : w / 1080;
  const P = 76 * u;
  const band = 26 * u;
  const photo = layout === 'photo' && c.photo;
  const pal = photo ? { ...p, ink: '#ffffff', soft: 'rgba(255,255,255,0.82)' } : p;
  const rings = useMemo(() => contours(L ? w * 0.84 : w * 0.86, L ? h * 0.3 : h * 0.2, 40 * u, 46 * u, 14, w % 7), [w, h, u, L]);
  const layers = useMemo(() => strata(w, h, band), [w, h, band]);

  const lw = (L ? 150 : 190) * u;
  const top = P + 92 * u; // sous la pastille
  const foot = h - band - P * 0.45 - lw * 0.61 - 18 * u; // au-dessus du logo
  const box = { x: P, y: top, w: w - 2 * P, h: foot - top };

  let body: ReactNode = null;
  switch (layout) {
    case 'chiffre': body = <Chiffre {...{ c, p: pal, box, u, L }} />; break;
    case 'grille': body = <Grille {...{ c, p: pal, box, u, L }} />; break;
    case 'mosaique': body = <Mosaique {...{ c, p: pal, box, u, L }} />; break;
    case 'etapes': body = <Etapes {...{ c, p: pal, box, u, L }} />; break;
    case 'fiche': body = <Fiche {...{ c, p: pal, box, u, L }} />; break;
    case 'question': body = <Question {...{ c, p: pal, box, u, L }} />; break;
    case 'photo': body = <Photo {...{ c, p: pal, box, u, L }} />; break;
    case 'citation': body = <Citation {...{ c, p: pal, box, u, L }} fid={id} />; break;
  }

  const tag = c.tag.toUpperCase();
  const tagW = tag.length * 17.6 * u + 66 * u;
  const lg = p.dark || photo ? logo.dark : logo.light;

  return (
    <svg ref={ref} xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${w} ${h}`} width="100%" style={{ display: 'block', borderRadius: 10, boxShadow: 'var(--shadow-pop)' }}>
      <defs>
        {fontCss ? <style>{fontCss}</style> : null}
        <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stopColor={p.bg1} /><stop offset="1" stopColor={p.bg2} /></linearGradient>
        <radialGradient id={`${id}-glow`} cx={L ? 0.85 : 0.85} cy={L ? 0.25 : 0.15} r="0.65"><stop offset="0" stopColor={p.glow} stopOpacity={p.dark ? 0.55 : 0.6} /><stop offset="1" stopColor={p.glow} stopOpacity={0} /></radialGradient>
        <linearGradient id={`${id}-shade`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#000" stopOpacity="0.05" /><stop offset="0.45" stopColor="#000" stopOpacity="0.25" /><stop offset="1" stopColor="#000" stopOpacity="0.88" /></linearGradient>
        <filter id={`${id}-grain`} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" />
          <feColorMatrix values="0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0.55 0" />
        </filter>
        <clipPath id={`${id}-clip`}><rect width={w} height={h} /></clipPath>
      </defs>
      <g clipPath={`url(#${id}-clip)`}>
        <rect width={w} height={h} fill={`url(#${id}-bg)`} />
        {photo ? (
          <>
            <image href={c.photo} width={w} height={h} preserveAspectRatio="xMidYMid slice" />
            <rect width={w} height={h} fill={`url(#${id}-shade)`} />
          </>
        ) : (
          <>
            <rect width={w} height={h} fill={`url(#${id}-glow)`} />
            {rings.map((d, i) => <path key={i} d={d} fill="none" stroke={p.line} strokeOpacity={p.lineOp * (i % 5 === 0 ? 1.9 : 1)} strokeWidth={(i % 5 === 0 ? 2.4 : 1.4) * u} />)}
            {layout !== 'grille' ? <circle cx={L ? w * 0.84 : w * 0.86} cy={L ? h * 0.3 : h * 0.2} r={7 * u} fill={p.accent} fillOpacity={0.9} /> : null}
          </>
        )}
        <rect width={w} height={h} filter={`url(#${id}-grain)`} opacity={p.dark || photo ? 0.09 : 0.07} style={{ mixBlendMode: 'overlay' }} />

        {/* pastille */}
        <rect x={P} y={P} width={tagW} height={54 * u} rx={27 * u} fill={p.accent} />
        <circle cx={P + 26 * u} cy={P + 27 * u} r={6 * u} fill={p.onAccent} />
        <text x={P + 42 * u} y={P + 36 * u} fill={p.onAccent} fontFamily={BODY} fontWeight={700} fontSize={24 * u} letterSpacing={1.6 * u}>{tag}</text>

        {body}

        {/* pied : logo + signature, puis strates */}
        {lg ? <image href={lg} x={P - 6 * u} y={h - band - P * 0.45 - lw * 0.61} width={lw} height={lw * 0.61} /> : null}
        <text x={w - P} y={h - band - P * 0.45 - 28 * u} textAnchor="end" fill={pal.soft} fontFamily={BODY} fontWeight={600} fontSize={22 * u} letterSpacing={0.6 * u}>Lagune Exploration Afrique</text>
        <text x={w - P} y={h - band - P * 0.45 - 2 * u} textAnchor="end" fill={pal.soft} fillOpacity={0.75} fontFamily={BODY} fontWeight={500} fontSize={20 * u}>Exploration minière · Côte d’Ivoire</text>
        {layers.map((l, i) => <path key={i} d={l.d} fill={l.c} />)}
      </g>
    </svg>
  );
});

interface LP { c: Content; p: Palette; box: { x: number; y: number; w: number; h: number }; u: number; L: boolean }

function Chiffre({ c, p, box, u, L }: LP) {
  const fig = c.figure || '';
  if (L) {
    // Paysage : titre, puis le chiffre avec sa légende à droite, sur une ligne.
    const hl = fit(c.headline, box.w * 0.62, 120 * u, 54 * u, 34 * u, 1.08, 0.5);
    const figSize = Math.min(230 * u, (box.w * 0.5) / Math.max(1.6, fig.length * 0.58));
    const figW = fig.length * figSize * 0.56;
    const sub = fit(c.sub || '', Math.min(box.w * 0.42, box.w - figW - 60 * u), figSize * 0.9, 38 * u, 22 * u, 1.18);
    const total = hl.h + 18 * u + figSize * 0.82;
    const y0 = box.y + Math.max(0, (box.h - total) / 2);
    const fy = y0 + hl.h + 18 * u;
    const sx = box.x + figW + 34 * u;
    return (
      <g>
        <T x={box.x} y={y0} t={hl} fill={p.ink} family={DISPLAY} weight={700} ls={-0.01} />
        <text x={box.x - figSize * 0.04} y={fy + figSize * 0.78} fill={p.accent} fontFamily={DISPLAY} fontWeight={800} fontSize={figSize} letterSpacing={-0.045 * figSize}>{fig}</text>
        <rect x={sx} y={fy + figSize * 0.78 - sub.h - 26 * u} width={60 * u} height={7 * u} rx={3.5 * u} fill={p.accent} />
        <T x={sx} y={fy + figSize * 0.78 - sub.h + 2 * u} t={sub} fill={p.soft} weight={500} />
      </g>
    );
  }
  const hl = fit(c.headline, box.w, 150 * u, 64 * u, 36 * u, 1.08, 0.5);
  const figSize = Math.min(400 * u, box.w / Math.max(1.6, fig.length * 0.58));
  const sub = fit(c.sub || '', box.w * 0.92, 140 * u, 46 * u, 28 * u, 1.2);
  const total = hl.h + 20 * u + figSize * 0.95 + 26 * u + sub.h;
  const y0 = box.y + Math.max(0, (box.h - total) / 2) * 0.85;
  const fy = y0 + hl.h + 20 * u;
  return (
    <g>
      <T x={box.x} y={y0} t={hl} fill={p.ink} family={DISPLAY} weight={700} ls={-0.01} />
      <text x={box.x - figSize * 0.04} y={fy + figSize * 0.8} fill={p.accent} fontFamily={DISPLAY} fontWeight={800} fontSize={figSize} letterSpacing={-0.045 * figSize}>{fig}</text>
      <rect x={box.x} y={fy + figSize * 0.95} width={90 * u} height={8 * u} rx={4 * u} fill={p.accent} />
      <T x={box.x} y={fy + figSize * 0.95 + 26 * u} t={sub} fill={p.soft} weight={500} />
    </g>
  );
}

function Grille({ c, p, box, u, L }: LP) {
  const total = Math.max(1, c.total ?? 100);
  const done = Math.min(total, c.done ?? 0);
  const gx = L ? box.x + box.w * 0.5 : box.x;
  const gw = L ? box.w * 0.5 : box.w;
  const textH = L ? box.h : box.h * 0.42;
  const gy = L ? box.y : box.y + textH + 20 * u;
  const gh = L ? box.h : box.h - textH - 20 * u;
  const cols = Math.max(4, Math.round(Math.sqrt(total * (gw / gh))));
  const rows = Math.ceil(total / cols);
  const cell = Math.min(gw / cols, gh / rows);
  const ox = gx + (gw - cell * cols) / 2;
  const oy = gy + (gh - cell * rows) / 2;
  const dots: ReactNode[] = [];
  for (let i = 0; i < total; i++) {
    const r = rows - 1 - Math.floor(i / cols); // on remplit depuis le bas, comme sur le terrain
    const col = i % cols;
    const on = i < done;
    dots.push(<circle key={i} cx={ox + col * cell + cell / 2} cy={oy + r * cell + cell / 2} r={cell * (on ? 0.3 : 0.2)} fill={on ? p.accent : 'none'} stroke={on ? 'none' : p.soft} strokeOpacity={0.5} strokeWidth={Math.max(1, cell * 0.06)} />);
  }
  const tw = L ? box.w * 0.44 : box.w;
  const fig = c.figure || '';
  const figSize = Math.min(L ? 220 * u : 250 * u, tw / Math.max(1.6, fig.length * 0.58));
  const hl = fit(c.headline, tw, 140 * u, 52 * u, 32 * u, 1.08, 0.5);
  const sub = fit(c.sub || '', tw, 100 * u, 36 * u, 24 * u);
  const y0 = L ? box.y + (box.h - (hl.h + figSize + 30 * u + sub.h)) / 2 : box.y;
  return (
    <g>
      <rect x={ox - cell * 0.4} y={oy - cell * 0.4} width={cell * cols + cell * 0.8} height={cell * rows + cell * 0.8} rx={18 * u} fill={p.card} stroke={p.cardLine} strokeWidth={1.5 * u} />
      {dots}
      <T x={box.x} y={y0} t={hl} fill={p.ink} family={DISPLAY} weight={700} />
      <text x={box.x - figSize * 0.04} y={y0 + hl.h + figSize * 0.92} fill={p.accent} fontFamily={DISPLAY} fontWeight={800} fontSize={figSize} letterSpacing={-0.045 * figSize}>{fig}</text>
      <T x={box.x} y={y0 + hl.h + figSize + 24 * u} t={sub} fill={p.soft} />
    </g>
  );
}

function Mosaique({ c, p, box, u, L }: LP) {
  const items = (c.items ?? []).slice(0, 4);
  const hl = fit(c.headline, box.w * (L ? 0.7 : 1), 140 * u, 60 * u, 36 * u, 1.08, 0.5);
  const gy = box.y + hl.h + 36 * u;
  const gh = box.y + box.h - gy;
  const cols = L ? Math.max(1, items.length) : 2;
  const rows = Math.ceil(items.length / cols) || 1;
  const gap = 20 * u;
  const tw = (box.w - gap * (cols - 1)) / cols;
  const th = (gh - gap * (rows - 1)) / rows;
  return (
    <g>
      <T x={box.x} y={box.y} t={hl} fill={p.ink} family={DISPLAY} weight={700} />
      {items.map((it, i) => {
        const x = box.x + (i % cols) * (tw + gap);
        const y = gy + Math.floor(i / cols) * (th + gap);
        const vs = Math.min(th * 0.42, tw / Math.max(2, it.v.length * 0.6), 130 * u);
        const k = fit(it.k, tw - 56 * u, th - vs - 70 * u, 30 * u, 20 * u, 1.18);
        const hi = i === 0;
        return (
          <g key={i}>
            <rect x={x} y={y} width={tw} height={th} rx={22 * u} fill={hi ? p.accent : p.card} stroke={hi ? 'none' : p.cardLine} strokeWidth={1.5 * u} />
            <text x={x + 28 * u} y={y + 28 * u + vs * 0.9} fill={hi ? p.onAccent : p.ink} fontFamily={DISPLAY} fontWeight={800} fontSize={vs} letterSpacing={-0.03 * vs}>{it.v}</text>
            <T x={x + 28 * u} y={y + th - 28 * u - k.h} t={k} fill={hi ? p.onAccent : p.soft} weight={600} op={hi ? 0.85 : 1} />
          </g>
        );
      })}
    </g>
  );
}

function Etapes({ c, p, box, u, L }: LP) {
  const steps = c.steps ?? [];
  const act = c.active ?? 0;
  const hl = fit(c.headline, box.w * (L ? 0.75 : 1), 150 * u, 60 * u, 36 * u, 1.08, 0.5);
  const sy = box.y + hl.h + 40 * u;
  const n = steps.length;
  const R = 30 * u;
  const node = (i: number, x: number, y: number) => {
    const done = i < act, cur = i === act;
    return (
      <g key={'n' + i}>
        {cur ? <circle cx={x} cy={y} r={R * 1.75} fill={p.accent} fillOpacity={0.22} /> : null}
        <circle cx={x} cy={y} r={R} fill={done || cur ? p.accent : 'none'} stroke={done || cur ? 'none' : p.soft} strokeOpacity={0.6} strokeWidth={3 * u} />
        {done ? <path d={`M${x - R * 0.4} ${y} l${R * 0.28} ${R * 0.3} l${R * 0.52} ${-R * 0.6}`} fill="none" stroke={p.onAccent} strokeWidth={5 * u} strokeLinecap="round" strokeLinejoin="round" /> : <text x={x} y={y + R * 0.36} textAnchor="middle" fill={cur ? p.onAccent : p.soft} fontFamily={DISPLAY} fontWeight={800} fontSize={R}>{i + 1}</text>}
      </g>
    );
  };
  if (L) {
    const step = box.w / n;
    const y = sy + (box.y + box.h - sy) * 0.38;
    return (
      <g>
        <T x={box.x} y={box.y} t={hl} fill={p.ink} family={DISPLAY} weight={700} />
        <line x1={box.x + step / 2} y1={y} x2={box.x + step * (n - 0.5)} y2={y} stroke={p.soft} strokeOpacity={0.35} strokeWidth={4 * u} strokeDasharray={`${10 * u} ${10 * u}`} />
        <line x1={box.x + step / 2} y1={y} x2={box.x + step * (act + 0.5)} y2={y} stroke={p.accent} strokeWidth={6 * u} strokeLinecap="round" />
        {steps.map((s, i) => {
          const x = box.x + step * (i + 0.5);
          const t = fit(s, step - 10 * u, 80 * u, 30 * u, 20 * u, 1.1);
          return (
            <g key={i}>
              {node(i, x, y)}
              <T x={x} y={y + R * 2.2} t={t} anchor="middle" fill={i === act ? p.ink : p.soft} weight={i === act ? 800 : 600} family={i === act ? DISPLAY : BODY} />
              {i === act ? <text x={x} y={y - R * 2.3} textAnchor="middle" fill={p.accent} fontFamily={BODY} fontWeight={800} fontSize={20 * u} letterSpacing={2 * u}>EN COURS</text> : null}
            </g>
          );
        })}
      </g>
    );
  }
  const rowH = (box.y + box.h - sy) / n;
  const x = box.x + R * 1.3;
  return (
    <g>
      <T x={box.x} y={box.y} t={hl} fill={p.ink} family={DISPLAY} weight={700} />
      <line x1={x} y1={sy + rowH / 2} x2={x} y2={sy + rowH * (n - 0.5)} stroke={p.soft} strokeOpacity={0.35} strokeWidth={4 * u} strokeDasharray={`${10 * u} ${10 * u}`} />
      <line x1={x} y1={sy + rowH / 2} x2={x} y2={sy + rowH * (act + 0.5)} stroke={p.accent} strokeWidth={6 * u} strokeLinecap="round" />
      {steps.map((s, i) => {
        const y = sy + rowH * (i + 0.5);
        const cur = i === act;
        return (
          <g key={i}>
            {cur ? <rect x={x + R * 1.9} y={y - rowH * 0.36} width={box.w - R * 3.2} height={rowH * 0.72} rx={18 * u} fill={p.card} stroke={p.cardLine} strokeWidth={1.5 * u} /> : null}
            {node(i, x, y)}
            <text x={x + R * 2.6} y={y + (cur ? -2 : 13) * u} fill={cur ? p.ink : p.soft} fontFamily={cur ? DISPLAY : BODY} fontWeight={cur ? 800 : 600} fontSize={(cur ? 50 : 38) * u}>{s}</text>
            {cur ? <text x={x + R * 2.6} y={y + 36 * u} fill={p.accent} fontFamily={BODY} fontWeight={800} fontSize={22 * u} letterSpacing={2 * u}>EN COURS</text> : null}
          </g>
        );
      })}
    </g>
  );
}

/** Cristal stylisé, prisme hexagonal à facettes. */
function Crystal({ cx, cy, s, p }: { cx: number; cy: number; s: number; p: Palette }) {
  const pt = (x: number, y: number) => `${(cx + x * s).toFixed(1)},${(cy + y * s).toFixed(1)}`;
  const f = (pts: [number, number][], op: number) => <polygon points={pts.map(([x, y]) => pt(x, y)).join(' ')} fill={p.accent} fillOpacity={op} stroke={p.accent} strokeWidth={s * 0.012} strokeLinejoin="round" />;
  return (
    <g>
      <ellipse cx={cx} cy={cy + s * 0.62} rx={s * 0.55} ry={s * 0.08} fill="#000" fillOpacity={0.18} />
      {f([[-0.32, -0.25], [0, -0.75], [0, 0.55], [-0.32, 0.4]], 0.95)}
      {f([[0, -0.75], [0.32, -0.25], [0.32, 0.4], [0, 0.55]], 0.6)}
      {f([[-0.32, -0.25], [-0.5, -0.05], [-0.5, 0.3], [-0.32, 0.4]], 0.35)}
      {f([[0.32, -0.25], [0.5, -0.05], [0.5, 0.3], [0.32, 0.4]], 0.25)}
      <polyline points={[pt(-0.16, -0.4), pt(-0.16, 0.35)].join(' ')} stroke="#fff" strokeOpacity={0.5} strokeWidth={s * 0.02} strokeLinecap="round" />
    </g>
  );
}

function Fiche({ c, p, box, u, L }: LP) {
  const items = (c.items ?? []).slice(0, 4);
  const cs = L ? Math.min(box.h * 0.7, box.w * 0.24) : Math.min(250 * u, box.w * 0.3);
  const tx = L ? box.x + cs * 1.2 : box.x;
  const tw = L ? box.w - cs * 1.2 : box.w - cs * 1.05;
  const hl = fit(c.headline, tw, (L ? 120 : 190) * u, (L ? 60 : 76) * u, 36 * u, 1.04, 0.52);
  const bd = fit(c.body || '', tw, (L ? 110 : 220) * u, (L ? 26 : 34) * u, 20 * u, 1.32);
  const by = box.y + hl.h + 20 * u;
  const ry = Math.max(by + bd.h + 34 * u, L ? 0 : box.y + cs * 1.25);
  const rh = Math.min((L ? 46 : 84) * u, (box.y + box.h - ry) / Math.max(1, items.length));
  const iw = L ? tw : box.w;
  const G = c.glyph === 'goutte' ? Drop : Crystal;
  return (
    <g>
      {L ? <G cx={box.x + cs * 0.5} cy={box.y + box.h * 0.48} s={cs} p={p} /> : <G cx={box.x + box.w - cs * 0.48} cy={box.y + cs * 0.55} s={cs} p={p} />}
      <T x={tx} y={box.y} t={hl} fill={p.ink} family={DISPLAY} weight={800} ls={-0.015} />
      <T x={tx} y={by} t={bd} fill={p.soft} weight={500} />
      {items.map((it, i) => {
        const y = ry + i * rh;
        return (
          <g key={i}>
            <line x1={tx} y1={y} x2={tx + iw} y2={y} stroke={p.cardLine} strokeWidth={1.5 * u} />
            <text x={tx} y={y + rh * 0.62} fill={p.accent} fontFamily={BODY} fontWeight={800} fontSize={(L ? 17 : 22) * u} letterSpacing={1.8 * u}>{it.k.toUpperCase()}</text>
            <text x={tx + iw} y={y + rh * 0.62} textAnchor="end" fill={p.ink} fontFamily={BODY} fontWeight={600} fontSize={(L ? 21 : 30) * u}>{it.v}</text>
          </g>
        );
      })}
    </g>
  );
}

/** Goutte stylisée, pour les messages sur l'eau et la santé. */
function Drop({ cx, cy, s, p }: { cx: number; cy: number; s: number; p: Palette }) {
  const k = s * 0.42;
  return (
    <g>
      <ellipse cx={cx} cy={cy + s * 0.6} rx={s * 0.4} ry={s * 0.07} fill="#000" fillOpacity={0.18} />
      <path d={`M${cx} ${cy - k * 1.55} C ${cx + k * 0.2} ${cy - k * 0.9}, ${cx + k} ${cy - k * 0.1}, ${cx + k} ${cy + k * 0.45} A ${k} ${k} 0 0 1 ${cx - k} ${cy + k * 0.45} C ${cx - k} ${cy - k * 0.1}, ${cx - k * 0.2} ${cy - k * 0.9}, ${cx} ${cy - k * 1.55} Z`} fill={p.accent} />
      <path d={`M${cx - k * 0.55} ${cy + k * 0.35} A ${k * 0.6} ${k * 0.6} 0 0 0 ${cx - k * 0.1} ${cy + k * 0.95}`} fill="none" stroke="#fff" strokeOpacity={0.6} strokeWidth={s * 0.03} strokeLinecap="round" />
    </g>
  );
}

function Question({ c, p, box, u, L }: LP) {
  const qs = L ? box.h * 1.25 : box.w * 0.46;
  const tw = L ? box.w * 0.66 : box.w;
  const hw = L ? tw : box.w * 0.72;
  const hl = fit(c.headline, hw, (L ? 190 : 300) * u, (L ? 62 : 80) * u, 36 * u, 1.04, 0.5);
  const cy = box.y + Math.max(hl.h, L ? 0 : qs * 0.72) + 36 * u;
  const bd = fit(c.body || '', tw - 64 * u, box.y + box.h - cy - 60 * u, (L ? 28 : 36) * u, 20 * u, 1.34);
  return (
    <g>
      <text x={box.x + box.w + (L ? 20 : 10) * u} y={L ? box.y + box.h * 0.95 : box.y + qs * 0.74} textAnchor="end" fill={p.accent} fillOpacity={0.9} fontFamily={DISPLAY} fontWeight={800} fontSize={qs}>?</text>
      <T x={box.x} y={box.y} t={hl} fill={p.ink} family={DISPLAY} weight={800} ls={-0.015} />
      <rect x={box.x} y={cy} width={tw} height={bd.h + 60 * u} rx={22 * u} fill={p.card} stroke={p.cardLine} strokeWidth={1.5 * u} />
      <rect x={box.x} y={cy + 22 * u} width={7 * u} height={bd.h + 16 * u} rx={3.5 * u} fill={p.accent} />
      <T x={box.x + 34 * u} y={cy + 30 * u} t={bd} fill={p.ink} weight={500} />
    </g>
  );
}

function Photo({ c, p, box, u, L }: LP) {
  const tw = L ? box.w * 0.62 : box.w;
  const hl = fit(c.headline, tw, 220 * u, (L ? 70 : 92) * u, 40 * u, 1.02, 0.5);
  const sub = fit(c.sub || '', tw, 100 * u, (L ? 28 : 34) * u, 22 * u, 1.25);
  const y = box.y + box.h - hl.h - (c.sub ? sub.h + 22 * u : 0);
  const fig = c.figure || '';
  const bs = 190 * u;
  return (
    <g>
      {fig ? (
        <g>
          <circle cx={box.x + box.w - bs / 2} cy={L ? box.y + bs * 0.55 : y - bs * 0.8} r={bs / 2} fill={p.accent} />
          <text x={box.x + box.w - bs / 2} y={(L ? box.y + bs * 0.55 : y - bs * 0.8) + 14 * u} textAnchor="middle" fill={p.onAccent} fontFamily={DISPLAY} fontWeight={800} fontSize={Math.min(64 * u, bs * 1.5 / Math.max(2, fig.length))}>{fig}</text>
        </g>
      ) : null}
      <T x={box.x} y={y} t={hl} fill={p.ink} family={DISPLAY} weight={800} ls={-0.015} />
      {c.sub ? <T x={box.x} y={y + hl.h + 22 * u} t={sub} fill={p.soft} weight={500} /> : null}
    </g>
  );
}

function Citation({ c, p, box, u, L, fid }: LP & { fid: string }) {
  const ph = c.photo;
  const ps = L ? box.h * 0.7 : 220 * u;
  const tx = L && ph ? box.x + ps + 60 * u : box.x;
  const tw = (L ? box.w : box.w) - (tx - box.x);
  const q = fit(c.headline, tw, box.h - 220 * u, (L ? 52 : 64) * u, 30 * u, 1.14, 0.5);
  const qy = L ? box.y + 110 * u : box.y + Math.max(110 * u, (box.h - q.h - 150 * u) / 2);
  return (
    <g>
      <text x={tx - 8 * u} y={qy + 40 * u} fill={p.accent} fontFamily={DISPLAY} fontWeight={800} fontSize={240 * u}>“</text>
      {ph ? (
        <g>
          <clipPath id={`${fid}-face`}><circle cx={L ? box.x + ps / 2 : box.x + box.w - ps / 2} cy={L ? box.y + box.h / 2 : box.y + ps / 2} r={ps / 2} /></clipPath>
          <circle cx={L ? box.x + ps / 2 : box.x + box.w - ps / 2} cy={L ? box.y + box.h / 2 : box.y + ps / 2} r={ps / 2 + 10 * u} fill={p.accent} />
          <image href={ph} x={L ? box.x : box.x + box.w - ps} y={L ? box.y + box.h / 2 - ps / 2 : box.y} width={ps} height={ps} preserveAspectRatio="xMidYMid slice" clipPath={`url(#${fid}-face)`} />
        </g>
      ) : null}
      <T x={tx} y={qy} t={q} fill={p.ink} family={DISPLAY} weight={700} ls={-0.01} />
      <rect x={tx} y={qy + q.h + 34 * u} width={60 * u} height={6 * u} rx={3 * u} fill={p.accent} />
      <text x={tx} y={qy + q.h + 92 * u} fill={p.ink} fontFamily={BODY} fontWeight={800} fontSize={34 * u}>{c.author}</text>
      <text x={tx} y={qy + q.h + 134 * u} fill={p.soft} fontFamily={BODY} fontWeight={500} fontSize={28 * u}>{c.role}</text>
    </g>
  );
}
