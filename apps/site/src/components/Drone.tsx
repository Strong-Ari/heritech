import { useEffect, useRef, useState } from 'react';

/**
 * Film d'accueil : les plans de drone du reportage « Au cœur de LEA » (In'Tech Challenge, rushes
 * utilisés avec leur accord), montés en boucle muette avec fondus enchaînés par scripts/film-accueil.sh.
 */
const FILM = '/media/lea-drone.mp4';

export function Drone({ poster }: { poster: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [still, setStill] = useState(false);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setStill(true); return; }
    // certains navigateurs ignorent autoplay tant que la vidéo n'est pas relancée à la main
    video.current?.play().catch(() => { /* lecture refusée : l'image fixe reste affichée */ });
  }, []);
  return (
    <div className={'film' + (playing ? ' playing' : '')} aria-hidden="true">
      <img src={poster} alt="" />
      {still ? null : (
        <video ref={video} className="yt" src={FILM} poster={poster} autoPlay muted loop playsInline preload="auto"
          onPlaying={() => setPlaying(true)} />
      )}
    </div>
  );
}
