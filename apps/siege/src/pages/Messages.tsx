import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, CalendarDays, MessageCircle, Mic, UsersRound } from 'lucide-react';
import { useSiege, uid, now, type Campaign } from '~/store';
import { dateTime, formatPhone, waLink } from '~/lib';

const TEMPLATES = [
  { id: 'passage', label: 'Passage d’une équipe', text: 'Bonjour {nom}. Une équipe de LEA fera des prélèvements de sol près de {localite} à partir du {date}, pendant environ 5 jours. Les trous sont rebouchés le jour même et les cultures sont respectées. Pour toute question, répondez à ce message.' },
  { id: 'restitution', label: 'Réunion de restitution', text: 'Bonjour {nom}. LEA présentera les résultats de la campagne à {localite} le {date} à 16 h. Toute la communauté est invitée, merci de prévenir les habitants.' },
  { id: 'fin', label: 'Fin de campagne', text: 'Bonjour {nom}. L’équipe de LEA a terminé ses travaux près de {localite}. Merci pour votre accueil. Pour signaler un problème, répondez à ce message.' },
  { id: 'engins', label: 'Engins et bruit', text: 'Bonjour {nom}. Des engins de LEA circuleront sur la piste de {localite} le {date}. Merci de demander aux familles de surveiller les enfants et les animaux près de la route.' },
];

const personalise = (text: string, nom: string, localite: string, dateFr: string) => text.replaceAll('{nom}', nom).replaceAll('{localite}', localite).replaceAll('{date}', dateFr);

export default function Messages() {
  const contacts = useSiege((s) => s.contacts);
  const campaigns = useSiege((s) => s.campaigns);
  const save = useSiege((s) => s.saveCampaign);
  const [params] = useSearchParams();

  const localities = useMemo(() => [...new Set(contacts.map((c) => c.locality))].sort((a, b) => a.localeCompare(b, 'fr')), [contacts]);
  const first = params.get('localite');
  const [locs, setLocs] = useState<string[]>(first && localities.includes(first) ? [first] : []);
  const [off, setOff] = useState<string[]>([]); // personnes décochées
  const [tpl, setTpl] = useState(TEMPLATES[0]);
  const [text, setText] = useState(TEMPLATES[0].text);
  const [date, setDate] = useState(() => new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10));
  const [batch, setBatch] = useState<Campaign | null>(null);

  const dateFr = new Date(date + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const pool = contacts.filter((c) => locs.includes(c.locality));
  const chosen = pool.filter((c) => !off.includes(c.id));
  const sample = chosen[0];
  const preview = personalise(text, sample?.name ?? 'M. Yao', sample?.locality ?? 'votre localité', dateFr);

  const toggleLoc = (l: string) => {
    setLocs((s) => (s.includes(l) ? s.filter((x) => x !== l) : [...s, l]));
    setBatch(null);
  };
  const prepare = () => {
    const c: Campaign = {
      id: uid(), title: tpl.label, message: text, date, status: 'brouillon', createdAt: now(),
      recipients: chosen.map((p) => ({ contactId: p.id, name: p.name, title: p.title, locality: p.locality, whatsapp: p.whatsapp, sentAt: null })),
    };
    save(c);
    setBatch(c);
  };
  // Ouvre WhatsApp avec le message déjà écrit pour la personne, puis note l'envoi.
  const sendTo = (id: string) => {
    if (!batch) return;
    const r = batch.recipients.find((x) => x.contactId === id);
    if (!r) return;
    window.open(waLink(r.whatsapp, personalise(batch.message, r.name, r.locality, dateFr)), '_blank', 'noopener');
    const next: Campaign = { ...batch, status: 'envoyee', recipients: batch.recipients.map((x) => (x.contactId === id ? { ...x, sentAt: now() } : x)) };
    setBatch(next);
    save(next);
  };
  const sentCount = batch?.recipients.filter((r) => r.sentAt).length ?? 0;

  if (!contacts.length) {
    return (
      <div className="page">
        <div className="head"><div><h1>Messages WhatsApp</h1><p>Prévenir les communautés avant chaque passage d’équipe.</p></div></div>
        <div className="card empty">
          <div className="empty-ico"><UsersRound size={34} /></div>
          <h2>Enregistrez d’abord des relais</h2>
          <p>Les messages partent par WhatsApp vers les personnes que vous aurez enregistrées pour chaque localité.</p>
          <Link className="btn primary lg" to="/relais">Aller aux relais communautaires</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="head">
        <div>
          <h1>Messages WhatsApp</h1>
          <p>Choisissez les localités, écrivez le message, puis envoyez-le à chaque relais en un clic.</p>
        </div>
      </div>

      <div className="stack">
        <section className="card step">
          <div className="step-head"><span className="num-badge">1</span><div><h2>Qui voulez-vous prévenir ?</h2><span className="tiny">Choisissez une ou plusieurs localités.</span></div></div>
          <div className="pills">
            {localities.map((l) => (
              <button key={l} className={'pill big' + (locs.includes(l) ? ' on' : '')} onClick={() => toggleLoc(l)}>
                {locs.includes(l) ? <Check size={16} /> : null}{l} <i>{contacts.filter((c) => c.locality === l).length}</i>
              </button>
            ))}
            <button className="pill ghost" onClick={() => { setLocs(locs.length === localities.length ? [] : localities); setBatch(null); }}>{locs.length === localities.length ? 'Tout désélectionner' : 'Toutes les localités'}</button>
          </div>
          {pool.length ? (
            <div className="checks">
              {pool.map((c) => (
                <label key={c.id} className={'check' + (off.includes(c.id) ? '' : ' on')}>
                  <input type="checkbox" checked={!off.includes(c.id)} onChange={() => { setOff((o) => (o.includes(c.id) ? o.filter((x) => x !== c.id) : [...o, c.id])); setBatch(null); }} />
                  <span className="box"><Check size={15} /></span>
                  <span className="who"><b>{c.name}</b><span>{c.title} · {c.locality}</span></span>
                  <span className="phone-plain">{formatPhone(c.whatsapp)}</span>
                </label>
              ))}
            </div>
          ) : null}
        </section>

        <section className="card step">
          <div className="step-head"><span className="num-badge">2</span><div><h2>Votre message</h2><span className="tiny">Chaque personne reçoit le message avec son nom et sa localité.</span></div></div>
          <div className="compose">
            <div className="stack-s">
              <div className="field">
                <label>Modèle</label>
                <div className="pills">
                  {TEMPLATES.map((t) => <button key={t.id} className={'pill' + (tpl.id === t.id ? ' on' : '')} onClick={() => { setTpl(t); setText(t.text); setBatch(null); }}>{t.label}</button>)}
                </div>
              </div>
              <div className="field">
                <label htmlFor="d">Date du passage ou de la réunion</label>
                <div className="date-wrap"><CalendarDays size={19} /><input id="d" type="date" className="input" value={date} onChange={(e) => { setDate(e.target.value); setBatch(null); }} /></div>
              </div>
              <div className="field">
                <label htmlFor="m">Texte</label>
                <textarea id="m" className="input" rows={6} value={text} onChange={(e) => { setText(e.target.value); setBatch(null); }} />
                <span className="tiny">{'{nom}'}, {'{localite}'} et {'{date}'} sont remplacés pour chaque personne.</span>
              </div>
              <div className="soon"><Mic size={18} /><div><b>Message vocal en langue locale</b><span>Bientôt : le texte sera lu en dioula, baoulé ou agni avec Djelia, puis l’audio sera envoyé au relais.</span></div></div>
            </div>
            <div className="phone-mock" aria-label="Aperçu WhatsApp">
              <div className="wa-bar"><span className="wa-av">{(sample?.name ?? 'Y')[0]}</span><div><b>{sample?.name ?? 'M. Yao B.'}</b><small>WhatsApp</small></div></div>
              <div className="wa-chat"><div className="bubble">{preview}<small>{new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })} ✓✓</small></div></div>
            </div>
          </div>
        </section>

        <section className="card step">
          <div className="step-head"><span className="num-badge">3</span><div><h2>Envoyer sur WhatsApp</h2><span className="tiny">{batch ? `${sentCount} sur ${batch.recipients.length} envoyés` : 'Préparez la liste, puis envoyez à chaque relais.'}</span></div></div>
          {!batch ? (
            <div className="row between wrap">
              <div className="tiny" style={{ fontSize: 15 }}>{chosen.length ? `${chosen.length} relais dans ${new Set(chosen.map((c) => c.locality)).size} localité${new Set(chosen.map((c) => c.locality)).size > 1 ? 's' : ''}` : 'Choisissez au moins une localité à l’étape 1.'}</div>
              <button className="btn wa lg" disabled={!chosen.length || text.trim().length < 10} onClick={prepare}><MessageCircle size={20} /> Préparer {chosen.length || ''} message{chosen.length > 1 ? 's' : ''}</button>
            </div>
          ) : (
            <div className="send-list">
              <div className="progress"><i style={{ width: `${(sentCount / batch.recipients.length) * 100}%` }} /></div>
              {batch.recipients.map((r) => (
                <div key={r.contactId} className={'send-row' + (r.sentAt ? ' done' : '')}>
                  <div className="who"><b>{r.name}</b><span>{r.title} · {r.locality} · {formatPhone(r.whatsapp)}</span></div>
                  {r.sentAt ? <span className="chip valid"><Check size={14} /> Envoyé à {new Date(r.sentAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</span> : null}
                  <button className={'btn lg ' + (r.sentAt ? 'ghost' : 'wa')} onClick={() => sendTo(r.contactId)}><MessageCircle size={19} /> {r.sentAt ? 'Renvoyer' : 'Envoyer sur WhatsApp'}</button>
                </div>
              ))}
              {sentCount === batch.recipients.length ? <div className="notice ok"><Check size={20} /><span>Tous les messages ont été envoyés.</span></div> : <span className="tiny">WhatsApp s’ouvre avec le message déjà écrit : il ne reste qu’à appuyer sur « Envoyer ».</span>}
              <div><button className="btn ghost" onClick={() => setBatch(null)}>Écrire un autre message</button></div>
            </div>
          )}
        </section>

        {campaigns.length ? (
          <section className="card">
            <h2>Messages envoyés</h2>
            <table className="t">
              <thead><tr><th>Objet</th><th>Préparé le</th><th>Localités</th><th>Envois</th></tr></thead>
              <tbody>
                {campaigns.map((c) => {
                  const done = c.recipients.filter((r) => r.sentAt).length;
                  return (
                    <tr key={c.id}>
                      <td><b>{c.title}</b></td>
                      <td className="tiny">{dateTime(c.createdAt)}</td>
                      <td>{[...new Set(c.recipients.map((r) => r.locality))].join(', ')}</td>
                      <td><span className={'chip ' + (done === c.recipients.length ? 'valid' : 'sent')}>{done} sur {c.recipients.length} envoyés</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        ) : null}
      </div>
    </div>
  );
}
