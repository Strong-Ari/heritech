import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, ChevronDown, Languages, MessageCircle, Send, UsersRound, Volume2 } from 'lucide-react';
import { useSiege, uid, now, type Campaign } from '~/store';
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

/** Version parlée d'un message : sans le « Bonjour {nom} » personnel, avec la localité et la date remplies. */
const spoken = (text: string, localite: string, dateFr: string) =>
  'Bonjour. ' + personalise(text.replace(/^\s*Bonjour\s*\{nom\}\s*[.,!]?\s*/i, ''), '', localite, dateFr).replace(/\s+/g, ' ').trim();

/** Un message vocal par localité : traduit, relu au siège, puis mis en voix. */
interface Voice { src: string; bam: string; audio: string | null; mime: string; busy: 'translate' | 'speak' | null; error: string | null }

export default function Messages() {
  const contacts = useSiege((s) => s.contacts);
  const campaigns = useSiege((s) => s.campaigns);
  const save = useSiege((s) => s.saveCampaign);
  const [params] = useSearchParams();

  const localities = useMemo(() => [...new Set(contacts.map((c) => c.locality))].sort((a, b) => a.localeCompare(b, 'fr')), [contacts]);
  const first = params.get('localite');
  const [locs, setLocs] = useState<string[]>(first && localities.includes(first) ? [first] : []);
  const [off, setOff] = useState<string[]>([]); // personnes décochées
  const [showList, setShowList] = useState(false);
  const [tpl, setTpl] = useState(TEMPLATES[0]);
  const [text, setText] = useState(TEMPLATES[0].text);
  const [date, setDate] = useState(() => new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10));
  const [auto, setAuto] = useState(false); // envoi automatique WhatsApp activé sur le serveur ?
  const [batch, setBatch] = useState<Campaign | null>(null);
  const [busy, setBusy] = useState(false);
  const [skipped, setSkipped] = useState<string[]>([]); // personnes retirées : aucun message, rien d'enregistré
  const [problem, setProblem] = useState<string | null>(null);
  const [voiceOk, setVoiceOk] = useState(false); // traduction et voix Djelia activées sur le serveur ?
  const [voiceOn, setVoiceOn] = useState(false);
  const [voices, setVoices] = useState<Record<string, Voice>>({});

  useEffect(() => {
    if (DEMO) return;
    call<{ enabled: boolean; voice?: boolean }>('GET', '/whatsapp/status').then((r) => { setAuto(r.enabled); setVoiceOk(Boolean(r.enabled && r.voice)); }).catch(() => { setAuto(false); setVoiceOk(false); });
  }, []);

  const dateFr = new Date(date + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  const chosen = contacts.filter((c) => locs.includes(c.locality) && !off.includes(c.id));
  const chosenLocs = [...new Set(chosen.map((c) => c.locality))];
  const emptyVoice: Voice = { src: '', bam: '', audio: null, mime: 'audio/mpeg', busy: null, error: null };
  const patchVoice = (l: string, p: Partial<Voice>) => setVoices((v) => ({ ...v, [l]: { ...emptyVoice, ...v[l], ...p } }));
  const voiceReady = (l: string) => { const v = voices[l]; return Boolean(v?.audio && v.src === spoken(text, l, dateFr)); };
  const voicesReady = !voiceOn || chosenLocs.every(voiceReady);
  const translate = async (l: string) => {
    const src = spoken(text, l, dateFr);
    patchVoice(l, { src, bam: '', audio: null, busy: 'translate', error: null });
    try {
      const r = await call<{ text: string }>('POST', '/voice/translate', { text: src });
      patchVoice(l, { bam: r.text, busy: null });
    } catch (e) {
      patchVoice(l, { busy: null, error: (e as Error).message });
    }
  };
  const speak = async (l: string) => {
    const v = voices[l];
    if (!v?.bam.trim()) return;
    patchVoice(l, { busy: 'speak', error: null });
    try {
      const r = await call<{ audio: string; mime: string }>('POST', '/voice/speak', { text: v.bam });
      patchVoice(l, { audio: r.audio, mime: r.mime, busy: null });
    } catch (e) {
      patchVoice(l, { busy: null, error: (e as Error).message });
    }
  };
  const pool = contacts.filter((c) => locs.includes(c.locality));
  const sample = chosen[0];
  const preview = personalise(text, sample?.name ?? 'M. Yao', sample?.locality ?? 'votre localité', dateFr);
  const reset = () => { setBatch(null); setProblem(null); setSkipped([]); };

  const toggleLoc = (l: string) => { setLocs((s) => (s.includes(l) ? s.filter((x) => x !== l) : [...s, l])); reset(); };
  const fresh = (): Campaign => ({
    id: uid(), title: tpl.label, message: text, date, status: 'brouillon', createdAt: now(),
    recipients: chosen.map((p) => ({ contactId: p.id, name: p.name, title: p.title, locality: p.locality, whatsapp: p.whatsapp, sentAt: null })),
  });
  const textFor = (r: { name: string; locality: string }) => personalise(text, r.name, r.locality, dateFr);

  // Envoi automatique : un seul clic, le serveur envoie à tout le monde. Par écrit OU en note vocale, jamais les deux.
  const sendAll = async (retry?: Campaign) => {
    const c = retry ?? fresh();
    const targets = c.recipients.filter((r) => !r.sentAt);
    setBusy(true);
    setProblem(null);
    try {
      const audios = voiceOn ? Object.fromEntries([...new Set(targets.map((r) => r.locality))].map((l) => [l, { data: voices[l]?.audio, mime: voices[l]?.mime }])) : undefined;
      const { results } = await call<{ results: { to: string; ok: boolean; error?: string }[] }>('POST', '/whatsapp/send', { audios, messages: targets.map((r) => (voiceOn ? { to: r.whatsapp, audio: r.locality } : { to: r.whatsapp, text: textFor(r) })) });
      const okTo = new Set(results.filter((x) => x.ok).map((x) => x.to));
      const done: Campaign = { ...c, status: 'envoyee', recipients: c.recipients.map((r) => (okTo.has(r.whatsapp) ? { ...r, sentAt: now() } : r)) };
      setBatch(done);
      save(done);
      const bad = results.filter((x) => !x.ok);
      if (bad.length) setProblem(`${bad.length} message${bad.length > 1 ? 's' : ''} non envoyé${bad.length > 1 ? 's' : ''} : ${bad[0].error ?? 'erreur'}. ${voiceOn ? 'Vous pouvez réessayer ci-dessous.' : 'Vous pouvez les envoyer à la main ci-dessous.'}`);
    } catch (e) {
      setProblem((e as Error).message);
      setBatch(c);
    } finally {
      setBusy(false);
    }
  };
  // Envoi à la main : WhatsApp s'ouvre avec le message déjà écrit.
  const prepare = () => { setProblem(null); setSkipped([]); setBatch(fresh()); };
  const sendTo = (id: string) => {
    if (!batch) return;
    const r = batch.recipients.find((x) => x.contactId === id);
    if (!r) return;
    window.open(waLink(r.whatsapp, textFor(r)), '_blank', 'noopener');
    const next: Campaign = { ...batch, status: 'envoyee', recipients: batch.recipients.map((x) => (x.contactId === id ? { ...x, sentAt: now() } : x)) };
    setBatch(next);
    save(next);
  };
  // Annuler : plus aucun envoi. Ce qui est déjà parti reste dans l'historique, le reste est oublié.
  const cancel = () => {
    if (batch && batch.recipients.some((r) => r.sentAt)) save({ ...batch, recipients: batch.recipients.filter((r) => r.sentAt) });
    setBatch(null);
    setProblem(null);
    setSkipped([]);
  };
  // Retirer une personne de la liste d'envoi.
  const skip = (id: string) => {
    if (!batch) return;
    const next = { ...batch, recipients: batch.recipients.filter((r) => r.contactId !== id) };
    if (!next.recipients.some((r) => r.sentAt) && next.recipients.length === 0) return cancel();
    setSkipped((x) => [...x, batch.recipients.find((r) => r.contactId === id)?.name ?? '']);
    setBatch(next);
    if (next.recipients.some((r) => r.sentAt)) save({ ...next, recipients: next.recipients.filter((r) => r.sentAt) });
  };
  const sentCount = batch?.recipients.filter((r) => r.sentAt).length ?? 0;
  const left = batch ? batch.recipients.filter((r) => !r.sentAt) : [];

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
          <p>Choisissez où, écrivez, envoyez.</p>
        </div>
      </div>

      <div className="card flow">
        <div className="field">
          <label>Où ?</label>
          <div className="pills">
            {localities.map((l) => (
              <button key={l} className={'pill big' + (locs.includes(l) ? ' on' : '')} onClick={() => toggleLoc(l)}>
                {locs.includes(l) ? <Check size={17} /> : null}{l} <i>{contacts.filter((c) => c.locality === l).length}</i>
              </button>
            ))}
          </div>
          {pool.length ? (
            <>
              <button className="linkish" onClick={() => setShowList((v) => !v)}>
                {chosen.length} personne{chosen.length > 1 ? 's' : ''} recevront le message <ChevronDown size={16} style={{ transform: showList ? 'rotate(180deg)' : undefined }} />
              </button>
              {showList ? (
                <div className="checks">
                  {pool.map((c) => (
                    <label key={c.id} className={'check' + (off.includes(c.id) ? '' : ' on')}>
                      <input type="checkbox" checked={!off.includes(c.id)} onChange={() => { setOff((o) => (o.includes(c.id) ? o.filter((x) => x !== c.id) : [...o, c.id])); reset(); }} />
                      <span className="box"><Check size={15} /></span>
                      <span className="who"><b>{c.name}</b><span>{c.title} · {c.locality}</span></span>
                    </label>
                  ))}
                </div>
              ) : null}
            </>
          ) : <span className="tiny" style={{ fontSize: 15 }}>Touchez une ou plusieurs localités.</span>}
        </div>

        <div className="field">
          <label htmlFor="m">Message</label>
          <div className="pills">
            {TEMPLATES.map((t) => <button key={t.id} className={'pill' + (tpl.id === t.id ? ' on' : '')} onClick={() => { setTpl(t); setText(t.text); reset(); }}>{t.label}</button>)}
          </div>
          <textarea id="m" className="input" rows={6} value={text} onChange={(e) => { setText(e.target.value); reset(); }} />
          <div className="row wrap" style={{ gap: 18 }}>
            <label className="inline-date">Date <input type="date" className="input" value={date} onChange={(e) => { setDate(e.target.value); reset(); }} aria-label="Date du passage" /></label>
            <span className="tiny">Le nom, la localité et la date sont remplis pour chaque personne.</span>
          </div>
          <div className="bubble-wrap" aria-label="Aperçu">
            <div className="bubble">{preview}<small>Aperçu pour {sample?.name ?? 'M. Yao'}</small></div>
          </div>
        </div>

        {auto && !batch ? (
          <div className="field">
            <label>Comment l’envoyer ?</label>
            <div className="pills" role="radiogroup" aria-label="Façon d’envoyer le message">
              <button role="radio" aria-checked={!voiceOn} className={'pill big' + (!voiceOn ? ' on' : '')} onClick={() => setVoiceOn(false)}>{!voiceOn ? <Check size={17} /> : <MessageCircle size={17} />} Par écrit</button>
              <button role="radio" aria-checked={voiceOn} disabled={!voiceOk} className={'pill big' + (voiceOn ? ' on' : '')} onClick={() => setVoiceOn(true)}>{voiceOn ? <Check size={17} /> : <Volume2 size={17} />} En note vocale dioula</button>
            </div>
            <span className="tiny">{!voiceOk ? 'La note vocale sera disponible dès que la voix Djelia sera activée sur le serveur. Pour l’instant, les messages partent par écrit.' : voiceOn ? 'Chaque personne reçoit uniquement la note vocale, pas le texte. Traduit en bambara, proche du dioula.' : 'Chaque personne reçoit le message écrit.'}</span>
            {voiceOn ? (
              <>
                <div className="notice warn"><span>Une traduction automatique peut se tromper. Faites relire le texte par une personne qui parle la langue avant de créer l’audio.</span></div>
                {!chosenLocs.length ? <span className="tiny" style={{ fontSize: 15 }}>Choisissez d’abord une localité.</span> : null}
                {chosenLocs.map((l) => {
                  const v = voices[l];
                  const src = spoken(text, l, dateFr);
                  const stale = Boolean(v?.bam) && v.src !== src;
                  return (
                    <div key={l} className="card" style={{ padding: 16, display: 'grid', gap: 10 }}>
                      <b>{l}</b>
                      <span className="tiny" style={{ fontSize: 14 }}>En français : {src}</span>
                      <button className="btn ghost" disabled={v?.busy === 'translate'} onClick={() => translate(l)}><Languages size={18} /> {v?.busy === 'translate' ? 'Traduction…' : v?.bam ? 'Traduire à nouveau' : 'Traduire en langue locale'}</button>
                      {v?.bam ? (
                        <>
                          <textarea className="input" rows={4} value={v.bam} aria-label={`Texte en langue locale pour ${l}`} onChange={(e) => patchVoice(l, { bam: e.target.value, audio: null })} />
                          {stale ? <div className="notice warn"><span>Le message a changé depuis la traduction. Traduisez à nouveau.</span></div> : null}
                          <button className="btn primary" disabled={v.busy === 'speak' || stale || !v.bam.trim()} onClick={() => speak(l)}><Volume2 size={18} /> {v.busy === 'speak' ? 'Création de l’audio…' : v.audio ? 'Refaire l’audio' : 'Valider le texte et créer l’audio'}</button>
                        </>
                      ) : null}
                      {v?.audio && !stale ? <audio controls src={`data:${v.mime.split(';')[0]};base64,${v.audio}`} style={{ width: '100%' }} /> : null}
                      {v?.error ? <div className="notice warn"><span>{v.error}</span></div> : null}
                    </div>
                  );
                })}
              </>
            ) : null}
          </div>
        ) : null}

        {!batch ? (
          <div className="action">
            {auto ? (
              <button className="btn wa xl" disabled={!chosen.length || text.trim().length < 10 || busy || !voicesReady} onClick={() => sendAll()}>{voiceOn ? <Volume2 size={22} /> : <Send size={22} />} {busy ? 'Envoi…' : `${voiceOn ? 'Envoyer la note vocale à' : 'Envoyer à'} ${chosen.length || '…'} personne${chosen.length > 1 ? 's' : ''}`}</button>
            ) : (
              <button className="btn wa xl" disabled={!chosen.length || text.trim().length < 10} onClick={prepare}><MessageCircle size={22} /> Envoyer à {chosen.length || '…'} personne{chosen.length > 1 ? 's' : ''}</button>
            )}
            {voiceOn && !voicesReady ? <span className="tiny">Créez l’audio pour chaque localité avant d’envoyer.</span> : null}
            {!auto && !DEMO ? <span className="tiny">Envoi par clic : WhatsApp s’ouvre pour chaque personne avec le message prêt. L’envoi en un seul clic s’active avec WhatsApp Business.</span> : null}
          </div>
        ) : (
          <div className="result">
            <div className="progress"><i style={{ width: `${(sentCount / Math.max(1, batch.recipients.length)) * 100}%` }} /></div>
            {sentCount === batch.recipients.length ? (
              <div className="notice ok"><Check size={22} /><span>C’est envoyé : {sentCount} {voiceOn ? 'note' : 'message'}{sentCount > 1 ? 's' : ''}{voiceOn ? ' vocale' + (sentCount > 1 ? 's' : '') : ''}.{skipped.length ? ` Retiré, rien envoyé : ${skipped.join(', ')}.` : ''}</span></div>
            ) : (
              <>
                <b className="count-line">{left.length} à envoyer, {sentCount} déjà envoyé{sentCount > 1 ? 's' : ''}{skipped.length ? `, ${skipped.length} retiré${skipped.length > 1 ? 's' : ''}` : ''}</b>
                {problem ? <div className="notice warn"><span>{problem}</span></div> : null}
                {left.map((r) => (
                  <div key={r.contactId} className="send-row">
                    <div className="who"><b>{r.name}</b><span>{r.locality} · {formatPhone(r.whatsapp)}</span></div>
                    <button className="btn ghost" onClick={() => skip(r.contactId)} aria-label={`Ne pas envoyer à ${r.name}`}>Retirer</button>
                    {voiceOn ? null : <button className="btn wa lg" onClick={() => sendTo(r.contactId)}><MessageCircle size={19} /> Envoyer</button>}
                  </div>
                ))}
              </>
            )}
            <div className="row wrap" style={{ gap: 14 }}>
              {left.length ? (
                <>
                  {voiceOn && batch ? <button className="btn wa lg" disabled={busy} onClick={() => sendAll(batch)}><Volume2 size={19} /> {busy ? 'Envoi…' : 'Réessayer la note vocale'}</button> : null}
                  <button className="btn danger" onClick={cancel}>Annuler les envois</button>
                  <span className="tiny">{sentCount ? 'Les messages déjà envoyés restent envoyés.' : 'Rien n’a encore été envoyé.'}</span>
                </>
              ) : (
                <button className="btn ghost" onClick={() => { setBatch(null); setProblem(null); }}>Nouveau message</button>
              )}
            </div>
          </div>
        )}
      </div>

      {campaigns.some((c) => c.recipients.some((r) => r.sentAt)) ? (
        <section className="card" style={{ marginTop: 20 }}>
          <h2>Déjà envoyés</h2>
          <table className="t">
            <thead><tr><th>Objet</th><th>Quand</th><th>Où</th><th>Envoyés</th></tr></thead>
            <tbody>
              {campaigns.filter((c) => c.recipients.some((r) => r.sentAt)).map((c) => {
                const done = c.recipients.filter((r) => r.sentAt).length;
                return (
                  <tr key={c.id}>
                    <td><b>{c.title}</b></td>
                    <td className="tiny">{dateTime(c.createdAt)}</td>
                    <td>{[...new Set(c.recipients.map((r) => r.locality))].join(', ')}</td>
                    <td><span className={'chip ' + 'valid'}>Envoyé à {done} personne{done > 1 ? 's' : ''}{done ? ` · ${hhmm(c.recipients.find((r) => r.sentAt)!.sentAt!)}` : ''}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      ) : null}
    </div>
  );
}
