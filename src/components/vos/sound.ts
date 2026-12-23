/*
 * Viyat OS sounds, made in the browser with Web Audio (no files): a soft click for presses, a rising blip
 * when a window opens, a falling one when it closes, a tick for keys and a low buzz for errors. On by
 * default at a low volume, remembered per visitor, and silent until the first press (browsers block audio
 * before a gesture anyway).
 */
export type Sound = 'click' | 'open' | 'close' | 'key' | 'error' | 'boot';

let ctx: AudioContext | null = null;
const KEY = 'vos-sound';
let on = true;
let vol = 0.5;
const subs = new Set<() => void>();

try {
  const s = JSON.parse(localStorage.getItem(KEY) || 'null');
  if (s && typeof s.on === 'boolean') on = s.on;
  if (s && typeof s.vol === 'number') vol = Math.min(1, Math.max(0, s.vol));
} catch {}

export const soundState = () => ({ on, vol });
export function setSound(next: { on?: boolean; vol?: number }) {
  if (next.on !== undefined) on = next.on;
  if (next.vol !== undefined) vol = Math.min(1, Math.max(0, next.vol));
  try {
    localStorage.setItem(KEY, JSON.stringify({ on, vol }));
  } catch {}
  subs.forEach((f) => f());
}
export function onSound(f: () => void) {
  subs.add(f);
  return () => void subs.delete(f);
}

function tone(freq: number, to: number, dur: number, gain: number, type: OscillatorType = 'sine', delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain * vol, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

export function play(s: Sound) {
  if (!on || typeof window === 'undefined') return;
  try {
    if (!ctx) ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    return;
  }
  switch (s) {
    case 'click':
      tone(1900, 1200, 0.035, 0.12, 'triangle');
      break;
    case 'key':
      tone(2600, 2200, 0.018, 0.04, 'square');
      break;
    case 'open':
      tone(420, 840, 0.12, 0.1, 'sine');
      tone(840, 1260, 0.09, 0.05, 'sine', 0.05);
      break;
    case 'close':
      tone(760, 380, 0.12, 0.09, 'sine');
      break;
    case 'error':
      tone(180, 150, 0.16, 0.12, 'sawtooth');
      break;
    case 'boot':
      tone(220, 440, 0.35, 0.08, 'sine');
      tone(330, 660, 0.35, 0.06, 'sine', 0.12);
      tone(440, 880, 0.4, 0.05, 'sine', 0.24);
      break;
  }
}
