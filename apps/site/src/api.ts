/** Envoi d'un signalement à l'API du siège. VITE_API_URL=demo : numéro simulé, sans serveur. */
const RAW = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:4000/api/v1';

export async function sendReport(r: { village: string; name: string; phone: string; message: string }): Promise<string> {
  if (RAW === 'demo') return 'SIG-' + Math.floor(1000 + Math.random() * 9000);
  let res: Response;
  try {
    res = await fetch(RAW.replace(/\/+$/, '') + '/public/reports', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(r),
    });
  } catch {
    throw new Error('Pas de réseau pour le moment. Votre texte est gardé : réessayez dans quelques minutes, ou appelez la ligne localités.');
  }
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(json?.error ?? 'Le signalement n’a pas pu être envoyé.');
  return json.trackingNo as string;
}
