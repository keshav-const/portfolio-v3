'use client';

/*
 * The sky over the desk follows the visitor's own clock: midday from 06:30 to 17:00, dusk the rest of the time.
 * Choosing Day or Dusk by hand (the menu bar, Settings, the Terminal, the reading pages) stops the clock until
 * "Follow the clock" is picked again. Kept in this browser.
 */
import { flushSync } from 'react-dom';

export type SkyMode = 'clock' | 'manual';
const KEY = 'vos-sky';
const subs = new Set<() => void>();

export function skyMode(): SkyMode {
  try {
    return localStorage.getItem(KEY) === 'manual' ? 'manual' : 'clock';
  } catch {
    return 'clock';
  }
}

export function setSkyMode(m: SkyMode) {
  try {
    localStorage.setItem(KEY, m);
  } catch {}
  subs.forEach((f) => f());
}

export function onSky(f: () => void) {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
}

// what the clock says right now
export function clockTheme(d = new Date()): 'light' | 'dark' {
  const m = d.getHours() * 60 + d.getMinutes();
  return m >= 6 * 60 + 30 && m < 17 * 60 ? 'light' : 'dark';
}

// minutes until the sky next turns, for the note in Settings
export function nextTurn(d = new Date()) {
  const m = d.getHours() * 60 + d.getMinutes();
  const day = clockTheme(d) === 'light';
  const at = day ? 17 * 60 : 6 * 60 + 30;
  return { to: day ? 'dusk' : 'midday', at: `${String(Math.floor(at / 60)).padStart(2, '0')}:${String(at % 60).padStart(2, '0')}`, mins: (at - m + 1440) % 1440 };
}

/*
 * Turning the sky. The new look is drawn in a circle that grows out of whatever was pressed (the sun or moon in
 * the menu bar, a Settings row) until it covers the screen, like light coming over the field; when the clock turns
 * it on its own, the two simply cross-fade, slowly. The day photo is fetched and decoded first so the circle never
 * shows a blank. Instant with reduced motion or without the View Transitions API.
 */
type Turn = { from?: { x: number; y: number } | Element | null; slow?: boolean };
let dayReady: Promise<void> | null = null;
export function preloadDay() {
  if (typeof window === 'undefined') return Promise.resolve();
  if (!dayReady) {
    const w = window.innerWidth * (window.devicePixelRatio || 1);
    const size = w > 2560 ? 3840 : w > 1920 ? 2560 : w > 1280 ? 1920 : 1280;
    const im = new Image();
    im.src = `/os/wall-day-${size}.webp`;
    dayReady = im.decode().catch(() => {});
  }
  return dayReady;
}

export async function turnSky(setTheme: (t: string) => void, next: string, opts: Turn = {}) {
  const html = document.documentElement;
  const resolved = next === 'system' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : next;
  const now = html.classList.contains('dark') ? 'dark' : 'light';
  const doc = document as Document & { startViewTransition?: (cb: () => Promise<void> | void) => { finished: Promise<void> } };
  if (resolved === now || !doc.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    setTheme(next);
    return;
  }
  if (resolved === 'light') await Promise.race([preloadDay(), new Promise((r) => setTimeout(r, 900))]);
  let x = innerWidth - 120,
    y = 17;
  const f = opts.from;
  if (f && 'getBoundingClientRect' in f) {
    const r = f.getBoundingClientRect();
    x = r.left + r.width / 2;
    y = r.top + r.height / 2;
  } else if (f) ({ x, y } = f as { x: number; y: number });
  const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  html.style.setProperty('--tx', `${x}px`);
  html.style.setProperty('--ty', `${y}px`);
  html.style.setProperty('--tr', `${r}px`);
  const cls = opts.slow ? 'vos-turn-slow' : resolved === 'light' ? 'vos-turn-day' : 'vos-turn-dusk';
  html.classList.add(cls);
  const t = doc.startViewTransition(async () => {
    html.classList.toggle('dark', resolved === 'dark');
    html.classList.toggle('light', resolved === 'light');
    html.style.colorScheme = resolved;
    // React draws the new wallpaper and the labels now, before the new picture is taken (frames are paused
    // while this runs, so it cannot wait for one)
    flushSync(() => setTheme(next));
    await new Promise((res) => setTimeout(res, 20));
  });
  t.finished.finally(() => html.classList.remove(cls));
}
