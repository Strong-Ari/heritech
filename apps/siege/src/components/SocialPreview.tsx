import { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { FORMATS, VIDEO_SECONDS, draw, loadAssets, type Assets, type Design, type MediaKind } from '~/social';

/** Aperçu exact de l'affiche, ou de la vidéo qui tourne en boucle. */
export function SocialPreview({ design, kind, maxHeight = 560 }: { design: Design; kind: MediaKind; maxHeight?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [assets, setAssets] = useState<Assets | null>(null);
  const [playing, setPlaying] = useState(true);
  const [t, setT] = useState(0);
  const { w, h } = FORMATS[design.format];

  useEffect(() => {
    let live = true;
    void loadAssets(design).then((a) => live && setAssets(a));
    return () => {
      live = false;
    };
  }, [design.photo, design.template]);

  // Affiche : une seule image. Vidéo : animation en boucle.
  useEffect(() => {
    const c = ref.current;
    if (!c || !assets) return;
    const ctx = c.getContext('2d')!;
    if (kind === 'affiche') {
      draw(ctx, design, assets, null);
      return;
    }
    if (!playing) {
      draw(ctx, design, assets, t);
      return;
    }
    let raf = 0;
    const start = performance.now() - t * 1000;
    const loop = () => {
      const now = ((performance.now() - start) / 1000) % (VIDEO_SECONDS + 0.8);
      const tt = Math.min(now, VIDEO_SECONDS);
      draw(ctx, design, assets, tt);
      setT(tt);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // t n'est pas une dépendance : il avance tout seul pendant la lecture.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assets, design, kind, playing]);

  return (
    <div className="sp-wrap">
      <canvas ref={ref} width={w} height={h} className="sp-canvas" style={{ aspectRatio: `${w} / ${h}`, maxHeight }} />
      {kind === 'video' ? (
        <div className="sp-ctrl">
          <button className="icon-btn" aria-label={playing ? 'Pause' : 'Lecture'} onClick={() => setPlaying((p) => !p)}>{playing ? <Pause size={18} /> : <Play size={18} />}</button>
          <button className="icon-btn" aria-label="Revoir depuis le début" onClick={() => { setT(0); setPlaying(false); setTimeout(() => setPlaying(true)); }}><RotateCcw size={18} /></button>
          <div className="progress" style={{ flex: 1 }}><i style={{ width: `${(t / VIDEO_SECONDS) * 100}%`, background: 'var(--lea)', transition: 'none' }} /></div>
          <span className="tiny num">{t.toFixed(0)} / {VIDEO_SECONDS} s</span>
        </div>
      ) : null}
    </div>
  );
}
