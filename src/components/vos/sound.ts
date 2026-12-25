/*
 * Viyat OS sounds, made in the browser with Web Audio (no files): a soft click for presses, a rising blip
 * when a window opens, a falling one when it closes, a mechanical key for typing (its own sound for
 * Backspace, Enter and Space) and a low buzz for errors. On by
 * default at a low volume, remembered per visitor, and silent until the first press (browsers block audio
 * before a gesture anyway).
 */
export type Sound = 'click' | 'open' | 'close' | 'key' | 'back' | 'enter' | 'space' | 'tick' | 'error' | 'boot';
// how the keyboard sounds: soft (muted switches), clicky (switches with a sharp double click) or typewriter
export type Pack = 'soft' | 'clicky' | 'typewriter';
export const PACKS: { id: Pack; label: string }[] = [
  { id: 'soft', label: 'Soft' },
  { id: 'clicky', label: 'Clicky' },
  { id: 'typewriter', label: 'Typewriter' },
];

let ctx: AudioContext | null = null;
const KEY = 'vos-sound';
let on = true;
let vol = 0.5;
let pack: Pack = 'soft';
const subs = new Set<() => void>();

try {
  const s = JSON.parse(localStorage.getItem(KEY) || 'null');
  if (s && typeof s.on === 'boolean') on = s.on;
  if (s && typeof s.vol === 'number') vol = Math.min(1, Math.max(0, s.vol));
  if (s && PACKS.some((p) => p.id === s.pack)) pack = s.pack;
} catch {}

export const soundState = () => ({ on, vol, pack });
export function setSound(next: { on?: boolean; vol?: number; pack?: Pack }) {
  if (next.on !== undefined) on = next.on;
  if (next.pack) pack = next.pack;
  if (next.vol !== undefined) vol = Math.min(1, Math.max(0, next.vol));
  try {
    localStorage.setItem(KEY, JSON.stringify({ on, vol, pack }));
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

// A keyboard switch is two sounds: the click of the stem (a very short burst of filtered noise) and the
// thock of the keycap bottoming out (a low, fast-decaying body). Each press varies a little, as real keys do.
let noise: AudioBuffer | null = null;
function noiseBuf(c: AudioContext) {
  if (noise) return noise;
  noise = c.createBuffer(1, Math.round(c.sampleRate * 0.08), c.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noise;
}
function keyPress({ click, body, gain, len, q = 1.4, click2 = 0, bodyGain = 0.75 }: { click: number; body: number; gain: number; len: number; q?: number; click2?: number; bodyGain?: number }) {
  if (!ctx) return;
  const c = ctx;
  const t = c.currentTime;
  const jit = 1 + (Math.random() - 0.5) * 0.14;
  const g0 = gain * vol * (0.85 + Math.random() * 0.3);
  // stem click
  const n = c.createBufferSource();
  n.buffer = noiseBuf(c);
  n.playbackRate.value = jit;
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = click * jit;
  bp.Q.value = q;
  const ng = c.createGain();
  ng.gain.setValueAtTime(g0 * 0.9, t);
  ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.022 * len);
  n.connect(bp).connect(ng).connect(c.destination);
  n.start(t);
  n.stop(t + 0.05);
  // a clicky switch clicks twice: once on the way down and again as the jacket snaps
  if (click2) {
    const n2 = c.createBufferSource();
    n2.buffer = noiseBuf(c);
    const bp2 = c.createBiquadFilter();
    bp2.type = 'bandpass';
    bp2.frequency.value = click2 * jit;
    bp2.Q.value = q;
    const g2 = c.createGain();
    g2.gain.setValueAtTime(g0 * 0.7, t + 0.011);
    g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.011 + 0.014);
    n2.connect(bp2).connect(g2).connect(c.destination);
    n2.start(t + 0.011);
    n2.stop(t + 0.04);
  }
  // keycap thock, a hair later
  const o = c.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(body * jit, t + 0.004);
  o.frequency.exponentialRampToValueAtTime(body * 0.55 * jit, t + 0.05 * len);
  const og = c.createGain();
  og.gain.setValueAtTime(0.0001, t);
  og.gain.exponentialRampToValueAtTime(g0 * bodyGain, t + 0.006);
  og.gain.exponentialRampToValueAtTime(0.0001, t + 0.06 * len);
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 1200;
  o.connect(og).connect(lp).connect(c.destination);
  o.start(t);
  o.stop(t + 0.08 * len);
}

/** The sound for a key on a keyboard event, or nothing for keys that don't type (Shift, arrows…). */
export function keySound(key: string) {
  if (key === 'Backspace' || key === 'Delete') play('back');
  else if (key === 'Enter') play('enter');
  else if (key === ' ') play('space');
  else if (key.length === 1) play('key');
}

type KeyKind = 'key' | 'back' | 'space' | 'enter';
type Press = Parameters<typeof keyPress>[0];
const SOUNDS: Record<Pack, Record<KeyKind, Press>> = {
  soft: {
    key: { click: 2600, body: 240, gain: 0.13, len: 1 },
    back: { click: 2000, body: 190, gain: 0.12, len: 0.9 },
    space: { click: 1400, body: 145, gain: 0.15, len: 1.4 },
    enter: { click: 1600, body: 125, gain: 0.18, len: 1.6 },
  },
  clicky: {
    key: { click: 4200, body: 300, gain: 0.15, len: 0.8, q: 3, click2: 5200, bodyGain: 0.4 },
    back: { click: 3600, body: 260, gain: 0.14, len: 0.8, q: 3, click2: 4600, bodyGain: 0.4 },
    space: { click: 2600, body: 170, gain: 0.17, len: 1.2, q: 2.4, click2: 3400, bodyGain: 0.6 },
    enter: { click: 3000, body: 150, gain: 0.19, len: 1.3, q: 2.6, click2: 4000, bodyGain: 0.6 },
  },
  typewriter: {
    key: { click: 1800, body: 120, gain: 0.2, len: 1.5, q: 0.7, bodyGain: 0.9 },
    back: { click: 1500, body: 105, gain: 0.18, len: 1.4, q: 0.7, bodyGain: 0.9 },
    space: { click: 1100, body: 90, gain: 0.2, len: 1.8, q: 0.6, bodyGain: 1 },
    enter: { click: 900, body: 80, gain: 0.22, len: 2.2, q: 0.6, bodyGain: 1 },
  },
};
function typeKey(k: KeyKind) {
  keyPress(SOUNDS[pack][k]);
  if (k !== 'enter') return;
  // the big key: a short confirming tick, or on a typewriter, the bell at the end of the line
  if (pack === 'typewriter') {
    tone(2093, 2090, 0.7, 0.05, 'sine', 0.06);
    tone(4186, 4180, 0.4, 0.015, 'sine', 0.06);
  } else tone(1500, 1400, 0.03, 0.025, 'sine', 0.05);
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
    case 'back':
    case 'space':
    case 'enter':
      typeKey(s);
      break;
    case 'tick':
      // the answer arriving: a faint, high tick
      tone(3400, 3000, 0.012, 0.012, 'sine');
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
