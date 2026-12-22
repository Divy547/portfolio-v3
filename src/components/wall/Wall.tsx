'use client';
// Mounts the live wall. fixed: behind the whole page (home). Otherwise it fills its parent (case-study header).
// Until it is ready, and whenever it cannot run (reduced motion, no WebGL, data saver, lost context), the page
// shows the still pictures and a plain CSS dot pattern instead.
import { useEffect, useRef, useState } from 'react';
import { prefersSaveData, webglSupported } from '@/lib/gates';
import type { WallColors, WallHandle } from './engine';
import { THEME_EVENT, isLight } from '../ThemeButton';
import { PAUSE_EVENT, isPaused } from './PauseButton';

export function Wall({ colors, fixed = false }: { colors: { dark: WallColors; light: WallColors }; fixed?: boolean }) {
  const slot = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [forced, setForced] = useState(false);

  useEffect(() => {
    const root = document.documentElement, reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    let handle: WallHandle | null = null, canvas: HTMLCanvasElement | null = null, run = 0;
    const setHero = (v: boolean) => document.querySelector('.hero')?.setAttribute('data-force-static', String(v));
    const stop = () => { run++; handle?.destroy(); handle = null; canvas?.remove(); canvas = null; root.classList.remove('wall-on'); setReady(false); };
    const fail = () => { stop(); setForced(true); setHero(true); };
    const start = async () => {
      if (!webglSupported() || prefersSaveData()) { fail(); return; }
      setForced(false); setHero(false);
      const mine = ++run;
      const { startWall } = await import('./engine');
      if (mine !== run || !slot.current) return;
      canvas = document.createElement('canvas');
      slot.current.appendChild(canvas);
      handle = startWall(canvas, { colors: colors[isLight() ? 'light' : 'dark'], paused: isPaused(), intro: fixed && window.scrollY < 80, onReady: () => { root.classList.add('wall-on'); setReady(true); }, onFail: fail });
      if (!handle) fail();
    };
    const apply = () => { stop(); if (!reduce.matches) void start(); };
    const onPause = (e: Event) => handle?.pause((e as CustomEvent<boolean>).detail);
    const onTheme = () => handle?.recolor(colors[isLight() ? 'light' : 'dark']);
    reduce.addEventListener('change', apply);
    window.addEventListener(THEME_EVENT, onTheme);
    window.addEventListener(PAUSE_EVENT, onPause);
    apply();
    return () => { reduce.removeEventListener('change', apply); window.removeEventListener(PAUSE_EVENT, onPause); window.removeEventListener(THEME_EVENT, onTheme); stop(); };
  }, [colors, fixed]);

  return (
    <div className={`wall${fixed ? ' wall-fixed' : ''}${ready ? ' scene-ready' : ''}`} data-mode="procedural" data-force-static={forced ? 'true' : 'false'} aria-hidden="true">
      <div ref={slot} className="scene-slot" />
    </div>
  );
}
