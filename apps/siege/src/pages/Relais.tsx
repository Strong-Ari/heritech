import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, MessageCircle, Pencil, Plus, Search, Trash2, UsersRound, X } from 'lucide-react';
import { useSiege, uid, now, VILLAGES, type Contact } from '~/store';
import { formatPhone, normalizePhone, waLink } from '~/lib';

export const TITLES = [
  'Chef de localité',
  'Président de l’association des jeunes',
  'Présidente de l’association des femmes',
  'Président des agriculteurs',
  'Chef de terre',
  'Enseignant(e)',
  'Relais santé',
];
const OTHER = '__autre';

const initials = (n: string) => n.replace(/^(M\.|Mme|Nanan|El Hadj|Dr)\s+/i, '').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();

interface Draft { id: string | null; locality: string; titleSel: string; titleOther: string; name: string; phone: string }
const blank = (locality = ''): Draft => ({ id: null, locality, titleSel: TITLES[0], titleOther: '', name: '', phone: '' });

export default function Relais() {
  const contacts = useSiege((s) => s.contacts);
  const save = useSiege((s) => s.saveContact);
  const remove = useSiege((s) => s.deleteContact);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [q, setQ] = useState('');
  const [loc, setLoc] = useState<string>('');
  const [touched, setTouched] = useState(false);

  const localities = useMemo(() => [...new Set(contacts.map((c) => c.locality))].sort((a, b) => a.localeCompare(b, 'fr')), [contacts]);
  const suggestions = useMemo(() => [...new Set([...localities, ...VILLAGES.map((v) => v.name)])].sort((a, b) => a.localeCompare(b, 'fr')), [localities]);
  const shown = contacts.filter((c) => (!loc || c.locality === loc) && (!q || `${c.name} ${c.title} ${c.locality}`.toLowerCase().includes(q.toLowerCase())));
  const groups = [...new Set(shown.map((c) => c.locality))].sort((a, b) => a.localeCompare(b, 'fr'));

  const phone = draft ? normalizePhone(draft.phone) : null;
  const title = draft ? (draft.titleSel === OTHER ? draft.titleOther.trim() : draft.titleSel) : '';
  const errors = draft ? { locality: draft.locality.trim().length < 2, name: draft.name.trim().length < 2, title: title.length < 2, phone: !phone } : null;
  const valid = errors ? !Object.values(errors).some(Boolean) : false;

  const edit = (c: Contact) => {
    const known = TITLES.includes(c.title);
    setDraft({ id: c.id, locality: c.locality, titleSel: known ? c.title : OTHER, titleOther: known ? '' : c.title, name: c.name, phone: formatPhone(c.whatsapp) });
    setTouched(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!draft || !valid || !phone) return;
    const old = contacts.find((c) => c.id === draft.id);
    save({ id: draft.id ?? uid(), locality: draft.locality.trim(), title, name: draft.name.trim(), whatsapp: phone, createdAt: old?.createdAt ?? now() });
    // On enchaîne : même localité, prêt pour la personne suivante.
    setDraft(draft.id ? null : blank(draft.locality.trim()));
    setTouched(false);
  };
  const set = (patch: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...patch } : d));
  const bad = (k: keyof NonNullable<typeof errors>) => touched && errors?.[k];

  return (
    <div className="page">
      <div className="head">
        <div>
          <h1>Relais communautaires</h1>
          <p>Les personnes à prévenir dans chaque localité : chef, présidents d’associations… Leur numéro WhatsApp sert à leur envoyer les messages.</p>
        </div>
        {!draft ? <button className="btn primary lg" onClick={() => { setDraft(blank(loc)); setTouched(false); }}><Plus size={20} /> Ajouter un relais</button> : null}
      </div>

      {draft ? (
        <form className="card form-card" onSubmit={submit} noValidate>
          <div className="row between" style={{ marginBottom: 18 }}>
            <h2 style={{ margin: 0 }}>{draft.id ? 'Modifier ce relais' : 'Nouveau relais'}</h2>
            <button type="button" className="btn ghost sm" onClick={() => setDraft(null)}><X size={16} /> Fermer</button>
          </div>
          <div className="form-grid">
            <div className="field">
              <label htmlFor="loc">Localité</label>
              <input id="loc" className={'input' + (bad('locality') ? ' bad' : '')} list="localities" placeholder="Ex. Kouassikro" value={draft.locality} onChange={(e) => set({ locality: e.target.value })} autoFocus />
              <datalist id="localities">{suggestions.map((n) => <option key={n} value={n} />)}</datalist>
              {bad('locality') ? <span className="err">Indiquez la localité</span> : null}
            </div>
            <div className="field">
              <label htmlFor="tit">Titre / fonction</label>
              <select id="tit" className="input" value={draft.titleSel} onChange={(e) => set({ titleSel: e.target.value })}>
                {TITLES.map((t) => <option key={t}>{t}</option>)}
                <option value={OTHER}>Autre…</option>
              </select>
              {draft.titleSel === OTHER ? <input className={'input' + (bad('title') ? ' bad' : '')} style={{ marginTop: 8 }} placeholder="Précisez la fonction" value={draft.titleOther} onChange={(e) => set({ titleOther: e.target.value })} /> : null}
            </div>
            <div className="field">
              <label htmlFor="nm">Nom</label>
              <input id="nm" className={'input' + (bad('name') ? ' bad' : '')} placeholder="Ex. M. Yao Brou" value={draft.name} onChange={(e) => set({ name: e.target.value })} />
              {bad('name') ? <span className="err">Indiquez le nom</span> : null}
            </div>
            <div className="field">
              <label htmlFor="ph">Numéro WhatsApp</label>
              <input id="ph" className={'input' + (bad('phone') ? ' bad' : '')} inputMode="tel" placeholder="Ex. 07 00 00 00 00" value={draft.phone} onChange={(e) => set({ phone: e.target.value })} />
              {bad('phone') ? <span className="err">Numéro invalide. Exemple : 07 00 00 00 00</span> : <span className="tiny">{phone ? `Sera utilisé : ${formatPhone(phone)}` : 'Sans l’indicatif, le +225 de la Côte d’Ivoire est ajouté.'}</span>}
            </div>
          </div>
          <div className="row" style={{ marginTop: 20, justifyContent: 'flex-end' }}>
            <button type="button" className="btn ghost" onClick={() => setDraft(null)}>Annuler</button>
            <button type="submit" className="btn primary lg">{draft.id ? 'Enregistrer' : 'Enregistrer ce relais'}</button>
          </div>
        </form>
      ) : null}

      {contacts.length === 0 && !draft ? (
        <div className="card empty">
          <div className="empty-ico"><UsersRound size={34} /></div>
          <h2>Aucun relais enregistré</h2>
          <p>Quand l’équipe arrive dans une nouvelle communauté, notez ici qui est le chef, le président des jeunes, la présidente des femmes… avec leur numéro WhatsApp.</p>
          <button className="btn primary lg" onClick={() => setDraft(blank())}><Plus size={20} /> Ajouter le premier relais</button>
        </div>
      ) : null}

      {contacts.length > 0 ? (
        <>
          <div className="toolbar">
            <label className="search">
              <Search size={19} />
              <input placeholder="Chercher un nom, une fonction, une localité" value={q} onChange={(e) => setQ(e.target.value)} />
            </label>
            <div className="counts"><b>{localities.length}</b> localité{localities.length > 1 ? 's' : ''} · <b>{contacts.length}</b> relais</div>
          </div>
          <div className="pills" role="group" aria-label="Filtrer par localité">
            <button className={'pill' + (!loc ? ' on' : '')} onClick={() => setLoc('')}>Toutes <i>{contacts.length}</i></button>
            {localities.map((l) => (
              <button key={l} className={'pill' + (loc === l ? ' on' : '')} onClick={() => setLoc(loc === l ? '' : l)}>
                {l} <i>{contacts.filter((c) => c.locality === l).length}</i>
              </button>
            ))}
          </div>

          <div className="stack">
            {groups.map((g) => (
              <section key={g} className="card loc-group">
                <header>
                  <div className="row" style={{ gap: 12 }}>
                    <span className="ico"><MapPin size={20} /></span>
                    <div>
                      <h2 style={{ margin: 0 }}>{g}</h2>
                      <span className="tiny">{shown.filter((c) => c.locality === g).length} relais</span>
                    </div>
                  </div>
                  <div className="row">
                    <button className="btn ghost sm" onClick={() => { setDraft(blank(g)); setTouched(false); window.scrollTo({ top: 0, behavior: 'smooth' }); }}><Plus size={16} /> Ajouter ici</button>
                    <Link className="btn ghost sm" to={`/messages?localite=${encodeURIComponent(g)}`}><MessageCircle size={16} /> Écrire</Link>
                  </div>
                </header>
                {shown.filter((c) => c.locality === g).map((c) => (
                  <div key={c.id} className="person">
                    <span className="avatar">{initials(c.name)}</span>
                    <div className="who">
                      <b>{c.name}</b>
                      <span>{c.title}</span>
                    </div>
                    <a className="phone" href={waLink(c.whatsapp, '')} target="_blank" rel="noreferrer" title="Ouvrir la conversation WhatsApp">{formatPhone(c.whatsapp)}</a>
                    <div className="row" style={{ gap: 6 }}>
                      <button className="icon-btn" aria-label={`Modifier ${c.name}`} onClick={() => edit(c)}><Pencil size={18} /></button>
                      <button className="icon-btn danger" aria-label={`Supprimer ${c.name}`} onClick={() => { if (window.confirm(`Supprimer ${c.name} (${c.locality}) ?`)) remove(c.id); }}><Trash2 size={18} /></button>
                    </div>
                  </div>
                ))}
              </section>
            ))}
            {!groups.length ? <div className="card tiny" style={{ padding: 28, textAlign: 'center' }}>Aucun relais ne correspond à votre recherche.</div> : null}
          </div>
        </>
      ) : null}
    </div>
  );
}
