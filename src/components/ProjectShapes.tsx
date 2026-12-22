'use client';
// Skills round a dial. Every project pulls out its own shape: the wall draws it (dial in wall/pics.ts), and the names
// are real buttons round it. It goes through the projects by itself until someone takes over.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { skillsArg, type Board, type Row } from '@/lib/board';

const uses = (r: Row, slug: string) => r.in.includes(slug) || r.makes.includes(slug);

export function ProjectShapes({ rows, projects, still }: Board & { still: ReactNode }) {
  // "p1" a project, "s3" a skill
  const box = useRef<HTMLDivElement>(null), [pick, setPick] = useState('p0'), [mine, setMine] = useState(false);
  useEffect(() => {
    if (mine || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setInterval(() => {
      const r = box.current?.getBoundingClientRect();
      if (document.hidden || document.body.classList.contains('paused') || !r || r.bottom < 0 || r.top > window.innerHeight) return;
      setPick(p => `p${(Number(p.slice(1)) + 1) % projects.length}`);
    }, 2800);
    return () => clearInterval(id);
  }, [mine, projects.length]);

  const at = Number(pick.slice(1)), row = pick[0] === 's' ? rows[at] : null, project = row ? null : projects[at];
  const take = (v: string) => { const go = () => { setMine(true); setPick(v); }; return { onPointerEnter: go, onFocus: go, onClick: go, 'aria-pressed': pick === v }; };
  const names = (slugs: string[]) => projects.filter(p => slugs.includes(p.slug)).map(p => p.title).join(', ');
  const says = row
    ? [row.in.length === projects.length ? 'All five projects' : names(row.in), row.makes.length ? `${names(row.makes)} generates it` : ''].filter(Boolean).join('. ')
    : `${rows.filter(r => uses(r, project!.slug)).length} of these ${rows.length} skills${rows.some(r => r.makes.includes(project!.slug)) ? '. The rings are what it generates for others' : ''}`;

  return (
    <div ref={box} className="shapes" data-reveal="">
      <div className="shapes-side">
        <ul>{projects.map((p, j) => <li key={p.slug}><button type="button" data-clear="" data-on={p === project || (row && uses(row, p.slug)) ? '' : undefined} {...take(`p${j}`)}>{p.title}</button></li>)}</ul>
        <p data-clear="" aria-live={mine ? 'polite' : 'off'}><b>{row?.name ?? project!.title}</b><span>{says}.</span></p>
      </div>
      <div className="dial">
        <div className="dial-pic" data-pic="dial" data-arg={skillsArg({ rows, projects }, pick)}>{still}</div>
        <ul>
          {rows.map((r, i) => {
            const a = (i / rows.length) * 2 * Math.PI;
            return <li key={r.name} style={{ '--x': Math.sin(a).toFixed(3), '--y': (-Math.cos(a)).toFixed(3) } as CSSProperties}><button type="button" data-clear="" data-on={r === row || (project && uses(r, project.slug)) ? '' : undefined} {...take(`s${i}`)}>{r.name}</button></li>;
          })}
        </ul>
      </div>
    </div>
  );
}
