/**
 * Un SVG dessiné dans un <canvas> ne voit pas les polices de la page : on les
 * embarque en base64 dans le SVG pour que le PNG exporté ait la bonne typo.
 */
const CSS = 'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,700;12..96,800&family=Figtree:wght@500;600;700;800&display=swap';

let cache: Promise<string> | null = null;

const toData = (url: string) =>
  fetch(url).then((r) => r.blob()).then((b) => new Promise<string>((ok) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result)); fr.readAsDataURL(b); }));

export function embeddedFonts(): Promise<string> {
  cache ??= fetch(CSS)
    .then((r) => r.text())
    .then(async (css) => {
      // On ne garde que les sous-ensembles latins (accents français compris).
      const blocks = [...css.matchAll(/\/\*\s*(latin(?:-ext)?)\s*\*\/\s*(@font-face\s*{[^}]*})/g)].map((m) => m[2]);
      const out = await Promise.all(
        blocks.map(async (b) => {
          const url = /url\(([^)]+)\)/.exec(b)?.[1];
          return url ? b.replace(url, await toData(url)) : b;
        }),
      );
      return out.join('\n');
    })
    .catch(() => '');
  return cache;
}
