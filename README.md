<div align="center">

# Divy547

**My portfolio. One wall of small flip discs runs behind the whole page and acts out what each project does.**

### [divy547.vercel.app](https://divy547.vercel.app)

**Made with [portfolio-orchestrator](https://github.com/Divy547/portfolio-orchestrator), my skill set for coding agents, and Claude Opus 5.6.**<br>
If you like this site, please [give the skill a star ⭐](https://github.com/Divy547/portfolio-orchestrator)

![Next.js 15](https://img.shields.io/badge/Next.js_15-1A1410?logo=nextdotjs&logoColor=F5EBDD)
![React 19](https://img.shields.io/badge/React_19-1A1410?logo=react&logoColor=E8794F)
![TypeScript](https://img.shields.io/badge/TypeScript-1A1410?logo=typescript&logoColor=E8794F)
![WebGL](https://img.shields.io/badge/WebGL-1A1410?logo=webgl&logoColor=F5EBDD)
![Claude Opus 5.6](https://img.shields.io/badge/Claude_Opus_5.6-E8794F?logo=claude&logoColor=1A1410)
[![Built with portfolio-orchestrator](https://img.shields.io/badge/Built_with-portfolio--orchestrator-E8794F)](https://github.com/Divy547/portfolio-orchestrator)

<a href="https://divy547.vercel.app"><img src="docs/opening.gif" width="800" alt="Scrolling the opening: the name DIVY breaks into pieces, then a repair line crosses it and brings it back as DIVY 547"></a>

</div>

## Features

**The wall**
- **An opening that breaks and recovers.** As you scroll, my name falls apart and is repaired, which is what my backends are built to do.
- **Projects that perform.** Point at a project and the discs act it out. EventForge sends an event, fails, waits and tries again.
- **It answers you.** Discs turn over under the cursor and set themselves right again.
- **Text without boxes.** The discs clear away around the words.

**The page**
- **Five case studies** with architecture diagrams, and real code where the repo is public.
- **A skills dial.** Each project pulls out its own shape across 12 skills, read from its code.
- **A portrait made of discs,** drawn by the same wall in the same colours.
- **Contact buttons that work without a mail app:** LinkedIn, copy email, Gmail and GitHub.
- **A resume button** the wall draws, with an arrow that turns into a tick.

**For everyone**
- **Dark and light themes,** and the site remembers your choice.
- **A pause button** that stops all wall movement.
- **Still pictures** for reduced motion, no JavaScript or no WebGL, drawn when the site is built.
- **Phones get the live wall too.**

| | |
|---|---|
| ![The project list, with the wall showing an event that failed to deliver](docs/work.webp) | ![The skills dial, showing the shape of one project across 12 skills](docs/skills.webp) |
| ![The contact section, where large discs are the buttons](docs/contact.webp) | ![The opening in the light theme](docs/light.webp) |

## Built with portfolio-orchestrator

I made this site with **[portfolio-orchestrator](https://github.com/Divy547/portfolio-orchestrator)**, my own open-source skill set, running on Claude Opus 5.6 in Claude Code. It takes a portfolio from the first questions to a tested site, and stops for approval on the design and on the finished result.

For this site it ran the questions, the case studies, the GitHub data, the build and the tests. The flip-disc wall is a new theme made for this portfolio. To build your own portfolio, start with the skill:

```
/plugin marketplace add Divy547/portfolio-orchestrator
/plugin install portfolio-orchestrator@portfolio-orchestrator
```

## How the wall works

The wall is one full-screen WebGL shader fed by a small texture, with one pixel per disc. There is no 3D library.

1. Each picture is a plain function that draws onto a grid of discs.
2. An element on the page asks for a picture with a `data-pic` attribute, and clears space for words with `data-clear`.
3. The engine reads those elements, works out what every disc should show, and turns only the ones that need to change.

Everything is a static export, so there is no server to run. All the text lives in `content/`, and the GitHub numbers come from a saved snapshot in `data/`.

## Lighthouse

Measured on the live site, 22 December 2026.

| | Performance | Accessibility | Best practices | SEO |
|---|---|---|---|---|
| Phone | 98 | 100 | 100 | 100 |
| Desktop | 100 | 100 | 100 | 100 |

## Run it

You need Node 20 or newer.

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # writes the site to out/
```

To run the browser tests against `out/`:

```bash
npx playwright install chromium
npm run test:e2e
```

## Where things are

| Path | What it holds |
|---|---|
| `src/components/wall/` | The disc engine, its pictures and its letters |
| `src/components/` | The sections of the page |
| `content/` | The site's text and the case studies |
| `scripts/` | The GitHub snapshot, the portrait map and the web copy of the resume |
| `tests/` | Browser tests for accessibility, scrolling, fallbacks, contact and the resume |
