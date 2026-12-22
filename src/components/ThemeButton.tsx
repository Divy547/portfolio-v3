'use client';
// Switches between the dark and light themes. Dark is the default; the choice is remembered on this device and is
// applied before first paint by the small script in layout.tsx.
import { useEffect, useState } from 'react';

export const THEME_EVENT = 'theme:change';
export const THEME_KEY = 'theme';
export const isLight = () => document.documentElement.dataset.theme === 'light';

/** Keeps the phone browser's own bar the same colour as the page. */
const paintBar = () => document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--canvas').trim());

export function ThemeButton() {
  const [light, setLight] = useState(false);
  useEffect(() => { setLight(isLight()); paintBar(); }, []);
  const toggle = () => {
    const next = !light, root = document.documentElement;
    setLight(next);
    root.dataset.theme = next ? 'light' : 'dark';
    try { localStorage.setItem(THEME_KEY, next ? 'light' : 'dark'); } catch { /* private window: works until reload */ }
    paintBar();
    window.dispatchEvent(new Event(THEME_EVENT));
  };
  const label = light ? 'Switch to the dark theme' : 'Switch to the light theme';
  return (
    <button type="button" className="icon-btn" onClick={toggle} aria-label={label} title={label}>
      <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" focusable="false">
        {light
          ? <path d="M16.9 12.4A7.3 7.3 0 0 1 7.6 3.1a7.3 7.3 0 1 0 9.3 9.3z" />
          : <><circle cx="10" cy="10" r="3.7" /><path d="M10 1.6v2.2M10 16.2v2.2M1.6 10h2.2M16.2 10h2.2M4.1 4.1l1.5 1.5M14.4 14.4l1.5 1.5M4.1 15.9l1.5-1.5M14.4 5.6l1.5-1.5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></>}
      </svg>
    </button>
  );
}
