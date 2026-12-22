// The live flip-dot wall. One disc per cell; the state of every disc lives in a small texture and a single
// full-screen shader draws them all, so the cost does not grow with what the picture shows.
//
// The page tells the wall what to do through two attributes:
//   data-pic="<id>"  the wall performs that picture inside this element's box
//   data-clear       the discs move out of the way of this element, so words never sit on dots
// Boxes are read from the live layout, so any layout, zoom level or screen works without extra code here.
import { CREAM, DIM, HOT, OFF, PICS, Surface, type PicId } from './pics';
import { bus } from './bus';

const VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
const FRAG = `precision highp float;
uniform sampler2D u_s;uniform vec2 u_grid,u_res;uniform float u_cell;uniform vec3 u_c[4];uniform vec3 u_bg;
// the portrait: its box, how much of it has arrived, its four inks from dark to light, its map (left: tone, right:
// distance to the outline) and the knocks
uniform vec4 u_box;uniform float u_in;uniform vec3 u_ink[4];uniform sampler2D u_f,u_k;
float map(vec2 p,float right){p=clamp(p,.005,.995);return texture2D(u_f,vec2((p.x+right)*.5,p.y)).r;}
// distance to an ellipse squashed by k along v, good enough for a one-pixel soft edge
float edge(float u,float v,float k,float R){vec2 e=vec2(u,v/k);float l=max(length(e),1e-4);return (l-R)/length(vec2(u,v/(k*k))/l);}
// r: from + to * 4. g: how far round (high half) and how orange (low half). b: size. a: how present.
vec4 raw(vec2 id){return texture2D(u_s,(id+.5)/u_grid);}
// which colour faces us, how far round it is (1 is flat on), its size, how present it is
vec4 disc(vec4 s){float code=floor(s.r*255.+.5),to=floor(code/4.),p=floor((s.g*255.+.5)/16.)/15.;return vec4(p<.5?code-to*4.:to,abs(cos(p*3.14159265)),s.b,s.a);}
vec2 lit(vec2 id){vec4 s=raw(id),d=disc(s);float a=(d.x>.5&&d.x<2.5)?d.y*d.z*d.w:0.;return vec2(a,a*mod(floor(s.g*255.+.5),16.)/15.);}
void main(){
  vec2 g=vec2(gl_FragCoord.x,u_res.y-gl_FragCoord.y)/u_cell,id=floor(g),q=fract(g)-.5;
  vec4 d=disc(raw(id));float px=.75/u_cell,show=step(.02,d.w),n=length(id/u_grid-vec2(.62,.3));
  // the quiet wall: single discs, each turning about a slightly slanted axis
  vec2 ax=vec2(.94,.342);float u=dot(q,ax),v=dot(q,vec2(-ax.y,ax.x)),k=max(d.y,.08);
  vec3 col=mix(u_bg,u_c[0],(1.-smoothstep(-px,px,edge(u,v,k,.36*d.w)))*show);
  col=mix(col,u_c[3],(1.-smoothstep(-px,px,edge(u,v,k,.45*sqrt(d.z)*d.w)))*step(2.5,d.x)*show);
  // the pictures: neighbouring lit discs join into one shape. Its edge runs where the blend of the four nearest
  // discs crosses one half, so it is smooth between discs and exactly one screen pixel soft.
  vec2 h=g-.5,b=floor(h),f=h-b;
  vec2 L=mix(mix(lit(b),lit(b+vec2(1,0)),f.x),mix(lit(b+vec2(0,1)),lit(b+vec2(1,1)),f.x),f.y);
  float e=.26/u_cell;
  vec3 face=mix(u_c[1],u_c[2],smoothstep(.5-e,.5+e,L.y/max(L.x,.01)))*(1.04-.1*n);
  face=mix(face,u_bg,.13*smoothstep(.4,.56,length(q))); // a trace of the discs inside it
  col=mix(col,face,smoothstep(.5-e,.5+e,L.x));
  vec2 P=(g*u_cell-u_box.xy)/u_box.zw;
  if(u_in>0.&&P.x>0.&&P.y>0.&&P.x<1.&&P.y<1.){
    // three discs where the wall has two, so a face can be read. Each one shows a single colour and size.
    vec2 j=floor(g*1.5),z=fract(g*1.5)-.5,m=(j+.5)/1.5,C=(m*u_cell-u_box.xy)/u_box.zw;float s=px*1.5;
    // it arrives disc by disc, and its lower edge breaks up into the wall's own discs
    float come=clamp((u_in-(C.x+C.y*.7)*.35-.15*fract(sin(dot(j,vec2(12.99,78.23)))*43758.5))/.25,0.,1.);
    float keep=smoothstep(0.,1.,(.985-C.y)/.17)*(C.y>.6?clamp((.985-C.x)/.07,0.,1.):1.),fade=sqrt(keep),there=step(.02,come*keep);
    float a=dot(z,ax),b2=dot(z,vec2(-ax.y,ax.x)),T=map(C,0.);
    // the dark board behind the discs
    float back=keep>.99&&come>.99?1.:(1.-smoothstep(-s,s,edge(a,b2,max(come,.08),.74*fade)))*there;
    col=mix(col,u_ink[0],smoothstep(.52,.55,map(P,1.))*back);
    // a knock turns the discs under it over: each is one ink darker on its back, so the face keeps its shading
    float hit=texture2D(u_k,m/u_grid).r,q3=T<.27?T/.27:T<.52?1.+(T-.27)/.25:min(3.,2.+(T-.52)/.28);
    q3=floor(q3)+clamp((fract(q3)-.5)*1.9+.5,0.,1.);if(hit>.5)q3=max(0.,q3-1.);
    vec3 ink=q3<1.?mix(u_ink[0],u_ink[1],q3):q3<2.?mix(u_ink[1],u_ink[2],q3-1.):mix(u_ink[2],u_ink[3],q3-2.);
    float R=(T<.2?mix(.32,.41,T/.2):T<.5?mix(.41,.46,(T-.2)/.3):mix(.46,.49,min(1.,(T-.5)/.4)))*fade,face2=max(come*abs(cos(hit*3.14159265)),.08);
    col=mix(col,ink,(1.-smoothstep(-s,s,edge(a,b2,face2,R)))*step(.5,map(C,1.))*there);
  }
  gl_FragColor=vec4(col,1.);
}`;

type RGB = [number, number, number];
export type WallColors = { bg: RGB; off: RGB; cream: RGB; hot: RGB; dim: RGB; ink: RGB[] };
export type WallHandle = { pause: (v: boolean) => void; recolor: (c: WallColors) => void; destroy: () => void };
type Opts = { colors: WallColors; frozen?: boolean; paused?: boolean; intro?: boolean; onReady: () => void; onFail: () => void };

export const cellFor = (w: number) => (w < 600 ? 5 : w >= 1800 ? 8 : 6.5); // matches --cell in globals.css

export function startWall(canvas: HTMLCanvasElement, o: Opts): WallHandle | null {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const compile = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, 'a'); gl.vertexAttribPointer(gl.getAttribLocation(prog, 'a'), 2, gl.FLOAT, false, 0, 0);
  const texture = (unit: number, filter: number) => {
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  };
  texture(2, gl.LINEAR); texture(1, gl.LINEAR); texture(0, gl.NEAREST); // knocks, portrait map, discs (stays the active one)
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const U = (n: string) => gl.getUniformLocation(prog, n);
  const recolor = ({ bg, off, cream, hot, dim, ink }: WallColors) => { gl.uniform3fv(U('u_bg'), bg); gl.uniform3fv(U('u_c'), [...off, ...cream, ...hot, ...dim]); gl.uniform3fv(U('u_ink'), ink.flat()); };
  gl.uniform1i(U('u_f'), 1); gl.uniform1i(U('u_k'), 2);
  const uBox = U('u_box'), uIn = U('u_in');
  recolor(o.colors);

  let W = 0, H = 0, cell = 12, dpr = 1, layer = new Surface(1, 1);
  let now = new Uint8Array(0), from = now, glide = now, tex = now;
  let turn = new Float32Array(0), here = turn, gone = turn, size = turn, heat = turn, drift = turn;
  let clears: HTMLElement[] = [], pics: HTMLElement[] = [], scanned = 0;
  const since = new Map<HTMLElement, { id: string; t: number }>();
  /** Knocks from the cursor (small) and from clicks (big): each one inverts a circle of the wall for a moment. */
  const knocks: { x: number; y: number; r: number; t: number; big: boolean }[] = [];
  let push = turn, touched: number[] = [];
  /** The portrait: 0 not asked for, 1 loading, 2 ready. `came` is when it started to appear. */
  let art = 0, came = 0, seen = false, marked = false, marks = now;
  const loadArt = (src: string) => {
    art = 1;
    const img = new Image();
    img.onload = () => {
      if (dead) return;
      gl.activeTexture(gl.TEXTURE1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, gl.LUMINANCE, gl.UNSIGNED_BYTE, img); gl.activeTexture(gl.TEXTURE0);
      art = 2; dirty = true;
    };
    img.src = src;
  };
  let t = 0, paused = !!o.paused, raf = 0, last = 0, sinceRead = 1, reads = 0, born = 0, lastY = window.scrollY, dirty = true, ready = false, dead = false, visible = true, slow = 0;

  const fit = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    cell = cellFor(window.innerWidth);
    const nw = Math.ceil(w / cell), nh = Math.ceil(h / cell);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(U('u_res'), canvas.width, canvas.height); gl.uniform2f(U('u_grid'), nw, nh); gl.uniform1f(U('u_cell'), cell * dpr);
    dirty = true;
    if (nw === W && nh === H) return;
    W = nw; H = nh;
    const n = W * H;
    layer = new Surface(W, H); now = new Uint8Array(n); from = new Uint8Array(n); gone = new Float32Array(n);
    turn = new Float32Array(n).fill(1); here = new Float32Array(n).fill(1); size = new Float32Array(n); heat = new Float32Array(n); glide = new Uint8Array(n); drift = new Float32Array(n); reads = 0; tex = new Uint8Array(n * 4);
    knocks.length = 0; touched = []; push = new Float32Array(n); marks = new Uint8Array(n);
    gl.activeTexture(gl.TEXTURE2); gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, W, H, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, marks); gl.activeTexture(gl.TEXTURE0);
    read(0); now.set(layer.d); size.set(layer.a); heat.set(layer.m); for (let i = 0; i < n; i++) here[i] = 1 - gone[i];
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  };

  /** Reads the page and decides what every disc should be showing. */
  const read = (moved: number) => {
    const stamp = performance.now();
    if (stamp - scanned > 600 || !scanned) { scanned = stamp; clears = [...document.querySelectorAll<HTMLElement>('[data-clear]')]; pics = [...document.querySelectorAll<HTMLElement>('[data-pic]')]; }
    const c = canvas.getBoundingClientRect(), n = W * H;
    layer.clear(); gone.fill(0); glide.fill(0);
    const was = seen; seen = false;
    for (const el of pics) {
      const r = el.getBoundingClientRect(), id = el.dataset.pic as PicId;
      const src = el.dataset.map;
      if (src && !art && r.width && r.top < c.bottom + 1500) loadArt(src);
      if (!r.width || r.bottom < c.top - 20 || r.top > c.bottom + 20 || !PICS[id]) { since.delete(el); continue; }
      let s = since.get(el);
      if (!s || s.id !== id) since.set(el, s = { id, t });
      const x = Math.round((r.left - c.left) / cell), y = Math.round((r.top - c.top) / cell), w = Math.floor(r.width / cell), h = Math.floor(r.height / cell);
      const T = PICS[id].start + t - s.t;
      // moving parts glide from disc to disc; discs turn over when a picture arrives and at its big moments
      if (t - s.t > 0.9 && !PICS[id].turns(T)) for (let j = Math.max(0, y); j < Math.min(H, y + h); j++) glide.fill(1, j * W + Math.max(0, x), j * W + Math.max(0, Math.min(W, x + w)));
      PICS[id].draw(layer, x, y, w, h, T, bus.heroP, el.dataset.arg);
      if (src && art === 2 && (came || el.classList.contains('in'))) {
        if (!came) came = stamp;
        seen = true;
        const arrived = Math.min(1, (stamp - came) / 1500);
        gl.uniform4f(uBox, (r.left - c.left) * dpr, (r.top - c.top) * dpr, r.width * dpr, r.height * dpr); gl.uniform1f(uIn, arrived);
        if (moved || arrived < 1 || !was) dirty = true;
      }
    }
    if (was && !seen) { gl.uniform1f(uIn, 0); dirty = true; }
    for (const el of clears) {
      if (el.dataset.clear === 'off') continue;
      const r = el.getBoundingClientRect();
      if (!r.width || r.bottom < c.top - 40 || r.top > c.bottom + 40) continue;
      const pad = 12 / cell, R = 26 / cell, soft = 14 / cell, x0 = (r.left - c.left) / cell - pad, x1 = (r.right - c.left) / cell + pad;
      // the page scrolls a little ahead of the wall, so make room in the direction of travel as well
      const y0 = (r.top - c.top - Math.max(0, moved)) / cell - pad, y1 = (r.bottom - c.top + Math.max(0, -moved)) / cell + pad;
      for (let j = Math.max(0, Math.floor(y0 - soft)); j < Math.min(H, y1 + soft); j++) for (let i = Math.max(0, Math.floor(x0 - soft)); i < Math.min(W, x1 + soft); i++) {
        const X = i + 0.5, Y = j + 0.5, dx = Math.max(x0 + R - X, X - (x1 - R), 0), dy = Math.max(y0 + R - Y, Y - (y1 - R), 0);
        const g = 1 - (Math.sqrt(dx * dx + dy * dy) - R) / soft, k = j * W + i; // discs shrink towards the words
        if (g > gone[k]) gone[k] = g > 1 ? 1 : g;
      }
    }
    if (reads++ % 3 === 0) for (let i = 0; i < n; i++) { // the slow drift: soft-edged shapes, a third as often as the pictures
      const x = (i % W) * cell / 12, y = ((i / W) | 0) * cell / 12;
      drift[i] = Math.sin(x * 0.19 + t * 0.32 + Math.sin(y * 0.16 + t * 0.21) * 2.1) + Math.sin(y * 0.27 - t * 0.27 + x * 0.06);
    }
    const front = o.intro && born ? ((stamp - born) / 1000 - 0.1) / 1.15 : 9, span = W + H * 0.7;
    for (let i = 0; i < n; i++) {
      if (!layer.d[i] && drift[i] > 1.3) { layer.d[i] = DIM; layer.a[i] = Math.min(1, (drift[i] - 1.3) * 2.4); }
      if (front < 1.4) { // the opening: one wave of flips crosses the wall and leaves the picture behind it
        const a = front - ((i % W) + ((i / W) | 0) * 0.7) / span;
        if (a < 0) layer.d[i] = OFF; else if (a < 0.17) { layer.set(i, Math.min(1, a * 30, (0.17 - a) * 9), a < 0.03 ? 1 : 0); }
      }
    }
  };

  const step = (dt: number, stamp: number) => {
    for (const i of touched) push[i] = 0;
    touched = [];
    for (let q = knocks.length - 1; q >= 0; q--) { // each one opens fast, waits, then closes
      const { x, y, r, t: t0, big } = knocks[q], age = (stamp - t0) / 1000, wait = big ? 0.75 : 0.25, shut = big ? 0.9 : 0.55;
      if (age > wait + shut) { knocks.splice(q, 1); continue; }
      const R = r * Math.min(1, 0.35 + age * 6) * (age > wait ? 1 - ((age - wait) / shut) ** 2 : 1), e = Math.ceil(R) + 2;
      for (let j = Math.max(0, Math.floor(y - e)); j < Math.min(H, y + e); j++) for (let i = Math.max(0, Math.floor(x - e)); i < Math.min(W, x + e); i++) {
        const c = j * W + i, v = 0.5 - (Math.hypot(i + 0.5 - x, j + 0.5 - y) - R) / 3;
        if (v > push[c]) { if (!push[c]) touched.push(c); push[c] = v > 1 ? 1 : v; }
      }
    }
    let busy = knocks.length > 0;
    const n = W * H, spin = dt * 5.4, move = dt * 9, grow = 1 - Math.exp(-dt * 16), fast = 1 - Math.exp(-dt * 34);
    for (let i = 0; i < n; i++) {
      const goal = 1 - gone[i], away = goal - here[i];
      if (away) { here[i] = away > move ? here[i] + move : away < -move ? here[i] - move : goal; busy = true; }
      const held = push[i] > 0.02, slide = glide[i] || held, k = slide ? fast : grow;
      let want = layer.d[i], big = want ? layer.a[i] : 0;
      let warmth = want === HOT || want === CREAM ? layer.m[i] : heat[i];
      if (held) { // a knock inverts what is under it: pictures get a hole, the empty wall gets a patch
        const lit = want === CREAM || want === HOT, was = lit ? big : 0, p = push[i];
        big = Math.max(Math.min(was, 1 - p), Math.min(p, 1 - was));
        want = big < 0.02 ? OFF : lit ? want : CREAM; if (!lit) warmth = 0;
      }
      const warm = warmth - heat[i];
      if (warm > 0.02 || warm < -0.02) { heat[i] += warm * k; busy = true; }
      const gap = big - size[i];
      if (gap > 0.012 || gap < -0.012) { size[i] += gap * k; busy = true; } else if (gap) { size[i] = big; busy = true; }
      if (turn[i] < 1) { turn[i] = Math.min(1, turn[i] + spin); busy = true; continue; }
      if (slide && want !== now[i]) { if (want !== OFF || size[i] < 0.04) from[i] = now[i] = want; busy = true; continue; }
      if (want !== now[i]) { busy = true; if (Math.random() < 0.55) { from[i] = now[i]; now[i] = want; turn[i] = 0; } }
    }
    return busy;
  };

  const draw = () => {
    for (let i = 0, k = 0; i < W * H; i++, k += 4) { tex[k] = from[i] + now[i] * 4; tex[k + 1] = Math.round(turn[i] * 15) * 16 + Math.round(heat[i] * 15); tex[k + 2] = size[i] * 255; tex[k + 3] = here[i] * 255; }
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, tex);
    if (seen && (touched.length || marked)) { // where the portrait is being knocked
      for (let i = 0; i < marks.length; i++) marks[i] = push[i] * 255;
      gl.activeTexture(gl.TEXTURE2); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, W, H, gl.LUMINANCE, gl.UNSIGNED_BYTE, marks); gl.activeTexture(gl.TEXTURE0);
      marked = touched.length > 0;
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!ready) { ready = true; o.onReady(); }
  };

  const frame = (stamp: number) => {
    raf = requestAnimationFrame(frame);
    if (!W) { fit(); if (!W) return; }
    if (!born) { born = stamp; last = stamp; }
    const gap = stamp - last, dt = Math.min(0.05, gap / 1000);
    last = stamp;
    // a device that cannot keep up gets fewer pixels, never a broken page
    if (dpr > 1 && gap > 40 && gap < 400) { if (++slow > 45) { dpr = 1; slow = 0; fit(); } } else if (slow) slow--;
    if (!paused) t += dt;
    const y = window.scrollY, moved = y - lastY;
    lastY = y; sinceRead += dt;
    if (moved || sinceRead > 0.032) { sinceRead = 0; read(moved); }
    if (step(dt, stamp) || dirty || marked) { dirty = false; draw(); }
  };

  const knock = (e: PointerEvent, px: number, big: boolean) => {
    const c = canvas.getBoundingClientRect(), r = px / cell, x = (e.clientX - c.left) / cell, y = (e.clientY - c.top) / cell, last = knocks[knocks.length - 1];
    if (x < -r || y < -r || x > W + r || y > H + r) return;
    if (!big && last && !last.big && Math.hypot(last.x - x, last.y - y) < r * 0.4) { last.t = Math.max(last.t, performance.now() - 200); return; }
    if (knocks.length > 40) knocks.shift();
    knocks.push({ x, y, r, t: performance.now(), big });
  };
  const onMove = (e: PointerEvent) => { if (e.pointerType !== 'touch' && !(e.target as Element | null)?.closest?.('[data-solid]')) knock(e, 22, false); };
  const onDown = (e: PointerEvent) => { if (!(e.target as Element | null)?.closest?.('a, button, .nav')) knock(e, Math.min(96, window.innerWidth * 0.13), true); };
  const play = () => { const run = !document.hidden && visible && !dead; if (run && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); } else if (!run && raf) { cancelAnimationFrame(raf); raf = 0; } };
  const onLost = (e: Event) => { e.preventDefault(); destroy(); o.onFail(); };
  const ro = new ResizeObserver(fit), io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; play(); });

  function destroy() {
    if (dead) return;
    dead = true; cancelAnimationFrame(raf); raf = 0; ro.disconnect(); io.disconnect();
    window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerdown', onDown);
    document.removeEventListener('visibilitychange', play); canvas.removeEventListener('webglcontextlost', onLost);
  }

  dpr = Math.min(2, window.devicePixelRatio || 1);
  fit();
  if (o.frozen) { draw(); return { pause: () => undefined, recolor, destroy }; }
  window.addEventListener('pointermove', onMove, { passive: true }); window.addEventListener('pointerdown', onDown, { passive: true });
  document.addEventListener('visibilitychange', play); canvas.addEventListener('webglcontextlost', onLost);
  ro.observe(canvas); io.observe(canvas);
  play();
  return { pause: v => { paused = v; }, recolor: c => { recolor(c); dirty = true; }, destroy };
}
