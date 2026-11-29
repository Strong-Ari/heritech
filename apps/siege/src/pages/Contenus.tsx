import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarCheck, Download, ImagePlus, Send, ShieldCheck, Sparkles, TriangleAlert, UserCheck, X } from 'lucide-react';
import { useSiege, uid, PEOPLE, type Network, type Post } from '~/store';
import { received, download } from '~/lib';
import { GOALS, PRESETS, buildCtx, risks as findRisks, type Content, type Goal, type Preset, type Theme } from '~/social/presets';
import { THEMES, Visual } from '~/social/Visual';
import { embeddedFonts } from '~/social/fonts';

const NETS: Record<Network, { label: string; w: number; h: number; hint: string }> = {
  linkedin: { label: 'LinkedIn', w: 1200, h: 627, hint: 'paysage 1200 × 627' },
  facebook: { label: 'Facebook', w: 1200, h: 630, hint: 'paysage 1200 × 630' },
  instagram: { label: 'Instagram', w: 1080, h: 1350, hint: 'portrait 4:5, 1080 × 1350' },
};
const STATUS: Record<Post['status'], [string, string]> = { brouillon: ['Brouillon', 'local'], a_valider: ['À valider', 'sent'], planifie: ['Planifié', 'valid'], publie: ['Publié', 'valid'] };

const readImage = (f: File) => new Promise<string>((ok) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result)); fr.readAsDataURL(f); });
const toDataUrl = (src: string) => fetch(src).then((r) => r.blob()).then((b) => new Promise<string>((ok) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result)); fr.readAsDataURL(b); })).catch(() => '');

export default function Contenus() {
  const points = useSiege((s) => s.points);
  const campaigns = useSiege((s) => s.campaigns);
  const posts = useSiege((s) => s.posts);
  const savePost = useSiege((s) => s.savePost);
  const ctx = useMemo(() => buildCtx(received(points), campaigns), [points, campaigns]);
  const suggested = useMemo(() => PRESETS.map((p) => ({ p, why: p.trigger?.(ctx) })).filter((x): x is { p: Preset; why: string } => !!x.why), [ctx]);

  const [preset, setPreset] = useState<Preset>(suggested[0]?.p ?? PRESETS[0]);
  const [net, setNet] = useState<Network>(preset.nets[0]);
  const [theme, setTheme] = useState<Theme>(preset.theme);
  const [c, setC] = useState<Content>(() => preset.fill(ctx).content);
  const [caption, setCaption] = useState(() => withTags(preset, preset.fill(ctx).caption));
  const [goal, setGoal] = useState<Goal | 'tous'>('tous');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [logo, setLogo] = useState({ dark: '', light: '' });
  const svgRef = useRef<SVGSVGElement>(null);
  const editor = useRef<HTMLDivElement>(null);

  useEffect(() => { Promise.all([toDataUrl('/brand/lea-logo-dark.png'), toDataUrl('/brand/lea-logo.png')]).then(([dark, light]) => setLogo({ dark, light })); embeddedFonts(); }, []);

  const pick = (p: Preset) => {
    const f = p.fill(ctx);
    setPreset(p);
    setNet(p.nets[0]);
    setTheme(p.theme);
    setC({ ...f.content, photo: undefined });
    setCaption(withTags(p, f.caption));
    setMsg(null);
    editor.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const set = (patch: Partial<Content>) => { setC((x) => ({ ...x, ...patch })); setMsg(null); };

  const allText = [c.tag, c.headline, c.figure, c.sub, c.body, c.author, c.role, ...(c.items ?? []).flatMap((i) => [i.k, i.v]), caption].filter(Boolean).join(' \n ');
  const risks = findRisks(allText);
  const { w, h } = NETS[net];
  const layout = preset.layout;

  const exportPng = async () => {
    setBusy(true);
    try {
      const fontCss = await embeddedFonts();
      const svg = svgRef.current!.cloneNode(true) as SVGSVGElement;
      if (fontCss) {
        const st = document.createElementNS('http://www.w3.org/2000/svg', 'style');
        st.textContent = fontCss;
        svg.querySelector('defs')?.prepend(st);
      }
      svg.setAttribute('width', String(w));
      svg.setAttribute('height', String(h));
      const img = new Image();
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg));
      await img.decode();
      await new Promise((r) => setTimeout(r, 120)); // laisse le temps aux polices embarquées
      const cv = document.createElement('canvas');
      cv.width = w;
      cv.height = h;
      cv.getContext('2d')!.drawImage(img, 0, 0, w, h);
      cv.toBlob((b) => b && download(`lea-${preset.id}-${net}.png`, b), 'image/png');
    } finally { setBusy(false); }
  };

  const submit = (status: Post['status']) => {
    savePost({ id: uid(), network: net, template: preset.id, headline: c.headline, figure: c.figure ?? '', caption, status, date: new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10) });
    setMsg(status === 'a_valider' ? `Envoyé à ${PEOPLE.media} pour validation.` : 'Enregistré en brouillon.');
  };

  const library = PRESETS.filter((p) => goal === 'tous' || p.goal === goal);

  return (
    <div className="page">
      <div className="head">
        <div>
          <h1>Contenus réseaux</h1>
          <p>Les données du terrain deviennent des publications soignées, prêtes à valider par la communication. On montre la méthode, jamais les teneurs ni les positions.</p>
        </div>
      </div>

      {suggested.length ? (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="row" style={{ gap: 8, marginBottom: 12 }}><Sparkles size={18} color="var(--lea)" /><h2 style={{ margin: 0 }}>Suggérés par les données</h2><span className="tiny">ce qui s’est passé sur le terrain et mérite un post</span></div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 12 }}>
            {suggested.map(({ p, why }) => (
              <button key={p.id} onClick={() => pick(p)} className="sx-sugg" style={{ borderColor: preset.id === p.id ? 'var(--lea)' : undefined }}>
                <span className="sx-dot" style={{ background: GOALS[p.goal].color }} />
                <b>{p.label}</b>
                <span className="tiny">{why}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div ref={editor} className="card" style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.35fr) minmax(300px, 1fr)', gap: 24, scrollMarginTop: 16 }}>
        <div>
          <div className="row between" style={{ marginBottom: 12, flexWrap: 'wrap', gap: 10 }}>
            <div className="seg">{(Object.keys(NETS) as Network[]).map((n) => <button key={n} className={net === n ? 'on' : ''} onClick={() => setNet(n)}>{NETS[n].label}{preset.nets[0] === n ? ' ★' : ''}</button>)}</div>
            <div className="row" style={{ gap: 6 }}>
              {(Object.keys(THEMES) as Theme[]).map((t) => (
                <button key={t} title={THEMES[t].label} aria-label={THEMES[t].label} onClick={() => setTheme(t)} className="sx-swatch" style={{ background: `linear-gradient(135deg, ${THEMES[t].bg1}, ${THEMES[t].bg2})`, outline: theme === t ? '3px solid var(--lea)' : undefined }}>
                  <span style={{ background: THEMES[t].accent }} />
                </button>
              ))}
            </div>
          </div>
          <div style={{ maxWidth: net === 'instagram' ? 460 : '100%', margin: '0 auto' }}>
            <Visual ref={svgRef} layout={layout} theme={theme} w={w} h={h} c={c} logo={logo} />
          </div>
          <div className="row between" style={{ marginTop: 10 }}>
            <span className="tiny">{NETS[net].label} · {NETS[net].hint} · thème {THEMES[theme].label}</span>
            <button className="btn primary sm" onClick={exportPng} disabled={busy}><Download size={15} /> {busy ? 'Préparation…' : 'Télécharger le PNG'}</button>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <div className="row" style={{ gap: 8 }}><span className="sx-goal" style={{ background: GOALS[preset.goal].color }}>{GOALS[preset.goal].label}</span><b style={{ fontSize: 18 }}>{preset.label}</b></div>
            <div className="tiny" style={{ marginTop: 4 }}>{preset.why}</div>
          </div>
          <Field label="Pastille" value={c.tag} onChange={(v) => set({ tag: v })} />
          <Field label={layout === 'citation' ? 'Citation' : layout === 'question' ? 'Question' : 'Titre'} value={c.headline} onChange={(v) => set({ headline: v })} area={layout === 'citation' || layout === 'question'} />
          {['chiffre', 'grille', 'photo'].includes(layout) ? (
            <div className="row" style={{ gap: 10 }}>
              <div style={{ width: 120 }}><Field label="Chiffre" value={c.figure ?? ''} onChange={(v) => set({ figure: v })} /></div>
              <div style={{ flex: 1 }}><Field label="Légende" value={c.sub ?? ''} onChange={(v) => set({ sub: v })} /></div>
            </div>
          ) : null}
          {['fiche', 'question'].includes(layout) ? <Field label="Texte" value={c.body ?? ''} onChange={(v) => set({ body: v })} area /> : null}
          {layout === 'citation' ? (
            <div className="row" style={{ gap: 10 }}>
              <div style={{ flex: 1 }}><Field label="Nom" value={c.author ?? ''} onChange={(v) => set({ author: v })} /></div>
              <div style={{ flex: 1.4 }}><Field label="Fonction" value={c.role ?? ''} onChange={(v) => set({ role: v })} /></div>
            </div>
          ) : null}
          {c.items && ['mosaique', 'fiche'].includes(layout) ? (
            <div className="field">
              <label>{layout === 'mosaique' ? 'Chiffres (le premier est mis en avant)' : 'Caractéristiques'}</label>
              {c.items.map((it, i) => (
                <div key={i} className="row" style={{ gap: 6, marginBottom: 6 }}>
                  <input className="input" style={{ width: layout === 'mosaique' ? 100 : 130 }} value={layout === 'mosaique' ? it.v : it.k} onChange={(e) => set({ items: c.items!.map((x, j) => (j === i ? (layout === 'mosaique' ? { ...x, v: e.target.value } : { ...x, k: e.target.value }) : x)) })} />
                  <input className="input" style={{ flex: 1 }} value={layout === 'mosaique' ? it.k : it.v} onChange={(e) => set({ items: c.items!.map((x, j) => (j === i ? (layout === 'mosaique' ? { ...x, k: e.target.value } : { ...x, v: e.target.value }) : x)) })} />
                </div>
              ))}
            </div>
          ) : null}
          {layout === 'etapes' && c.steps ? (
            <div className="field"><label>Étape en cours</label><div className="seg" style={{ flexWrap: 'wrap' }}>{c.steps.map((s, i) => <button key={s} className={c.active === i ? 'on' : ''} onClick={() => set({ active: i })}>{s}</button>)}</div></div>
          ) : null}
          {['photo', 'citation'].includes(layout) ? (
            <div className="row" style={{ gap: 8 }}>
              <label className="btn ghost sm" style={{ cursor: 'pointer' }}><ImagePlus size={15} /> {c.photo ? 'Changer la photo' : 'Ajouter une photo'}<input type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (f) set({ photo: await readImage(f) }); }} /></label>
              {c.photo ? <button className="btn ghost sm" onClick={() => set({ photo: undefined })}><X size={15} /> Retirer</button> : null}
            </div>
          ) : null}
          <Field label="Texte de la publication" value={caption} onChange={setCaption} area rows={7} />
          {preset.approval ? <div className="notice"><UserCheck size={18} /> <span>{preset.approval} avant publication.</span></div> : null}
          {risks.length ? risks.map((r) => <div key={r} className="notice warn"><TriangleAlert size={18} /> <span>{r}</span></div>) : <div className="notice ok"><ShieldCheck size={18} /> <span>Aucune donnée sensible : pas de coordonnée, de référence, de nom ni de teneur.</span></div>}
          {msg ? <div className="notice ok">{msg}</div> : null}
          <div className="row" style={{ justifyContent: 'flex-end', marginTop: 'auto' }}>
            <button className="btn ghost" onClick={() => submit('brouillon')}>Garder en brouillon</button>
            <button className="btn primary" disabled={risks.length > 0} onClick={() => submit('a_valider')}><Send size={16} /> Envoyer en validation</button>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <div className="row between" style={{ flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
          <div><h2 style={{ margin: 0 }}>Bibliothèque de modèles</h2><div className="tiny">{PRESETS.length} modèles réutilisables, toujours remplis avec les chiffres du jour</div></div>
          <div className="seg">
            <button className={goal === 'tous' ? 'on' : ''} onClick={() => setGoal('tous')}>Tous</button>
            {(Object.keys(GOALS) as Goal[]).map((g) => <button key={g} className={goal === g ? 'on' : ''} onClick={() => setGoal(g)}>{GOALS[g].label}</button>)}
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: 16 }}>
          {library.map((p) => (
            <button key={p.id} className="sx-tpl" onClick={() => pick(p)} style={{ outline: preset.id === p.id ? '3px solid var(--lea)' : undefined }}>
              <Visual layout={p.layout} theme={p.theme} w={1080} h={1350} c={p.fill(ctx).content} logo={logo} />
              <div style={{ padding: '10px 4px 2px', textAlign: 'left' }}>
                <div className="row" style={{ gap: 6 }}><span className="sx-dot" style={{ background: GOALS[p.goal].color }} /><b style={{ fontSize: 15 }}>{p.label}</b></div>
                <div className="tiny">{p.nets.map((n) => NETS[n].label).join(' · ')}</div>
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h2>Calendrier des publications</h2>
        <table className="t">
          <thead><tr><th>Date</th><th>Réseau</th><th>Publication</th><th>État</th><th></th></tr></thead>
          <tbody>
            {posts.map((p) => (
              <tr key={p.id}>
                <td className="tiny">{new Date(p.date + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })}</td>
                <td>{NETS[p.network].label}</td>
                <td><b>{p.figure}</b> {p.headline}<div className="tiny" style={{ maxWidth: 520 }}>{p.caption.split('\n')[0]}</div></td>
                <td><span className={'chip ' + STATUS[p.status][1]}>{STATUS[p.status][0]}</span></td>
                <td>{p.status === 'a_valider' ? <button className="btn ok sm" onClick={() => savePost({ ...p, status: 'planifie' })}><CalendarCheck size={15} /> Valider et planifier</button> : null}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function withTags(p: Preset, caption: string) { return caption + '\n\n' + [...p.tags, '#LEA'].join(' '); }

function Field({ label, value, onChange, area, rows = 3 }: { label: string; value: string; onChange: (v: string) => void; area?: boolean; rows?: number }) {
  return (
    <div className="field">
      <label>{label}</label>
      {area ? <textarea className="input" rows={rows} value={value} onChange={(e) => onChange(e.target.value)} /> : <input className="input" value={value} onChange={(e) => onChange(e.target.value)} />}
    </div>
  );
}
