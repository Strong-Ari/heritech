import { useState } from 'react';
import { CalendarDays, Check, CircleHelp, MessageSquare, Mic, Send, UsersRound } from 'lucide-react';
import { useSiege, SITE, uid, now, type Campaign, type Channel } from '~/store';
import { LeafMap } from '~/components/LeafMap';
import { dateTime } from '~/lib';

const TEMPLATES = [
  { id: 'passage', label: 'Passage d’une équipe', text: 'Bonjour. Une équipe de LEA va faire des prélèvements de sol près de {village} du {date} pour 5 jours. Les trous sont rebouchés le jour même, les cultures sont respectées. Questions : 07 00 00 00 00.' },
  { id: 'restitution', label: 'Réunion de restitution', text: 'Bonjour. LEA présentera les résultats de la campagne à {village} le {date} à 16 h, à la place du village. Toute la communauté est invitée.' },
  { id: 'fin', label: 'Fin de campagne', text: 'Bonjour. L’équipe de LEA a terminé ses travaux près de {village}. Merci pour votre accueil. Pour signaler un problème : 07 00 00 00 00.' },
  { id: 'engins', label: 'Engins et bruit', text: 'Bonjour. Des engins de LEA circuleront sur la piste de {village} le {date}. Merci de surveiller les enfants et les animaux près de la route.' },
];

const CH: { id: Channel; label: string; detail: string; Icon: typeof MessageSquare }[] = [
  { id: 'sms', label: 'SMS', detail: 'Au chef et au relais communautaire', Icon: MessageSquare },
  { id: 'vocal', label: 'Message vocal', detail: 'Lu en langue locale par le relais de LEA', Icon: Mic },
  { id: 'reunion', label: 'Réunion au village', detail: 'Visite du chargé des relations communautaires', Icon: UsersRound },
];

const ACK = { recu: ['Reçu', 'sent'], confirme: ['Confirmé par le chef', 'valid'], question: ['Question posée', 'fix'] } as const;

export default function Villages() {
  const VILLAGES = useSiege((s) => s.villages);
  const campaigns = useSiege((s) => s.campaigns);
  const save = useSiege((s) => s.saveCampaign);
  const [sel, setSel] = useState<string[]>(['v-01', 'v-02']);
  const [channels, setChannels] = useState<Channel[]>(['sms', 'vocal']);
  const [tpl, setTpl] = useState(TEMPLATES[0]);
  const [date, setDate] = useState('2026-11-25');
  const [text, setText] = useState(TEMPLATES[0].text);
  const [sent, setSent] = useState<string | null>(null);

  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const dateFr = new Date(date + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
  const preview = text.replaceAll('{date}', dateFr).replaceAll('{village}', VILLAGES.find((v) => v.id === sel[0])?.name ?? 'votre village');
  const smsCount = Math.ceil(preview.length / 153) || 1;
  const noConsent = VILLAGES.filter((v) => sel.includes(v.id) && !v.consent);
  const people = VILLAGES.filter((v) => sel.includes(v.id)).reduce((a, v) => a + v.population, 0);
  const languages = [...new Set(VILLAGES.filter((v) => sel.includes(v.id)).map((v) => v.language))];

  const send = () => {
    const c: Campaign = { id: uid(), title: tpl.label, message: text.replaceAll('{date}', dateFr), channels, villageIds: sel, date, sentAt: now(), status: 'envoyee', acks: Object.fromEntries(sel.map((id, i) => [id, (['recu', 'confirme', 'recu', 'question'] as const)[i % 4]])) };
    save(c);
    setSent(`Message envoyé à ${sel.length} village${sel.length > 1 ? 's' : ''}, environ ${people.toLocaleString('fr-FR')} habitants.`);
  };

  return (
    <div className="page">
      <div className="head">
        <div>
          <h1>Villages</h1>
          <p>Prévenir les communautés avant chaque passage d’équipe, et garder la trace de leurs réponses.</p>
        </div>
      </div>

      <div className="grid g2" style={{ alignItems: 'start' }}>
        <div className="grid" style={{ gap: 16 }}>
          <div className="card" style={{ padding: 12, height: 360 }}>
            <LeafMap site={SITE} points={[]} villages={VILLAGES} selectedVillages={sel} onVillage={toggle} />
          </div>
          <div className="card" style={{ padding: 8 }}>
            {VILLAGES.map((v) => (
              <label key={v.id} className={'list-item' + (sel.includes(v.id) ? ' on' : '')}>
                <input type="checkbox" checked={sel.includes(v.id)} onChange={() => toggle(v.id)} />
                <div style={{ flex: 1 }}>
                  <div className="row between">
                    <b>{v.name}</b>
                    <span className="tiny">{v.distanceKm} km du permis</span>
                  </div>
                  <div className="tiny">
                    {v.population.toLocaleString('fr-FR')} habitants, langue {v.language}. Chef : {v.chief}, relais : {v.relay}
                  </div>
                  {!v.consent ? <div className="tiny" style={{ color: 'var(--red)' }}>N’a pas encore accepté de recevoir des SMS : passer par une réunion.</div> : null}
                </div>
              </label>
            ))}
          </div>
        </div>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <h2 style={{ margin: 0 }}>Nouveau message aux villages</h2>
          <div className="field">
            <label>Objet</label>
            <div className="row wrap">
              {TEMPLATES.map((t) => <button key={t.id} className={'btn sm ' + (tpl.id === t.id ? 'primary' : 'ghost')} onClick={() => { setTpl(t); setText(t.text); }}>{t.label}</button>)}
            </div>
          </div>
          <div className="field">
            <label>Comment les prévenir</label>
            <div className="grid g3" style={{ gap: 8 }}>
              {CH.map(({ id, label, detail, Icon }) => {
                const on = channels.includes(id);
                return (
                  <button key={id} onClick={() => setChannels((c) => (on ? c.filter((x) => x !== id) : [...c, id]))} style={{ textAlign: 'left', padding: 12, borderRadius: 8, border: `1.5px solid ${on ? 'var(--lea)' : 'var(--rule)'}`, background: on ? 'var(--lea-tint)' : 'var(--paper)' }}>
                    <div className="row between"><Icon size={18} color="var(--lea)" />{on ? <Check size={16} color="var(--lea)" /> : null}</div>
                    <div style={{ fontWeight: 700, marginTop: 6 }}>{label}</div>
                    <div className="tiny">{detail}</div>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="field">
            <label htmlFor="d">Date du passage</label>
            <div className="row"><CalendarDays size={18} color="var(--ink-mute)" /><input id="d" type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} /></div>
          </div>
          <div className="field">
            <label htmlFor="m">Message</label>
            <textarea id="m" className="input" rows={4} value={text} onChange={(e) => setText(e.target.value)} />
            <span className="tiny">{'{village}'} et {'{date}'} sont remplacés pour chaque village. {preview.length} caractères, {smsCount} SMS par destinataire.</span>
          </div>

          <div className="row" style={{ alignItems: 'flex-start', gap: 16 }}>
            <div style={{ width: 230, flex: 'none', background: '#0d0d0d', borderRadius: 26, padding: '14px 10px 18px' }}>
              <div style={{ color: '#fff', textAlign: 'center', fontSize: 12, marginBottom: 10 }}>LEA Info</div>
              <div style={{ background: '#2a2f35', color: '#fff', borderRadius: '14px 14px 14px 4px', padding: '10px 12px', fontSize: 13, lineHeight: 1.4 }}>{preview}</div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
              <div className="notice"><span>{sel.length} village{sel.length > 1 ? 's' : ''}, environ {people.toLocaleString('fr-FR')} habitants. Langues : {languages.join(', ') || '—'}.</span></div>
              {channels.includes('vocal') ? <div className="notice"><Mic size={18} /> <span>Le relais enregistre le message en {languages.filter((l) => l !== 'Français').join(' et ') || 'français'} ; il part en appel vocal, utile pour qui ne lit pas.</span></div> : null}
              {noConsent.length && channels.includes('sms') ? <div className="notice warn"><CircleHelp size={18} /> <span>{noConsent.map((v) => v.name).join(', ')} ne recevra pas de SMS : consentement non donné.</span></div> : null}
              {sent ? <div className="notice ok"><Check size={18} /> <span>{sent}</span></div> : null}
            </div>
          </div>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button className="btn primary" disabled={!sel.length || !channels.length || text.length < 10} onClick={send}><Send size={17} /> Envoyer aux {sel.length} village{sel.length > 1 ? 's' : ''}</button>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h2>Messages envoyés et réponses</h2>
        <table className="t">
          <thead><tr><th>Objet</th><th>Envoyé</th><th>Canaux</th><th>Réponses des villages</th></tr></thead>
          <tbody>
            {campaigns.map((c) => (
              <tr key={c.id}>
                <td><b>{c.title}</b><div className="tiny" style={{ maxWidth: 420 }}>{c.message}</div></td>
                <td className="tiny">{c.sentAt ? dateTime(c.sentAt) : 'Brouillon'}</td>
                <td className="tiny">{c.channels.map((x) => CH.find((y) => y.id === x)?.label).join(', ')}</td>
                <td>
                  <div className="row wrap" style={{ gap: 6 }}>
                    {c.villageIds.map((id) => {
                      const a = c.acks[id];
                      const [l, k] = a ? ACK[a] : ['Sans réponse', 'local'];
                      return <span key={id} className={'chip ' + k}>{VILLAGES.find((v) => v.id === id)?.name} : {l}</span>;
                    })}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
