'use client';
// One tiny runtime for the whole page's motion system:
// - [data-reveal] gets .in once when it enters (entrances are CSS, keyed off .in)
// - [data-live] gets .live only while on screen (looping whisper animations are scoped to .live)
// - [data-depth] sections report the current layer to the depth readout
// - .section gets .in-view once it enters (the slab-rim sweep) and --scroll-p (0 to 1) follows the page (motion tiers)
// - hidden tabs pause every animation (body.paused)
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

export function MotionRuntime() {
  const pathname = usePathname();
  useEffect(() => {
    const reveal = new IntersectionObserver(entries => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); reveal.unobserve(e.target); }
    }, { threshold: 0.15, rootMargin: '0px 0px -5% 0px' });
    document.querySelectorAll('[data-reveal]:not(.in)').forEach(el => reveal.observe(el));

    const live = new IntersectionObserver(entries => {
      for (const e of entries) e.target.classList.toggle('live', e.isIntersecting);
    });
    document.querySelectorAll('[data-live]').forEach(el => live.observe(el));

    const tier = document.documentElement.dataset.motion;
    const view = new IntersectionObserver(entries => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in-view'); view.unobserve(e.target); }
    }, { threshold: 0.05 });
    document.querySelectorAll('.section:not(.in-view)').forEach(el => view.observe(el));

    let scrollRaf = 0;
    const writeScroll = () => {
      scrollRaf = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      document.documentElement.style.setProperty('--scroll-p', max > 0 ? Math.min(1, window.scrollY / max).toFixed(4) : '0');
    };
    const onScroll = () => { if (!scrollRaf) scrollRaf = requestAnimationFrame(writeScroll); };
    const scrollOn = tier === 'matched' || tier === 'bold';
    if (scrollOn) { window.addEventListener('scroll', onScroll, { passive: true }); writeScroll(); }

    let lastDepth = '';
    const depth = new IntersectionObserver(entries => {
      for (const e of entries) {
        const label = (e.target as HTMLElement).dataset.depth;
        if (e.isIntersecting && label && label !== lastDepth) {
          lastDepth = label;
          window.dispatchEvent(new CustomEvent('strata:depth', { detail: label }));
        }
      }
    }, { rootMargin: '-45% 0px -45% 0px' });
    document.querySelectorAll('section[data-depth]').forEach(el => depth.observe(el));

    const onVis = () => document.body.classList.toggle('paused', document.hidden);
    document.addEventListener('visibilitychange', onVis);
    onVis();
    return () => { reveal.disconnect(); live.disconnect(); depth.disconnect(); view.disconnect(); window.removeEventListener('scroll', onScroll); if (scrollRaf) cancelAnimationFrame(scrollRaf); document.removeEventListener('visibilitychange', onVis); };
  }, [pathname]);
  return null;
}
