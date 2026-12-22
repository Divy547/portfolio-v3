# Divy547

My portfolio. One wall of small flip discs runs behind the whole page and acts out what each project does.

**Live:** https://divy547.vercel.app

## How it works

- **The wall** is one full-screen WebGL1 shader fed by a small texture, one pixel per disc. There is no 3D library. Each picture is a plain function that draws onto a grid (`src/components/wall/pics.ts`), and the page picks one with a `data-pic` attribute.
- **Words clear the discs around them**, so text never needs a box behind it.
- **Reduced motion, no JavaScript and no WebGL** all get still disc pictures, drawn as SVG at build time.
- **Everything is a static export.** Next.js writes plain files to `out/`; there is no server.
- **All text lives in `content/`**, and the GitHub numbers come from a saved snapshot in `data/`.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # writes out/
npm run test:e2e   # browser tests against out/ (npx playwright install chromium first)
```

## Where things are

| Path | What it holds |
|---|---|
| `src/components/wall/` | The disc engine, its pictures and letters |
| `src/components/` | Page sections |
| `content/` | Every word on the site, and the case studies |
| `scripts/` | GitHub snapshot, portrait map, web copy of the resume |
| `tests/` | Browser tests: accessibility, scroll, fallbacks, contact, resume |
