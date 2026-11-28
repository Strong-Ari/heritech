import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, MessageCircle, Send, UsersRound } from 'lucide-react';
import { useSiege, uid, now } from '~/store';
import { DEMO, call } from '~/api';
import { dateTime, formatPhone, waLink } from '~/lib';

const TEMPLATES = [
  { id: 'passage', label: 'Passage d’une équipe', text: 'Bonjour {nom}. Une équipe de LEA fera des prélèvements de sol près de {localite} à partir du {date}, pendant environ 5 jours. Les trous sont rebouchés le jour même et les cultures sont respectées. Pour toute question, répondez à ce message.' },
  { id: 'restitution', label: 'Réunion de restitution', text: 'Bonjour {nom}. LEA présentera les résultats de la campagne à {localite} le {date} à 16 h. Toute la communauté est invitée, merci de prévenir les habitants.' },
  { id: 'fin', label: 'Fin de campagne', text: 'Bonjour {nom}. L’équipe de LEA a terminé ses travaux près de {localite}. Merci pour votre accueil. Pour signaler un problème, répondez à ce message.' },
  { id: 'engins', label: 'Engins et bruit', text: 'Bonjour {nom}. Des engins de LEA circuleront sur la piste de {localite} le {date}. Merci de demander aux familles de surveiller les enfants et les animaux près de la route.' },
];

const personalise = (text: string, nom: string, localite: string, dateFr: string) => text.replaceAll('{nom}', nom).replaceAll('{localite}', localite).replaceAll('{date}', dateFr);
const hhmm = (iso: string) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
const plural = (n: number, w: string) => `${n} ${w}${n > 1 ? 's' : ''}`;

export default function Messages() {
  const contacts = useSiege((s) => s.contacts);
  const campaigns = useSiege((s) => s.campaigns);
  const save = useSiege((s) => s.saveCampaign);
  const [params] = useSearchParams();
  const first = params.get('localite');

  const [sel, setSel] = useState<string[]>([]);
  const [tpl, setTpl] = useState(TEMPLATES[0]);
  const [text, setText] = useState(TEMPLATES[0].text);
  const [date, setDate] = useState(() => new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10));
  const [auto, setAuto] = useState(false); // envoi automatique WhatsApp Business activé sur le serveur ?
  const [sent, setSent] = useState<Record<string, string>>({}); // personne -> heure d'envoi, pour ce message
  const [failed, setFailed] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [cid, setCid] = useState(uid);
  const startedAt = useRef<string | null>(null);
  const applied = useRef(false);

  // Arrivée depuis « Écrire » d'une localité : ses personnes sont déjà cochées.
  useEffect(() => {
    if (first && !applied.current && contacts.length) {
      applied.current = true;
      setSel(contacts.filter((c) => c.locality === first).map((c) => c.id));
    }
  }, [first, contacts]);
  useEffect(() => {
    if (DEMO) return;
    call<{ enabled: boolean }>('GET', '/whatsapp/status').then((r) => setAuto(r.enabled)).catch(() => setAuto(false));
  }, []);

  const groups = useMemo(() => {
    const names = [...new Set(contacts.map((c) => c.locality))].sort((a, b) => a.localeCompare(b, 'fr'));
    return names.map((n) => ({ name: n, people: contacts.filter((c) => c.locality === n) }));
  }, [contacts]);

  const dateFr = new Date(date + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const chosen = groups.flatMap((g) => g.people).filter((c) => sel.includes(c.id)); // même ordre que la liste affichée
  const queue = chosen.filter((c) => !sent[c.id]);
  const done = chosen.length > 0 && queue.length === 0;
  const sample = queue[0] ?? chosen[0];
  const preview = personalise(text, sample?.name ?? 'M. Yao', sample?.locality ?? 'votre localité', dateFr);
  const textFor = (c: { name: string; locality: string }) => personalise(text, c.name, c.locality, dateFr);

  // Un nouveau texte = un nouveau message : on repart de zéro pour les envois.
  const restart = () => { setSent({}); setFailed({}); setCid(uid()); startedAt.current = null; };
  const edit = (fn: () => void) => { fn(); if (Object.keys(sent).length) restart(); };

  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const toggleGroup = (ids: string[]) => setSel((s) => (ids.every((i) => s.includes(i)) ? s.filter((x) => !ids.includes(x)) : [...new Set([...s, ...ids])]));
  const allIds = contacts.map((c) => c.id);

  // Garde la trace : uniquement les personnes à qui le message est réellement parti.
  const record = (map: Record<string, string>) => {
    startedAt.current ??= now();
    save({
      id: cid, title: tpl.label, message: text, date, status: 'envoyee', createdAt: startedAt.current,
      recipients: contacts.filter((c) => map[c.id]).map((c) => ({ contactId: c.id, name: c.name, title: c.title, locality: c.locality, whatsapp: c.whatsapp, sentAt: map[c.id] })),
    });
  };

  // Sans WhatsApp Business : WhatsApp s'ouvre avec le message prêt pour la prochaine personne.
  const sendNext = () => {
    const c = queue[0];
    if (!c) return;
    window.open(waLink(c.whatsapp, textFor(c)), '_blank', 'noopener');
    const map = { ...sent, [c.id]: now() };
    setSent(map);
    record(map);
  };
  // Avec WhatsApp Business : tout part d'un coup.
  const sendAll = async () => {
    setBusy(true);
    setFailed({});
    try {
      const { results } = await call<{ results: { to: string; ok: boolean; error?: string }[] }>('POST', '/whatsapp/send', { messages: queue.map((c) => ({ to: c.whatsapp, text: textFor(c) })) });
      const map = { ...sent };
      const bad: Record<string, string> = {};
      for (const c of queue) {
        const r = results.find((x) => x.to === c.whatsapp);
        if (r?.ok) map[c.id] = now();
        else bad[c.id] = r?.error ?? 'Erreur';
      }
      setSent(map);
      setFailed(bad);
      if (Object.keys(map).length) record(map);
    } catch (e) {
      setFailed(Object.fromEntries(queue.map((c) => [c.id, (e as Error).message])));
    } finally {
      setBusy(false);
    }
  };

  const history = campaigns.filter((c) => c.recipients.some((r) => r.sentAt));

  if (!contacts.length) {
    return (
      <div className="page">
        <div className="head"><div><h1>Messages WhatsApp</h1></div></div>
        <div className="card empty">
          <div className="empty-ico"><UsersRound size={34} /></div>
          <h2>Ajoutez d’abord des relais</h2>
          <p>Les messages partent vers les personnes que vous enregistrez pour chaque localité.</p>
          <Link className="btn primary lg" to="/relais">Ajouter des relais</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="page narrow">
      <div className="head">
        <div>
          <h1>Messages WhatsApp</h1>
          <p>Écrivez le message, cochez les personnes, envoyez.</p>
        </div>
      </div>

      <div className="stack">
        <section className="card">
          <h2>1. Le message</h2>
          <div className="stack-s">
            <div className="pills">
              {TEMPLATES.map((t) => <button key={t.id} className={'pill' + (tpl.id === t.id ? ' on' : '')} onClick={() => edit(() => { setTpl(t); setText(t.text); })}>{t.label}</button>)}
            </div>
            <textarea className="input" rows={5} value={text} onChange={(e) => edit(() => setText(e.target.value))} aria-label="Texte du message" />
            <div className="row wrap" style={{ gap: 18 }}>
              <label className="inline-date">Date <input type="date" className="input" value={date} onChange={(e) => edit(() => setDate(e.target.value))} /></label>
              <span className="tiny">{'{nom}'}, {'{localite}'} et {'{date}'} sont remplacés pour chaque personne.</span>
            </div>
            <div className="bubble-wrap" aria-label="Aperçu du message">
              <div className="bubble">{preview}<small>Ce que recevra {sample?.name ?? 'M. Yao'}</small></div>
            </div>
          </div>
        </section>

        <section className="card">
          <div className="row between wrap" style={{ marginBottom: 6 }}>
            <h2 style={{ margin: 0 }}>2. Les personnes qui le recevront</h2>
            <button className="btn ghost sm" onClick={() => setSel(sel.length === allIds.length ? [] : allIds)}>{sel.length === allIds.length ? 'Tout décocher' : 'Tout cocher'}</button>
          </div>
          <p className="tiny" style={{ fontSize: 15, margin: '0 0 16px' }}>Cochez les personnes. Seules celles qui sont cochées recevront le message.</p>
          <div className="stack-s">
            {groups.map((g) => {
              const ids = g.people.map((p) => p.id);
              const all = ids.every((i) => sel.includes(i));
              return (
                <div key={g.name} className="grp">
                  <button className="grp-head" onClick={() => toggleGroup(ids)} aria-label={`${all ? 'Décocher' : 'Cocher'} toute la localité ${g.name}`}>
                    <span className={'box' + (all ? ' on' : '')}><Check size={15} /></span>
                    <b>{g.name}</b>
                    <span className="tiny">{plural(g.people.length, 'personne')}</span>
                    <span className="grp-act">{all ? 'Tout décocher' : 'Tout cocher'}</span>
                  </button>
                  {g.people.map((c) => (
                    <label key={c.id} className={'check' + (sel.includes(c.id) ? ' on' : '')}>
                      <input type="checkbox" checked={sel.includes(c.id)} onChange={() => toggle(c.id)} />
                      <span className="box"><Check size={15} /></span>
                      <span className="who"><b>{c.name}</b><span>{c.title}</span></span>
                      <span className="phone-plain">{formatPhone(c.whatsapp)}</span>
                      {sent[c.id] ? <span className="chip valid"><Check size={14} /> Envoyé à {hhmm(sent[c.id])}</span> : failed[c.id] ? <span className="chip fix">Non envoyé</span> : null}
                    </label>
                  ))}
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <div className="sendbar" role="region" aria-label="Envoi">
        {!chosen.length ? (
          <span className="sb-text">Cochez au moins une personne pour pouvoir envoyer.</span>
        ) : done ? (
          <>
            <span className="sb-text ok"><Check size={22} /> Terminé : {plural(chosen.length, 'message')} envoyé{chosen.length > 1 ? 's' : ''}.</span>
            <button className="btn ghost" onClick={() => { restart(); setSel([]); }}>Nouveau message</button>
          </>
        ) : (
          <>
            <span className="sb-text">
              <b>{plural(chosen.length, 'personne')} cochée{chosen.length > 1 ? 's' : ''}</b>
              <small>{chosen.map((c) => c.name).join(', ')}</small>
              {Object.keys(failed).length ? <small className="bad-text">{Object.values(failed)[0]}</small> : null}
            </span>
            {auto ? (
              <button className="btn wa lg" disabled={busy || text.trim().length < 10} onClick={sendAll}><Send size={20} /> {busy ? 'Envoi…' : `Envoyer à ${plural(queue.length, 'personne')}`}</button>
            ) : (
              <button className="btn wa lg" disabled={text.trim().length < 10} onClick={sendNext}><MessageCircle size={20} /> Ouvrir WhatsApp pour {queue[0].name}{chosen.length > 1 ? ` (${chosen.length - queue.length + 1} sur ${chosen.length})` : ''}</button>
            )}
          </>
        )}
      </div>

      {history.length ? (
        <section className="card" style={{ marginTop: 20 }}>
          <h2>Messages déjà envoyés</h2>
          <div className="stack-s">
            {history.map((c) => {
              const got = c.recipients.filter((r) => r.sentAt);
              return (
                <div key={c.id} className="hist">
                  <div className="row between wrap">
                    <b>{c.title}</b>
                    <span className="tiny">{dateTime(c.createdAt)}</span>
                  </div>
                  <div className="row wrap" style={{ gap: 8 }}>
                    <span className="tiny" style={{ fontSize: 14 }}>Envoyé à :</span>
                    {got.map((r) => <span key={r.contactId} className="chip valid">{r.name} · {r.locality}</span>)}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}
    </div>
  );
}
