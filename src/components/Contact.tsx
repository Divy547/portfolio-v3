'use client';
// The end of the page: the discs of the wall are the buttons. The wall draws them (see signal in wall/pics.ts) and the
// links lie on top, placed from the same numbers. Works without a mail client: LinkedIn, copy, Gmail and GitHub.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { ContactAction, Cta } from '@/lib/content';
import { BUTTONS } from './wall/buttons';

async function copyText(text: string) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* fall back below */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch { return false; }
}

const out = (href: string) => (/^https?:/.test(href) ? { target: '_blank', rel: 'noopener noreferrer' } : {});
const place = (i: number): CSSProperties => { const a = (BUTTONS.at[i] * Math.PI) / 180; return { left: `${(50 + Math.cos(a) * BUTTONS.orbit * 100).toFixed(2)}%`, top: `${(50 + Math.sin(a) * BUTTONS.orbit * 100).toFixed(2)}%` }; };

type Props = { heading: ReactNode; lines: string[]; address: string; main: Cta; actions: ContactAction[]; resume: ReactNode; still: ReactNode };

export function Contact({ heading, lines, address, main, actions, resume, still }: Props) {
  const [near, setNear] = useState(''), [copied, setCopied] = useState(false), timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const at = (n: number) => ({ onPointerEnter: () => setNear(String(n)), onPointerLeave: () => setNear(''), onFocus: () => setNear(String(n)), onBlur: () => setNear(''), 'data-solid': '' });
  return (
    <section id="contact" className="section contact" aria-labelledby="contact-h">
      <div><div className="contact-copy" data-clear="">
        {heading}
        <div data-reveal="">
          {lines.map(l => <p key={l}>{l}</p>)}
          {address ? <p className="contact-address">{address}</p> : null}
        </div>
      </div>{resume}</div>
      <div className="contact-discs" data-pic="signal" data-arg={near} data-reveal="">
        {still}
        <a className="disc-main" href={main.href} {...out(main.href)} {...at(0)}><span>{main.label}</span></a>
        {actions.slice(0, 3).map((a, i) => (a.kind === 'copy'
          ? <button key={a.label} type="button" className="disc-small" style={place(i)} {...at(i + 1)} onClick={async () => {
              if (!(await copyText(a.value))) return;
              setCopied(true); clearTimeout(timer.current); timer.current = window.setTimeout(() => setCopied(false), 2200);
            }}><span>{copied ? a.copiedLabel : a.label}</span></button>
          : <a key={a.label} className="disc-small" style={place(i)} href={a.href} {...out(a.href)} {...at(i + 1)}><span>{a.label}</span></a>))}
        <span className="sr-only" role="status">{copied ? 'Copied' : ''}</span>
      </div>
    </section>
  );
}
