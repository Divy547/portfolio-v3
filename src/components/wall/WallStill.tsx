// A still picture of the wall, drawn at build time. It is what people see with reduced motion, without JavaScript,
// or without WebGL, and it steps aside once the live wall is running.
// The outline runs where the disc sizes cross one half, the same rule the live wall uses for its edges.
import { DIM, PICS, Surface, type PicId } from './pics';

/** Outlines of every area where f is above one half (marching squares), as one SVG path. */
function outline(w: number, h: number, f: (x: number, y: number) => number) {
  const next = new Map<string, string>(), at = (a: number, b: number) => (0.5 - a) / (b - a), key = (x: number, y: number) => `${+x.toFixed(2)} ${+y.toFixed(2)}`;
  const seg = new Map<string, string>();
  for (let y = -1; y < h; y++) for (let x = -1; x < w; x++) {
    const a = f(x, y), b = f(x + 1, y), c = f(x + 1, y + 1), d = f(x, y + 1);
    const n = (a > 0.5 ? 1 : 0) | (b > 0.5 ? 2 : 0) | (c > 0.5 ? 4 : 0) | (d > 0.5 ? 8 : 0);
    if (n === 0 || n === 15) continue;
    // edge crossings, named by edge so that neighbouring squares agree
    const T = [`h${x},${y}`, key(x + at(a, b), y)], R = [`v${x + 1},${y}`, key(x + 1, y + at(b, c))], B = [`h${x},${y + 1}`, key(x + at(d, c), y + 1)], L = [`v${x},${y}`, key(x, y + at(a, d))];
    const pairs: Record<number, string[][][]> = { 1: [[L, T]], 2: [[T, R]], 3: [[L, R]], 4: [[R, B]], 5: [[L, T], [R, B]], 6: [[T, B]], 7: [[L, B]], 8: [[B, L]], 9: [[B, T]], 10: [[T, R], [B, L]], 11: [[B, R]], 12: [[R, L]], 13: [[R, T]], 14: [[T, L]] };
    for (const [p, q] of pairs[n]) { next.set(p[0], q[0]); seg.set(p[0], p[1]); }
  }
  let path = '';
  while (next.size) {
    let k: string | undefined = next.keys().next().value, first = true;
    while (k !== undefined && next.has(k)) { path += (first ? 'M' : 'L') + seg.get(k); first = false; const n: string = next.get(k)!; next.delete(k); k = n; }
    path += 'Z';
  }
  return path;
}

export function WallStill({ pic, p = 0, arg }: { pic: PicId; p?: number; arg?: string }) {
  const { draw, still, cells: [w, h] } = PICS[pic];
  const g = new Surface(w, h);
  draw(g, 0, 0, w, h, still, p, arg);
  return (
    <svg className={`wall-still still-${pic}`} viewBox={`-.5 -.5 ${w} ${h}`} preserveAspectRatio={pic.startsWith('why-') ? 'xMinYMid' : undefined} aria-hidden="true" focusable="false">
      {([['dim', (i: number) => (g.d[i] === DIM ? g.a[i] : 0)], ['cream', (i: number) => (g.d[i] === DIM ? 0 : g.a[i])], ['hot', (i: number) => (g.d[i] === DIM ? 0 : Math.min(g.a[i], g.m[i]))]] as const).map(([name, f]) => {
        const d = outline(w, h, (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : f(y * w + x) - 1e-4));
        return d ? <path key={name} className={name} d={d} /> : null;
      })}
    </svg>
  );
}
