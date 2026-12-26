'use client';

import React, { useEffect, useRef, useState } from 'react';

import { play } from './sound';

/*
 * The boot is one unbroken camera move down to Ekatva, seen from the window of the lander, about seven seconds:
 *   orbit    a fine field of stars over the night side, the thin lit rim of the planet rising as we drop
 *   entry    the rim fills the frame, the air warms and cloud rushes past
 *   descent  out of the cloud deck above the fort field: the real wallpaper, pulling into focus until it is
 *            exactly the desktop behind it, so the boot ends without a cut
 * Everything is drawn on one canvas (stars, planet, cloud made from noise) plus the wallpaper picture. A quiet
 * readout counts height and speed. Once a session; any key or click skips it; skipped with reduced motion.
 */
const T_END = 7000;
const T_TOUCH = 5600;

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const span = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const easeOut = (x: number) => 1 - Math.pow(1 - x, 3);
const easeInOut = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

// a fixed scatter, so every visit draws the same sky
const rnd = (i: number, k: number) => {
  const a = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return a - Math.floor(a);
};

// soft cloud puffs from layered value noise, made once into small canvases and then drawn scaled
function makeCloud(seed: number, size = 192) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const img = g.createImageData(size, size);
  const grid = (n: number) => Array.from({ length: (n + 1) * (n + 1) }, (_, i) => rnd(i + seed * 997, n));
  const layers = [4, 8, 16, 32].map((n) => ({ n, v: grid(n) }));
  const sample = (L: { n: number; v: number[] }, x: number, y: number) => {
    const fx = x * L.n;
    const fy = y * L.n;
    const ix = Math.floor(fx);
    const iy = Math.floor(fy);
    const tx = fx - ix;
    const ty = fy - iy;
    const sx = tx * tx * (3 - 2 * tx);
    const sy = ty * ty * (3 - 2 * ty);
    const at = (a: number, b: number) => L.v[Math.min(L.n, b) * (L.n + 1) + Math.min(L.n, a)];
    const top = at(ix, iy) * (1 - sx) + at(ix + 1, iy) * sx;
    const bot = at(ix, iy + 1) * (1 - sx) + at(ix + 1, iy + 1) * sx;
    return top * (1 - sy) + bot * sy;
  };
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const v = y / size;
      let n = 0;
      let amp = 0.5;
      for (const L of layers) {
        n += sample(L, u, v) * amp;
        amp *= 0.5;
      }
      const d = Math.hypot(u - 0.5, (v - 0.5) * 1.6) * 2;
      const a = clamp((n - 0.32) * 2.2) * clamp(1 - d) ** 1.4;
      const i = (y * size + x) * 4;
      img.data[i] = 255;
      img.data[i + 1] = 236;
      img.data[i + 2] = 214;
      img.data[i + 3] = a * 255;
    }
  g.putImageData(img, 0, 0);
  return c;
}

function readout(t: number) {
  // height falls fast at first and gently at the end, the way a real descent reads
  const k = span(t, 0, T_TOUCH);
  const altKm = 412 * Math.pow(1 - k, 3.2);
  const velMs = t < T_TOUCH ? 7800 * Math.pow(1 - k, 2.2) : 0;
  const phase = t < 2300 ? 'Deorbit' : t < 4000 ? 'Entry interface' : t < T_TOUCH - 400 ? 'Powered descent' : 'Touchdown';
  const alt = altKm >= 10 ? `${altKm.toFixed(1)} km` : `${Math.round(altKm * 1000).toLocaleString('en-GB')} m`;
  const vel = velMs >= 1000 ? `${(velMs / 1000).toFixed(2)} km/s` : `${Math.round(velMs)} m/s`;
  return { phase, alt, vel };
}

export function Boot() {
  const [s, setS] = useState<'off' | 'on' | 'out'>('off');
  const [day, setDay] = useState(false);
  const cv = useRef<HTMLCanvasElement>(null);
  const wall = useRef<HTMLImageElement>(null);
  const hud = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const live = s !== 'off';

  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem('vos-booted') === '1';
      sessionStorage.setItem('vos-booted', '1');
    } catch {}
    // a link that arrives with a question (?ask=, from the GitHub profile) goes straight to the answer
    if (new URLSearchParams(location.search).has('ask')) seen = true;
    if (seen || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setDay(document.documentElement.classList.contains('light'));
    setS('on');
  }, []);

  useEffect(() => {
    if (!live) return;
    const c = cv.current!;
    const g = c.getContext('2d')!;
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    let W = 0;
    let H = 0;
    const size = () => {
      W = c.width = Math.round(innerWidth * dpr);
      H = c.height = Math.round(innerHeight * dpr);
    };
    size();
    addEventListener('resize', size);

    // about 1,600 stars, most faint, a few bright with a warm or cool cast
    const stars = Array.from({ length: 1600 }, (_, i) => {
      const m = Math.pow(rnd(i, 3), 6);
      const tint = rnd(i, 4);
      return {
        x: rnd(i, 1) * 2 - 1,
        y: rnd(i, 2) * 2 - 1,
        m,
        r: 0.35 + m * 1.6,
        col: tint < 0.2 ? '255,214,180' : tint > 0.85 ? '220,228,250' : '255,246,236',
        tw: rnd(i, 5) * 6.28,
      };
    });
    const puffs = [0, 1, 2, 3].map((k) => makeCloud(k + 1));
    // cloud sprites in front of the camera; each comes towards it and is replaced further back
    const clouds = Array.from({ length: 26 }, (_, i) => ({
      x: (rnd(i, 7) * 2 - 1) * 1.4,
      y: (rnd(i, 8) * 2 - 1) * 0.9,
      z: 0.3 + rnd(i, 9) * 2.7,
      p: i % puffs.length,
      rot: rnd(i, 10) * 6.28,
      s: 0.7 + rnd(i, 11) * 0.9,
    }));

    const t0 = performance.now();
    let last = t0;
    let raf = 0;
    let touched = false;
    const frame = (now: number) => {
      const t = now - t0;
      const dt = Math.min(50, now - last) / 1000;
      last = now;
      const D = Math.max(W, H);

      // ---- space, warming to the colour of air as we come down
      const air = easeInOut(span(t, 2200, 4400));
      g.fillStyle = '#030202';
      g.fillRect(0, 0, W, H);

      // ---- stars, drifting up as the camera tips down towards the planet
      const starA = 1 - span(t, 1800, 3000);
      if (starA > 0) {
        const drift = easeInOut(span(t, 0, 3000)) * 0.35;
        for (const st of stars) {
          const y = ((st.y - drift + 3) % 2) - 1;
          const px = W / 2 + st.x * D * 0.55;
          const py = H / 2 + y * D * 0.55;
          if (px < -4 || px > W + 4 || py < -4 || py > H + 4) continue;
          const a = (0.25 + st.m * 0.75) * (0.85 + 0.15 * Math.sin(t / 380 + st.tw)) * starA;
          g.fillStyle = `rgba(${st.col},${a.toFixed(3)})`;
          g.beginPath();
          g.arc(px, py, st.r * dpr, 0, 6.283);
          g.fill();
        }
      }

      // ---- the planet: a huge dark disc whose lit rim rises from the bottom of the frame and flattens out
      const near = easeInOut(span(t, 0, 3400));
      const R = D * (1.6 + near * 6);
      const rimY = H * (1.02 - near * 0.95); // the top of the limb on screen
      const cx = W * 0.5 - D * 0.08 * (1 - near);
      const cy = rimY + R;
      if (t < 4300) {
        // atmosphere: a thin warm band just outside the limb
        const band = R * (0.012 + near * 0.02);
        const atm = g.createRadialGradient(cx, cy, R - band * 0.4, cx, cy, R + band);
        atm.addColorStop(0, 'rgba(255,170,96,0.0)');
        atm.addColorStop(0.28, 'rgba(255,186,120,0.85)');
        atm.addColorStop(0.55, 'rgba(232,120,62,0.35)');
        atm.addColorStop(1, 'rgba(120,52,24,0)');
        g.fillStyle = atm;
        g.beginPath();
        g.arc(cx, cy, R + band, 0, 6.283);
        g.fill();
        // the night side
        const body = g.createRadialGradient(cx - R * 0.2, cy - R * 0.98, R * 0.02, cx, cy, R);
        body.addColorStop(0, '#3a2014');
        body.addColorStop(0.08, '#160c07');
        body.addColorStop(1, '#050302');
        g.fillStyle = body;
        g.beginPath();
        g.arc(cx, cy, R - band * 0.15, 0, 6.283);
        g.fill();
        // a few warm settlement lights on the dark ground, sliding past
        const lightsA = span(t, 900, 1800) * (1 - span(t, 3000, 3800));
        if (lightsA > 0)
          for (let i = 0; i < 90; i++) {
            const lx = (rnd(i, 21) * 1.6 - 0.3) * W - near * W * 0.25;
            const ly = rimY + (0.04 + Math.pow(rnd(i, 22), 1.6)) * (H - rimY + H * 0.2);
            if (ly > H || ly < rimY + 6) continue;
            g.fillStyle = `rgba(255,176,92,${(lightsA * (0.25 + rnd(i, 23) * 0.55)).toFixed(3)})`;
            g.fillRect(lx, ly, dpr * (1 + rnd(i, 24)), dpr);
          }
        // the sun just over the rim, with a long horizontal glint
        const sunA = span(t, 400, 1500) * (1 - span(t, 2600, 3600));
        if (sunA > 0) {
          const sx = W * 0.66;
          const sy = rimY - H * 0.005;
          const sun = g.createRadialGradient(sx, sy, 0, sx, sy, D * 0.22);
          sun.addColorStop(0, `rgba(255,244,224,${0.95 * sunA})`);
          sun.addColorStop(0.05, `rgba(255,214,160,${0.55 * sunA})`);
          sun.addColorStop(0.3, `rgba(240,140,70,${0.12 * sunA})`);
          sun.addColorStop(1, 'rgba(240,140,70,0)');
          g.fillStyle = sun;
          g.fillRect(0, 0, W, H);
          g.save();
          g.translate(sx, sy);
          g.scale(1, 0.012);
          const streak = g.createRadialGradient(0, 0, 0, 0, 0, W * 0.6);
          streak.addColorStop(0, `rgba(255,232,200,${0.7 * sunA})`);
          streak.addColorStop(1, 'rgba(255,232,200,0)');
          g.fillStyle = streak;
          g.beginPath();
          g.arc(0, 0, W * 0.6, 0, 6.283);
          g.fill();
          g.restore();
        }
      }

      // ---- air: entry heat at the edges first, then the warm haze of the lower sky
      if (air > 0) {
        const heat = span(t, 2300, 3000) * (1 - span(t, 3300, 4200));
        if (heat > 0) {
          const v = g.createRadialGradient(W / 2, H / 2, D * 0.25, W / 2, H / 2, D * 0.75);
          v.addColorStop(0, 'rgba(255,120,40,0)');
          v.addColorStop(1, `rgba(255,128,48,${0.55 * heat})`);
          g.fillStyle = v;
          g.fillRect(0, 0, W, H);
        }
        const sky = g.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, day ? `rgba(196,170,140,${air})` : `rgba(58,30,18,${air})`);
        sky.addColorStop(1, day ? `rgba(236,214,186,${air})` : `rgba(176,96,52,${air})`);
        g.fillStyle = sky;
        g.fillRect(0, 0, W, H);
      }

      // ---- cloud, rushing towards the camera; thickest at the deck, thinning as we come out under it
      const cloudA = span(t, 2500, 3300) * (1 - span(t, 4300, 5400));
      if (cloudA > 0) {
        const speed = 0.9 + 1.6 * (1 - span(t, 4200, 5600));
        for (const cl of clouds) {
          cl.z -= dt * speed;
          if (cl.z < 0.12) {
            cl.z += 2.9;
            cl.x = (Math.random() * 2 - 1) * 1.4;
            cl.y = (Math.random() * 2 - 1) * 0.9;
          }
        }
        clouds.sort((a, b) => b.z - a.z);
        for (const cl of clouds) {
          const sc = 1 / cl.z;
          const px = W / 2 + cl.x * sc * W * 0.35;
          const py = H / 2 + cl.y * sc * H * 0.35;
          const sz = D * 0.42 * cl.s * sc;
          const a = cloudA * clamp((3 - cl.z) / 1.2) * clamp((cl.z - 0.12) / 0.35) * 0.62;
          if (a < 0.01) continue;
          g.globalAlpha = a;
          g.save();
          g.translate(px, py);
          g.rotate(cl.rot);
          g.drawImage(puffs[cl.p], -sz / 2, -sz / 2, sz, sz);
          g.restore();
        }
        g.globalAlpha = 1;
      }

      // ---- the field below: the canvas gives way to the wallpaper as it pulls into focus
      c.style.opacity = String(1 - easeOut(span(t, 4100, 5300)));
      if (wall.current) {
        const k = 1 - Math.pow(1 - span(t, 4000, 6500), 2.2);
        wall.current.style.opacity = String(easeOut(span(t, 3900, 4900)));
        wall.current.style.transform = `translate3d(0, ${(-4 * (1 - k)).toFixed(3)}%, 0) scale(${(1 + 0.42 * (1 - k)).toFixed(4)})`;
        wall.current.style.filter = `blur(${(14 * (1 - k)).toFixed(2)}px) brightness(${(0.7 + 0.3 * k).toFixed(3)}) saturate(${(0.8 + 0.2 * k).toFixed(3)})`;
      }

      // ---- readout
      const r = readout(t);
      const cells = hud.current?.querySelectorAll<HTMLElement>('[data-v]');
      if (cells?.length === 3) {
        cells[0].textContent = r.phase;
        cells[1].textContent = r.alt;
        cells[2].textContent = r.vel;
      }
      if (bar.current) bar.current.style.transform = `scaleX(${span(t, 0, T_TOUCH).toFixed(4)})`;
      if (!touched && t >= T_TOUCH) {
        touched = true;
        play('boot');
        root.current?.classList.add('vb2-landed');
      }

      if (t < T_END) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    const out = setTimeout(() => setS('out'), T_END - 550);
    const off = setTimeout(() => setS('off'), T_END);
    let skipping = false;
    const skip = () => {
      if (skipping) return;
      skipping = true;
      setS('out');
      setTimeout(() => setS('off'), 500);
    };
    addEventListener('pointerdown', skip);
    addEventListener('keydown', skip);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(out);
      clearTimeout(off);
      removeEventListener('resize', size);
      removeEventListener('pointerdown', skip);
      removeEventListener('keydown', skip);
    };
  }, [live, day]);

  if (!live) return null;
  const time = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const src = day ? 'wall-day' : 'wall';
  return (
    <div ref={root} aria-hidden className={`vos-boot vb2 fixed inset-0 z-[90] overflow-hidden bg-[#030202] ${s === 'out' ? 'vos-boot-out' : ''}`}>
      <picture>
        <source type="image/webp" srcSet={`/os/${src}-1280.webp 1280w, /os/${src}-1920.webp 1920w, /os/${src}-2560.webp 2560w, /os/${src}-3840.webp 3840w`} sizes="100vw" />
        <img
          ref={wall}
          src={`/os/${src}-1920.jpg`}
          alt=""
          className="absolute inset-0 h-full w-full object-cover object-[50%_40%] opacity-0 will-change-transform md:object-[50%_45%]"
        />
      </picture>
      <canvas ref={cv} className="absolute inset-0 h-full w-full" />
      <div className="vb2-shade pointer-events-none absolute inset-0" />

      <div className="vb2-top absolute top-6 left-7 flex items-baseline gap-3 font-mono text-[10.5px] tracking-[0.28em] text-[#e8d3bc]/80">
        <span className="text-[#f0a43a]">VIYAT-1</span>
        <span>DESCENT TO EKATVA</span>
      </div>

      <div className="vb2-title absolute inset-x-0 top-[8%] flex flex-col items-center text-center text-[#f6ece0]">
        <p className="text-[34px] font-extralight tracking-[0.42em] [text-indent:0.42em]">VIYAT OS</p>
        <p className="mt-3 font-mono text-[11px] tracking-[0.22em] text-[#f6ece0]/75" suppressHydrationWarning>
          THE FORT FIELD · EKATVA · {time}
        </p>
      </div>

      <div ref={hud} className="vb2-hud absolute bottom-7 left-7 grid grid-cols-[auto_auto_auto] gap-x-9 gap-y-1 font-mono text-[#f2e4d4]">
        <span className="text-[9.5px] tracking-[0.24em] text-[#f2e4d4]/50">PHASE</span>
        <span className="text-[9.5px] tracking-[0.24em] text-[#f2e4d4]/50">ALTITUDE</span>
        <span className="text-[9.5px] tracking-[0.24em] text-[#f2e4d4]/50">VELOCITY</span>
        <span data-v className="min-w-[16ch] text-[12px] tracking-[0.06em]" />
        <span data-v className="min-w-[10ch] text-[12px] tracking-[0.06em] tabular-nums" />
        <span data-v className="min-w-[10ch] text-[12px] tracking-[0.06em] tabular-nums" />
      </div>
      <p className="vb2-skip absolute right-7 bottom-7 font-mono text-[10px] tracking-[0.24em] text-[#f2e4d4]/45">ANY KEY TO SKIP</p>
      <span className="absolute inset-x-0 bottom-0 h-px bg-[#f2e4d4]/10">
        <span ref={bar} className="block h-full origin-left scale-x-0 bg-[#f0a43a]/80" />
      </span>
    </div>
  );
}
