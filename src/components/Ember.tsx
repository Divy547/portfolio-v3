'use client';
// The page behind the typed number: Ember, and nothing else. The whole screen is the button; one more stops the game. Move to steer, click, tap
// or press space to poke; the arrow keys work too. The wall draws and runs the game (wall/ember.ts).
import { useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import type { Site } from '@/lib/content';
import { THEME_EVENT, isLight } from './ThemeButton';
import { play, stop } from './wall/ember';

/** Tells the owner that someone found the page, once per tab. The server writes the message; nothing about the visitor is sent. */
function notify(url: string | null) {
  if (!url || navigator.webdriver) return;
  try { if (sessionStorage.getItem('ember')) return; sessionStorage.setItem('ember', '1'); } catch { /* private window: it may be sent again */ }
  fetch(url, { method: 'POST', keepalive: true, referrerPolicy: 'no-referrer', credentials: 'omit' }).catch(() => undefined);
}

export function Ember({ text, still }: { text: Site['secret']; still: ReactNode }) {
  const stage = useRef<HTMLButtonElement>(null), [game, setGame] = useState({ on: false, score: 0, last: 0 }), [light, setLight] = useState(false);
  useEffect(() => { const read = () => setLight(isLight()); read(); window.addEventListener(THEME_EVENT, read); return () => window.removeEventListener(THEME_EVENT, read); }, []);
  useEffect(() => { notify(text.notify); }, [text.notify]);
  useEffect(() => {
    Object.assign(play, { aim: null, look: 0, on: false, score: 0, tell: () => setGame({ on: play.on, score: play.score, last: Date.now() }) });
    const onMove = (e: PointerEvent) => { const pic = document.querySelector('.found-pic')?.getBoundingClientRect(); if (pic) { play.aim = (e.clientX - pic.left) / pic.width; play.look = Math.max(-1, Math.min(1, (e.clientY - pic.bottom + pic.height * 0.35) / (pic.height * 0.4))); } };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && play.on) return stop();
      if (e.key === ' ' && !(e.target as Element | null)?.closest?.('a, button')) { e.preventDefault(); play.pokes++; return; }
      const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0; if (d) { e.preventDefault(); play.aim = Math.min(1, Math.max(0, (play.aim ?? 0.5) + d * 0.09)); play.look = 0; }
    };
    window.addEventListener('pointermove', onMove, { passive: true }); window.addEventListener('pointerdown', onMove, { passive: true }); window.addEventListener('keydown', onKey);
    return () => { play.tell = null; play.on = false; play.score = 0; window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerdown', onMove); window.removeEventListener('keydown', onKey); };
  }, []);
  const hint = !game.on ? text.poke : game.score < 3 ? text.catch : '';
  return (
    <section className="found" aria-labelledby="found-h">
      <h1 id="found-h" className="display" data-clear="">{text.heading}</h1>
      <div className="found-pic" data-pic="ember" data-arg={light ? 'light' : ''}>{still}</div>
      <button ref={stage} type="button" className="found-stage" data-solid="" aria-label={`${text.poke} ${text.catch}`} onClick={() => { play.pokes++; }} />
      <div className="found-foot">
        {hint ? <p className="found-hint" data-clear="" aria-hidden="true">{hint}</p> : null}
        {game.on
          ? <button type="button" className="btn ghost" data-clear="" data-solid="" onClick={() => { stop(); stage.current?.focus({ preventScroll: true }); }}>{text.stop}</button>
          : <Link className="btn ghost" href="/" data-clear="" data-solid="">{text.home}</Link>}
      </div>
      <span className="sr-only" role="status">{!game.on && game.last ? `Caught ${game.score}` : ''}</span>
    </section>
  );
}
