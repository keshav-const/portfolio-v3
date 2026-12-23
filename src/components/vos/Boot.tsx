'use client';

import React, { useEffect, useState } from 'react';

import { Icon } from './icons';
import { play } from './sound';

/*
 * The boot: the lander comes down out of a dusk sky onto Ekatva, burning to slow itself, touches down beside the
 * hill fort in a puff of dust, and the desk opens. Once a session; any key or click skips it; skipped entirely with
 * reduced motion.
 */
const STARS = Array.from({ length: 70 }, (_, i) => {
  // a fixed scatter, so the server and the browser draw the same sky
  const a = Math.sin(i * 12.9898) * 43758.5453;
  const b = Math.sin(i * 78.233) * 12345.6789;
  return {
    x: (a - Math.floor(a)) * 1000,
    y: (b - Math.floor(b)) * 330,
    r: i % 7 === 0 ? 1.6 : 0.9,
    o: 0.35 + ((i * 37) % 60) / 100,
  };
});

const TOTAL = 3000;

export function Boot() {
  const [s, setS] = useState<'off' | 'on' | 'out'>('off');
  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem('vos-booted') === '1';
      sessionStorage.setItem('vos-booted', '1');
    } catch {}
    if (seen || window.matchMedia('(prefers-reduced-motion: reduce)').matches)
      return;
    setS('on');
    const land = setTimeout(() => play('boot'), 1650);
    const a = setTimeout(() => setS('out'), TOTAL - 450);
    const b = setTimeout(() => setS('off'), TOTAL);
    const skip = () => {
      setS('out');
      setTimeout(() => setS('off'), 420);
    };
    window.addEventListener('pointerdown', skip, { once: true });
    window.addEventListener('keydown', skip, { once: true });
    return () => {
      [land, a, b].forEach(clearTimeout);
      window.removeEventListener('pointerdown', skip);
      window.removeEventListener('keydown', skip);
    };
  }, []);
  if (s === 'off') return null;
  const time = new Date().toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return (
    <div
      aria-hidden
      className={`vos-boot fixed inset-0 z-[90] overflow-hidden ${s === 'out' ? 'vos-boot-out' : ''}`}
    >
      <svg
        viewBox="0 0 1000 625"
        preserveAspectRatio="xMidYMax slice"
        className="absolute inset-0 h-full w-full"
      >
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
          <filter id="bsoft" x="-50%" y="-200%" width="200%" height="500%">
            <feGaussianBlur stdDeviation="4" />
          </filter>
        </defs>
        <rect width="1000" height="625" fill="url(#bsky)" />
        {STARS.map((st, i) => (
          <circle
            key={i}
            cx={st.x}
            cy={st.y}
            r={st.r}
            fill="#f6e8d8"
            opacity={st.o}
            className={i % 5 === 0 ? 'vos-twinkle' : undefined}
            style={{ animationDelay: `${(i % 9) * 0.2}s` }}
          />
        ))}
        {/* the far ridge and the fort on it */}
        <path
          d="M0 470 C 140 440 260 455 380 442 S 620 430 720 446 S 900 452 1000 440 V 625 H0Z"
          fill="#2a170d"
        />
        <path
          d="M770 446 V 404 h8 v-7 h6 v7 h8 v-7 h6 v7 h8 v-14 h10 v-8 h6 v8 h8 v-8 h6 v8 h10 v22 h12 v-6 h6 v6 h8 v-6 h6 v6 h6 V 446Z"
          fill="#1d0f08"
        />
        {/* the field */}
        <path
          d="M0 520 C 200 496 420 506 560 500 S 860 492 1000 508 V 625 H0Z"
          fill="url(#bground)"
        />
        <line
          x1="0"
          y1="520"
          x2="1000"
          y2="508"
          stroke="#f0a43a"
          strokeOpacity="0.18"
        />
        {/* light thrown on the ground by the engine, growing as it comes down */}
        <ellipse
          cx="500"
          cy="503"
          rx="130"
          ry="16"
          fill="url(#bglow)"
          className="vos-boot-glow"
        />
        {/* dust kicked up at touchdown */}
        <g className="vos-boot-dust" fill="#c98a55" filter="url(#bsoft)">
          <ellipse cx="470" cy="500" rx="26" ry="7" />
          <ellipse cx="530" cy="500" rx="26" ry="7" />
          <ellipse cx="500" cy="498" rx="34" ry="9" opacity="0.7" />
        </g>
        {/* the lander */}
        <g className="vos-boot-lander">
          <g transform="translate(500 500)">
            <g transform="scale(1.7)">
              <path
                d="M-6 -30 L0 6 L6 -30Z"
                fill="url(#bflame)"
                className="vos-boot-flame"
              />
              <g
                className="vos-boot-legs"
                stroke="#d9c4ad"
                strokeWidth="2.4"
                strokeLinecap="round"
                fill="none"
              >
                <path d="M-14 -40 L-27 -4 M-31 -3 H-22" />
                <path d="M14 -40 L27 -4 M22 -3 H31" />
              </g>
              <path d="M-9 -34 H9 L6 -28 H-6Z" fill="#7d6a58" />
              <path d="M-20 -58 H20 L16 -36 H-16Z" fill="#e9dccb" />
              <path
                d="M-20 -58 H20 L16 -36 H-16Z"
                fill="none"
                stroke="#1b0f08"
                strokeOpacity="0.35"
              />
              <path d="M-13 -58 C -13 -76 13 -76 13 -58Z" fill="#cdb79f" />
              <rect
                x="-6"
                y="-70"
                width="12"
                height="6"
                rx="2"
                fill="#2b1a10"
              />
              <rect
                x="-4.5"
                y="-68.8"
                width="5"
                height="3.2"
                rx="1"
                fill="#f0a43a"
                opacity="0.9"
              />
              <path d="M-20 -50 H20" stroke="#c2551f" strokeWidth="2" />
            </g>
          </g>
        </g>
      </svg>
      <div className="vos-boot-title absolute inset-x-0 top-[22%] flex flex-col items-center gap-3 text-center">
        <span className="text-[#f0a43a]">
          <Icon name="logo" size={44} strokeWidth={1.3} />
        </span>
        <p className="text-[15px] tracking-[0.34em] text-[#efe2d3]">VIYAT OS</p>
        <p
          className="font-mono text-[11.5px] tracking-[0.14em] text-[#b9a18a]"
          suppressHydrationWarning
        >
          TOUCHDOWN · EKATVA · THE FORT FIELD · {time}
        </p>
        <span className="mt-1 block h-[3px] w-44 overflow-hidden rounded-full bg-[#2a1d14]">
          <span className="vos-boot-bar block h-full bg-[#f0a43a]" />
        </span>
      </div>
      <p className="absolute right-0 bottom-5 left-0 text-center font-mono text-[11px] tracking-[0.12em] text-[#8a735f]">
        PRESS ANY KEY TO SKIP
      </p>
    </div>
  );
}
