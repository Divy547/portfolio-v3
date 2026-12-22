'use client';
// Stops and restarts everything the wall does by itself. The choice is remembered on this device.
import { useEffect, useState } from 'react';

export const PAUSE_EVENT = 'wall:pause';
const KEY = 'wall-paused';
export const isPaused = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };

export function PauseButton() {
  const [paused, setPaused] = useState(false);
  useEffect(() => setPaused(isPaused()), []);
  const toggle = () => {
    const next = !paused;
    setPaused(next);
    try { localStorage.setItem(KEY, next ? '1' : '0'); } catch { /* private window: works until reload */ }
    window.dispatchEvent(new CustomEvent(PAUSE_EVENT, { detail: next }));
  };
  const label = paused ? 'Start the wall' : 'Pause the wall';
  return (
    <button type="button" className="icon-btn pause" onClick={toggle} aria-label={label} title={label}>
      <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" focusable="false">
        {paused ? <path d="M6 3.5v13l10.5-6.5z" /> : <path d="M5 3.5h3.6v13H5zM11.4 3.5H15v13h-3.6z" />}
      </svg>
    </button>
  );
}
