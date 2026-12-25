'use client';

import React, { useEffect, useRef, useState } from 'react';

import { play } from '../sound';
import { load, save, useReducedMotion, useRootFocus } from './kit';

/*
 * Lander: bring a small craft down onto the lit pad on Ekatva's broken ground. Up, W or Space fires the engine,
 * Left/Right or A/D tilt it; on touch, hold the buttons. Touch down slowly, nearly upright and with both feet
 * on the pad. Fuel is short and each level is harder: a narrower pad, less fuel, rougher ground, then wind.
 * The flight pauses when the window loses focus or the tab is hidden. R starts over, P or Esc pauses.
 * Drawn on a canvas in a fixed dusk palette (it is a view out of a window), crisp at any size.
 */

type Status = 'ready' | 'fly' | 'pause' | 'landed' | 'crashed';
interface Craft {
  x: number;
  y: number;
  vx: number;
  vy: number;
  a: number; // tilt in radians, 0 is upright, positive leans right
  fuel: number;
  fuelMax: number;
  burn: boolean;
}
interface World {
  ground: number[];
  padX0: number;
  padX1: number;
  padY: number;
  wind: number;
  stars: { x: number; y: number; r: number; a: number }[];
  far: [number, number, number];
}
interface Part {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  hot: boolean;
}

const BEST_KEY = 'vos-lander-best';
const WW = 400; // world width in metres; the view always shows all of it
const WH = 300; // and at least this much height
const STEP = 10; // terrain sample spacing
const G = 9; // m/s²
const THRUST = 21;
const TURN = 2.6; // rad/s
const MAX_TILT = 1.7;
const SAFE_VY = 7;
const SAFE_VX = 3.5;
const SAFE_A = 0.2;
const FOOT = { x: 6.5, y: -7 };
const BODY = [
  { x: -4.5, y: 5 },
  { x: 4.5, y: 5 },
  { x: -4.5, y: -2 },
  { x: 4.5, y: -2 },
];

const PAL = {
  sky0: '#0c0908',
  sky1: '#1c1310',
  sky2: '#4a2b1b',
  far: '#1b1310',
  ground: '#110c0a',
  ridge: '#7a4a2c',
  glow: 'rgba(255,168,92,',
  pad: '#3b2d23',
  light: '#ffb347',
  hull: '#efe2cf',
  hullFill: '#2a201b',
  flame: '#ffb347',
  flameCore: '#fff1d6',
  hud: '#d8c8b4',
  hudDim: '#8f7d6a',
  ok: '#b9d48a',
  bad: '#ff7a59',
};

function levelCfg(level: number) {
  return {
    padSteps: Math.max(2, 7 - level), // pad width in terrain steps: 60 m down to 20 m
    fuel: Math.max(5, 13 - (level - 1) * 1.4), // seconds of burn
    rough: Math.min(62, 20 + level * 7),
    wind:
      level >= 3
        ? (Math.random() < 0.5 ? -1 : 1) *
          Math.min(3.6, 0.8 + (level - 3) * 0.6)
        : 0,
  };
}

function makeWorld(level: number): World {
  const cfg = levelCfg(level);
  const n = WW / STEP + 1;
  let h = 40 + Math.random() * 50;
  let g: number[] = [];
  for (let i = 0; i < n; i++) {
    h = Math.min(135, Math.max(14, h + (Math.random() - 0.5) * cfg.rough));
    g.push(h);
  }
  g = g.map((v, i) => (v * 2 + (g[i - 1] ?? v) + (g[i + 1] ?? v)) / 4);
  const i0 = 2 + Math.floor(Math.random() * (n - 5 - cfg.padSteps));
  const i1 = i0 + cfg.padSteps;
  let sum = 0;
  for (let i = i0; i <= i1; i++) sum += g[i];
  const padY = Math.min(110, Math.max(18, sum / (cfg.padSteps + 1)));
  for (let i = i0; i <= i1; i++) g[i] = padY;
  const stars = Array.from({ length: 70 }, () => ({
    x: Math.random(),
    y: Math.random() * 0.62,
    r: Math.random() < 0.15 ? 1.3 : 0.7,
    a: 0.25 + Math.random() * 0.6,
  }));
  return {
    ground: g,
    padX0: i0 * STEP,
    padX1: i1 * STEP,
    padY,
    wind: cfg.wind,
    stars,
    far: [Math.random() * 6, Math.random() * 6, 60 + Math.random() * 40],
  };
}

function makeCraft(level: number, w: World): Craft {
  const cfg = levelCfg(level);
  const pad = (w.padX0 + w.padX1) / 2;
  const side = pad > WW / 2 ? -1 : 1;
  const x = Math.min(
    WW - 30,
    Math.max(30, pad + side * (90 + Math.random() * 80)),
  );
  const vx = -side * (2 + Math.random() * (2 + level * 1.2));
  return {
    x,
    y: 262,
    vx,
    vy: 0,
    a: 0,
    fuel: cfg.fuel,
    fuelMax: cfg.fuel,
    burn: false,
  };
}

/** Ground height at x; beyond the map the ground climbs into cliffs. */
function groundAt(w: World, x: number) {
  const g = w.ground;
  if (x <= 0) return g[0] + -x * 1.6;
  if (x >= WW) return g[g.length - 1] + (x - WW) * 1.6;
  const i = Math.floor(x / STEP);
  const t = x / STEP - i;
  return g[i] + ((g[i + 1] ?? g[i]) - g[i]) * t;
}

const toWorld = (c: Craft, lx: number, ly: number) => {
  const cs = Math.cos(c.a);
  const sn = Math.sin(c.a);
  return { x: c.x + lx * cs + ly * sn, y: c.y - lx * sn + ly * cs };
};

export function Lander() {
  const { ref, onPointerDown, onMouseDown } = useRootFocus<HTMLDivElement>();
  const reduced = useReducedMotion();
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const world = useRef<World | null>(null);
  const craft = useRef<Craft | null>(null);
  const parts = useRef<Part[]>([]);
  const keys = useRef({ left: false, right: false, thrust: false });
  const touch = useRef({ left: false, right: false, thrust: false });
  const statusRef = useRef<Status>('ready');
  const levelRef = useRef(1);
  const scoreRef = useRef(0);
  const bestRef = useRef(0);
  const reducedRef = useRef(false);
  const kick = useRef<() => void>(() => {});
  const [status, setStatusState] = useState<Status>('ready');
  const [level, setLevel] = useState(1);
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [gain, setGain] = useState(0);
  const [why, setWhy] = useState('');
  const [newBest, setNewBest] = useState(false);
  const [wind, setWind] = useState(0);

  useEffect(() => {
    reducedRef.current = reduced;
  }, [reduced]);

  const setStatus = (s: Status) => {
    statusRef.current = s;
    setStatusState(s);
    if (s === 'fly') kick.current();
  };

  // the scene: world, sizing, loop and drawing all live here and read refs, so React renders only on status changes
  useEffect(() => {
    const el = wrap.current;
    const c = canvas.current;
    if (!el || !c) return;
    const b = load<number>(BEST_KEY, 0) || 0;
    bestRef.current = b;
    setBest(b);
    world.current = makeWorld(1);
    craft.current = makeCraft(1, world.current);
    setWind(world.current.wind);

    let w = 0;
    let h = 0;
    let dpr = 1;
    let raf = 0;
    let last = 0;

    const view = () => {
      const s = Math.min(w / WW, h / WH);
      return { s, ox: (w - WW * s) / 2 };
    };

    const draw = (t: number) => {
      const ctx = c.getContext('2d');
      const wd = world.current;
      const cr = craft.current;
      if (!ctx || !wd || !cr || !w || !h) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const { s, ox } = view();
      const X = (x: number) => ox + x * s;
      const Y = (y: number) => h - y * s;
      const x0 = -ox / s;
      const x1 = (w - ox) / s;

      // sky, stars, a thin warm band of atmosphere low down
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, PAL.sky0);
      sky.addColorStop(0.55, PAL.sky1);
      sky.addColorStop(1, PAL.sky2);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);
      for (const st of wd.stars) {
        ctx.fillStyle = `rgba(255,238,215,${st.a})`;
        ctx.fillRect(st.x * w, st.y * h, st.r, st.r);
      }
      const haze = ctx.createLinearGradient(0, Y(170), 0, Y(40));
      haze.addColorStop(0, `${PAL.glow}0)`);
      haze.addColorStop(1, `${PAL.glow}0.16)`);
      ctx.fillStyle = haze;
      ctx.fillRect(0, Y(170), w, Y(40) - Y(170));

      // a far ridge for depth
      ctx.fillStyle = PAL.far;
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let sx = 0; sx <= w + 8; sx += 8) {
        const x = (sx - ox) / s;
        const fy =
          wd.far[2] +
          26 * Math.sin(x * 0.012 + wd.far[0]) +
          12 * Math.sin(x * 0.037 + wd.far[1]);
        ctx.lineTo(sx, Y(fy));
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      // the ground
      ctx.beginPath();
      ctx.moveTo(0, h);
      const sx0 = Math.floor(x0 / STEP) * STEP;
      for (let x = sx0; x <= x1 + STEP; x += STEP)
        ctx.lineTo(X(x), Y(groundAt(wd, x)));
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = PAL.ground;
      ctx.fill();
      ctx.beginPath();
      for (let x = sx0; x <= x1 + STEP; x += STEP) {
        if (x === sx0) ctx.moveTo(X(x), Y(groundAt(wd, x)));
        else ctx.lineTo(X(x), Y(groundAt(wd, x)));
      }
      ctx.strokeStyle = `${PAL.glow}0.18)`;
      ctx.lineWidth = 4;
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.strokeStyle = PAL.ridge;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // the pad and its lights
      ctx.strokeStyle = PAL.pad;
      ctx.lineWidth = Math.max(3, 2.2 * s);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(X(wd.padX0), Y(wd.padY));
      ctx.lineTo(X(wd.padX1), Y(wd.padY));
      ctx.stroke();
      const blink = reducedRef.current ? 1 : 0.55 + 0.45 * Math.sin(t / 260);
      const lights = Math.max(2, Math.round((wd.padX1 - wd.padX0) / STEP) + 1);
      for (let i = 0; i < lights; i++) {
        const lx = X(wd.padX0 + ((wd.padX1 - wd.padX0) * i) / (lights - 1));
        const ly = Y(wd.padY) - Math.max(2, 1.6 * s);
        const edge = i === 0 || i === lights - 1;
        ctx.fillStyle = `rgba(255,179,71,${edge ? 0.22 * blink : 0.1})`;
        ctx.beginPath();
        ctx.arc(lx, ly, edge ? 7 : 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = PAL.light;
        ctx.globalAlpha = edge ? blink : 0.75;
        ctx.beginPath();
        ctx.arc(lx, ly, 1.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      // particles
      for (const p of parts.current) {
        const k = p.life / p.max;
        ctx.fillStyle = p.hot
          ? `rgba(255,${150 + Math.round(90 * k)},80,${k})`
          : `rgba(190,160,130,${k * 0.5})`;
        const r = p.hot ? 1.6 : 1.2 + (1 - k) * 2.4;
        ctx.beginPath();
        ctx.arc(X(p.x), Y(p.y), r, 0, Math.PI * 2);
        ctx.fill();
      }

      // the craft
      if (statusRef.current !== 'crashed') {
        const top = h / s;
        ctx.save();
        ctx.translate(X(cr.x), Y(Math.min(cr.y, top - 4)));
        ctx.rotate(cr.a);
        ctx.scale(s, -s);
        const lw = 1.3 / s;
        ctx.lineWidth = lw;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        if (cr.burn) {
          const len = 6 + (reducedRef.current ? 2 : Math.random() * 4);
          ctx.fillStyle = PAL.flame;
          ctx.beginPath();
          ctx.moveTo(-1.8, -3.6);
          ctx.lineTo(0, -3.6 - len);
          ctx.lineTo(1.8, -3.6);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = PAL.flameCore;
          ctx.beginPath();
          ctx.moveTo(-0.8, -3.6);
          ctx.lineTo(0, -3.6 - len * 0.5);
          ctx.lineTo(0.8, -3.6);
          ctx.closePath();
          ctx.fill();
        }
        ctx.strokeStyle = PAL.hull;
        ctx.fillStyle = PAL.hullFill;
        // legs and feet
        ctx.beginPath();
        ctx.moveTo(-3.5, -1.5);
        ctx.lineTo(-FOOT.x, FOOT.y);
        ctx.moveTo(3.5, -1.5);
        ctx.lineTo(FOOT.x, FOOT.y);
        ctx.moveTo(-FOOT.x - 1.5, FOOT.y);
        ctx.lineTo(-FOOT.x + 1.5, FOOT.y);
        ctx.moveTo(FOOT.x - 1.5, FOOT.y);
        ctx.lineTo(FOOT.x + 1.5, FOOT.y);
        ctx.stroke();
        // nozzle
        ctx.beginPath();
        ctx.moveTo(-1.2, -2);
        ctx.lineTo(-2, -3.6);
        ctx.lineTo(2, -3.6);
        ctx.lineTo(1.2, -2);
        ctx.stroke();
        // hull: a lower deck and a rounded cabin
        ctx.beginPath();
        ctx.rect(-4.5, -2, 9, 3);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-3.5, 1);
        ctx.lineTo(-3.5, 3);
        ctx.arc(0, 3, 3.5, Math.PI, 0, true);
        ctx.lineTo(3.5, 1);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = PAL.light;
        ctx.beginPath();
        ctx.arc(0, 3.2, 1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        if (cr.y > top - 4) {
          // above the view: a caret at the top edge
          ctx.fillStyle = PAL.hud;
          ctx.beginPath();
          ctx.moveTo(X(cr.x), 3);
          ctx.lineTo(X(cr.x) - 5, 11);
          ctx.lineTo(X(cr.x) + 5, 11);
          ctx.closePath();
          ctx.fill();
        }
      }

      // HUD
      const feet = Math.min(
        toWorld(cr, -FOOT.x, FOOT.y).y,
        toWorld(cr, FOOT.x, FOOT.y).y,
      );
      const alt = Math.max(0, feet - groundAt(wd, cr.x));
      const fz = w < 380 ? 10.5 : 11.5;
      ctx.font = `600 ${fz}px ui-monospace, SFMono-Regular, Menlo, monospace`;
      ctx.textBaseline = 'top';
      const row = fz + 5;
      const label = (
        txt: string,
        val: string,
        y: number,
        good: boolean | null,
      ) => {
        ctx.fillStyle = PAL.hudDim;
        ctx.fillText(txt, 10, y);
        ctx.fillStyle = good == null ? PAL.hud : good ? PAL.ok : PAL.bad;
        ctx.fillText(val, 10 + fz * 3.4, y);
      };
      label('ALT', `${alt.toFixed(0)} m`, 10, null);
      const num = (v: number) => (Math.abs(v) < 0.05 ? '0.0' : v.toFixed(1));
      label('V/S', `${num(-cr.vy)} m/s`, 10 + row, Math.abs(cr.vy) <= SAFE_VY);
      label(
        'H/S',
        `${num(cr.vx)} m/s`,
        10 + row * 2,
        Math.abs(cr.vx) <= SAFE_VX,
      );
      label(
        'TILT',
        `${Math.round((cr.a * 180) / Math.PI)}°`,
        10 + row * 3,
        Math.abs(cr.a) <= SAFE_A,
      );
      ctx.fillStyle = PAL.hudDim;
      ctx.fillText('FUEL', 10, 10 + row * 4);
      const bw = fz * 6;
      const bx = 10 + fz * 3.4;
      const by = 10 + row * 4 + 2;
      ctx.strokeStyle = PAL.hudDim;
      ctx.lineWidth = 1;
      ctx.strokeRect(bx + 0.5, by + 0.5, bw, fz - 4);
      const f = cr.fuel / cr.fuelMax;
      ctx.fillStyle = f < 0.25 ? PAL.bad : PAL.light;
      ctx.fillRect(bx + 1.5, by + 1.5, Math.max(0, (bw - 2) * f), fz - 6);
      if (wd.wind) {
        ctx.textAlign = 'right';
        ctx.fillStyle = PAL.hudDim;
        ctx.fillText(
          `WIND ${wd.wind < 0 ? '←' : '→'} ${Math.abs(wd.wind).toFixed(1)}`,
          w - 10,
          10,
        );
        ctx.textAlign = 'left';
      }
    };

    const burst = (
      x: number,
      y: number,
      n: number,
      hot: boolean,
      spread: number,
    ) => {
      for (let i = 0; i < n; i++) {
        const ang = Math.random() * Math.PI;
        const sp = spread * (0.3 + Math.random());
        const max = 0.6 + Math.random() * 1.1;
        parts.current.push({
          x,
          y,
          vx: Math.cos(ang) * sp,
          vy: Math.sin(ang) * sp,
          life: max,
          max,
          hot,
        });
      }
    };

    const crash = (cr: Craft, reason: string) => {
      statusRef.current = 'crashed';
      setStatusState('crashed');
      setWhy(reason);
      cr.burn = false;
      if (!reducedRef.current) {
        burst(cr.x, cr.y, 46, true, 34);
        burst(cr.x, cr.y, 18, false, 12);
      }
      play('error');
      const total = scoreRef.current;
      if (total > bestRef.current) setNewBest(true);
    };

    const land = (cr: Craft, wd: World) => {
      statusRef.current = 'landed';
      setStatusState('landed');
      cr.burn = false;
      const lvl = levelRef.current;
      const pad = (wd.padX0 + wd.padX1) / 2;
      const half = (wd.padX1 - wd.padX0) / 2;
      const pts = Math.round(
        (100 +
          (cr.fuel / cr.fuelMax) * 100 +
          ((SAFE_VY - Math.abs(cr.vy)) / SAFE_VY) * 50 +
          Math.max(0, 1 - Math.abs(cr.x - pad) / half) * 50) *
          lvl,
      );
      cr.vx = 0;
      cr.vy = 0;
      const total = scoreRef.current + pts;
      scoreRef.current = total;
      setScore(total);
      setGain(pts);
      if (total > bestRef.current) {
        bestRef.current = total;
        setBest(total);
        save(BEST_KEY, total);
        setNewBest(true);
      }
      if (!reducedRef.current) burst(cr.x, wd.padY, 10, false, 8);
      play('open');
    };

    const update = (dt: number) => {
      const wd = world.current;
      const cr = craft.current;
      if (wd && statusRef.current === 'fly' && cr) {
        const k = keys.current;
        const tc = touch.current;
        const turn =
          (k.right || tc.right ? 1 : 0) - (k.left || tc.left ? 1 : 0);
        cr.a = Math.max(-MAX_TILT, Math.min(MAX_TILT, cr.a + turn * TURN * dt));
        cr.burn = (k.thrust || tc.thrust) && cr.fuel > 0;
        let ax = wd.wind
          ? wd.wind * (0.75 + 0.25 * Math.sin(performance.now() / 1400))
          : 0;
        let ay = -G;
        if (cr.burn) {
          cr.fuel = Math.max(0, cr.fuel - dt);
          ax += Math.sin(cr.a) * THRUST;
          ay += Math.cos(cr.a) * THRUST;
          if (!reducedRef.current && Math.random() < 0.7) {
            const n = toWorld(cr, 0, -4);
            const sp = 26 + Math.random() * 10;
            const j = (Math.random() - 0.5) * 0.5;
            parts.current.push({
              x: n.x,
              y: n.y,
              vx: cr.vx - Math.sin(cr.a + j) * sp,
              vy: cr.vy - Math.cos(cr.a + j) * sp,
              life: 0.35,
              max: 0.35,
              hot: true,
            });
          }
        }
        cr.vx += ax * dt;
        cr.vy += ay * dt;
        cr.x += cr.vx * dt;
        cr.y += cr.vy * dt;

        // contact: feet first, then the hull
        const fl = toWorld(cr, -FOOT.x, FOOT.y);
        const fr = toWorld(cr, FOOT.x, FOOT.y);
        const hull = BODY.map((p) => toWorld(cr, p.x, p.y));
        const hit = (p: { x: number; y: number }) => p.y <= groundAt(wd, p.x);
        if (hull.some(hit)) crash(cr, 'The hull struck the ground.');
        else if (hit(fl) || hit(fr)) {
          const onPad =
            fl.x >= wd.padX0 - 0.5 &&
            fr.x <= wd.padX1 + 0.5 &&
            fr.x >= wd.padX0 - 0.5 &&
            fl.x <= wd.padX1 + 0.5;
          if (!onPad) crash(cr, 'Missed the pad.');
          else if (Math.abs(cr.a) > SAFE_A) crash(cr, 'Came down tilted.');
          else if (Math.abs(cr.vy) > SAFE_VY)
            crash(
              cr,
              `Hit too hard (${Math.abs(cr.vy).toFixed(1)} m/s; under ${SAFE_VY} is safe).`,
            );
          else if (Math.abs(cr.vx) > SAFE_VX)
            crash(cr, 'Sliding sideways too fast.');
          else {
            cr.y += wd.padY - Math.min(fl.y, fr.y);
            land(cr, wd);
          }
        }
      }
      // particles fall and fade
      const ps = parts.current;
      for (let i = ps.length - 1; i >= 0; i--) {
        const p = ps[i];
        p.life -= dt;
        if (p.life <= 0) {
          ps.splice(i, 1);
          continue;
        }
        p.vy -= G * 0.6 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (wd && p.y < groundAt(wd, p.x)) {
          p.y = groundAt(wd, p.x);
          p.vy *= -0.3;
          p.vx *= 0.6;
        }
      }
    };

    const frame = (t: number) => {
      const dt = Math.min(0.033, Math.max(0, (t - last) / 1000));
      last = t;
      update(dt);
      draw(t);
      if (statusRef.current === 'fly' || parts.current.length)
        raf = requestAnimationFrame(frame);
      else raf = 0;
    };
    kick.current = () => {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };

    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      dpr = Math.min(3, window.devicePixelRatio || 1);
      w = r.width;
      h = r.height;
      c.width = Math.max(1, Math.round(w * dpr));
      c.height = Math.max(1, Math.round(h * dpr));
      c.style.width = `${w}px`;
      c.style.height = `${h}px`;
      draw(performance.now());
    });
    ro.observe(el);

    const onVis = () => {
      if (document.hidden && statusRef.current === 'fly') {
        statusRef.current = 'pause';
        setStatusState('pause');
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      cancelAnimationFrame(raf);
      kick.current = () => {};
    };
  }, []);

  /** Put a fresh craft over a fresh world for this level. */
  const setUp = (lvl: number) => {
    levelRef.current = lvl;
    setLevel(lvl);
    world.current = makeWorld(lvl);
    craft.current = makeCraft(lvl, world.current);
    parts.current = [];
    setWind(world.current.wind);
    setStatus('ready');
    kick.current();
  };
  const restart = () => {
    play('click');
    scoreRef.current = 0;
    setScore(0);
    setNewBest(false);
    setUp(1);
  };
  const nextLevel = () => {
    play('click');
    setUp(levelRef.current + 1);
  };
  const start = () => {
    if (statusRef.current === 'ready' || statusRef.current === 'pause') {
      if (statusRef.current === 'ready') play('click');
      setStatus('fly');
    }
  };
  const control = (
    name: 'left' | 'right' | 'thrust',
    down: boolean,
    src: 'keys' | 'touch',
  ) => {
    (src === 'keys' ? keys : touch).current[name] = down;
    if (down) start();
  };

  const KEYMAP: Record<string, 'left' | 'right' | 'thrust'> = {
    arrowleft: 'left',
    a: 'left',
    arrowright: 'right',
    d: 'right',
    arrowup: 'thrust',
    w: 'thrust',
    ' ': 'thrust',
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    const s = statusRef.current;
    if (KEYMAP[k]) {
      if (s === 'ready' || s === 'pause' || s === 'fly')
        control(KEYMAP[k], true, 'keys');
    } else if (k === 'r') restart();
    else if (k === 'p' || k === 'escape') {
      if (s === 'fly') setStatus('pause');
      else if (s === 'pause') setStatus('fly');
    } else if (k === 'enter') {
      if (s === 'landed') nextLevel();
      else if (s === 'crashed') restart();
      else start();
    } else return;
    e.preventDefault();
  };
  const onKeyUp = (e: React.KeyboardEvent) => {
    const k = e.key.toLowerCase();
    if (KEYMAP[k]) keys.current[KEYMAP[k]] = false;
  };

  const togglePause = () => {
    if (status === 'fly') setStatus('pause');
    else if (status === 'pause' || status === 'ready') start();
  };

  const hold = (name: 'left' | 'right' | 'thrust') => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
      control(name, true, 'touch');
    },
    onPointerUp: () => control(name, false, 'touch'),
    onPointerCancel: () => control(name, false, 'touch'),
    onLostPointerCapture: () => control(name, false, 'touch'),
  });

  const hint =
    'Up, W or Space fires the engine; Left/Right tilts. Settle on the lit pad slowly and upright.';

  return (
    <div
      ref={ref}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onKeyUp={onKeyUp}
      onPointerDown={onPointerDown}
      onMouseDown={onMouseDown}
      onBlur={(e) => {
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
        keys.current = { left: false, right: false, thrust: false };
        if (statusRef.current === 'fly') setStatus('pause');
      }}
      aria-label="Lander"
      className="@container flex h-full min-h-0 flex-col bg-[var(--vos-panel)] text-[var(--vos-ink)] outline-none select-none"
    >
      <div className="flex shrink-0 items-center gap-4 border-b border-[var(--vos-line)] px-3 py-2 text-[13px]">
        <span>
          <span className="font-mono text-[11px] tracking-[0.12em] text-[var(--vos-dim)]">
            LEVEL{' '}
          </span>
          <b className="font-semibold tabular-nums">{level}</b>
        </span>
        <span>
          <span className="font-mono text-[11px] tracking-[0.12em] text-[var(--vos-dim)]">
            SCORE{' '}
          </span>
          <b className="font-semibold tabular-nums">{score}</b>
        </span>
        <span>
          <span className="font-mono text-[11px] tracking-[0.12em] text-[var(--vos-dim)]">
            BEST{' '}
          </span>
          <b className="font-semibold tabular-nums">{best}</b>
        </span>
        <button
          type="button"
          tabIndex={-1}
          onClick={togglePause}
          disabled={status === 'landed' || status === 'crashed'}
          className="vos-btn ml-auto min-h-7 cursor-pointer disabled:opacity-40"
        >
          {status === 'fly' ? 'Pause' : status === 'pause' ? 'Resume' : 'Start'}
        </button>
      </div>

      <div className="relative min-h-0 flex-1 p-2">
        <div
          ref={wrap}
          className="absolute inset-2 overflow-hidden rounded-lg border border-[var(--vos-line)] touch-none"
        >
          <canvas
            ref={canvas}
            className="block"
            role="img"
            aria-label={`Lander, level ${level}, score ${score}`}
          />
        </div>
        {status !== 'fly' && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center p-4">
            <div className="pointer-events-auto max-w-[280px] rounded-xl border border-[var(--vos-line)] bg-[var(--vos-panel)] px-5 py-4 text-center shadow-[var(--vos-shadow)]">
              {status === 'crashed' ? (
                <>
                  <p className="text-[20px] font-bold [font-family:var(--font-display)]">
                    Crashed
                  </p>
                  <p className="mt-1 text-[13px] leading-snug text-[var(--vos-dim2)]">
                    {why}
                  </p>
                  <p className="mt-1 text-[13.5px] text-[var(--vos-dim2)]">
                    Score {score}, reached level {level}
                    {newBest && score > 0 && (
                      <span className="ml-1.5 font-semibold text-[var(--vos-acc)]">
                        · new best
                      </span>
                    )}
                  </p>
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={restart}
                    className="vos-btn vos-btn-acc mt-3 cursor-pointer"
                  >
                    Fly again
                  </button>
                </>
              ) : status === 'landed' ? (
                <>
                  <p className="text-[20px] font-bold [font-family:var(--font-display)]">
                    Landed
                  </p>
                  <p className="mt-1 text-[13.5px] text-[var(--vos-dim2)]">
                    +{gain} · score {score}
                    {newBest && (
                      <span className="ml-1.5 font-semibold text-[var(--vos-acc)]">
                        · new best
                      </span>
                    )}
                  </p>
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={nextLevel}
                    className="vos-btn vos-btn-acc mt-3 cursor-pointer"
                  >
                    Level {level + 1}
                  </button>
                </>
              ) : (
                <>
                  <p className="text-[20px] font-bold [font-family:var(--font-display)]">
                    {status === 'pause' ? 'Paused' : `Level ${level}`}
                  </p>
                  <p className="mt-1 text-[13px] leading-snug text-[var(--vos-dim2)]">
                    {status === 'pause'
                      ? 'P or Esc to carry on.'
                      : `Land on the lit pad: fall under ${SAFE_VY} m/s, drift under ${SAFE_VX}, stay level.${wind ? ` Wind blows ${wind < 0 ? 'west' : 'east'}.` : ''}`}
                  </p>
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={start}
                    className="vos-btn vos-btn-acc mt-3 cursor-pointer"
                  >
                    {status === 'pause' ? 'Resume' : 'Start'}
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* hold-to-fly buttons: on narrow windows and touch screens */}
      <div className="hidden shrink-0 items-center justify-center gap-2 border-t border-[var(--vos-line)] py-2 @max-md:flex pointer-coarse:flex">
        {(
          [
            ['left', 'Tilt left', 'M9 7H5V3M5.5 7A8 8 0 1 1 4 12'],
            ['thrust', 'Engine', 'M12 4v11M7 10l5-6 5 6M8 20h8'],
            ['right', 'Tilt right', 'M15 7h4V3M18.5 7A8 8 0 1 0 20 12'],
          ] as ['left' | 'thrust' | 'right', string, string][]
        ).map(([name, label, path]) => (
          <button
            key={name}
            type="button"
            tabIndex={-1}
            aria-label={label}
            {...hold(name)}
            className={`grid h-12 cursor-pointer touch-none place-items-center rounded-lg border border-[var(--vos-line)] bg-[var(--vos-panel-2)] active:bg-[var(--vos-sel)] ${
              name === 'thrust' ? 'w-24' : 'w-14'
            }`}
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <path d={path} />
            </svg>
          </button>
        ))}
      </div>

      <div className="flex shrink-0 items-center gap-3 border-t border-[var(--vos-line)] px-3 py-2 text-[13px]">
        <span
          className="min-w-0 flex-1 truncate text-[var(--vos-dim2)]"
          title={hint}
        >
          {hint}
        </span>
        <span className="hidden shrink-0 font-mono text-[11px] text-[var(--vos-dim)] @md:inline">
          R restarts
        </span>
      </div>
    </div>
  );
}
