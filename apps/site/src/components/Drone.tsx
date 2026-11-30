import { useEffect, useRef, useState } from 'react';

/** Les plans de drone du reportage « Au cœur de LEA », joués à la suite en boucle, sans le son. */
const VIDEO = 'EszxsskG1K4';
// fins raccourcies : on quitte chaque plan avant la coupe, jamais sur l'interview qui suit
const SEGMENTS: [number, number][] = [[491.6, 494.8], [335.7, 338.9], [111.8, 117.8]];

declare global { interface Window { YT?: any; onYouTubeIframeAPIReady?: () => void } }

let apiPromise: Promise<any> | null = null;
function loadApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  apiPromise ??= new Promise((resolve) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => { prev?.(); resolve(window.YT); };
    const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.async = true;
    document.head.appendChild(s);
  });
  return apiPromise;
}

export function Drone({ poster }: { poster: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let player: any, timer = 0, seg = 0, dead = false;
    loadApi().then((YT) => {
      if (dead || !host.current) return;
      const el = document.createElement('div'); host.current.appendChild(el);
      player = new YT.Player(el, {
        host: 'https://www.youtube-nocookie.com',
        videoId: VIDEO,
        playerVars: { autoplay: 1, mute: 1, controls: 0, disablekb: 1, fs: 0, modestbranding: 1, rel: 0, playsinline: 1, iv_load_policy: 3, start: Math.floor(SEGMENTS[0][0]) },
        events: {
          onReady: (e: any) => { e.target.mute(); e.target.setPlaybackQuality?.('hd1080'); e.target.seekTo(SEGMENTS[0][0], true); e.target.playVideo(); },
          // on n'affiche le lecteur que quand l'image défile vraiment : pendant un chargement, l'image fixe du drone reprend la main
          onStateChange: (e: any) => { if (e.data === YT.PlayerState.PLAYING) setTimeout(() => !dead && setPlaying(true), 600); else setPlaying(false); },
        },
      });
      player.getIframe?.()?.classList.add('yt');
      timer = window.setInterval(() => {
        const t = player?.getCurrentTime?.();
        if (typeof t !== 'number') return;
        player.getIframe?.()?.classList.add('yt');
        if (t >= SEGMENTS[seg][1] || t < SEGMENTS[seg][0] - 1) {
          // on masque le lecteur pendant le saut : l'image de fond prend le relais
          const f = player.getIframe?.(); f?.classList.add('cut');
          seg = (seg + 1) % SEGMENTS.length; player.seekTo(SEGMENTS[seg][0], true);
          setTimeout(() => f?.classList.remove('cut'), 700);
        }
      }, 50);
    });
    return () => { dead = true; clearInterval(timer); try { player?.destroy(); } catch { /* lecteur déjà retiré */ } };
  }, []);
  return (
    <div className={'film' + (playing ? ' playing' : '')} ref={host} aria-hidden="true">
      <img src={poster} alt="" />
    </div>
  );
}
