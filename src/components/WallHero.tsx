'use client';
// The opening. Scroll drives the captions and one shared number (bus.heroP); the wall behind reads that number
// to break the name and repair it. The name's box changes side as the words do, and the wall makes room.
// Reduced motion, no JavaScript, or no WebGL: a composed still opening.
import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import type { Band, Cta } from '@/lib/content';
import { createBandDriver, sectionProgress } from '@/lib/bands';
import { SplitLine } from './SplitLine';
import { WallStill } from './wall/WallStill';
import { bus } from './wall/bus';

type Copy = { headline: string; sub: string | null; cta: Cta };
type Props = { heightVh: number; bands: Band[]; settle: Copy; staticCopy: Copy; resume: ReactNode };

export function WallHero({ heightVh, bands, settle, staticCopy, resume }: Props) {
  const ref = useRef<HTMLElement>(null);
  const settleStart = (bands[bands.length - 1]?.range[1] ?? 0.63) + 0.04; // the last caption stays until the opening is over

  useEffect(() => {
    const scrub = ref.current?.querySelector<HTMLElement>('.hero-scrub'), stage = scrub?.querySelector<HTMLElement>('.stage'), pic = stage?.querySelector<HTMLElement>('.hero-pic');
    if (!scrub || !stage || !pic) return;
    const ctrl = new AbortController(), driver = createBandDriver(stage);
    const all = [...stage.querySelectorAll<HTMLElement>('.band')].map(el => ({ el, copy: el.querySelector<HTMLElement>('[data-clear]')!, button: el.querySelector<HTMLElement>('.resume') }));
    // the name moves to the other side halfway between two captions
    const turns = [...bands.map(b => ({ from: b.range[0] - 0.015, at: b.align === 'left' ? 'right' : 'left' })), { from: settleStart - 0.005, at: 'right' }];
    let target = 0, shown = 0, raf = 0, last = 0;
    const write = () => {
      driver.update(shown, 1);
      bus.heroP = shown;
      const at = [...turns].reverse().find(x => shown >= x.from)?.at ?? turns[0].at;
      if (pic.dataset.at !== at) pic.dataset.at = at;
      for (const b of all) { const on = Number(b.el.style.opacity || 1) > 0.04 ? '' : 'off'; if (b.copy.dataset.clear !== on) b.copy.dataset.clear = on; if (b.button) b.button.dataset.pic = on ? '' : 'download'; }
    };
    const tick = (now: number) => {
      const dt = Math.min(100, now - (last || now));
      last = now;
      shown += (target - shown) * (1 - Math.pow(1 - 0.16, dt / 16.667));
      const done = Math.abs(target - shown) < 0.0005;
      if (done) shown = target;
      write();
      if (done) { raf = 0; last = 0; } else raf = requestAnimationFrame(tick);
    };
    const onScroll = () => { target = sectionProgress(scrub); if (!raf && target !== shown) raf = requestAnimationFrame(tick); };
    window.addEventListener('scroll', onScroll, { passive: true, signal: ctrl.signal });
    window.addEventListener('resize', onScroll, { passive: true, signal: ctrl.signal });
    target = shown = sectionProgress(scrub);
    write();
    return () => { ctrl.abort(); cancelAnimationFrame(raf); };
  }, [bands, settleStart]);

  return (
    <section ref={ref} id="top" className="hero" data-mode="procedural" data-force-static="false" aria-label="Introduction" style={{ '--hero-h': `${heightVh}vh` } as CSSProperties}>
      <div className="hero-static">
        <div className="hero-static-copy" data-clear="">
          <h1 className="display">{staticCopy.headline}</h1>
          {staticCopy.sub ? <p className="lede">{staticCopy.sub}</p> : null}
          <a className="btn" href={staticCopy.cta.href}>{staticCopy.cta.label}</a>
          {resume}
        </div>
        <WallStill pic="name" />
      </div>
      <div className="hero-scrub">
        <div className="stage">
          <div className="hero-pic" data-pic="name" data-at="right"><WallStill pic="name" /></div>
          {bands.map((b, i) => (
            <div key={b.id} className={`band align-${b.align}`} data-first={i === 0 ? '' : undefined} data-a={b.range[0]} data-b={b.range[1]} data-ramp={b.ramp ?? undefined}>
              <div className="band-copy" data-clear={i === 0 ? '' : 'off'}>
                {b.lines.map((line, j) => <SplitLine key={j} text={line} entrance={b.entrance} as={i === 0 && j === 0 ? 'h1' : 'p'} className="band-line display" />)}
                {b.sub ? <p className="band-sub">{b.sub}</p> : null}
              </div>
              {i === 0 ? resume : null}
            </div>
          ))}
          <div className="band band-settle align-left" data-a={settleStart} data-b={1}>
            <div className="band-copy" data-clear="off">
              <SplitLine text={settle.headline} entrance="rise" as="p" className="band-line display" />
              {settle.sub ? <p className="band-sub">{settle.sub}</p> : null}
              <div className="settle-cta"><a className="btn" href={settle.cta.href}>{settle.cta.label}</a></div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
