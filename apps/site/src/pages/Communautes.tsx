import { useState } from 'react';
import { Phone, Send } from 'lucide-react';
import { sendReport } from '../api';
import { useMotion } from '~/components/motion';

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
  useMotion();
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
      <section className="on-dark page-head">
        <div className="wrap">
          <span className="kicker" data-a="fade">Pour les localités voisines du permis</span>
          <h1 className="display" data-a="title" style={{ maxWidth: '10em', fontSize: 'clamp(40px, 5.6vw, 88px)' }}><span>Savoir qui passe, quand, et pourquoi</span></h1>
          <p className="lead" data-a="up">LEA prévient les localités avant chaque passage d’équipe sur le permis Anta Mining. Vous pouvez aussi poser vos questions et signaler un problème.</p>
        </div>
      </section>

      <section>
        <div className="wrap split">
          <div>
            <h2 className="h-sec" data-a="title"><span>Prochains passages</span></h2>
            <div className="passages">
              {PASSAGES.map((p) => (
                <div className="passage" key={p.d + p.village} data-a="up">
                  <div className="date">{p.d}<small>{p.m}</small></div>
                  <div><b>{p.village}</b><p>{p.what}</p></div>
                </div>
              ))}
            </div>
            <h2 className="h-sec" data-a="title" style={{ marginTop: 96 }}><span>Vos questions</span></h2>
            <div className="faq">
              {FAQ.map(([q, a]) => (
                <details key={q} data-a="up"><summary>{q}</summary><p>{a}</p></details>
              ))}
            </div>
          </div>

          <div className="aside">
            <div className="line-card" data-a="up">
              <div className="meta"><Phone size={18} /> Ligne localités, appel gratuit</div>
              <div className="phone" style={{ fontSize: 'clamp(36px, 3.6vw, 54px)' }}>07 00 00 00 00</div>
              <p style={{ color: 'var(--ink-2)', margin: 0 }}>Du lundi au samedi, de 7 h à 18 h. En français, agni, baoulé et dioula.</p>
            </div>
            <div className="line-card" data-a="up">
              <h2 className="h-sec" style={{ fontSize: 26, marginBottom: 22 }}>Signaler un problème</h2>
              {sent ? (
                <div className="ok">Votre signalement est enregistré sous le numéro <b>{sent}</b>. Le chargé des relations avec les communautés vous rappelle sous 48 heures.</div>
              ) : (
                <form onSubmit={submit}>
                  <div className="field"><label htmlFor="v">Localité</label><input id="v" className="input" value={form.village} onChange={(e) => setForm({ ...form, village: e.target.value })} /></div>
                  <div className="field"><label htmlFor="n">Votre nom (facultatif)</label><input id="n" className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
                  <div className="field"><label htmlFor="p">Téléphone pour vous rappeler (facultatif)</label><input id="p" className="input" inputMode="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
                  <div className="field"><label htmlFor="t">Que s’est-il passé ?</label><textarea id="t" className="input" value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} placeholder="Par exemple : une fosse n’a pas été rebouchée près de mon champ de cacao." /></div>
                  <button className="btn blue" type="submit" disabled={!ok} style={{ opacity: ok ? 1 : 0.45, marginTop: 8 }}><Send size={17} /> {busy ? 'Envoi…' : 'Envoyer le signalement'}</button>
                  {error ? <div style={{ marginTop: 12, color: '#a33a17' }}>{error}</div> : null}
                </form>
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
