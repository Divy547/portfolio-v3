// What every picture is drawn with: a surface of discs, a few shapes, and the letters.
import { GLYPHS } from './glyphs';

/** 0 off, 1 light (cream, or espresso in the light theme), 2 orange, 3 dim (the quiet drift behind everything). */
export const OFF = 0, CREAM = 1, HOT = 2, DIM = 3;

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const ease = (v: number) => { const x = clamp01(v); return x * x * (3 - 2 * x); };
export const hash = (a: number, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };

/** Turns a distance in discs (negative inside) into the 0 to 1 number. The slope covers three discs. */
export const field = (d: number) => clamp01(0.5 - d / 3);

export class Surface {
  /** colour of each disc */ readonly d: Uint8Array;
  /** how far inside a shape, one half is the edge */ readonly a: Float32Array;
  /** cream or orange: how far inside the orange part, one half is the border */ readonly m: Float32Array;
  constructor(readonly w: number, readonly h: number) { this.d = new Uint8Array(w * h); this.a = new Float32Array(w * h); this.m = new Float32Array(w * h); }
  clear() { this.d.fill(0); this.a.fill(0); this.m.fill(0); }
  set(i: number, k: number, m: number) { this.a[i] = k; this.m[i] = m; this.d[i] = k < 0.02 ? OFF : m > 0.5 ? HOT : CREAM; }
  paint(x: number, y: number, v: number, k: number) {
    if (k < 0.02 || x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = y * this.w + x, was = this.d[i];
    if (v === DIM) { if (was === OFF || was === DIM) { this.d[i] = DIM; this.a[i] = Math.max(this.a[i], k); } }
    else if (v === OFF) { if (was) this.set(i, Math.min(this.a[i], 1 - k), this.m[i]); }
    else if (was === OFF || was === DIM) this.set(i, k, v === HOT ? 1 : 0);
    else this.set(i, Math.max(this.a[i], k), v === HOT ? Math.max(this.m[i], k) : Math.min(this.m[i], 1 - k));
  }
  /** Fills wherever dist (in discs, negative inside) says so, within a bounding box. */
  private shape(v: number, x0: number, y0: number, x1: number, y1: number, dist: (x: number, y: number) => number) {
    const X0 = Math.max(0, Math.floor(x0 - 2)), X1 = Math.min(this.w, Math.ceil(x1 + 2)), Y1 = Math.min(this.h, Math.ceil(y1 + 2));
    for (let y = Math.max(0, Math.floor(y0 - 2)); y < Y1; y++) for (let x = X0; x < X1; x++) this.paint(x, y, v, field(dist(x + 0.5, y + 0.5)));
  }
  /** A rounded box. line > 0 draws only its outline, that many discs thick. */
  box(v: number, x: number, y: number, w: number, h: number, r = 0, line = 0) {
    r = Math.min(r, w / 2, h / 2);
    const cx = x + w / 2, cy = y + h / 2, hx = w / 2 - r, hy = h / 2 - r;
    this.shape(v, x, y, x + w, y + h, (px, py) => {
      const qx = Math.abs(px - cx) - hx, qy = Math.abs(py - cy) - hy;
      const d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
      return line ? Math.abs(d + line / 2) - line / 2 : d;
    });
  }
  dot(v: number, x: number, y: number, r: number) { this.shape(v, x - r, y - r, x + r, y + r, (px, py) => Math.hypot(px - x, py - y) - r); }
  line(v: number, x0: number, y0: number, x1: number, y1: number, width: number) {
    const dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy || 1, r = width / 2;
    this.shape(v, Math.min(x0, x1) - r, Math.min(y0, y1) - r, Math.max(x0, x1) + r, Math.max(y0, y1) + r, (px, py) => {
      const t = clamp01(((px - x0) * dx + (py - y0) * dy) / L);
      return Math.hypot(px - x0 - dx * t, py - y0 - dy * t) - r;
    });
  }
  /** A filled outline with straight sides. */
  poly(v: number, pts: [number, number][]) {
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    this.shape(v, Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), (px, py) => {
      let near = 1e9, inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [ax, ay] = pts[j], [bx, by] = pts[i], dx = bx - ax, dy = by - ay, t = clamp01(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)), ex = px - ax - dx * t, ey = py - ay - dy * t;
        near = Math.min(near, ex * ex + ey * ey);
        if (ay > py !== by > py && px < ax + (dx * (py - ay)) / dy) inside = !inside;
      }
      return inside ? -Math.sqrt(near) : Math.sqrt(near);
    });
  }
  path(v: number, pts: [number, number][], width: number) { for (let i = 1; i < pts.length; i++) this.line(v, ...pts[i - 1], ...pts[i], width); }
}
export type Pic = (g: Surface, x: number, y: number, w: number, h: number, t: number, p: number, arg?: string) => void;

// ---------- letters, from the real outlines of the heading font ----------

type Word = { w: number; h: number; cover: Float32Array };
export const EDGE = 2;
const words = new Map<string, Word>();
const TRACK = 2;
export const widthOf = (s: string) => [...s].reduce((n, c) => n + GLYPHS[c][0] + TRACK, 0);

/** The letters at a cap height of h discs, with EDGE spare discs on every side. Worked out once per size, then reused. */
export function wordAt(s: string, h: number): Word {
  const key = `${s}${h}`, had = words.get(key);
  if (had) return had;
  const k = h / 100, w = Math.ceil(widthOf(s) * k) + EDGE * 2, H = h + EDGE * 2, cover = new Float32Array(w * H);
  let pen = 0;
  for (const ch of s) {
    const [adv, outlines] = GLYPHS[ch], segs: number[][] = [];
    for (const o of outlines) for (let i = 0; i < o.length; i += 2) {
      const j = (i + 2) % o.length;
      segs.push([(o[i] + pen) * k + EDGE, o[i + 1] * k + EDGE, (o[j] + pen) * k + EDGE, o[j + 1] * k + EDGE]);
    }
    const from = Math.max(0, Math.floor(pen * k)), to = Math.min(w, Math.ceil((pen + adv) * k + EDGE * 2));
    if (segs.length) for (let y = 0; y < H; y++) for (let x = from; x < to; x++) {
      const px = x + 0.5, py = y + 0.5;
      let near = 1e9, inside = false;
      for (const [ax, ay, bx, by] of segs) {
        const dx = bx - ax, dy = by - ay, t = clamp01(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)), ex = px - ax - dx * t, ey = py - ay - dy * t;
        near = Math.min(near, ex * ex + ey * ey);
        if (ay > py !== by > py && px < ax + (dx * (py - ay)) / dy) inside = !inside;
      }
      const i = y * w + x;
      cover[i] = Math.max(cover[i], field(inside ? -Math.sqrt(near) : Math.sqrt(near)));
    }
    pen += adv + TRACK;
  }
  const made = { w, h: H, cover };
  if (words.size > 24) words.clear();
  words.set(key, made);
  return made;
}
export const capFor = (s: string, w: number, h: number) => Math.max(6, Math.floor(Math.min(h, (w / widthOf(s)) * 100)));

export const put = (g: Surface, s: string, v: number, x: number, y: number, cap: number) => {
  const n = wordAt(s, cap), X = Math.round(x) - EDGE, Y = Math.round(y) - EDGE;
  for (let j = 0; j < n.h; j++) for (let i = 0; i < n.w; i++) g.paint(X + i, Y + j, v, n.cover[j * n.w + i]);
  return n.w;
};
