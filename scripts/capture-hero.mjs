#!/usr/bin/env node
// Renders the procedural hero at fixed scroll positions and saves PNGs for the static hero (poster, ending)
// and the Open Graph image. Zero credits, deterministic (frozen clock), runs headless with WebGL.
//   node scripts/capture-hero.mjs [--out .portfolio/raw/hero-capture] [--points 0,1] [--size 1920x1080]
// How: installs src/capture/page.tsx as a temporary route, runs `next build`, serves out/, screenshots
// /hero-capture/?p=<progress>, then removes the route and the build output so nothing capture-related ships.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { spawnSync } from 'node:child_process';

const root = process.cwd();
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : d; };
const outDir = path.resolve(root, arg('out', '.portfolio/raw/hero-capture'));
const points = arg('points', '0,1').split(',').map(Number);
const [W, H] = arg('size', '1920x1080').split('x').map(Number);
const win = process.platform === 'win32';
const routeDir = path.join(root, 'src', 'app', 'hero-capture');
const cleanup = () => { fs.rmSync(routeDir, { recursive: true, force: true }); fs.rmSync(path.join(root, 'out'), { recursive: true, force: true }); fs.rmSync(path.join(root, '.next'), { recursive: true, force: true }); };

if (!fs.existsSync(path.join(root, 'src', 'capture', 'page.tsx'))) { console.error('src/capture/page.tsx missing: copy the build templates first.'); process.exit(2); }
if (!fs.existsSync(path.join(root, 'content', 'site.json'))) { console.error('content/site.json missing: run the creative step first.'); process.exit(2); }

let server, browser;
try {
  fs.mkdirSync(routeDir, { recursive: true });
  fs.copyFileSync(path.join(root, 'src', 'capture', 'page.tsx'), path.join(routeDir, 'page.tsx'));
  console.log('Building the capture route (one-time, about a minute)...');
  const b = spawnSync(win ? 'npx.cmd' : 'npx', ['next', 'build'], { cwd: root, stdio: 'inherit', shell: win, env: { ...process.env, NEXT_TELEMETRY_DISABLED: '1' } });
  if (b.status !== 0) throw new Error('next build failed (see output above)');

  // Tiny static server for out/ (no extra dependencies).
  const outRoot = path.join(root, 'out');
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.txt': 'text/plain' };
  server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    let file = path.join(outRoot, p);
    if (!file.startsWith(outRoot) || !fs.existsSync(file)) { res.writeHead(404); res.end('not found'); return; }
    if (fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;

  const { chromium } = await import('@playwright/test');
  const channel = [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].some(d => d && fs.existsSync(path.join(d, 'Google', 'Chrome', 'Application', 'chrome.exe'))) ? 'chrome' : undefined;
  browser = await chromium.launch({ channel, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  fs.mkdirSync(outDir, { recursive: true });
  const names = { 0: 'poster', 1: 'ending' };
  for (const p of points) {
    await page.goto(`${base}/hero-capture/?p=${p}`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__HERO_READY__ === true, null, { timeout: Number(arg('timeout-sec', 180)) * 1000 });
    const file = path.join(outDir, `${names[p] ?? `p${String(Math.round(p * 100)).padStart(3, '0')}`}-${W}.png`);
    await page.screenshot({ path: file });
    console.log(`captured p=${p} -> ${path.relative(root, file)}`);
  }
} catch (e) {
  console.error(`capture failed: ${e.message}`);
  process.exitCode = 1;
} finally {
  if (browser) await browser.close().catch(() => {});
  if (server) server.close();
  cleanup();
}
