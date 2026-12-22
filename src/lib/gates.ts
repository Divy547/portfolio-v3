// The five static-hero gates for VIDEO heroes. These strings must appear CHARACTER FOR CHARACTER in
// src/styles/scrub.css (qa-readiness static-checks enforces it). Phones, portrait tablets,
// coarse-pointer portrait, landscape phones, and reduced motion get the composed static hero.
export const HERO_GATES = [
  '(max-width: 720px)',
  '(orientation: portrait) and (max-width: 1024px)',
  '(orientation: portrait) and (pointer: coarse)',
  '(orientation: landscape) and (pointer: coarse) and (max-height: 560px)',
  '(prefers-reduced-motion: reduce)',
] as const;

/** One media-query list matching any gate, for <source media> and matchMedia. */
export const HERO_GATE_MEDIA = HERO_GATES.join(', ');

// ---------- procedural (WebGL) hero ----------
// Nothing is downloaded for the scene itself, so phones run it live at a lower quality tier.
// Only these fall back to the static hero: reduced motion (CSS and JS), no WebGL, Save-Data,
// a lost GL context, or a device that stays too slow even at the lowest tier.
export const PROC_MOTION_OK = '(prefers-reduced-motion: no-preference)';

export type Tier = 'low' | 'medium' | 'high';

type NavigatorHints = Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };

export function pickTier(): Tier {
  if (typeof window === 'undefined') return 'medium';
  const nav = navigator as NavigatorHints;
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  if (coarse || window.innerWidth < 768) return 'low';
  const cores = nav.hardwareConcurrency ?? 4;
  const mem = nav.deviceMemory ?? 8;
  return cores >= 8 && mem >= 8 && window.innerWidth >= 1280 ? 'high' : 'medium';
}

export function webglSupported(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

export function prefersSaveData(): boolean {
  return (navigator as NavigatorHints).connection?.saveData === true;
}
