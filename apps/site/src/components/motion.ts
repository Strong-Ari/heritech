import { useEffect } from 'react';

/**
 * Fait entrer les éléments marqués `data-a` quand ils arrivent à l'écran,
 * et fait défiler les chiffres marqués `data-count`. Sans observateur ou si
 * l'utilisateur réduit les animations, tout reste visible tel quel.
 */
export function useMotion() {
  useEffect(() => {
    const root = document.documentElement;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!('IntersectionObserver' in window)) return;
    if (!reduce) root.classList.add('motion');
    const els = Array.from(document.querySelectorAll<HTMLElement>('[data-a]'));
    // décalage en cascade entre éléments voisins
    els.forEach((el) => {
      const sib = el.parentElement ? Array.from(el.parentElement.children).filter((c) => (c as HTMLElement).dataset.a === el.dataset.a) : [];
      const i = Math.max(0, sib.indexOf(el));
      if (!el.style.getPropertyValue('--d')) el.style.setProperty('--d', `${Math.min(i, 6) * 0.09}s`);
    });
    const counters = Array.from(document.querySelectorAll<HTMLElement>('[data-count]'));
    const count = (el: HTMLElement) => {
      const end = Number(el.dataset.count), suffix = el.dataset.suffix ?? '';
      if (reduce || !isFinite(end)) { el.textContent = end + suffix; return; }
      const t0 = performance.now(), dur = 1400 + Math.min(end, 100) * 6;
      const step = (t: number) => {
        const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 4);
        el.textContent = Math.round(end * e) + suffix;
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const el = e.target as HTMLElement;
        if (el.dataset.count) count(el); else el.classList.add('in');
        io.unobserve(el);
      }
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.12 });
    els.forEach((el) => io.observe(el));
    counters.forEach((el) => io.observe(el));
    return () => { io.disconnect(); root.classList.remove('motion'); };
  }, []);
}
