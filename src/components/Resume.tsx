'use client';
// The resume button. The wall draws the pill, the falling arrow and the tick; this is the real link on top of them.
import { useEffect, useRef, useState, type ReactNode } from 'react';

export function Resume({ href, label, still }: { href: string; label: string; still: ReactNode }) {
  const [state, setState] = useState<'' | 'on' | 'done'>(''), timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const at = (on: boolean) => setState(s => (s === 'done' ? s : on ? 'on' : ''));
  return (
    <a className="resume" href={href} download="" data-pic="download" data-arg={state} data-solid=""
      onPointerEnter={() => at(true)} onPointerLeave={() => at(false)} onFocus={() => at(true)} onBlur={() => at(false)}
      onClick={() => { setState('done'); clearTimeout(timer.current); timer.current = window.setTimeout(() => setState(''), 2000); }}>
      {still}<span>{label}</span>
    </a>
  );
}
