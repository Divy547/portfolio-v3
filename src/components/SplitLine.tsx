// Deterministic text splitting for scroll-scrubbed entrances. Pure render (no hooks), so server and
// client output match exactly. The full sentence is exposed once to assistive tech; the split copy is
// aria-hidden. Per-span custom properties come from a seeded generator, identical on every load.
import type { CSSProperties } from 'react';
import type { Entrance } from '@/lib/content';

function rng(seed: number) {
  let s = seed >>> 0;
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
}
function seedOf(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}
type Vars = CSSProperties & Record<`--${string}`, string | number>;

export function SplitLine({ text, entrance, as: Tag = 'span', className }: { text: string; entrance: Entrance; as?: 'span' | 'h1' | 'h2' | 'p'; className?: string }) {
  const r = rng(seedOf(text));
  const words = text.split(/\s+/).filter(Boolean);
  const totalChars = words.reduce((n, w) => n + w.length, 0);
  let ci = 0;
  const visual = words.map((w, wi) => {
    const wStyle: Vars = { '--th': ((wi / Math.max(1, words.length)) * 0.5).toFixed(3) };
    const chars = entrance === 'scatter' ? [...w].map((c, k) => {
      const idx = ci++;
      const style: Vars = {
        '--th': (r() * 0.55).toFixed(3),
        '--jx': `${((r() - 0.5) * 80).toFixed(1)}px`,
        '--jy': `${((r() - 0.5) * 60).toFixed(1)}px`,
        '--jr': `${((r() - 0.5) * 24).toFixed(1)}deg`,
        '--ci': (idx / Math.max(1, totalChars)).toFixed(3),
      };
      return <span key={k} className="c" style={style}>{c}</span>;
    }) : w;
    return (
      <span key={wi} className="w" style={wStyle}>
        {chars}
        {wi < words.length - 1 ? ' ' : null}
      </span>
    );
  });
  return (
    <Tag className={className} data-entrance={entrance}>
      <span className="sr-only">{text}</span>
      {entrance === 'blur' ? (
        <span className="split" aria-hidden="true">
          <span className="soft">{text}</span>
          <span className="sharp">{text}</span>
        </span>
      ) : (
        <span className="split" aria-hidden="true">{visual}</span>
      )}
    </Tag>
  );
}
