#!/usr/bin/env node
// Freeze verified GitHub data into data/github.snapshot.json. Read-only public API calls; runs once
// during the build phase (never in the browser, never during `next build`), so builds stay offline
// and reproducible. Every field carries its source URL. Uses ETags so re-runs cost no rate limit.
// Usage: node scripts/snapshot-github.mjs [--user name] [--repos owner/a,owner/b]   (defaults from .portfolio/intake.json)
// Optional env GITHUB_TOKEN (read-only) raises the limit from 60 to 5000 requests/hour.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = process.cwd();
const argv = process.argv.slice(2);
const arg = k => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : undefined; };
const intakeFile = path.join(root, '.portfolio', 'intake.json');
const intake = fs.existsSync(intakeFile) ? JSON.parse(fs.readFileSync(intakeFile, 'utf8').replace(/^﻿/, '')) : {};
const user = arg('user') || intake.links?.github || null;
const repos = (arg('repos') ? arg('repos').split(',') : [...(intake.flagships || []), ...(intake.otherProjects || [])]).map(s => s.trim()).filter(Boolean);
const outFile = path.join(root, 'data', 'github.snapshot.json');
const prev = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, 'utf8')) : { repos: {} };

const API = 'https://api.github.com';
const headers = { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'portfolio-snapshot' };
if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

async function get(url, etag) {
  const res = await fetch(url, { headers: etag ? { ...headers, 'If-None-Match': etag } : headers });
  const remaining = Number(res.headers.get('x-ratelimit-remaining'));
  if (res.status === 403 && remaining === 0) {
    const reset = new Date(Number(res.headers.get('x-ratelimit-reset')) * 1000).toISOString();
    throw new Error(`GitHub rate limit reached; resets at ${reset}. Set GITHUB_TOKEN or wait.`);
  }
  if (res.status === 304) return { notModified: true };
  if (res.status === 404) return { missing: true };
  if (!res.ok) throw new Error(`GET ${url} -> HTTP ${res.status}`);
  return { data: await res.json(), etag: res.headers.get('etag') };
}

// The strata algorithm (contracts.md). QA recomputes it independently.
export function strata(languages) {
  const entries = Object.entries(languages).map(([name, bytes]) => ({ name, bytes })).sort((a, b) => b.bytes - a.bytes || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const total = entries.reduce((s, e) => s + e.bytes, 0);
  if (!total) return [];
  const small = entries.filter(e => (e.bytes / total) * 100 < 2);
  const rows = small.length > 1 ? entries.filter(e => !small.includes(e)) : entries.slice();
  if (small.length > 1) rows.push({ name: 'Other', bytes: small.reduce((s, e) => s + e.bytes, 0), members: small.map(e => e.name) });
  const raw = rows.map(r => (r.bytes / total) * 1000);
  const units = raw.map(Math.floor);
  let rem = 1000 - units.reduce((s, u) => s + u, 0);
  const order = raw.map((v, i) => ({ i, frac: v - Math.floor(v) })).sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (const o of order) { if (rem <= 0) break; units[o.i]++; rem--; }
  return rows.map((r, i) => ({ ...r, pct: units[i] / 10 }));
}

async function main() {
  if (!user && !repos.length) throw new Error('No GitHub user or repos given (intake.links.github / flagships).');
  const snap = { version: 1, fetchedAt: new Date().toISOString(), user: null, repos: {} };
  if (user) {
    const r = await get(`${API}/users/${encodeURIComponent(user)}`);
    if (r.data) snap.user = { login: r.data.login, publicRepos: r.data.public_repos, source: `${API}/users/${r.data.login}` };
  }
  for (const full of repos) {
    if (!/^[\w.-]+\/[\w.-]+$/.test(full)) throw new Error(`Bad repo name "${full}" (expected owner/name)`);
    const old = prev.repos?.[full];
    const repoUrl = `${API}/repos/${full}`;
    const langUrl = `${repoUrl}/languages`;
    const r = await get(repoUrl, old?.etag);
    if (r.missing) { snap.repos[full] = { source: repoUrl, unavailable: true, reason: 'not found or private', strata: [], languagesSource: langUrl, htmlUrl: `https://github.com/${full}`, description: null }; continue; }
    const l = await get(langUrl, old?.languagesEtag);
    const meta = r.notModified ? old : {
      source: repoUrl, htmlUrl: r.data.html_url, description: r.data.description, stars: r.data.stargazers_count, forks: r.data.forks_count,
      pushedAt: r.data.pushed_at, license: r.data.license?.spdx_id ?? null, archived: r.data.archived, fork: r.data.fork, etag: r.etag,
    };
    const languages = l.notModified ? old.languages : l.data;
    snap.repos[full] = { ...meta, languagesSource: langUrl, languages, languagesEtag: l.notModified ? old.languagesEtag : l.etag, strata: strata(languages) };
  }
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  const tmp = `${outFile}.tmp-${process.pid}`;
  fs.writeFileSync(tmp, JSON.stringify(snap, null, 2) + '\n');
  fs.renameSync(tmp, outFile);
  const summary = Object.entries(snap.repos).map(([k, v]) => `${k}: ${v.unavailable ? 'UNAVAILABLE (use selfReportedStack)' : v.strata.map(s => `${s.name} ${s.pct}%`).join(', ')}`);
  console.log(`Snapshot written ${outFile}\n${summary.join('\n')}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(e => { console.error(`ERROR: ${e.message}`); process.exit(1); });
}
