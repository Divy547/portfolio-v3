// qa-template-version: 5 (procedural hero support, motion tier, role proof, contact actions, stack map)
// The real-browser self-test (qa-readiness). Each test maps to a checklist item in
// qa-readiness/references/checklist.md. Runs against the static export served from out/.
// Hero modes: procedural (WebGL scene, the default), video (external clip), still, css.
import { test, expect, type Page, type TestInfo } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const root = process.cwd();
const read = <T,>(rel: string, fallback: T): T => {
  const f = path.join(root, rel);
  return fs.existsSync(f) ? (JSON.parse(fs.readFileSync(f, 'utf8').replace(/^﻿/, '')) as T) : fallback;
};
type Proj = { slug: string; flagship: boolean; caseStudy: unknown };
const manifest = read<{ heroMode: string }>('.portfolio/asset-manifest.json', { heroMode: 'css' });
const budgets = read<{ contrast: { bandWorstPixelMin: number }; flick: { readableStepsAt120: number } }>(
  '.portfolio/qa/budgets.json', { contrast: { bandWorstPixelMin: 3.5 }, flick: { readableStepsAt120: 5 } });
const caseSlugs = read<{ projects: Proj[] }>('content/projects.json', { projects: [] }).projects.filter(p => p.flagship && p.caseStudy).map(p => p.slug);
const site = read<{ theme?: { id: string; traces?: boolean }; motion?: { tier: string }; proof?: { kind: string } | null }>('content/site.json', {});
const TIER = site.motion?.tier ?? 'calm';
const TRACES = site.theme?.traces ?? (site.theme?.id ?? 'descent') === 'descent';
const HAS_PROOF = site.proof?.kind === 'event-pipeline';
const PAGES = ['/', ...caseSlugs.map(s => `/work/${s}/`)];
const VIDEO = manifest.heroMode === 'video';
const PROC = manifest.heroMode === 'procedural';
const SCRUB = VIDEO || PROC;
const desktop = (ti: TestInfo) => ti.project.name === 'desktop';

declare global { interface Window { __HERO_QA__?: boolean } }

// Software GL in CI is slow by design: the scene's performance guard must not trip and force the static hero.
test.beforeEach(async ({ page }) => { await page.addInitScript(() => { window.__HERO_QA__ = true; }); });

function watchErrors(page: Page) {
  const errs: string[] = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('pageerror', e => errs.push(String(e)));
  return errs;
}
async function scrollHero(page: Page, f: number) {
  await page.evaluate(frac => {
    const s = document.querySelector<HTMLElement>('.hero-scrub');
    if (!s) return;
    const stage = s.querySelector<HTMLElement>('.stage');
    const top = s.getBoundingClientRect().top + window.scrollY;
    window.scrollTo(0, top + frac * (s.offsetHeight - (stage?.offsetHeight ?? window.innerHeight)));
  }, f);
}
async function canPlayH264(page: Page) {
  return page.evaluate(() => document.createElement('video').canPlayType('video/mp4; codecs="avc1.640028"') !== '');
}
const bandOpacities = (page: Page) => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.band')].map(b => Number(getComputedStyle(b).opacity)));
/** Poll until band `idx` is fully visible (the caption loop follows scroll through a lerp; software GL slows it). */
async function bandVisible(page: Page, idx: number, min = 0.95) {
  await expect.poll(async () => (await bandOpacities(page))[idx] ?? 0, { timeout: 20_000, intervals: [250, 500, 1000] }).toBeGreaterThanOrEqual(min);
}
// On the hero stage (scope hero) or on a fixed backdrop behind the whole page (scope page).
const sceneReady = (page: Page) => expect(page.locator('.scene-ready').first()).toBeAttached({ timeout: 90_000 });
/** Wait until the hero is showing its real picture (video decoded, or WebGL scene drawn). */
async function heroReady(page: Page) {
  if (VIDEO) await expect(page.locator('.stage')).toHaveClass(/video-ready/, { timeout: 60_000 });
  else await sceneReady(page);
}

// 1, 7, 10: every page, several sizes, no console errors, no sideways scroll
test('pages render cleanly at every size', async ({ page }, ti) => {
  const errs = watchErrors(page);
  const sizes = desktop(ti) ? [{ width: 1280, height: 800 }, { width: 1440, height: 900 }] : [{ width: 375, height: 812 }, { width: 375, height: 667 }];
  for (const size of sizes) {
    await page.setViewportSize(size);
    for (const url of PAGES) {
      await page.goto(url, { waitUntil: 'load' });
      await page.waitForTimeout(PROC && url === '/' ? 2500 : 500);
      await page.evaluate(() => window.scrollTo(99999, window.scrollY));
      expect(await page.evaluate(() => window.scrollX), `${url} at ${size.width}px scrolls sideways`).toBe(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${url} overflows at ${size.width}px`).toBeLessThanOrEqual(0);
    }
  }
  expect(errs, 'console errors').toEqual([]);
});

// Accessibility: zero axe violations on every page
test('accessibility (axe, WCAG 2.1 AA)', async ({ page }) => {
  for (const url of PAGES) {
    await page.goto(url, { waitUntil: 'load' });
    await page.emulateMedia({ reducedMotion: 'reduce' }); // final states, so contrast is judged on finished text
    const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(res.violations.map(v => `${url}: ${v.id} (${v.impact}) x${v.nodes.length}`)).toEqual([]);
  }
});

// Keyboard: skip link first, focus visible
test('keyboard entry and focus', async ({ page }, ti) => {
  test.skip(!desktop(ti));
  await page.goto('/');
  await page.keyboard.press('Tab');
  const skip = page.locator('a.skip');
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
});

// Hero, static modes: composed hero visible on every device
test('static or css hero is complete', async ({ page }) => {
  test.skip(SCRUB);
  await page.goto('/');
  await expect(page.locator('.hero-static h1')).toBeVisible();
  await expect(page.locator('.hero-static .btn')).toBeVisible();
});

// ---------- procedural (WebGL) hero ----------
test('procedural: the scene draws, fills the stage and follows scroll', async ({ page }, ti) => {
  test.skip(!PROC || !desktop(ti));
  await page.goto('/');
  await expect(page.locator('.hero-static')).toBeHidden();
  await sceneReady(page);
  const box = await page.locator('.scene-slot canvas').boundingBox();
  expect(box && box.width > 1200 && box.height > 800, 'canvas fills the stage').toBe(true);
  const sig: string[] = [];
  const lum: number[] = [];
  for (const f of [0.02, 0.5, 0.97]) {
    await scrollHero(page, f);
    await page.waitForTimeout(1500);
    const png = await page.locator('.scene-slot').screenshot();
    sig.push(crypto.createHash('sha1').update(png).digest('hex'));
    lum.push(await page.evaluate(async b64 => {
      const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
      const d = new OffscreenCanvas(img.width, img.height).getContext('2d')!;
      d.drawImage(img, 0, 0);
      const px = d.getImageData(0, 0, img.width, img.height).data;
      let s = 0; for (let i = 0; i < px.length; i += 4 * 97) s += px[i] + px[i + 1] + px[i + 2];
      return s / (px.length / (4 * 97)) / 3 / 255;
    }, png.toString('base64')));
  }
  expect(new Set(sig).size, 'the picture changes as you scroll').toBe(3);
  for (const l of lum) { expect(l, 'frame is not black').toBeGreaterThan(0.02); expect(l, 'frame is not blown out').toBeLessThan(0.85); }
});

test('procedural: no WebGL falls back to the composed static hero', async ({ page }, ti) => {
  test.skip(!PROC || !desktop(ti));
  await page.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      if (/webgl/i.test(type)) return null;
      return (orig as (...a: unknown[]) => unknown).call(this, type, ...rest) as RenderingContext | null;
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  const errs = watchErrors(page);
  await page.goto('/');
  await expect(page.locator('.hero')).toHaveAttribute('data-force-static', 'true');
  await expect(page.locator('.hero-static h1')).toBeVisible();
  await expect(page.locator('.hero-scrub')).toBeHidden();
  await expect(page.locator('.hero-static .btn')).toBeVisible();
  expect(errs.filter(e => !/WebGL|webgl/i.test(e)), 'console errors').toEqual([]);
});

test('procedural: a phone runs the live scene at the low tier', async ({ page }, ti) => {
  test.skip(!PROC || desktop(ti));
  const errs = watchErrors(page);
  const videoReqs: string[] = [];
  page.on('request', r => { if (/\.mp4(\?|$)/.test(r.url())) videoReqs.push(r.url()); });
  await page.goto('/');
  await sceneReady(page);
  await expect(page.locator('.hero-static')).toBeHidden();
  const [a0, b0] = await page.evaluate(() => { const b = document.querySelector<HTMLElement>('.band')!; return [Number(b.dataset.a), Number(b.dataset.b)]; });
  await scrollHero(page, (a0 + b0) / 2);
  await bandVisible(page, 0, 0.5);
  expect(videoReqs, 'a procedural hero downloads no video').toEqual([]);
  expect(errs, 'console errors').toEqual([]);
});

// ---------- video hero (external clip) ----------
test('video: desktop scrub streams once and follows scroll', async ({ page }, ti) => {
  test.skip(!desktop(ti) || !VIDEO);
  const vids: string[] = [];
  page.on('request', r => { if (/\/media\/hero\/hero-\d+\.mp4/.test(r.url())) vids.push(r.url()); });
  await page.goto('/');
  test.skip(!(await canPlayH264(page)), 'This browser lacks H.264; set PW_CHANNEL=chrome and verify in real Chrome.');
  await expect(page.locator('.hero-scrub')).toBeVisible();
  await expect(page.locator('.hero-static')).toBeHidden();
  await heroReady(page);
  expect(vids.length, 'scrub video requested exactly once').toBe(1);
  const times: number[] = [];
  for (const f of [0, 0.5, 1]) {
    await scrollHero(page, f);
    await page.waitForTimeout(1200);
    times.push(await page.evaluate(() => document.querySelector<HTMLVideoElement>('video.video')!.currentTime));
  }
  expect(times[1]).toBeGreaterThan(times[0]);
  expect(times[2]).toBeGreaterThan(times[1]);
});

// 4: the flick test (any scrubbed hero)
test('flick test: every beat readable and none skippable', async ({ page }, ti) => {
  test.skip(!desktop(ti) || !SCRUB);
  for (const step of [120, 240, 360]) {
    await page.goto('/');
    await page.waitForTimeout(1200); // band one's load ramp
    await page.mouse.move(720, 450);
    const end = await page.evaluate(() => { const s = document.querySelector<HTMLElement>('.hero-scrub')!; return s.getBoundingClientRect().top + window.scrollY + s.offsetHeight - (s.querySelector<HTMLElement>('.stage')?.offsetHeight ?? window.innerHeight); });
    const seq: number[][] = [await bandOpacities(page)];
    for (let i = 0; i < 600 && (await page.evaluate(() => window.scrollY)) < end; i++) {
      await page.mouse.wheel(0, step);
      await page.waitForTimeout(400);
      seq.push(await bandOpacities(page));
    }
    const n = seq[0].length;
    for (let b = 0; b < n; b++) {
      let run = 0, best = 0;
      for (const row of seq) { run = row[b] >= 0.95 ? run + 1 : 0; best = Math.max(best, run); }
      expect(best, `band ${b + 1} never fully visible at ${step}px steps (skippable)`).toBeGreaterThan(0);
      // The last band (the settle) never fades out and stays on screen as the page scrolls on, so it only needs to be
      // readable for a few flicks; every other band must survive the full flick count.
      const need = b === n - 1 ? 3 : budgets.flick.readableStepsAt120;
      if (step === 120) expect(best, `band ${b + 1} readable for too few 120px flicks`).toBeGreaterThanOrEqual(need);
    }
  }
});

// 5: worst-frame legibility audit on the real composited page (glyphs hidden, scrims kept)
test('legibility: worst pixel under every band', async ({ page }, ti) => {
  test.skip(!desktop(ti) || !SCRUB);
  await page.goto('/');
  if (VIDEO) test.skip(!(await canPlayH264(page)), 'This browser lacks H.264; the audit needs real frames.');
  await heroReady(page);
  const ranges = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.band')].map(b => [Number(b.dataset.a), Number(b.dataset.b)]));
  const total = VIDEO ? await page.evaluate(() => document.querySelector<HTMLVideoElement>('video.video')!.duration) : 1;
  const failures: string[] = [];
  for (let i = 0; i < ranges.length; i++) {
    const [a, b] = ranges[i];
    for (const f of [0.2, 0.5, 0.85]) {
      const p = a + (b - a) * f;
      await scrollHero(page, p);
      await page.waitForTimeout(VIDEO ? 1200 : 1500);
      await bandVisible(page, i, 0.9);
      if (VIDEO) await page.waitForFunction(() => !document.querySelector<HTMLVideoElement>('video.video')!.seeking);
      const box = await page.evaluate(idx => {
        const band = document.querySelectorAll<HTMLElement>('.band')[idx];
        const lines = [...band.querySelectorAll<HTMLElement>('.band-line, .band-sub, .settle-sub')];
        const rects = lines.map(l => l.getBoundingClientRect()).filter(r => r.width > 0);
        if (!rects.length) return null;
        const x = Math.min(...rects.map(r => r.left)), y = Math.min(...rects.map(r => r.top));
        const w = Math.max(...rects.map(r => r.right)) - x, h = Math.max(...rects.map(r => r.bottom)) - y;
        const c = getComputedStyle(lines[0]).color.match(/\d+(\.\d+)?/g)!.slice(0, 3).map(Number);
        return { x: Math.max(0, x), y: Math.max(0, y), width: Math.min(w, window.innerWidth - x), height: Math.min(h, window.innerHeight - y), color: c };
      }, i);
      if (!box) continue;
      await page.addStyleTag({ content: '.qa-hide-glyphs .band .split, .qa-hide-glyphs .band-sub, .qa-hide-glyphs .settle-sub { visibility: hidden !important }' });
      await page.evaluate(() => document.documentElement.classList.add('qa-hide-glyphs'));
      // Full-viewport screenshot, cropped inside the page: page.screenshot's clip is in document coordinates once the page is scrolled.
      const png = await page.screenshot();
      await page.evaluate(() => document.documentElement.classList.remove('qa-hide-glyphs'));
      const ratio = await page.evaluate(async ({ b64, color, rect }) => {
        const img = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
        const ctx = new OffscreenCanvas(img.width, img.height).getContext('2d')!;
        ctx.drawImage(img, 0, 0);
        const sc = img.width / window.innerWidth;
        const d = ctx.getImageData(Math.round(rect.x * sc), Math.round(rect.y * sc), Math.max(1, Math.round(rect.width * sc)), Math.max(1, Math.round(rect.height * sc))).data;
        const ch = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
        const lum = (r: number, g: number, bl: number) => 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(bl);
        // Worst case, ignoring the brightest 0.3 percent of pixels: single specks (a particle, a trace end) do not make
        // a line unreadable, a bright region does. Everything else under the text must clear the floor.
        const ls: number[] = [];
        for (let k = 0; k < d.length; k += 4) ls.push(lum(d[k], d[k + 1], d[k + 2]));
        ls.sort((a, b) => a - b);
        const worst = ls[Math.min(ls.length - 1, Math.floor(ls.length * 0.997))];
        const t = lum(color[0], color[1], color[2]);
        return (Math.max(t, worst) + 0.05) / (Math.min(t, worst) + 0.05);
      }, { b64: png.toString('base64'), color: box.color, rect: { x: box.x, y: box.y, width: box.width, height: box.height } });
      if (ratio < budgets.contrast.bandWorstPixelMin) failures.push(`band ${i + 1} at ${VIDEO ? (p * total).toFixed(2) + 's' : 'progress ' + p.toFixed(2)}: ${ratio.toFixed(2)}:1`);
    }
  }
  expect(failures, "raise that band's --sa scrim alpha (or move its text to calmer space), then re-run").toEqual([]);
});

// 8 (part): video hero on a gated device: static hero, never fetches the scrub video or poster
test('video: gated device gets the static hero and no scrub downloads', async ({ page }, ti) => {
  test.skip(desktop(ti) || !VIDEO);
  const hero: string[] = [];
  page.on('request', r => { if (/\/media\/hero\/(hero-\d+\.mp4|poster-)/.test(r.url())) hero.push(r.url()); });
  await page.goto('/');
  await page.waitForTimeout(2000);
  await expect(page.locator('.hero-static')).toBeVisible();
  await expect(page.locator('.hero-scrub')).toBeHidden();
  expect(hero).toEqual([]);
});

// 8: reduced motion flipped live, both directions (any scrubbed hero)
test('reduced motion: live flip in and out', async ({ page }, ti) => {
  test.skip(!desktop(ti));
  await page.goto('/');
  await page.waitForTimeout(PROC ? 2500 : 800);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForTimeout(400);
  if (SCRUB) {
    await expect(page.locator('.hero-static')).toBeVisible();
    await expect(page.locator('.hero-scrub')).toBeHidden();
  }
  const unfinished = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('[data-reveal]')].filter(e => getComputedStyle(e).opacity !== '1').length);
  expect(unfinished, 'elements not in their final state under reduced motion').toBe(0);
  if (PROC) expect(await page.locator('.scene-slot canvas').count(), 'the WebGL scene is torn down under reduced motion').toBe(0);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  if (SCRUB) {
    await expect(page.locator('.hero-scrub')).toBeVisible();
    // Scroll to the middle of the second band, not a fixed 0.5: the haze beat sits at 0.5 and shows no caption by design.
    const mid = await page.evaluate(() => { const b = document.querySelectorAll<HTMLElement>('.band')[1] ?? document.querySelector<HTMLElement>('.band')!; return (Number(b.dataset.a) + Number(b.dataset.b)) / 2; });
    await scrollHero(page, mid);
    await page.waitForTimeout(PROC ? 2500 : 900);
    expect((await bandOpacities(page)).some(o => o > 0.5), 'scrub not re-armed after flipping back').toBe(true);
    if (PROC) await sceneReady(page);
  }
});

// 9: video hero complete without the video
test('video: blocked video, the page still works', async ({ page }, ti) => {
  test.skip(!desktop(ti) || !VIDEO);
  await page.route(/\/media\/hero\/hero-\d+\.mp4/, r => r.abort());
  await page.goto('/');
  await expect(page.locator('.stage')).toHaveClass(/video-failed/, { timeout: 30_000 });
  await scrollHero(page, 1);
  await page.waitForTimeout(1000);
  await expect(page.locator('.band-settle .btn')).toBeVisible();
});

// The one interaction: press and hold extracts the core; early release eases back
test('extract the core: hold, release early, complete', async ({ page }, ti) => {
  test.skip(!desktop(ti));
  await page.goto('/');
  if (PROC) { await page.mouse.move(20, 20); await sceneReady(page); } // let the scene mount first: software GL would otherwise stall the hold
  const cyl = page.locator('.core-sample.flagship .core-cyl').first();
  test.skip((await cyl.count()) === 0, 'no flagship');
  await cyl.scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  const b = (await cyl.boundingBox())!;
  const pVal = () => cyl.evaluate(el => Number(el.querySelector<HTMLElement>('.core-body')!.style.getPropertyValue('--p') || 0));
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down(); await page.waitForTimeout(350); await page.mouse.up();
  const p1 = await pVal();
  expect(p1).toBeGreaterThan(0.1);
  await page.waitForTimeout(900);
  expect(await pVal()).toBeLessThan(p1);
  const article = page.locator('.core-sample.flagship').first();
  await expect(article).not.toHaveClass(/extracted/);
  await page.mouse.down(); await page.waitForTimeout(1600); await page.mouse.up();
  await expect(article).toHaveClass(/extracted/);
  await expect(article.locator('.core-links a').first()).toBeVisible();
});

// Case studies: every layer present; code pinned to a commit
test('case studies are complete and verifiable', async ({ page }) => {
  for (const slug of caseSlugs) {
    await page.goto(`/work/${slug}/`);
    for (const id of ['l-interface', 'l-logic', 'l-memory', 'l-metal', 'l-core']) await expect(page.locator(`#${id}`)).toBeVisible();
    const hrefs = await page.locator('.code figcaption a').evaluateAll(as => as.map(a => (a as HTMLAnchorElement).href));
    for (const h of hrefs) expect(h).toMatch(/\/blob\/[0-9a-f]{40}\/.+#L\d+-L\d+$/);
  }
});

// ---------- motion tier (matched to the hero) ----------
test('motion tier: the page carries the chosen tier and its vocabulary', async ({ page }, ti) => {
  test.skip(!desktop(ti) || TIER === 'calm', 'calm ships no extra motion');
  await page.goto('/');
  expect(await page.evaluate(() => document.documentElement.dataset.motion)).toBe(TIER);
  await expect(page.locator('.trace-margins')).toHaveCount(TRACES ? 1 : 0); // margin traces belong to the descent unless the theme asks for them
  // each section gets its slab rim once it is seen
  await page.locator('#work').scrollIntoViewIfNeeded();
  await expect(page.locator('#work')).toHaveClass(/in-view/, { timeout: 10_000 });
  const scroll = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--scroll-p'));
  expect(Number(scroll), '--scroll-p follows the page').toBeGreaterThan(0);
});

test('motion tier: reduced motion stops every decorative loop and shows the finished page', async ({ page }, ti) => {
  test.skip(!desktop(ti) || TIER === 'calm');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.waitForTimeout(500);
  const names = await page.evaluate(() => {
    const q = (sel: string) => { const el = document.querySelector(sel); return el ? getComputedStyle(el).animationName : 'none'; };
    return { pulse: q('.trace-margins .pulse'), cta: q('.contact .cta'), core: q('.core-body'), rim: q('#work') };
  });
  expect(names.pulse).toBe('none');
  expect(names.cta).toBe('none');
  const hidden = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.section h2')].filter(h => Number(getComputedStyle(h).opacity) < 1).length);
  expect(hidden, 'headings must be in their final state under reduced motion').toBe(0);
});

// ---------- role proof (event pipeline) ----------
test('role proof: stages render without JavaScript', async ({ browser, baseURL }, ti) => {
  test.skip(!HAS_PROOF || !desktop(ti));
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const p = await ctx.newPage();
  await p.goto(baseURL + '/');
  expect(await p.locator('#proof .pipe-stage').count(), 'the six stages are in the server HTML').toBe(6);
  await expect(p.locator('#proof .pipe-disclaimer')).toContainText(/simulation/i);
  await ctx.close();
});

test('role proof: send, duplicate, break the receiver, dead-letter, replay', async ({ page }, ti) => {
  test.skip(!HAS_PROOF || !desktop(ti));
  test.setTimeout(120_000);
  await page.goto('/');
  const count = (k: string) => page.locator(`#proof [data-count="${k}"]`);
  const btn = (i: number) => page.locator('#proof .pipe-controls button').nth(i); // send, duplicate, receiver, replay, reset
  await page.locator('#proof').scrollIntoViewIfNeeded();
  await expect(btn(3)).toBeDisabled(); // nothing to replay yet

  // a healthy receiver: one event is delivered
  await btn(0).click();
  await expect(count('COMPLETED')).toHaveText('1', { timeout: 20_000 });
  expect(await count('events').innerText()).toBe('1');

  // the same idempotency key again: still one event, still one outbox row
  await btn(1).click();
  await page.waitForTimeout(600);
  expect(await count('events').innerText()).toBe('1');
  expect(await count('outbox').innerText()).toBe('1');

  // break the receiver: retries, then the dead-letter queue
  await btn(2).click();
  await btn(0).click();
  await expect(count('DEAD_LETTER')).toHaveText('1', { timeout: 60_000 });
  await expect(btn(3)).toBeEnabled();

  // bring it back and replay
  await btn(2).click();
  await btn(3).click();
  await expect(count('COMPLETED')).toHaveText('2', { timeout: 30_000 });
  await expect(count('DEAD_LETTER')).toHaveText('0');
  // the log is a live region
  expect(await page.locator('#proof [role="log"]').getAttribute('aria-live')).toBe('polite');

  // reset clears everything
  await page.locator('#proof .link-btn').click();
  expect(await count('events').innerText()).toBe('0');
});

test('role proof: no invented claims (rules are sourced, it says it is a simulation)', async () => {
  test.skip(!HAS_PROOF);
  const s = read<{ proof: { rules: { source: string }; disclaimer: string } }>('content/site.json', { proof: { rules: { source: '' }, disclaimer: '' } });
  expect(['repo', 'you-said']).toContain(s.proof.rules.source);
  expect(s.proof.disclaimer).toMatch(/simulat/i);
});

// ---------- contact: works without a mail client; résumé; skills ----------
test('contact: a link that opens everywhere, the address in plain text, a copy button that confirms', async ({ page, context }, ti) => {
  test.skip(!desktop(ti));
  await context.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => undefined);
  await page.goto('/');
  const c = page.locator('#contact');
  await c.scrollIntoViewIfNeeded();
  const cta = c.locator('a.disc-main');
  await expect(cta).toBeVisible();
  expect(await cta.getAttribute('href')).toMatch(/^https:\/\//); // not only a mailto
  const addr = c.locator('.contact-address');
  if (await addr.count()) {
    const email = (await addr.innerText()).trim();
    expect(email).toMatch(/.+@.+\..+/);
    const copy = c.locator('.contact-discs button');
    if (await copy.count()) {
      const label = (await copy.first().innerText()).trim();
      await copy.first().click();
      await expect(copy.first()).not.toHaveText(label); // it confirms ("Copied")
    }
  }
});

test('resume link: the published PDF downloads and is a real PDF', async ({ page, request }, ti) => {
  test.skip(!desktop(ti));
  const href = '/Divy547_Resume.pdf';
  await page.goto('/');
  await expect(page.locator(`#contact a[href="${href}"]`)).toBeVisible();
  const res = await request.get(href);
  expect(res.status()).toBe(200);
  expect(res.headers()['content-type']).toMatch(/pdf/);
  expect((await res.body()).subarray(0, 4).toString()).toBe('%PDF');
});

test('skills: every project and skill is a button, and choosing a project marks its skills', async ({ page }, ti) => {
  test.skip(!desktop(ti));
  await page.goto('/');
  const projects = page.locator('#skills .shapes-side button'), skills = page.locator('#skills .dial li button');
  await expect(projects).toHaveCount(caseSlugs.length);
  expect(await skills.count()).toBeGreaterThan(3);
  await projects.first().scrollIntoViewIfNeeded();
  const seen = new Set<string>();
  for (let i = 0; i < caseSlugs.length; i++) {
    await projects.nth(i).click();
    await expect(projects.nth(i)).toHaveAttribute('aria-pressed', 'true');
    const on = await page.locator('#skills .dial li button[data-on]').allInnerTexts();
    expect(on.length).toBeGreaterThan(0);
    seen.add(on.join());
  }
  expect(seen.size).toBeGreaterThan(1); // the marks change with the project
});

test('stack map: a node per group, the panel follows the node, tags link to real case studies', async ({ page }, ti) => {
  const sk = read<{ sections?: { skills?: { style?: string; groups: { name: string; items: (string | { name: string; in?: string[] })[] }[] } } }>('content/site.json', {}).sections?.skills;
  test.skip(!desktop(ti) || sk?.style !== 'map');
  await page.goto('/');
  const nodes = page.locator('#skills .node');
  await nodes.first().scrollIntoViewIfNeeded();
  expect(await nodes.count()).toBe(sk!.groups.length);
  for (const g of sk!.groups.slice(0, 3)) {
    await page.locator('#skills .node', { hasText: g.name }).click();
    await expect(page.locator('#stack-panel h3')).toHaveText(g.name);
    const names = g.items.map(i => (typeof i === 'string' ? i : i.name));
    for (const n of names.slice(0, 2)) await expect(page.locator('#stack-panel .item-name', { hasText: n }).first()).toBeVisible();
  }
  await expect(page.locator('#skills .node[aria-pressed="true"]')).toHaveCount(1);
  const tags = await page.locator('#stack-panel .item-tag').evaluateAll(as => as.map(a => (a as HTMLAnchorElement).getAttribute('href')));
  for (const h of tags) expect(h).toMatch(/^\/work\/[a-z0-9-]+\/$/);
});

test('stack map: the full list is in the HTML for visitors without JavaScript', async ({ browser, baseURL }, ti) => {
  const sk = read<{ sections?: { skills?: { style?: string; groups: unknown[] } } }>('content/site.json', {}).sections?.skills;
  test.skip(!desktop(ti) || sk?.style !== 'map');
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const p = await ctx.newPage();
  await p.goto(baseURL + '/');
  expect(await p.locator('#skills .map-fallback h3').count()).toBe(sk!.groups.length);
  await ctx.close();
});

