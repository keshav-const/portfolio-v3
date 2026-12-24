'use client';

import React, { useEffect, useRef, useState } from 'react';

import { Icon } from './icons';
import { play } from './sound';

/*
 * The boot is the trip down to Ekatva, in three acts and about seven seconds:
 *   1. Deorbit: the stars stream past as the lander drops out of orbit and Ekatva grows out of the dark.
 *   2. Entry: the air catches fire around the heat shield, streaks and cloud rush up past it.
 *   3. Landing: the field below the fort, the legs come down, the engine slows it, touchdown in a puff of dust.
 * A telemetry line counts the height and speed down the whole way. Once a session; any key or click skips it;
 * skipped entirely with reduced motion.
 */
const rnd = (i: number, k: number) => {
  // a fixed scatter, so the server and the browser draw the same sky
  const a = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return a - Math.floor(a);
};
const STARS = Array.from({ length: 70 }, (_, i) => ({ x: rnd(i, 1) * 1000, y: rnd(i, 2) * 330, r: i % 7 === 0 ? 1.6 : 0.9, o: 0.35 + rnd(i, 3) * 0.6 }));
// streaks for the warp: each starts near the centre and runs outwards
const STREAKS = Array.from({ length: 90 }, (_, i) => {
  const a = rnd(i, 4) * Math.PI * 2;
  const d = 0.25 + rnd(i, 5) * 0.75;
  return { a, d, w: rnd(i, 6) > 0.85 ? 1.6 : 0.8, del: rnd(i, 7) * 0.6 };
});
const PLASMA = Array.from({ length: 26 }, (_, i) => ({ x: rnd(i, 8) * 1000, len: 60 + rnd(i, 9) * 160, del: rnd(i, 10) * 1.2, w: 1 + rnd(i, 11) * 2 }));

const TOTAL = 7200;
const ACT2 = 2300,
  ACT3 = 3600,
  TOUCH = 5450;

// height and speed for the telemetry line, from the time since the boot began
function telemetry(t: number) {
  const k = (a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));
  const ease = (x: number) => 1 - Math.pow(1 - x, 2.2);
  if (t < ACT2) return { phase: 'DEORBIT', alt: 412 - 290 * ease(k(0, ACT2)), unit: 'KM', vel: 7.8 - 0.6 * k(0, ACT2), vu: 'KM/S' };
  if (t < ACT3) return { phase: 'ENTRY', alt: 122 - 114 * ease(k(ACT2, ACT3)), unit: 'KM', vel: 7.2 - 6.6 * ease(k(ACT2, ACT3)), vu: 'KM/S' };
  if (t < TOUCH) {
    const x = ease(k(ACT3, TOUCH));
    return { phase: t > TOUCH - 900 ? 'LEGS DOWN' : 'POWERED DESCENT', alt: 8000 * (1 - x), unit: 'M', vel: 600 * (1 - x) + 2, vu: 'M/S' };
  }
  return { phase: 'TOUCHDOWN', alt: 0, unit: 'M', vel: 0, vu: 'M/S' };
}

function Lander({ legs = true, flame = true }: { legs?: boolean; flame?: boolean }) {
  return (
    <>
      {flame && <path d="M-6 -30 L0 6 L6 -30Z" fill="url(#bflame)" className="vos-boot-flame" />}
      {legs && (
        <g className="vb-legs" stroke="#d9c4ad" strokeWidth="2.4" strokeLinecap="round" fill="none">
          <path d="M-14 -40 L-27 -4 M-31 -3 H-22" />
          <path d="M14 -40 L27 -4 M22 -3 H31" />
        </g>
      )}
      <path d="M-9 -34 H9 L6 -28 H-6Z" fill="#7d6a58" />
      <path d="M-20 -58 H20 L16 -36 H-16Z" fill="#e9dccb" />
      <path d="M-20 -58 H20 L16 -36 H-16Z" fill="none" stroke="#1b0f08" strokeOpacity="0.35" />
      <path d="M-13 -58 C -13 -76 13 -76 13 -58Z" fill="#cdb79f" />
      <rect x="-6" y="-70" width="12" height="6" rx="2" fill="#2b1a10" />
      <rect x="-4.5" y="-68.8" width="5" height="3.2" rx="1" fill="#f0a43a" opacity="0.9" />
      <path d="M-20 -50 H20" stroke="#c2551f" strokeWidth="2" />
    </>
  );
}

export function Boot() {
  const [s, setS] = useState<'off' | 'on' | 'out'>('off');
  const tele = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem('vos-booted') === '1';
      sessionStorage.setItem('vos-booted', '1');
    } catch {}
    if (seen || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setS('on');
    const t0 = performance.now();
    let raf = 0;
    const tick = () => {
      const tm = telemetry(performance.now() - t0);
      if (tele.current)
        tele.current.textContent = `${tm.phase.padEnd(15, ' ')}  ALT ${tm.alt.toFixed(tm.unit === 'KM' ? 1 : 0).padStart(6, ' ')} ${tm.unit.padEnd(2)}  ·  VEL ${tm.vel.toFixed(tm.vu === 'KM/S' ? 2 : 0).padStart(5, ' ')} ${tm.vu}`;
      if (performance.now() - t0 < TOTAL) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const land = setTimeout(() => play('boot'), TOUCH);
    const a = setTimeout(() => setS('out'), TOTAL - 500);
    const b = setTimeout(() => setS('off'), TOTAL);
    const skip = () => {
      setS('out');
      setTimeout(() => setS('off'), 450);
    };
    window.addEventListener('pointerdown', skip, { once: true });
    window.addEventListener('keydown', skip, { once: true });
    return () => {
      cancelAnimationFrame(raf);
      [land, a, b].forEach(clearTimeout);
      window.removeEventListener('pointerdown', skip);
      window.removeEventListener('keydown', skip);
    };
  }, []);
  if (s === 'off') return null;
  const time = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return (
    <div aria-hidden className={`vos-boot fixed inset-0 z-[90] overflow-hidden ${s === 'out' ? 'vos-boot-out' : ''}`}>
      <svg width="0" height="0" className="absolute">
        <defs>
          <linearGradient id="bsky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#0b0806" />
            <stop offset="0.55" stopColor="#1f120b" />
            <stop offset="0.82" stopColor="#5a2c15" />
            <stop offset="1" stopColor="#b8612a" />
          </linearGradient>
          <linearGradient id="bground" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#3b2213" />
            <stop offset="1" stopColor="#140b06" />
          </linearGradient>
          <radialGradient id="bflame" cx="0.5" cy="0" r="1">
            <stop offset="0" stopColor="#fff3d6" />
            <stop offset="0.35" stopColor="#ffc35a" />
            <stop offset="1" stopColor="#f06a1f" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="bglow" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#f0a43a" stopOpacity="0.55" />
            <stop offset="1" stopColor="#f0a43a" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="bplanet" cx="0.38" cy="0.32" r="0.75">
            <stop offset="0" stopColor="#e7a25e" />
            <stop offset="0.45" stopColor="#b9652c" />
            <stop offset="0.8" stopColor="#5a2810" />
            <stop offset="1" stopColor="#1e0d05" />
          </radialGradient>
          <radialGradient id="bshield" cx="0.5" cy="0.15" r="0.6">
            <stop offset="0" stopColor="#fff0c8" stopOpacity="0.95" />
            <stop offset="0.3" stopColor="#ffb347" stopOpacity="0.7" />
            <stop offset="1" stopColor="#f0581f" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="bentry" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2a0f06" />
            <stop offset="0.6" stopColor="#7a2e10" />
            <stop offset="1" stopColor="#d4772f" />
          </linearGradient>
          <filter id="bsoft" x="-50%" y="-200%" width="200%" height="500%">
            <feGaussianBlur stdDeviation="4" />
          </filter>
          <filter id="bcloud" x="-30%" y="-80%" width="160%" height="260%">
            <feGaussianBlur stdDeviation="14" />
          </filter>
        </defs>
      </svg>

      {/* act 1: deorbit */}
      <svg viewBox="-500 -312 1000 625" preserveAspectRatio="xMidYMid slice" className="vb-act vb-space absolute inset-0 h-full w-full">
        <rect x="-500" y="-312" width="1000" height="625" fill="#060403" />
        <g className="vb-warp">
          {STREAKS.map((st, i) => (
            <line
              key={i}
              x1={Math.cos(st.a) * 40 * st.d}
              y1={Math.sin(st.a) * 40 * st.d}
              x2={Math.cos(st.a) * 620 * st.d}
              y2={Math.sin(st.a) * 620 * st.d}
              stroke="#f6e8d8"
              strokeWidth={st.w}
              strokeLinecap="round"
              pathLength={100}
              className="vb-streak"
              style={{ animationDelay: `${st.del}s` }}
            />
          ))}
        </g>
        <g className="vb-planet">
          {/* the ring: its far half behind the planet, its near half in front */}
          <path d="M-190 0 A190 34 0 0 1 190 0" fill="none" stroke="#f0a43a" strokeOpacity="0.35" strokeWidth="3" transform="rotate(-16)" />
          <circle r="126" fill="none" stroke="#f0a43a" strokeOpacity="0.22" strokeWidth="6" />
          <circle r="120" fill="url(#bplanet)" />
          <path d="M-190 0 A190 34 0 0 0 190 0" fill="none" stroke="#f0a43a" strokeOpacity="0.55" strokeWidth="3" transform="rotate(-16)" />
        </g>
        <g className="vb-ship" transform="translate(0 150) scale(0.7)">
          <Lander legs={false} flame={false} />
          <circle cx="0" cy="-24" r="5" fill="#ffc35a" className="vb-burn" />
        </g>
      </svg>

      {/* act 2: entry */}
      <svg viewBox="-500 -312 1000 625" preserveAspectRatio="xMidYMid slice" className="vb-act vb-entry absolute inset-0 h-full w-full">
        <rect x="-500" y="-312" width="1000" height="625" fill="url(#bentry)" />
        <g filter="url(#bcloud)" fill="#f3c89a" opacity="0.5">
          <ellipse className="vb-cloud" cx="-260" cy="380" rx="200" ry="36" style={{ animationDelay: '0.15s' }} />
          <ellipse className="vb-cloud" cx="240" cy="380" rx="240" ry="40" style={{ animationDelay: '0.55s' }} />
          <ellipse className="vb-cloud" cx="-40" cy="380" rx="180" ry="30" style={{ animationDelay: '0.9s' }} />
        </g>
        {PLASMA.map((p, i) => (
          <line key={i} x1={p.x - 500} y1={340} x2={p.x - 500} y2={340 + p.len} stroke="#ffd9a0" strokeOpacity="0.55" strokeWidth={p.w} strokeLinecap="round" className="vb-plasma" style={{ animationDelay: `${p.del}s` }} />
        ))}
        <g className="vb-shake">
          {/* base first: the heat shield leads, and the air in front of it glows */}
          <ellipse cx="0" cy="2" rx="96" ry="64" fill="url(#bshield)" className="vb-shield" />
          <g transform="translate(0 -10) scale(1.25)">
            <Lander legs={false} flame={false} />
          </g>
          <path d="M-36 -42 Q 0 -10 36 -42" fill="none" stroke="#fff4d8" strokeWidth="4" strokeLinecap="round" opacity="0.9" />
          <path d="M-62 -60 Q -52 10 -8 44 M62 -60 Q 52 10 8 44" fill="none" stroke="#ffd9a0" strokeOpacity="0.4" strokeWidth="2" />
        </g>
      </svg>

      {/* act 3: landing */}
      <svg viewBox="0 0 1000 625" preserveAspectRatio="xMidYMax slice" className="vb-act vb-land absolute inset-0 h-full w-full">
        <rect width="1000" height="625" fill="url(#bsky)" />
        {STARS.map((st, i) => (
          <circle key={i} cx={st.x} cy={st.y} r={st.r} fill="#f6e8d8" opacity={st.o} className={i % 5 === 0 ? 'vos-twinkle' : undefined} style={{ animationDelay: `${(i % 9) * 0.2}s` }} />
        ))}
        <g className="vb-terrain">
          <path d="M0 470 C 140 440 260 455 380 442 S 620 430 720 446 S 900 452 1000 440 V 625 H0Z" fill="#2a170d" />
          <path
            d="M770 446 V 404 h8 v-7 h6 v7 h8 v-7 h6 v7 h8 v-14 h10 v-8 h6 v8 h8 v-8 h6 v8 h10 v22 h12 v-6 h6 v6 h8 v-6 h6 v6 h6 V 446Z"
            fill="#1d0f08"
          />
          <rect x="806" y="396" width="3" height="4" fill="#f0a43a" opacity="0.8" className="vos-twinkle" />
          <rect x="836" y="402" width="3" height="4" fill="#f0a43a" opacity="0.7" />
          <path d="M0 520 C 200 496 420 506 560 500 S 860 492 1000 508 V 625 H0Z" fill="url(#bground)" />
          <line x1="0" y1="520" x2="1000" y2="508" stroke="#f0a43a" strokeOpacity="0.18" />
          <ellipse cx="500" cy="503" rx="130" ry="16" fill="url(#bglow)" className="vb-glow" />
          <g className="vb-dust" fill="#c98a55" filter="url(#bsoft)">
            <ellipse cx="470" cy="500" rx="26" ry="7" />
            <ellipse cx="530" cy="500" rx="26" ry="7" />
            <ellipse cx="500" cy="498" rx="34" ry="9" opacity="0.7" />
          </g>
        </g>
        <g className="vb-lander">
          <g transform="translate(500 500)">
            <g className="vb-settle">
              <g transform="scale(1.7)">
                <Lander />
              </g>
            </g>
          </g>
        </g>
      </svg>

      <div className="vb-caption absolute inset-x-0 top-[16%] text-center font-mono text-[11.5px] tracking-[0.3em] text-[#e9c9a6]">
        <span className="vb-cap vb-cap-1">LEAVING ORBIT · VIYAT-1</span>
        <span className="vb-cap vb-cap-2">ENTRY INTERFACE · EKATVA</span>
      </div>

      <div className="vos-boot-title absolute inset-x-0 top-[22%] flex flex-col items-center gap-3 text-center">
        <span className="text-[#f0a43a]">
          <Icon name="logo" size={44} strokeWidth={1.3} />
        </span>
        <p className="text-[15px] tracking-[0.34em] text-[#efe2d3]">VIYAT OS</p>
        <p className="font-mono text-[11.5px] tracking-[0.14em] text-[#b9a18a]" suppressHydrationWarning>
          TOUCHDOWN · EKATVA · THE FORT FIELD · {time}
        </p>
        <span className="mt-1 block h-[3px] w-44 overflow-hidden rounded-full bg-[#2a1d14]">
          <span className="vos-boot-bar block h-full bg-[#f0a43a]" />
        </span>
      </div>

      <p ref={tele} className="absolute bottom-5 left-5 font-mono text-[11px] tracking-[0.08em] whitespace-pre text-[#d9b893]" />
      <p className="absolute right-5 bottom-5 font-mono text-[11px] tracking-[0.12em] text-[#8a735f]">PRESS ANY KEY TO SKIP</p>
    </div>
  );
}
