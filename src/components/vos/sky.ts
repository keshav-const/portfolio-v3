'use client';

/*
 * The sky over the desk follows the visitor's own clock: midday from 06:30 to 17:00, dusk the rest of the time.
 * Choosing Day or Dusk by hand (the menu bar, Settings, the Terminal, the reading pages) stops the clock until
 * "Follow the clock" is picked again. Kept in this browser.
 */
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
