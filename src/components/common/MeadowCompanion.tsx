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
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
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
    const vel: Vec = { x: 0, y: 0 };
    let target: Vec | null = null;
    let calm = false;
    let heading = -Math.PI / 2 + 0.35; // radians, 0 = facing right
    let roll = 0;
    let alt = 0;
    let phase = 0;
    let hz = 0;
    let amp = 0;
    let wingBase = 14; // degrees; the resting animation starts from this same pose, so the hand-off is seamless
    let seed = Math.random() * 100;
    let clock = 0;
    let raf = 0;
    let last = 0;
    let idleTimer = 0;
    let driftTimer = 0;
    let lastDrift = 0;
    let lastFlightEnd = performance.now();
    let pointer: Vec | null = null;

    // frame-rate independent smoothing: moves `a` toward `b` with a time constant of 1/rate seconds
    const ease = (a: number, b: number, rate: number, dt: number) => a + (b - a) * (1 - Math.exp(-rate * dt));

    const place = (bob = 0) => {
      root.style.transform = `translate3d(${pos.x.toFixed(2)}px, ${(pos.y - bob).toFixed(2)}px, 0)`;
      rig.style.transform = `translate(-50%, -50%) rotate(${(heading + Math.PI / 2).toFixed(4)}rad) rotateY(${roll.toFixed(2)}deg) scale(${(1 + alt * 0.14).toFixed(4)})`;
      shadow.style.transform = `translate(${(-50 + alt * 40).toFixed(1)}%, ${(-20 + alt * 70).toFixed(1)}%) scale(${(1 - alt * 0.35).toFixed(3)})`;
      shadow.style.opacity = (0.5 - alt * 0.3).toFixed(3);
    };

    const rest = () => {
      wl.style.transform = '';
      wr.style.transform = '';
      rig.classList.add('mc-rest');
      place();
    };

    // the wings' current angle, read from the resting animation, so take-off starts from the pose on screen
    const currentWing = () => {
      const m = getComputedStyle(wl).transform;
      if (!m || m === 'none') return 14;
      const v = m.match(/matrix(3d)?\(([^)]+)\)/);
      if (!v) return 14;
      const a = parseFloat(v[2].split(',')[0]);
      return (Math.acos(clamp(a, -1, 1)) * 180) / Math.PI;
    };

    const scheduleIdle = () => {
      clearTimeout(idleTimer);
      idleTimer = window.setTimeout(
        () => {
          if (document.hidden || target) return scheduleIdle();
          const a = Math.random() * Math.PI * 2;
          const r = 22 + Math.random() * 34;
          flyTo(keepIn({ x: home.x + Math.cos(a) * r, y: home.y + Math.sin(a) * r }), { calm: true, keepHome: true });
        },
        7000 + Math.random() * 7000,
      );
    };

    const flyTo = (to: Vec, opts: { calm?: boolean; keepHome?: boolean } = {}) => {
      if (Math.hypot(to.x - pos.x, to.y - pos.y) < 6) return;
      if (!opts.keepHome) home = { ...to };
      // re-targeting mid-air keeps the current velocity, so there is never a jolt
      target = { ...to };
      calm = !!opts.calm;
      seed = Math.random() * 100;
      if (rig.classList.contains('mc-rest')) {
        wingBase = currentWing();
        rig.classList.remove('mc-rest');
      }
      clearTimeout(idleTimer);
      if (!raf && !document.hidden) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };

    const tick = (now: number) => {
      raf = 0;
      const dt = clamp((now - last) / 1000, 0, 1 / 30);
      last = now;
      clock += dt;
      const maxSpeed = calm ? 150 : 440;

      let dist = 0;
      if (target) {
        const dx = target.x - pos.x;
        const dy = target.y - pos.y;
        dist = Math.hypot(dx, dy);
        // "arrive" steering: full speed far away, easing to a stop over the last stretch
        const slow = calm ? 90 : 170;
        const want = maxSpeed * Math.min(1, dist / slow);
        const ux = dx / (dist || 1);
        const uy = dy / (dist || 1);
        // a slow, smooth meander across the line of flight, fading out near the target
        const meander = (Math.sin(clock * 1.7 + seed) + 0.5 * Math.sin(clock * 3.1 + seed * 2)) * Math.min(1, dist / slow);
        const side = meander * want * (calm ? 0.25 : 0.35);
        const dvx = ux * want - uy * side;
        const dvy = uy * want + ux * side;
        // steer toward the wanted velocity, with the change per frame capped so it never jerks
        let ax = (dvx - vel.x) * (1 - Math.exp(-3.2 * dt));
        let ay = (dvy - vel.y) * (1 - Math.exp(-3.2 * dt));
        const cap = (calm ? 700 : 1600) * dt;
        const al = Math.hypot(ax, ay);
        if (al > cap) {
          ax *= cap / al;
          ay *= cap / al;
        }
        vel.x += ax;
        vel.y += ay;
        pos.x += vel.x * dt;
        pos.y += vel.y * dt;
        if (dist < 2 && Math.hypot(vel.x, vel.y) < 25) {
          // no snap: the last pixel or two is covered by the velocity easing out
          target = null;
          lastFlightEnd = now;
        }
      } else {
        vel.x = ease(vel.x, 0, 8, dt);
        vel.y = ease(vel.y, 0, 8, dt);
        pos.x += vel.x * dt;
        pos.y += vel.y * dt;
      }
      const speed = Math.hypot(vel.x, vel.y);
      const flying = !!target;

      // heading follows the velocity through a spring; the bank comes from how fast it is turning
      if (speed > 18) {
        const d = angleDiff(heading, Math.atan2(vel.y, vel.x));
        const step = d * (1 - Math.exp(-5 * dt));
        heading += step;
        roll = ease(roll, clamp((step / Math.max(dt, 1e-3)) * 9, -32, 32), 4, dt);
      } else roll = ease(roll, 0, 4, dt);

      // wings: frequency and sweep glide smoothly between flapping, gliding and folding to rest
      const glide = flying && speed > maxSpeed * 0.6 ? clamp(Math.sin(clock * 1.3 + seed) * 2 - 1.2, 0, 1) : 0;
      const hzWant = flying ? lerp(calm ? 5 : 8.5, 2.2, glide) : 2.5;
      const ampWant = flying ? lerp(1, 0.2, glide) : 0;
      hz = ease(hz, hzWant, 5, dt);
      amp = ease(amp, ampWant, flying ? 6 : 3, dt);
      wingBase = ease(wingBase, 14, 4, dt);
      phase += dt * hz * Math.PI * 2;
      const stroke = 0.5 - 0.5 * Math.cos(phase);
      const wing = wingBase + 62 * amp * stroke;
      wl.style.transform = `rotateY(${wing.toFixed(2)}deg)`;
      wr.style.transform = `rotateY(${(-wing).toFixed(2)}deg)`;

      // height off the page: rises while travelling, settles as it lands; a tiny bob with each stroke
      alt = ease(alt, flying ? Math.min(1, dist / 220) * (calm ? 0.45 : 1) : 0, 3, dt);
      place(amp * 0.45 * Math.cos(phase));

      // stop the loop once it has landed and the wings have folded into the resting pose
      if (!flying && amp < 0.015 && speed < 1 && Math.abs(wingBase - 14) < 0.5) {
        rest();
        scheduleIdle();
        return;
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
        if (!pointer || target || document.hidden) return;
        if (now - lastDrift < 12000 || now - lastFlightEnd < 4000) return;
        const d = Math.hypot(pointer.x - pos.x, pointer.y - pos.y);
        if (d < 140 || d > 900) return;
        lastDrift = now;
        const side = pointer.x > vw() / 2 ? -1 : 1;
        flyTo(keepIn({ x: pointer.x + side * 46, y: pointer.y + 30 }), { calm: true });
      }, 1800);
    };

    const onVisibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(raf);
        raf = 0;
        return;
      }
      if (target && !raf) {
        // carry on from where it was
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };

    const onResize = () => {
      const p = keepIn(pos);
      pos.x = p.x;
      pos.y = p.y;
      home = keepIn(home);
      if (!target) place();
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
