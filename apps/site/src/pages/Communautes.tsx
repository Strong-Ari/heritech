import { useState } from 'react';
import { Phone, Send } from 'lucide-react';
import { sendReport } from '../api';

const PASSAGES = [
  { d: '25', m: 'nov.', village: 'Kouassikro et Abronamoué', what: 'Prélèvements de sol, équipe de 4 personnes, pendant 5 jours.' },
  { d: '2', m: 'déc.', village: 'N’Guessankro', what: 'Relevé des affleurements le long de la piste, sans engin.' },
  { d: '9', m: 'déc.', village: 'Toutes les localités voisines', what: 'Réunion de restitution des résultats, à 16 h, à la place de Kouassikro.' },
];

const FAQ = [
  ['Est-ce que mes champs seront abîmés ?', 'Les prélèvements sont de petites fosses d’environ 30 cm de côté, rebouchées le jour même. Les équipes contournent les cultures et préviennent le propriétaire avant de passer.'],
  ['Est-ce qu’on va ouvrir une mine ?', 'Non, pas à ce stade. L’exploration sert à savoir ce que contient le sous-sol. Toute exploitation demande d’autres autorisations et une consultation des communautés.'],
  ['Comment suis-je prévenu ?', 'Le chef de la localité et un relais de la communauté reçoivent un SMS et un message vocal dans votre langue avant chaque passage d’équipe.'],
  ['Qui contacter en cas de problème ?', 'Appelez la ligne localités au 07 00 00 00 00, ou passez par le chef de votre localité. Chaque signalement reçoit un numéro de suivi.'],
];

export default function Communautes() {
  const [sent, setSent] = useState<string | null>(null);
  const [form, setForm] = useState({ name: '', village: '', phone: '', text: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ok = form.village && form.text.length > 10 && !busy;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      setSent(await sendReport({ village: form.village, name: form.name, phone: form.phone, message: form.text }));
    } catch (x) {
      setError((x as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <section style={{ background: 'var(--night)', color: '#fff', padding: '72px 0' }}>
        <div className="wrap">
          <div className="eyebrow" style={{ color: 'var(--yellow)' }}>Pour les localités voisines du permis</div>
          <h1 style={{ fontSize: 'clamp(28px, 4vw, 42px)', maxWidth: 760 }}>Savoir qui passe, quand, et pourquoi</h1>
          <p className="lead" style={{ color: 'rgba(255,255,255,.8)' }}>LEA prévient les localités avant chaque passage d’équipe sur le permis Anta Mining. Vous pouvez aussi poser vos questions et signaler un problème.</p>
        </div>
      </section>

      <section>
        <div className="wrap community">
          <div>
            <h2 style={{ fontSize: 26 }}>Prochains passages</h2>
            <div style={{ marginTop: 18 }}>
              {PASSAGES.map((p) => (
                <div className="passage" key={p.d + p.village}>
                  <div className="date">{p.d}<small>{p.m}</small></div>
                  <div><b>{p.village}</b><div style={{ color: 'var(--ink-soft)' }}>{p.what}</div></div>
                </div>
              ))}
            </div>
            <h2 style={{ fontSize: 26, marginTop: 56 }}>Vos questions</h2>
            <div className="faq" style={{ marginTop: 10 }}>
              {FAQ.map(([q, a]) => (
                <details key={q}><summary>{q}</summary><p>{a}</p></details>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div className="card">
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', color: 'var(--ink-soft)' }}><Phone size={18} /> Ligne localités, appel gratuit</div>
              <div className="phone">07 00 00 00 00</div>
              <div style={{ color: 'var(--ink-soft)' }}>Du lundi au samedi, de 7 h à 18 h. En français, agni, baoulé et dioula.</div>
            </div>
            <div className="card">
              <h2 style={{ fontSize: 20, marginBottom: 16 }}>Signaler un problème</h2>
              {sent ? (
                <div className="ok">Merci. Votre signalement est enregistré sous le numéro <b>{sent}</b>. Le chargé des relations avec les communautés vous rappelle sous 48 heures.</div>
              ) : (
                <form onSubmit={submit}>
                  <div className="field"><label htmlFor="v">Localité</label><input id="v" className="input" value={form.village} onChange={(e) => setForm({ ...form, village: e.target.value })} /></div>
                  <div className="field"><label htmlFor="n">Votre nom (facultatif)</label><input id="n" className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
                  <div className="field"><label htmlFor="p">Téléphone pour vous rappeler (facultatif)</label><input id="p" className="input" inputMode="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
                  <div className="field"><label htmlFor="t">Que s’est-il passé ?</label><textarea id="t" className="input" value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} placeholder="Par exemple : une fosse n’a pas été rebouchée près de mon champ de cacao." /></div>
                  <button className="btn blue" type="submit" disabled={!ok} style={{ opacity: ok ? 1 : 0.5 }}><Send size={17} /> {busy ? 'Envoi…' : 'Envoyer le signalement'}</button>
                  {error ? <div style={{ marginTop: 12, color: '#b23a1e' }}>{error}</div> : null}
                </form>
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
