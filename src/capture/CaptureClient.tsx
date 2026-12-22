'use client';
// One frozen frame of the wall for the share image and the fallback picture. Used only by scripts/capture-hero.mjs,
// which installs this route, takes the screenshots and removes it again. Never part of the shipped site.
import { useEffect, useRef } from 'react';
import { bus } from '@/components/wall/bus';
import { startWall, type WallColors } from '@/components/wall/engine';

declare global { interface Window { __HERO_READY__?: boolean } }

export function CaptureClient({ colors }: { colors: WallColors }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    bus.heroP = Number(new URLSearchParams(window.location.search).get('p') ?? 0) || 0;
    document.querySelectorAll('[data-clear]').forEach(e => e.removeAttribute('data-clear')); // the page around this frame is hidden
    if (ref.current) startWall(ref.current, { colors, frozen: true, onReady: () => requestAnimationFrame(() => requestAnimationFrame(() => { window.__HERO_READY__ = true; })), onFail: () => undefined });
  }, [colors]);
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 1000 }}>
      <canvas ref={ref} style={{ width: '100%', height: '100%', display: 'block' }} />
      <div data-pic="name" style={{ position: 'absolute', inset: '12% 14%' }} />
    </div>
  );
}
