import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import Link from 'next/link';
// next/font self-hosts at build time. Calls must be static: if site.json names other faces,
// change these imports and keep only the weights in use.
import { Overpass, Overpass_Mono } from 'next/font/google';
import { type Site, getSite, getManifest, siteUrl, themeOf } from '@/lib/content';
import { MotionRuntime } from '@/components/MotionRuntime';
import { Typed } from '@/components/Typed';
import { ThemeButton } from '@/components/ThemeButton';
import { PauseButton } from '@/components/wall/PauseButton';
import './globals.css';
import '../styles/scrub.css';
import '../styles/wall.css';
import '../styles/skills.css';

// One variable file covers every weight. Overpass comes from road-sign lettering; the mono cut is for code only.
const sans = Overpass({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });
const mono = Overpass_Mono({ subsets: ['latin'], variable: '--font-mono', display: 'swap', preload: false });

const site = getSite();
const theme = themeOf(site);

export function generateMetadata(): Metadata {
  const m = getManifest();
  const og = m.hero?.ending ?? m.hero?.poster;
  const ogImage = og ? `${og.base}-${og.widths.find(w => w >= 1200) ?? og.widths[og.widths.length - 1]}.jpg` : undefined;
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: site.meta.title, template: `%s · ${site.person.name}` },
    description: site.meta.description,
    alternates: { canonical: '/' },
    openGraph: { type: 'website', title: site.meta.title, description: site.meta.description, url: '/', images: ogImage ? [{ url: ogImage }] : undefined },
    twitter: { card: ogImage ? 'summary_large_image' : 'summary', title: site.meta.title, description: site.meta.description },
  };
}

export const viewport: Viewport = { themeColor: site.tokens.canvas, colorScheme: 'dark light' };

const vars = (t: Site['tokens']) => `--canvas:${t.canvas};--panel:${t.panel};--text:${t.text};--text-2:${t.textSecondary};--line:${t.line};--accent:${t.accent};--accent-2:${t.accentAlt};--scrim-rgb:${t.scrim}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang={site.meta.locale} className={`${sans.variable} ${mono.variable}`} data-motion={site.motion?.tier ?? 'calm'} data-theme-id={theme.id} suppressHydrationWarning>
      <head>
        <style dangerouslySetInnerHTML={{ __html: `:root{color-scheme:dark;${vars(site.tokens)}}:root[data-theme=light]{color-scheme:light;${vars(site.tokensLight)}}` }} />
        {/* Applies a remembered light theme before first paint, and enables JS-only start states; without JS every element shows its final state. */}
        <script dangerouslySetInnerHTML={{ __html: "(function(r){r.classList.add('js');try{if(localStorage.getItem('theme')==='light')r.dataset.theme='light'}catch(e){}})(document.documentElement)" }} />
      </head>
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <header className="nav">
          <Link className="nav-name" href="/"><span className="nav-divy">Divy</span><span className="nav-547">547</span><span className="sr-only"> home</span></Link>
          <nav aria-label="Primary">
            <Link href="/#work">Projects</Link>
            <Link href="/#experience">Experience</Link>
            <Link href="/#contact">Contact</Link>
            <ThemeButton />
            <PauseButton />
          </nav>
        </header>
        <main id="main" tabIndex={-1}>{children}</main>
        <footer className="footer" data-clear="">
          <p>{site.footer.line}</p>
          <ul>{site.footer.links.map(l => <li key={l.href}><a href={l.href}>{l.label}</a></li>)}</ul>
        </footer>
        <MotionRuntime />
        <Typed />
      </body>
    </html>
  );
}
