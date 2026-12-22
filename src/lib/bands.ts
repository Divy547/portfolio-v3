// Shared by every scroll hero (video and procedural): section progress and the caption-band driver.
// Pure DOM, no React. All writes are delta-gated so converged bands cost nothing.

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const smoothstep = (p: number, e0: number, e1: number) => {
  const t = clamp((p - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

/** 0..1 through the pinned hero. Uses the stage's own height (100svh), so mobile URL-bar resizes never jitter it. */
export function sectionProgress(scrub: HTMLElement): number {
  const stage = scrub.querySelector<HTMLElement>('.stage');
  const range = scrub.offsetHeight - (stage?.offsetHeight ?? window.innerHeight);
  if (range <= 0) return 0;
  return clamp(-scrub.getBoundingClientRect().top / range, 0, 1);
}

export type ActiveBand = { side: 'left' | 'right' | 'center'; settle: boolean; op: number };

export type BandDriver = {
  /** p: scroll progress 0..1. loadK: 0..1 one-time load ramp for band one. Returns the most visible band (or null). */
  update: (p: number, loadK: number) => ActiveBand | null;
  /** Reset caches so stale inline styles are rewritten (after a gate flips). */
  reset: () => void;
};

export function createBandDriver(stage: HTMLElement): BandDriver {
  const bands = Array.from(stage.querySelectorAll<HTMLElement>('.band')).map((el, i, all) => ({
    el,
    a: Number(el.dataset.a),
    b: Number(el.dataset.b),
    ramp: el.dataset.ramp ? Number(el.dataset.ramp) : null,
    depth: el.dataset.depth ?? null,
    first: i === 0,
    last: i === all.length - 1,
    side: (el.classList.contains('align-left') ? 'left' : el.classList.contains('align-right') ? 'right' : 'center') as ActiveBand['side'],
    settle: el.classList.contains('band-settle'),
    op: -1,
    k: -1,
    vis: '',
  }));
  let lastDepth: string | null = null;

  return {
    update(p, loadK) {
      const eased = 1 - Math.pow(1 - clamp(loadK, 0, 1), 3);
      let active: string | null = null;
      let top: ActiveBand | null = null;
      for (const bd of bands) {
        const f = Math.min(0.02, (bd.b - bd.a) / 3);
        const fadeIn = bd.first ? 1 : smoothstep(p, bd.a, bd.a + f);
        const fadeOut = bd.last ? 1 : 1 - smoothstep(p, bd.b - f, bd.b);
        const op = fadeIn * fadeOut;
        const rampLen = bd.ramp ?? Math.min(0.025, (bd.b - bd.a) * 0.35);
        let k = clamp((p - bd.a) / rampLen, 0, 1);
        if (bd.first) k = Math.max(k, eased); // band one opens settled: a one-time load ramp hands over to scroll
        if (Math.abs(op - bd.op) > 0.004) { bd.op = op; bd.el.style.opacity = op.toFixed(3); }
        if (Math.abs(k - bd.k) > 0.008 || (k === 1 && bd.k !== 1)) { bd.k = k; bd.el.style.setProperty('--k', k.toFixed(3)); }
        const vis = op < 0.01 ? 'hidden' : 'visible';
        if (vis !== bd.vis) { bd.vis = vis; bd.el.style.visibility = vis; }
        if (op > 0.5 && bd.depth) active = bd.depth;
        if (op > 0.01 && (!top || op > top.op)) top = { side: bd.side, settle: bd.settle, op };
      }
      if (active && active !== lastDepth) {
        lastDepth = active;
        window.dispatchEvent(new CustomEvent('strata:depth', { detail: active }));
      }
      return top;
    },
    reset() {
      for (const b of bands) { b.op = -1; b.k = -1; b.vis = ''; }
    },
  };
}
