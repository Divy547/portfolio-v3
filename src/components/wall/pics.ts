// The pictures the wall performs. Each one is a pure function of time (and, for the name, of scroll). Shapes are
// drawn mathematically, not as blocks: every disc gets a colour and a number from 0 to 1 for how far inside
// the shape it is (one half is exactly on the edge), so edges and curves come out smooth. No canvas and no DOM, so the same code draws the live
// wall in the browser and the still pictures at build time.
import { BUTTONS } from './buttons';
import { ember } from './ember';
import { CREAM, DIM, EDGE, HOT, OFF, capFor, clamp01, ease, field, hash, put, widthOf, wordAt, type Pic } from './surface';

export { CREAM, DIM, HOT, OFF, Surface } from './surface';


// ---------- the name, which breaks and is repaired as you scroll ----------

const HOLES = [[0.16, 0.3, 0.17], [0.52, 0.78, 0.2], [0.88, 0.24, 0.18], [0.33, 0.9, 0.13], [0.67, 0.12, 0.13]];

/** Where DIVY547 goes: on one line in a wide box, on two in a narrow one. The number is orange. */
function handle(x: number, y: number, w: number, h: number) {
  if (w >= h * 2.2) {
    const cap = capFor('DIVY547', w, h), X = x + (w - (widthOf('DIVY547') * cap) / 100) / 2, Y = y + (h - cap) / 2;
    return [{ s: 'DIVY', m: 0, cap, X, Y }, { s: '547', m: 1, cap, X: X + (widthOf('DIVY') * cap) / 100, Y }];
  }
  const one = capFor('DIVY', w, h * 0.46), two = Math.min(capFor('547', w, h * 0.46), Math.floor((one * widthOf('DIVY')) / widthOf('547'))), gap = Math.max(3, Math.round(one * 0.13));
  const top = y + (h - one - two - gap) / 2, left = (word: string, cap: number) => x + (w - (widthOf(word) * cap) / 100) / 2;
  return [{ s: 'DIVY', m: 0, cap: one, X: left('DIVY', one), Y: top }, { s: '547', m: 1, cap: two, X: left('547', two), Y: top + one + gap }];
}

/** p is the opening's scroll progress: DIVY is whole, then broken (0.31 to 0.6), then comes back as DIVY547
 *  (0.67 to 0.92). */
const name: Pic = (g, x, y, w, h, t, p) => {
  const hurt = clamp01((p - 0.31) / 0.27), front = p > 0.67 ? clamp01((p - 0.67) / 0.245) * 1.12 - 0.02 : -1;
  // how far a disc is behind the repair line (negative: already repaired), in discs
  const ahead = (px: number, py: number) => ((px - x) / w + ((py - y) / h) * 0.08 - front) * w;
  if (front < 1.08) {
    const n = wordAt('DIVY', capFor('DIVY', w, h)), X = Math.round(x + (w - n.w) / 2), Y = Math.round(y + (h - n.h) / 2), rim = Math.max(1.8, n.h * 0.035);
    for (let v = 0; v < n.h; v++) for (let u = 0; u < n.w; u++) {
      const px = X + u, py = Y + v;
      let k = n.cover[v * n.w + u], m = 0;
      if (front >= 0) k = Math.min(k, field(-ahead(px, py)));
      if (k < 0.02 || px < 0 || py < 0 || px >= g.w || py >= g.h) continue;
      if (hurt > 0) {
        let d = 99; // distance to the nearest hole's edge
        for (let i = 0; i < HOLES.length; i++) {
          const [a, b, r] = HOLES[i], q = clamp01((hurt - i * 0.12) / (1 - i * 0.12));
          if (q <= 0) continue;
          const dx = u - a * n.w, dy = v - b * n.h, ang = Math.atan2(dy, dx);
          d = Math.min(d, Math.hypot(dx, dy) - r * n.w * q * (1 + 0.13 * Math.sin(ang * 5 + i * 2) + 0.07 * Math.sin(ang * 11 + i)));
        }
        // inside a hole: gone, with a few loose discs still turning. Its rim glows.
        if (d < -1.5 && k > 0.6 && hash(u, v) < 0.05 && Math.sin(t * 1.3 + hash(v, u) * 20) > -0.2) { k = 1; m = 1; }
        else { k = Math.min(k, field(-d)); m = field(d - rim); }
      }
      g.set(py * g.w + px, k, m);
    }
  }
  if (front < 0) return;
  for (const part of handle(x, y, w, h)) {
    const n = wordAt(part.s, part.cap), X = Math.round(part.X) - EDGE, Y = Math.round(part.Y) - EDGE;
    for (let v = 0; v < n.h; v++) for (let u = 0; u < n.w; u++) {
      const px = X + u, py = Y + v, far = ahead(px, py), k = Math.min(n.cover[v * n.w + u], field(far));
      if (k < 0.02 || px < 0 || py < 0 || px >= g.w || py >= g.h || k < g.a[py * g.w + px]) continue;
      g.set(py * g.w + px, k, Math.max(part.m, front < 1.08 ? field(-far - 3) : 0)); // freshly repaired discs glow
    }
  }
};

// ---------- the five projects. u is one unit of line thickness, so pictures scale with their box ----------

const unit = (w: number, h: number) => Math.max(1.4, Math.min(w / 46, h / 24));

/** An event is sent, bounces, waits longer each time, and arrives on the third try. */
const eventforge: Pic = (g, x, y, w, h, t) => {
  const u = unit(w, h), s = Math.min(h * 0.62, w * 0.28), m = y + h / 2, top = m - s / 2, a = x + u, b = x + w - s - u, T = t % 13;
  const ball = s * 0.115, l = a + s + ball * 1.8, r = b - ball * 1.5;
  g.box(CREAM, a, top, s, s, s * 0.16, u);
  for (let i = 0; i < 3; i++) g.line(CREAM, a + s * 0.27, top + s * (0.3 + i * 0.2), a + s * (i === 2 ? 0.56 : 0.73), top + s * (0.3 + i * 0.2), u);
  const n = Math.max(3, Math.round((r - l) / (u * 4)));
  for (let i = 0; i <= n; i++) g.dot(CREAM, l + ((r - l) * i) / n, m, u * 0.55);
  let pos: number | null = null, tries = 0, hit = 0;
  for (const [st, bad] of [[0, 1], [3.6, 1], [8.4, 0]]) {
    if (T >= st) tries++;
    const q = (T - st) / 1.3;
    if (q >= 0 && q <= 1) pos = l + (r - l) * ease(q);
    else if (bad && q > 1 && q < 1.9) { pos = r - (r - l) * ease((q - 1) / 0.9); hit = 1 - (q - 1) / 0.9; }
    else if (bad && q >= 1.9 && T < (st ? 8.4 : 3.6)) pos = l;
  }
  const cx = b + s / 2, arm = s * 0.19;
  if (T > 9.7) {
    g.box(CREAM, b, top, s, s, s * 0.16);
    g.path(HOT, [[cx - arm * 1.15, m + arm * 0.1], [cx - arm * 0.3, m + arm * 0.9], [cx + arm * 1.25, m - arm * 0.85]], u * 1.7);
  } else {
    g.box(hit > 0.3 ? HOT : CREAM, b, top, s, s, s * 0.16, u);
    if (T < 8) { g.line(HOT, cx - arm, m - arm, cx + arm, m + arm, u * 1.4); g.line(HOT, cx - arm, m + arm, cx + arm, m - arm, u * 1.4); }
    if (pos !== null) g.dot(HOT, pos, m, ball);
  }
  for (let i = 0; i < 3; i++) g.dot(i < tries ? (i === 2 ? CREAM : HOT) : DIM, x + w / 2 + (i - 1) * u * 4, m + s * 0.42, u * 1.05);
};

/** Checks slide past; failures in a row raise an incident; good checks close it. */
const sentinel: Pic = (g, x, y, w, h, t) => {
  const u = unit(w, h), base = y + h * 0.84, step = u * 4.2, n = Math.ceil(w / step), pos = t * 1.35, off = Math.floor(pos), slide = pos - off;
  const at = (i: number) => x + (i + 1 - slide) * step - step * 0.4, inside = (v: number) => Math.min(x + w - u, Math.max(x + u, v));
  let from = 1e9, to = -1e9, opens = false, closes = false;
  for (let i = -1; i <= n; i++) {
    const k = (((i + off) % 26) + 26) % 26, bad = k >= 14 && k < 20, X = at(i);
    if (k >= 16 && k < 22) { from = Math.min(from, X); to = Math.max(to, X); if (k === 16) opens = true; if (k === 21) closes = true; }
    if (X < x + u || X > x + w - u) continue;
    if (bad) g.dot(HOT, X, base - u * 0.5, u * 1.05); else g.line(CREAM, X, base - u * 0.5, X, base - h * (0.2 + hash(i + off) * 0.26), u * 1.9);
  }
  if (to >= x && from <= x + w) {
    const Y = y + h * 0.17, leg = h * 0.13;
    g.line(HOT, inside(from), Y, inside(to), Y, u * 1.7);
    if (opens && from > x + u) g.line(HOT, from, Y, from, Y + leg, u * 1.7);
    if (closes && to < x + w - u) g.line(HOT, to, Y, to, Y + leg, u * 1.7);
  }
};

/** Files are staged out of sight, then the whole project moves in at once. */
const ironveil: Pic = (g, x, y, w, h, t) => {
  const u = unit(w, h), T = t % 8, W = Math.min(w * 0.72, h * 1.35), X = x + (w - W) / 2, Y = y + h * 0.08, H = h * 0.7, q = H / 4, r = q * 0.2;
  if (T < 4.4) {
    const seg = u * 3.4, nx = Math.round(W / seg), ny = Math.round(H / seg);
    for (let i = 0; i < nx; i++) for (const yy of [Y, Y + H]) g.line(CREAM, X + ((i + 0.3) * W) / nx, yy, X + ((i + 0.7) * W) / nx, yy, u * 1.15);
    for (let i = 0; i < ny; i++) for (const xx of [X, X + W]) g.line(CREAM, xx, Y + ((i + 0.3) * H) / ny, xx, Y + ((i + 0.7) * H) / ny, u * 1.15);
  } else {
    for (let i = 0; i < 4; i++) {
      const yy = Y + i * q, m = yy + q * 0.44;
      g.box(CREAM, X, yy, W, q * 0.88, r);
      g.dot(HOT, X + q * 0.5, m, q * 0.15);
      g.line(OFF, X + W * 0.62, m, X + W - q * 0.5, m, u * 1.2);
    }
  }
  const by = y + h * 0.93, k = ease(T / 4.4);
  g.line(DIM, X + u, by, X + W - u, by, u * 1.5);
  g.line(HOT, X + u, by, X + u + (W - u * 2) * k, by, u * 1.5);
};

/** A small face that watches, blinks, and asks for you. */
const companion: Pic = (g, x, y, w, h, t) => {
  const T = t % 7, ask = ease((T - 4) / 0.5) * ease((7 - T) / 0.4), r = Math.min(h * 0.37, w * 0.24);
  const X = x + w / 2 - ask * r * 0.36, Y = y + h * 0.54 - ask * Math.abs(Math.sin(t * 5)) * h * 0.07 + (1 - ask) * Math.sin(t * 1.6) * h * 0.02;
  g.box(HOT, X - r * 1.1, Y - r, r * 2.2, r * 2, r * 0.92);
  const look = ask * r * 0.12 + (1 - ask) * Math.sin(t * 0.9) * r * 0.24, blink = T % 3.2, open = blink < 0.24 ? Math.abs(blink - 0.12) / 0.12 : 1;
  const ew = r * 0.27, eh = Math.max(r * 0.09, r * 0.52 * open);
  for (const s of [-1, 1]) g.box(OFF, X + s * r * 0.42 + look - ew / 2, Y - r * 0.12 - eh / 2, ew, eh, ew / 2);
  if (ask > 0.5) { const bx = X + r * 1.62, k = r * 0.24; g.line(CREAM, bx, Y - r * 0.82, bx, Y + r * 0.05, k); g.dot(CREAM, bx, Y + r * 0.5, k * 0.58); }
};

/** Laptop and phone: change one and the other follows. */
const hub: Pic = (g, x, y, w, h, t) => {
  const u = unit(w, h), lw = Math.min(w * 0.6, h * 1.25), lh = Math.min(h * 0.66, lw * 0.68), pw = Math.min(lw * 0.36, h * 0.38), ph = Math.min(pw * 1.95, h * 0.84), gap = Math.max(u * 3, w * 0.05);
  const X = x + (w - lw - pw - gap) / 2, Y = y + (h - lh) / 2 - u, px = X + lw + gap, py = Y + lh + u * 2.4 - ph, k = Math.floor(t / 2.4) % 5, q = t % 2.4;
  g.box(CREAM, X, Y, lw, lh, u * 2.2, u); g.line(CREAM, X - u * 1.5, Y + lh + u * 1.7, X + lw + u * 1.5, Y + lh + u * 1.7, u * 1.4);
  g.box(CREAM, px, py, pw, ph, u * 2.6, u);
  for (let i = 0; i < 4; i++) {
    const a = Y + lh * (0.2 + i * 0.2), b = py + ph * (0.2 + i * 0.17), len = [0.62, 0.48, 0.56, 0.36][i];
    const near = i < k || (i === k && q > 0.6) ? HOT : CREAM, far = i < k || (i === k && q > 1.1) ? HOT : CREAM;
    g.dot(far, X + lw * 0.14, a, u * 1.05); g.line(far, X + lw * 0.26, a, X + lw * (0.26 + len), a, u * 1.25);
    g.dot(near, px + pw * 0.24, b, u * 0.95); g.line(near, px + pw * 0.44, b, px + pw * (0.44 + len * 0.55), b, u * 1.1);
  }
};

// ---------- experience, portrait and contact ----------

/** Load climbs. The response time (orange) climbs with it, then stays low once the queries are tuned. */
const load: Pic = (g, x, y, w, h, t) => {
  const u = unit(w, h), T = ease(((t % 9) / 5) * 0.98), step = u * 3.7, n = Math.floor((w - u * 2) / step), base = y + h - u;
  for (let i = 0; i < n; i++) {
    const k = i / (n - 1), grow = ease(T * (n + 4) - i);
    if (grow > 0) g.line(CREAM, x + u * 2 + i * step, base - u, x + u * 2 + i * step, base - u - h * (0.05 + k * 0.4 + hash(i) * 0.05) * grow, u * 1.8);
  }
  const pts: [number, number][] = [], end = Math.min(1, T * 1.04);
  for (let i = 0; i <= 40; i++) {
    const k = (i / 40) * end, up = ease(k / 0.55), down = ease((k - 0.56) / 0.2);
    pts.push([x + u * 2 + k * (n - 1) * step, y + h * (0.62 - up * 0.52 + down * 0.4 - Math.max(0, k - 0.76) * 0.5)]);
  }
  if (T > 0.02) { g.path(HOT, pts, u * 1.3); g.dot(HOT, ...pts[40], u * 1.7); }
};

/** One message goes to the middle and out to every server. */
const fanout: Pic = (g, x, y, w, h, t) => {
  const u = unit(w, h), T = (t % 3.6) / 3.6, s = h * 0.25, m = y + h / 2, c = x + w * 0.45, b = x + w - s - u, rows = [y + s / 2 + u, m, y + h - s / 2 - u];
  g.box(CREAM, x + u, m - s / 2, s, s, s * 0.24, u);
  g.dot(CREAM, c, m, s * 0.34);
  for (const r of rows) {
    for (let i = 1; i < 7; i++) g.dot(DIM, c + s * 0.5 + ((b - c - s * 0.7) * i) / 7, m + ((r - m) * i) / 7, u * 0.5);
    g.box(T > 0.84 ? HOT : CREAM, b, r - s / 2, s, s, s * 0.24, T > 0.84 ? 0 : u);
  }
  if (T < 0.38) { const a = x + s + u * 3; g.dot(HOT, a + (c - s * 0.5 - a) * ease(T / 0.38), m, u * 1.7); }
  else if (T < 0.84) for (const r of rows) { const q = ease((T - 0.4) / 0.42); g.dot(HOT, c + s * 0.5 + (b - c - s * 0.85) * q, m + (r - m) * q, u * 1.7); }
};

/** A branch leaves the main line, gets its commits, and merges back. */
const merge: Pic = (g, x, y, w, h, t) => {
  const u = unit(w, h), T = clamp01((t % 7) / 5), m = y + h * 0.74, top = y + h * 0.24, bend = 0.17;
  const at = (k: number): [number, number] => [x + w * (0.16 + k * 0.7), m - (m - top) * ease(k / bend) * ease((1 - k) / bend)];
  g.line(CREAM, x + u, m, x + w - u, m, u * 1.2);
  for (const k of [0.05, 0.5]) g.dot(CREAM, x + w * k + u, m, u * 2);
  const pts: [number, number][] = [];
  for (let i = 0; i <= 48; i++) pts.push(at((i / 48) * T));
  if (T > 0.01) g.path(HOT, pts, u * 1.2);
  for (const k of [0.38, 0.62]) if (T > k) g.dot(HOT, ...at(k), u * 2.1 * ease((T - k) / 0.05));
  if (T > 0.97) g.dot(HOT, x + w * 0.86, m, u * 2.6); else g.dot(CREAM, x + w * 0.86, m, u * 2);
};

/** Behind the portrait (the engine draws that on top): an orange disc with one ring around it that slowly breathes. */
const halo: Pic = (g, x, y, w, h, t) => {
  const cx = x + w * 0.47, cy = y + h * 0.46, R = Math.min(w * 0.49, h * 0.46), r = R * 0.8, at = r * (1.15 + 0.035 * Math.sin(t * 0.9));
  g.box(HOT, cx - at, cy - at, at * 2, at * 2, at, Math.max(2, R * 0.045));
  g.dot(HOT, cx, cy, r);
};

/** A big figure, written at the left of its box. With two texts it turns from the first (before) to the second (after). */
const figure = (now: string, before?: string): Pic => (g, x, y, w, h, t) => {
  const cap = Math.min(capFor(now, w, h), before ? capFor(before, w, h) : h), old = before && t % 7 < 2.6;
  put(g, old ? before : now, old || !before ? CREAM : HOT, x, y + (h - cap) / 2, cap);
};

/** The build loop: change, test, then keep or undo. Each lap that is kept adds a bar; the third is undone. */
const loop: Pic = (g, x, y, w, h, t) => {
  const u = unit(w, h), cx = x + w / 2, cy = y + h / 2, R = Math.min(w, h) / 2 - u * 2.4, T = t / 3, lap = Math.floor(T) % 6, q = T - Math.floor(T);
  g.box(CREAM, cx - R, cy - R, R * 2, R * 2, R, u);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * 2 * Math.PI - Math.PI / 2; g.dot(OFF, cx + Math.cos(a) * R, cy + Math.sin(a) * R, u * 2.6); g.dot(CREAM, cx + Math.cos(a) * R, cy + Math.sin(a) * R, u * 1.7); }
  const kept = [0, 1, 2, 2, 3, 4][lap], base = cy + R * 0.42, step = R * 0.24, bar = (i: number, v: number, size: number) => {
    const X = cx + (i - 2) * step, tall = R * (0.2 + i * 0.15) * size;
    if (tall > u) g.line(v, X, base, X, base - tall, R * 0.12);
  };
  for (let i = 0; i <= 4; i++) bar(i, DIM, 0.12);
  for (let i = 0; i < kept; i++) bar(i, CREAM, 1);
  const grow = ease((q - 0.33) / 0.25); // the new result appears after the test; one that did not help goes away again
  bar(kept, HOT, lap === 2 ? grow * ease((1 - q) / 0.25) : grow);
  const a = ease(q) * 2 * Math.PI - Math.PI / 2;
  g.dot(HOT, cx + Math.cos(a) * R, cy + Math.sin(a) * R, u * 2.7);
};

// ---------- skills and contact ----------

/** Rows of 1 (used), m (made for others) and 0, then what is chosen: "s3" a skill, "p1" a project. */
const matrix = (arg = '') => { const [rows, pick = ''] = arg.split(';'); return { rows: rows.split('|'), side: pick[0], at: Number(pick.slice(1)) }; };

/** What a picture showed before its last change, and how far the change has got (0 to 1). */
const kept = new Map<string, { arg: string; was: string; t: number }>();
const changing = (id: string, arg: string, t: number, long: number) => {
  let s = kept.get(id);
  if (!s || t < s.t) s = { arg, was: arg, t: -99 }; else if (s.arg !== arg) s = { arg, was: s.arg, t };
  kept.set(id, s);
  return { was: s.was, k: ease((t - s.t) / long) };
};

/** Twelve skills round a dial. The ones a project uses pull its outline outwards, so every project has its own shape. */
const dial: Pic = (g, x, y, w, h, t, _p, arg = '') => {
  const { was, k } = changing('dial', arg, t, 0.8), R = Math.min(w, h) / 2 - 1, cx = x + w / 2, cy = y + h / 2, rim = Math.max(1.8, R * 0.045);
  const reach = (a: string) => { const { rows, side, at } = matrix(a); return rows.map((row, i) => (side === 'p' ? (row[at] === '1' ? 0.8 : row[at] === 'm' ? 0.62 : 0.34) : i === at ? 0.8 : 0.34)); };
  const a = reach(was), b = reach(arg), { rows, side, at } = matrix(arg), n = rows.length;
  const pts = b.map((v, i): [number, number] => { const q = (a[i] + (v - a[i]) * k) * R, th = (i / n) * 2 * Math.PI - Math.PI / 2; return [cx + Math.cos(th) * q, cy + Math.sin(th) * q]; });
  g.poly(HOT, pts);
  rows.forEach((row, i) => {
    const th = (i / n) * 2 * Math.PI - Math.PI / 2, c = side === 'p' ? row[at] : i === at ? '1' : '0', q = rim * (c === '0' ? 0.95 : 1.5), X = cx + Math.cos(th) * (R - rim * 1.5), Y = cy + Math.sin(th) * (R - rim * 1.5);
    if (c === 'm') g.box(HOT, X - q, Y - q, q * 2, q * 2, q, Math.max(1.4, q * 0.45)); else g.dot(c === '1' ? HOT : CREAM, X, Y, q);
  });
  const count = String(side === 'p' ? rows.filter(r => r[at] !== '0').length : [...rows[at]].filter(c => c !== '0').length), cap = Math.round(R * 0.32);
  put(g, count, OFF, cx - (widthOf(count) * cap) / 200 + 0.5, cy - cap / 2, cap);
};

/** The contact section: one big round button with a signal going out from it, and three small ones round it. The links
 *  sit on top of the discs. Everything stays inside the box, whatever the time. */
const signal: Pic = (g, x, y, w, h, t, _p, arg) => {
  const s = Math.min(w, h), cx = x + w / 2, cy = y + h / 2, r = s * BUTTONS.main * (arg === '0' ? 1.05 : 1);
  for (let i = 0; i < 3; i++) {
    const q = (t / 6 + i / 3) % 1, at = r + (s * 0.485 - r) * q;
    g.box(q > 0.8 ? DIM : HOT, cx - at, cy - at, at * 2, at * 2, at, Math.max(1.7, s * 0.02 * (1 - q)));
  }
  g.dot(OFF, cx, cy, r + s * 0.018); g.dot(HOT, cx, cy, r);
  BUTTONS.at.forEach((deg, i) => { const a = (deg * Math.PI) / 180; g.dot(CREAM, cx + Math.cos(a) * s * BUTTONS.orbit, cy + Math.sin(a) * s * BUTTONS.orbit, s * BUTTONS.small * (arg === String(i + 1) ? 1.08 : 1)); });
};

/** The resume button: a pill with an arrow that keeps dropping into it. Pointing at it fills the pill with orange from
 *  the arrow's side, and a click turns the arrow into a tick. The link lies on top (components/Resume.tsx). */
const download: Pic = (g, x, y, w, h, t, _p, arg = '') => {
  const { was, k } = changing('download', arg, t, 0.45), full = (a: string) => (a ? 1 : 0), q = full(was) + (full(arg) - full(was)) * k;
  const r = h / 2, cx = x + w - r, cy = y + r, wide = h + (w - h) * q, line = Math.max(1.6, h * 0.13);
  g.box(CREAM, x, y, w, h, r);
  g.box(HOT, x + w - wide, y, wide, h, r);
  if (arg === 'done') {
    const a = [cx - h * 0.2, cy + h * 0.01], b = [cx - h * 0.05, cy + h * 0.16], c = [cx + h * 0.21, cy - h * 0.15], first = clamp01(k * 2.5), second = clamp01(k * 2.5 - 1);
    g.line(OFF, a[0], a[1], a[0] + (b[0] - a[0]) * first, a[1] + (b[1] - a[1]) * first, line);
    if (second) g.line(OFF, b[0], b[1], b[0] + (c[0] - b[0]) * second, b[1] + (c[1] - b[1]) * second, line);
    return;
  }
  // in from the top, a rest, out through the bottom; it never leaves the disc
  const beat = (t % 2.4) / 2.4, fall = beat < 0.24 ? ease(beat / 0.24) - 1 : beat > 0.8 ? ease((beat - 0.8) / 0.2) : 0;
  const top = cy - h * 0.36, low = cy + h * 0.36, Y = (v: number) => Math.min(low, Math.max(top, cy + v * h + fall * h * 0.8)), tip = Y(0.26), wing = Y(0), tail = Y(-0.29);
  if (tip - tail < 0.6) return;
  g.line(OFF, cx, tail, cx, tip, line);
  if (tip - wing > 0.4) { g.line(OFF, cx - h * 0.25, wing, cx, tip, line); g.line(OFF, cx + h * 0.25, wing, cx, tip, line); }
};

const never = () => false, always = () => true;
/** start: where the loop begins when the picture comes into view. still: the moment shown when nothing moves.
 *  turns: the moments when discs flip over one by one instead of gliding. */
export const PICS = {
  name: { draw: name, start: 0, still: 0, turns: always, cells: [110, 46] },
  eventforge: { draw: eventforge, start: 0, still: 10.6, turns: t => t % 13 > 9.6 && t % 13 < 10.5, cells: [104, 52] },
  'api-sentinel': { draw: sentinel, start: 6, still: 4, turns: never, cells: [104, 52] },
  ironveil: { draw: ironveil, start: 2, still: 6, turns: t => t % 8 < 0.9 || (t % 8 > 4.3 && t % 8 < 5.4), cells: [104, 58] },
  'claude-companion': { draw: companion, start: 2, still: 5.2, turns: never, cells: [104, 58] },
  hub: { draw: hub, start: 0, still: 6.4, turns: never, cells: [104, 58] },
  load: { draw: load, start: 1, still: 7, turns: t => t % 9 < 0.6, cells: [84, 42] },
  fanout: { draw: fanout, start: 0, still: 2.2, turns: never, cells: [84, 42] },
  merge: { draw: merge, start: 0.6, still: 5.5, turns: t => t % 7 < 0.6, cells: [84, 42] },
  halo: { draw: halo, start: 0, still: 0, turns: never, cells: [70, 90] },
  loop: { draw: loop, start: 3.4, still: 13.6, turns: never, cells: [64, 64] },
  dial: { draw: dial, start: 0, still: 9, turns: never, cells: [100, 100] },
  ember: { draw: ember, start: 0, still: 0, turns: never, cells: [110, 80] },
  signal: { draw: signal, start: 0, still: 1, turns: never, cells: [96, 96] },
  download: { draw: download, start: 0, still: 1, turns: never, cells: [44, 11] },
  'why-tests': { draw: figure('696'), start: 0, still: 0, turns: never, cells: [66, 24] },
  'why-measure': { draw: figure('0.8s', '5.4s'), start: 0, still: 4, turns: t => t % 7 < 0.9 || (t % 7 > 2.5 && t % 7 < 3.5), cells: [80, 24] },
  'why-agents': { draw: figure('45s'), start: 0, still: 0, turns: never, cells: [66, 24] },
  'why-others': { draw: figure('2'), start: 0, still: 0, turns: never, cells: [66, 24] },
} satisfies Record<string, { draw: Pic; start: number; still: number; turns: (t: number) => boolean; cells: [number, number] }>;
export type PicId = keyof typeof PICS;
