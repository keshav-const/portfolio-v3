'use client';

import React, { useEffect, useRef, useSyncExternalStore } from 'react';

/*
 * A butterfly (a moth with a soft glow at dusk) that lives on the page. It rests near a spot and now
 * and then hops a little; click or tap anywhere and it flies there on a curved, slightly wobbly path,
 * banking into its turns, then settles with its wings slowly opening and closing.
 *
 * Everything per frame happens on refs: one fixed element moved with transform, wings turned with
 * rotateY under perspective. The rAF loop only runs while it is flying; at rest a CSS animation moves
 * the wings and the loop is stopped. It never takes pointer events and is hidden for reduced motion.
 */

const REDUCE_QUERY = '(prefers-reduced-motion: reduce)';
const subscribeReduce = (cb: () => void) => {
  const m = window.matchMedia(REDUCE_QUERY);
  m.addEventListener('change', cb);
  return () => m.removeEventListener('change', cb);
};
const getReduce = () => window.matchMedia(REDUCE_QUERY).matches;
const getReduceServer = () => true; // render nothing on the server, decide on the client

type Vec = { x: number; y: number };
type Flight = {
  p0: Vec;
  p1: Vec;
  p2: Vec;
  p3: Vec;
  start: number;
  dur: number;
  seed: number;
  calm: boolean; // idle hops and cursor drifts flap more lazily
};

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const bez = (a: number, b: number, c: number, d: number, t: number) => {
  const u = 1 - t;
  return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
};
const angleDiff = (a: number, b: number) => {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
};

const CSS = `
.mc-rig { transform-style: preserve-3d; }
.mc-wing { position: absolute; top: 0; height: 26px; width: 16px; will-change: transform; }
.mc-wing svg { display: block; overflow: visible; }
.mc-wl { left: 0; transform-origin: 100% 50%; }
.mc-wr { left: 18px; transform-origin: 0% 50%; }
.mc-rest .mc-wl { animation: mc-rest-l 3.4s ease-in-out infinite; }
.mc-rest .mc-wr { animation: mc-rest-r 3.4s ease-in-out infinite; }
@keyframes mc-rest-l { 0%, 35%, 100% { transform: rotateY(14deg); } 55% { transform: rotateY(68deg); } 72% { transform: rotateY(20deg); } }
@keyframes mc-rest-r { 0%, 35%, 100% { transform: rotateY(-14deg); } 55% { transform: rotateY(-68deg); } 72% { transform: rotateY(-20deg); } }
.mc-glow { animation: mc-glow 3.2s ease-in-out infinite; }
@keyframes mc-glow { 0%, 100% { opacity: .55; } 50% { opacity: .95; } }
`;

// One side of the wings, drawn for the right side with the body edge at x = 0. The left side is the
// same drawing mirrored.
function WingArt() {
  return (
    <svg width="16" height="26" viewBox="0 0 16 26" fill="none" strokeLinecap="round" strokeLinejoin="round">
      {/* day: a brimstone-ish sunshine butterfly with ink edges; hindwing first so the forewing overlaps it */}
      <g className="dark:hidden" stroke="#2c4a2f">
        <path
          d="M0.6 11c4-.4 8.6 1.6 10.4 4.8 1.2 2.2.8 5-1 6.6-1.8 1.6-4.4 1.6-6 .2C2.2 20.8 1 16.6.6 13.4Z"
          fill="#f9dc7a"
          strokeWidth=".9"
        />
        <path
          d="M0.6 6.8C4 4.2 9.6 2.2 14.4 2.6c1.4.2 1.8 1.6 1.2 3-1 2.6-2.4 5-4.4 6.6-3 2-7 2.2-10.6 1.2Z"
          fill="#f6cd4c"
          strokeWidth=".9"
        />
        <path d="M1.2 8.6C5 6.6 9.6 4.8 14 3.6M1.4 11c3.6-.4 7-1.6 10-3.6M1.2 14.2c2.8 1 5.2 3 6.6 5.8" strokeOpacity=".3" strokeWidth=".55" />
        <circle cx="10" cy="6.4" r="1.2" fill="#d2643a" stroke="none" />
        <circle cx="6.4" cy="18" r=".85" fill="#d2643a" fillOpacity=".8" stroke="none" />
      </g>
      {/* dusk: a pale moth with soft dusty wings */}
      <g className="hidden dark:inline" stroke="#f1ede0" strokeOpacity=".5" strokeWidth=".8">
        <path
          d="M0.6 11.6c3.4 0 7 1.4 8.4 4 1 1.8.6 4.2-1.2 5.4-1.6 1.1-3.6 1-4.8-.2C1.8 19.2.9 16 .6 13.6Z"
          fill="#bfb497"
          fillOpacity=".92"
        />
        <path
          d="M0.6 6.6C4.4 4 10 2.6 15.2 3.4c1 .2 1.2 1.2.8 2.2-1.4 3.4-4 6.6-7.6 8-2.6 1-5.6 1-8.2 0Z"
          fill="#d8ceb2"
          fillOpacity=".95"
        />
        <path d="M1.4 8.4c3.6-2 8-3.6 12.6-4.4M1.4 13c2.4.8 4.4 2.4 5.6 4.6" stroke="#5b5440" strokeOpacity=".45" strokeWidth=".55" />
        <circle cx="9.4" cy="7" r="1.1" fill="none" stroke="#6b634c" strokeOpacity=".7" strokeWidth=".7" />
      </g>
    </svg>
  );
}

function BodyArt() {
  return (
    <svg
      width="4"
      height="26"
      viewBox="0 0 4 26"
      fill="none"
      strokeLinecap="round"
      style={{ position: 'absolute', left: 15, top: 0, overflow: 'visible' }}
    >
      <g className="dark:hidden" stroke="#2c4a2f">
        <path d="M1.5 4.4C.8 2.4-.4.4-2-1.2M2.5 4.4c.7-2 1.9-4 3.5-5.6" strokeWidth=".65" />
        <circle cx="-2.1" cy="-1.4" r=".75" fill="#2c4a2f" stroke="none" />
        <circle cx="6.1" cy="-1.4" r=".75" fill="#2c4a2f" stroke="none" />
      </g>
      <g className="hidden dark:inline" stroke="#e9e1c8" strokeOpacity=".8">
        {/* feathery moth antennae */}
        <path d="M1.5 4.4C.6 2.4-.8.6-2.6-.6M2.5 4.4c.9-2 2.3-3.8 4.1-5" strokeWidth="1.2" strokeDasharray=".5 .45" />
      </g>
      <circle cx="2" cy="5.2" r="1.45" className="fill-[#1f3a27] dark:fill-[#e6dcc0]" />
      <ellipse cx="2" cy="9.6" rx="1.5" ry="3.1" className="fill-[#2c4a2f] dark:fill-[#d8ceb2]" />
      <ellipse cx="2" cy="17.4" rx="1.05" ry="5.6" className="fill-[#3b5a34] dark:fill-[#f2c75a]" />
    </svg>
  );
}

export default function MeadowCompanion() {
  const reduce = useSyncExternalStore(subscribeReduce, getReduce, getReduceServer);
  const rootRef = useRef<HTMLDivElement>(null);
  const rigRef = useRef<HTMLDivElement>(null);
  const wlRef = useRef<HTMLDivElement>(null);
  const wrRef = useRef<HTMLDivElement>(null);
  const shadowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (reduce) return;
    const root = rootRef.current;
    const rig = rigRef.current;
    const wl = wlRef.current;
    const wr = wrRef.current;
    const shadow = shadowRef.current;
    if (!root || !rig || !wl || !wr || !shadow) return;

    const vw = () => window.innerWidth;
    const vh = () => window.innerHeight;
    const keepIn = (p: Vec): Vec => ({ x: clamp(p.x, 18, vw() - 18), y: clamp(p.y, 18, vh() - 18) });

    // start resting low on the left, clear of the bottom-right launchers
    const pos: Vec = keepIn({ x: Math.max(40, vw() * 0.08), y: vh() * 0.78 });
    let home: Vec = { ...pos };
    let heading = -Math.PI / 2 + 0.35; // radians, 0 = facing right; starts facing up and a little right
    let roll = 0;
    let vel: Vec = { x: 0, y: 0 };
    let flight: Flight | null = null;
    let raf = 0;
    let last = 0;
    let phase = 0;
    let idleTimer = 0;
    let driftTimer = 0;
    let lastDrift = 0;
    let lastFlightEnd = performance.now();
    let pointer: Vec | null = null;

    const place = (alt: number) => {
      root.style.transform = `translate3d(${pos.x.toFixed(1)}px, ${pos.y.toFixed(1)}px, 0)`;
      rig.style.transform = `translate(-50%, -50%) rotate(${(heading + Math.PI / 2).toFixed(4)}rad) rotateY(${roll.toFixed(1)}deg) scale(${(1 + alt * 0.14).toFixed(3)})`;
      shadow.style.transform = `translate(${(-50 + alt * 40).toFixed(1)}%, ${(-20 + alt * 70).toFixed(1)}%) scale(${(1 - alt * 0.35).toFixed(3)})`;
      shadow.style.opacity = (0.5 - alt * 0.3).toFixed(2);
    };

    const rest = () => {
      wl.style.transform = '';
      wr.style.transform = '';
      rig.classList.add('mc-rest');
      roll = 0;
      place(0);
    };

    const scheduleIdle = () => {
      clearTimeout(idleTimer);
      idleTimer = window.setTimeout(
        () => {
          if (document.hidden || flight) return scheduleIdle();
          const a = Math.random() * Math.PI * 2;
          const r = 22 + Math.random() * 34;
          flyTo(keepIn({ x: home.x + Math.cos(a) * r, y: home.y + Math.sin(a) * r }), { calm: true, keepHome: true });
        },
        7000 + Math.random() * 7000,
      );
    };

    const flyTo = (target: Vec, opts: { calm?: boolean; keepHome?: boolean } = {}) => {
      const now = performance.now();
      const p0 = { ...pos };
      const dx = target.x - p0.x;
      const dy = target.y - p0.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 6) return;
      if (!opts.keepHome) home = { ...target };
      const nx = -dy / dist;
      const ny = dx / dist;
      // bow the path to one side; carry on the current velocity so re-targeting mid-air stays smooth
      const bow = (Math.random() < 0.5 ? -1 : 1) * dist * (0.18 + Math.random() * 0.22);
      const speed = Math.hypot(vel.x, vel.y);
      const p1 =
        speed > 30
          ? { x: p0.x + vel.x * 0.18, y: p0.y + vel.y * 0.18 }
          : { x: p0.x + dx * 0.3 + nx * bow * 0.9, y: p0.y + dy * 0.3 + ny * bow * 0.9 - Math.min(40, dist * 0.15) };
      const p2 = { x: p0.x + dx * 0.75 + nx * bow * 0.6, y: p0.y + dy * 0.75 + ny * bow * 0.6 - Math.min(30, dist * 0.1) };
      const pxPerSec = opts.calm ? 160 : 430;
      flight = {
        p0,
        p1,
        p2,
        p3: { ...target },
        start: now,
        dur: clamp((dist / pxPerSec) * 1000, opts.calm ? 700 : 520, 2400),
        seed: Math.random() * 100,
        calm: !!opts.calm,
      };
      rig.classList.remove('mc-rest');
      clearTimeout(idleTimer);
      if (!raf && !document.hidden) {
        last = now;
        raf = requestAnimationFrame(tick);
      }
    };

    const tick = (now: number) => {
      raf = 0;
      const f = flight;
      if (!f) return;
      const dt = clamp((now - last) / 1000, 0, 0.05); // the first frame can be stamped a touch before the click
      last = now;
      const lin = clamp((now - f.start) / f.dur, 0, 1);
      const t = 0.5 - 0.5 * Math.cos(Math.PI * lin); // ease in and out
      const secs = (now - f.start) / 1000;

      // flapping: fast in flight, held almost still in glides, slowing as it comes in to land
      const glide = lin > 0.2 && lin < 0.78 ? clamp(Math.sin(secs * 1.9 + f.seed) * 1.8 - 0.8, 0, 1) : 0;
      const landing = clamp((lin - 0.82) / 0.18, 0, 1);
      const hz = lerp(lerp(f.calm ? 6.5 : 10.5, 2.2, glide), 3, landing);
      const amp = lerp(lerp(1, 0.22, glide), 0.45, landing);
      phase += dt * hz * Math.PI * 2;
      const stroke = 0.5 - 0.5 * Math.cos(phase);
      const wing = lerp(10, 12 + 66 * amp, stroke) + glide * 14;
      wl.style.transform = `rotateY(${wing.toFixed(1)}deg)`;
      wr.style.transform = `rotateY(${(-wing).toFixed(1)}deg)`;

      // curved path, plus a wobble across it that fades out at both ends, plus a lift on each stroke
      const bx = bez(f.p0.x, f.p1.x, f.p2.x, f.p3.x, t);
      const by = bez(f.p0.y, f.p1.y, f.p2.y, f.p3.y, t);
      const ex = f.p3.x - f.p0.x;
      const ey = f.p3.y - f.p0.y;
      const el = Math.hypot(ex, ey) || 1;
      const env = Math.sin(Math.PI * lin);
      const wob = env * (f.calm ? 3 : 6) * Math.sin(secs * 7.3 + f.seed);
      const lift = env * (1 - glide) * 1.6 * Math.cos(phase);
      const nxp = bx + (-ey / el) * wob;
      const nyp = by + (ex / el) * wob - lift;

      pos.x = nxp;
      pos.y = nyp;

      // velocity along the smooth path (not the wobble), used for heading and for re-targeting mid-air
      const u = 1 - t;
      const dbx = 3 * u * u * (f.p1.x - f.p0.x) + 6 * u * t * (f.p2.x - f.p1.x) + 3 * t * t * (f.p3.x - f.p2.x);
      const dby = 3 * u * u * (f.p1.y - f.p0.y) + 6 * u * t * (f.p2.y - f.p1.y) + 3 * t * t * (f.p3.y - f.p2.y);
      const rate = ((Math.PI / 2) * Math.sin(Math.PI * lin) * 1000) / f.dur; // dt/dsec of the eased t
      vel = { x: dbx * rate, y: dby * rate };

      // turn toward the heading (with a hint of the wobble) and bank into the turn
      if (Math.hypot(dbx, dby) > 1 && lin < 0.96 && dt > 0) {
        const want = Math.atan2(dby, dbx) + wob * 0.04;
        const turn = angleDiff(heading, want) * Math.min(1, dt * 10);
        heading += turn;
        roll = lerp(roll, clamp((turn / dt) * 10, -36, 36), Math.min(1, dt * 6));
      } else {
        roll = lerp(roll, 0, Math.min(1, dt * 6));
      }

      const alt = Math.sin(Math.PI * lin) * (f.calm ? 0.45 : 1);
      place(alt);

      if (lin >= 1) {
        flight = null;
        vel = { x: 0, y: 0 };
        lastFlightEnd = now;
        rest();
        scheduleIdle();
        return; // loop stops here until the next flight
      }
      raf = requestAnimationFrame(tick);
    };

    const onClick = (e: MouseEvent) => {
      // keyboard-activated clicks report 0,0; ignore them
      if (e.detail === 0 && e.clientX === 0 && e.clientY === 0) return;
      // stay put while a dialog (the teaser popup, the chat) has the page
      if (document.querySelector('[aria-modal="true"]')) return;
      flyTo(keepIn({ x: e.clientX, y: e.clientY }));
    };

    // If a mouse cursor stays put for a while, drift over and settle a little beside it. Rare and slow.
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      pointer = { x: e.clientX, y: e.clientY };
      clearTimeout(driftTimer);
      driftTimer = window.setTimeout(() => {
        const now = performance.now();
        if (!pointer || flight || document.hidden) return;
        if (now - lastDrift < 12000 || now - lastFlightEnd < 4000) return;
        const d = Math.hypot(pointer.x - pos.x, pointer.y - pos.y);
        if (d < 140 || d > 900) return;
        lastDrift = now;
        const side = pointer.x > vw() / 2 ? -1 : 1;
        flyTo(keepIn({ x: pointer.x + side * 46, y: pointer.y + 30 }), { calm: true });
      }, 1800);
    };

    let hiddenAt = 0;
    const onVisibility = () => {
      if (document.hidden) {
        hiddenAt = performance.now();
        cancelAnimationFrame(raf);
        raf = 0;
        return;
      }
      if (flight && !raf) {
        // carry on from where it was rather than jumping to the end of the flight
        const now = performance.now();
        if (hiddenAt) flight.start += now - hiddenAt;
        last = now;
        raf = requestAnimationFrame(tick);
      }
    };

    const onResize = () => {
      const p = keepIn(pos);
      pos.x = p.x;
      pos.y = p.y;
      home = keepIn(home);
      if (!flight) place(0);
    };

    rest();
    root.style.opacity = '1';
    scheduleIdle();
    window.addEventListener('click', onClick, { capture: true, passive: true });
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('resize', onResize);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(idleTimer);
      clearTimeout(driftTimer);
      window.removeEventListener('click', onClick, { capture: true });
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [reduce]);

  if (reduce) return null;

  return (
    <div
      ref={rootRef}
      aria-hidden
      className="pointer-events-none fixed top-0 left-0 z-[45] h-0 w-0 opacity-0 select-none"
      style={{ contain: 'layout style' }}
    >
      <style>{CSS}</style>
      {/* a soft shadow by day, a warm glow at dusk */}
      <div
        ref={shadowRef}
        className="absolute top-0 left-0 h-[10px] w-[26px] rounded-full bg-[radial-gradient(closest-side,rgba(27,42,31,0.35),transparent)] dark:hidden"
      />
      <div className="mc-glow absolute top-0 left-0 hidden h-[64px] w-[64px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(242,199,90,0.42),rgba(242,199,90,0.12)_55%,transparent)] dark:block" />
      <div style={{ perspective: '110px' }} className="absolute top-0 left-0">
        <div ref={rigRef} className="mc-rig relative h-[26px] w-[34px]">
          <div ref={wlRef} className="mc-wing mc-wl">
            <div style={{ transform: 'scaleX(-1)' }}>
              <WingArt />
            </div>
          </div>
          <div ref={wrRef} className="mc-wing mc-wr">
            <WingArt />
          </div>
          <BodyArt />
        </div>
      </div>
    </div>
  );
}
