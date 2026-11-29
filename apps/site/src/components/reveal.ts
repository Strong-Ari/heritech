import { useEffect } from 'react';

const TARGETS = '.step, .news article, .figures > div, .community .card, .tour .frame, .tour-grid > div:last-child';

/**
 * Apparition en douceur au défilement. Sans JavaScript (ou si l'observateur échoue),
 * le contenu reste visible : la classe `reveal-on` n'est posée que si tout est prêt.
 */
export function useReveal() {
  useEffect(() => {
    if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const els = Array.from(document.querySelectorAll<HTMLElement>(TARGETS));
    els.forEach((el, i) => el.style.setProperty('--d', `${(i % 4) * 70}ms`));
    document.documentElement.classList.add('reveal-on');
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add('in');
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
    );
    els.forEach((el) => io.observe(el));
    return () => {
      io.disconnect();
      document.documentElement.classList.remove('reveal-on');
    };
  }, []);
}
