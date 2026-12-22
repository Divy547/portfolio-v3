'use client';
// The list stays, the wall changes. All five names are on one screen; the wall performs the one you point at,
// focus, or scroll to. On small screens every project gets its own space on the wall instead.
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { WallStill } from './wall/WallStill';
import type { PicId } from './wall/pics';

export type ListItem = { slug: string; title: string; oneLiner: string; links: { live: string | null; repo: string | null } };

export function ProjectList({ items, heading, intro }: { items: ListItem[]; heading: React.ReactNode; intro: string | null }) {
  const [on, setOn] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  const fromScroll = useRef(0);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    let raf = 0;
    const read = () => {
      raf = 0;
      const range = el.offsetHeight - window.innerHeight;
      if (range < 200) return; // not pinned on this screen
      const q = Math.min(0.999, Math.max(0, -el.getBoundingClientRect().top / range)), i = Math.floor(q * items.length);
      if (i !== fromScroll.current) { fromScroll.current = i; setOn(i); }
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(read); };
    window.addEventListener('scroll', onScroll, { passive: true });
    read();
    return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(raf); };
  }, [items.length]);

  const cur = items[on];
  return (
    <div ref={track} className="projects">
      <div className="projects-stage">
        <div className="projects-list">
          <div className="projects-head" data-clear="">{heading}{intro ? <p className="projects-hint">{intro}</p> : null}</div>
          <ol>
            {items.map((p, i) => (
              <li key={p.slug} data-on={i === on ? '' : undefined}>
                <div className="own-pic" data-pic={p.slug}><WallStill pic={p.slug as PicId} /></div>
                <Link href={`/work/${p.slug}/`} data-clear="" onPointerEnter={e => { if (e.pointerType !== 'touch') setOn(i); }} onFocus={() => setOn(i)}>
                  <strong>{p.title}</strong>
                  <span>{p.oneLiner}</span>
                </Link>
              </li>
            ))}
          </ol>
        </div>
        <div className="projects-wall">
          <div className="big-pic" data-pic={cur.slug}><WallStill key={cur.slug} pic={cur.slug as PicId} /></div>
          <p className="projects-links" data-clear="">
            <Link href={`/work/${cur.slug}/`}>How {cur.title} works</Link>
            {cur.links.live ? <a href={cur.links.live}>{/npmjs/.test(cur.links.live) ? 'On npm' : 'Live demo'}</a> : null}
            {cur.links.repo ? <a href={cur.links.repo}>Code</a> : <span>Private repo</span>}
          </p>
        </div>
      </div>
    </div>
  );
}
