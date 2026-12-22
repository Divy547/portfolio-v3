// Ember, the face of Claude Companion, drawn in discs: the same round jelly body, big eyes, cheeks and smile as in the
// app. It watches the pointer, jumps when poked, and then catches falling discs with its mouth. Three misses in a row and it rests.
import { CREAM, DIM, HOT, OFF, capFor, clamp01, ease, put, widthOf, type Pic, type Surface } from './surface';

/** Shared with the page: where the player points (0 to 1 across, null before that), pokes so far, and what happened. */
export const play = { aim: null as number | null, look: 0, pokes: 0, on: false, score: 0, tell: null as null | (() => void) };

type Drop = { x: number; y: number; v: number };
const fresh = () => ({ t: -1, x: 0.5, hop: 0, up: 0, squash: 0, wobble: 0, seen: play.pokes, joy: 0, sad: 0, gap: 0, missed: 0, idle: 0, drops: [] as Drop[], bits: [] as { x: number; y: number; vx: number; vy: number; age: number }[] });
let s = fresh();

// the body from the app's own drawing (64 units wide), as points
const BODY: [number, number][] = [];
for (const [ax, ay, bx, by, cx, cy, dx, dy] of [[32, 10, 46, 10, 54, 20, 54, 34], [54, 34, 54, 47, 45, 54, 32, 54], [32, 54, 19, 54, 10, 47, 10, 34], [10, 34, 10, 20, 18, 10, 32, 10]])
  for (let i = 0; i < 12; i++) { const t = i / 12, q = 1 - t; BODY.push([q * q * q * ax + 3 * q * q * t * bx + 3 * q * t * t * cx + t * t * t * dx, q * q * q * ay + 3 * q * q * t * by + 3 * q * t * t * cy + t * t * t * dy]); }

/** The stop button: the falling discs go, and Ember waits to be poked again. */
export function stop() { play.on = false; s.drops = []; s.idle = 0; s.sad = 0; play.tell?.(); }

const tell = () => play.tell?.();

/** One step of the game. Lengths are parts of the box height, except x, which is a part of its width. */
function step(dt: number, wide: number, size: number) {
  s.idle += dt; s.joy -= dt; s.sad -= dt;
  if (play.aim !== null) { const to = Math.min(1 - size / wide / 2, Math.max(size / wide / 2, play.aim)); s.x += (to - s.x) * (1 - Math.exp(-dt * 9)); }
  if (s.seen !== play.pokes) {
    s.seen = play.pokes; s.idle = 0; s.joy = 0.9;
    if (s.hop <= 0.001) s.up = 1.15;
    if (!play.on) { play.on = true; play.score = 0; s.missed = 0; s.gap = 1; s.drops = []; tell(); }
  }
  // the hop, and the jelly that follows it
  const flying = s.hop > 0 || s.up > 0;
  if (flying) { s.hop += s.up * dt; s.up -= 4.4 * dt; if (s.hop <= 0) { s.hop = 0; s.up = 0; s.wobble = -3.2; } }
  s.wobble += (-190 * s.squash - 11 * s.wobble) * dt; s.squash += s.wobble * dt;
  for (const b of s.bits) { b.age += dt; b.x += (b.vx * dt) / wide; b.y += b.vy * dt; b.vy += 1.6 * dt; }
  s.bits = s.bits.filter(b => b.age < 0.6);
  if (!play.on) return;
  s.gap -= dt;
  if (s.gap <= 0) {
    const near = s.x + (Math.random() - 0.5) * Math.min(1.5, 1.1 / wide * 1.5), edge = 0.06;
    s.drops.push({ x: Math.min(1 - edge, Math.max(edge, near)), y: -0.05, v: 0.3 + Math.min(0.34, play.score * 0.012) });
    s.gap = Math.max(0.75, 1.7 - play.score * 0.035);
  }
  const mouth = 1 - size * 0.4 - s.hop;
  for (const d of s.drops) {
    d.y += d.v * dt;
    if (Math.abs(d.y - mouth) < 0.045 + size * 0.12 && Math.abs(d.x - s.x) * wide < size * 0.42) {
      d.y = 9; s.joy = 0.55; s.wobble = -2.4; s.missed = 0; play.score++; tell();
      for (let i = 0; i < 5; i++) s.bits.push({ x: s.x, y: mouth - size * 0.3, vx: (i - 2) * 0.22, vy: -0.75 + Math.abs(i - 2) * 0.12, age: 0 });
    } else if (d.y > 1.03 && d.y < 5) {
      d.y = 9; s.sad = 1.1; s.missed++;
      if (s.missed >= 3) { play.on = false; s.idle = 0; for (const e of s.drops) e.y = 9; }
      tell();
    }
  }
  s.drops = s.drops.filter(d => d.y < 5);
}

export const ember: Pic = (g: Surface, x, y, w, h, t, _p, arg) => {
  const INK = arg === 'light' ? CREAM : OFF, SHINE = arg === 'light' ? OFF : CREAM; // dark eyes with light glints in both themes
  if (t < s.t || t - s.t > 1) s = fresh();
  const dt = s.t < 0 ? 0 : Math.min(0.05, t - s.t), wide = w / h, size = Math.min(0.62, wide * 0.52); // the body's width
  s.t = t;
  if (dt) step(dt, wide, size);

  // how many it has caught, very quietly, behind everything
  if (play.score > 0) { const n = String(play.score), cap = Math.min(Math.round(h * 0.42), capFor(n, w * 0.8, h)); put(g, n, DIM, x + (w - (widthOf(n) * cap) / 100) / 2, y + h * 0.04, cap); }

  const k = (size * h) / 44, bob = Math.sin(t * 1.9) * 0.018, sy = 1 + s.squash + bob + (s.hop > 0 ? clamp01(Math.abs(s.up)) * 0.07 : 0), sx = 1 / Math.sqrt(sy);
  const cx = x + s.x * w, foot = y + h - 1 - s.hop * h;
  const P = (a: number, b: number): [number, number] => [cx + (a - 32) * k * sx, foot + (b - 54) * k * sy];
  const asleep = !play.on && s.idle > 14, food = s.drops.reduce<Drop | null>((a, d) => (!a || d.y > a.y ? d : a), null);

  for (const d of s.drops) g.dot(CREAM, x + d.x * w, y + d.y * h, Math.max(2.2, h * 0.026));
  g.line(DIM, cx - 12 * k * (1 - s.hop), y + h, cx + 12 * k * (1 - s.hop), y + h, 1.6);
  g.poly(HOT, BODY.map(([a, b]) => P(a, b)));
  for (const b of s.bits) g.dot(CREAM, x + b.x * w, y + b.y * h, Math.max(1.5, h * 0.013 * (1 - b.age)));

  // the shine on its head, and the cheeks
  g.line(SHINE, ...P(17.5, 21.5), ...P(23, 17), 3.4 * k);
  for (const a of [16.6, 47.4]) { const [X, Y] = P(a, 41); g.box(SHINE, X - 2.9 * k, Y - 1.5 * k, 5.8 * k, 3 * k, 1.5 * k); }

  // eyes follow the falling disc, or the pointer
  const lx = food ? clamp01(0.5 + (food.x - s.x) * wide) * 2 - 1 : play.aim === null ? Math.sin(t * 0.7) * 0.5 : Math.max(-1, Math.min(1, (play.aim - s.x) * wide * 3)), ly = food ? -1 : play.aim === null ? 0 : play.look;
  const beat = t % 4.3, blink = beat < 0.2 ? Math.abs(beat - 0.1) / 0.1 : 1, happy = s.joy > 0;
  for (const a of [23.2, 40.8]) {
    const e = a + lx * 2.4, [X, Y] = P(e, 30.5 + ly * 1.6);
    if (asleep || happy) { const c = asleep ? 1 : -1; g.path(INK, [-4.4, -3.2, -1.6, 0, 1.6, 3.2, 4.4].map(q => P(e + q, 31 + c * (2 - q * q * 0.17))), 2.1 * k); continue; }
    const rx = 4.2 * k * sx, ry = Math.max(0.9 * k, 6.2 * k * sy * blink);
    g.box(INK, X - rx, Y - ry, rx * 2, ry * 2, rx);
    if (blink > 0.7) { g.dot(SHINE, X + rx * 0.3, Y - ry * 0.4, 1.85 * k); g.dot(SHINE, X - rx * 0.35, Y + ry * 0.42, 0.95 * k); }
  }

  const close = food ? ease((food.y - 0.18) / 0.4) * (Math.abs(food.x - s.x) * wide < size ? 1 : 0.35) : 0;
  if (asleep) { for (let i = 0; i < 3; i++) { const q = (t / 3.6 + i / 3) % 1; g.dot(CREAM, ...P(32 + (s.x > 0.5 ? -1 : 1) * (18 + q * 12), 12 - q * 20), k * (0.8 + q * 1.4)); } g.line(INK, ...P(30, 42.5), ...P(34, 42.5), 1.9 * k); }
  else if (s.sad > 0) g.path(INK, [P(27.5, 45), P(32, 41.8), P(36.5, 45)], 2 * k);
  else if (happy) { g.poly(INK, [P(25.5, 40), P(38.5, 40), P(36.5, 45.5), P(32, 47.5), P(27.5, 45.5)]); }
  else if (close > 0.15) { const [X, Y] = P(32, 43.2), r = (1.6 + close * 3.2) * k; g.dot(INK, X, Y, r); }
  else g.path(INK, [P(27, 41), P(29.3, 43.3), P(32, 44), P(34.7, 43.3), P(37, 41)], 2 * k);
};
