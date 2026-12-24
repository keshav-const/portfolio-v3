'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';

import { play } from '../sound';
import { load, readTokens, save, useRootFocus, useThemeVersion } from './kit';

/*
 * Snake: steer with the arrows, WASD, a swipe or the pad; each bite grows the snake and speeds it up a
 * little; the walls and your own tail end the run. Space or P pauses, and leaving the window pauses too.
 * Drawn on a canvas in the desk's own colours, crisp at any size.
 */

type Dir = 'up' | 'down' | 'left' | 'right';
type Status = 'ready' | 'run' | 'pause' | 'over';
interface P {
  x: number;
  y: number;
}

const N = 20; // the board is N x N cells
const BEST_KEY = 'vos-snake-best';
const D: Record<Dir, P> = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
const OPP: Record<Dir, Dir> = { up: 'down', down: 'up', left: 'right', right: 'left' };
const TOKENS = ['panel', 'panel-2', 'line', 'ink', 'dim', 'acc', 'acc-ink', 'warn'] as const;
type Colours = Record<(typeof TOKENS)[number], string>;

function fresh() {
  const y = Math.floor(N / 2);
  const snake = [
    { x: 6, y },
    { x: 5, y },
    { x: 4, y },
  ];
  return { snake, dir: 'right' as Dir, queue: [] as Dir[], food: placeFood(snake), grow: 0, dead: false };
}
function placeFood(snake: P[]): P {
  const taken = new Set(snake.map((p) => p.y * N + p.x));
  const free: number[] = [];
  for (let i = 0; i < N * N; i++) if (!taken.has(i)) free.push(i);
  const i = free[Math.floor(Math.random() * free.length)] ?? 0;
  return { x: i % N, y: Math.floor(i / N) };
}
const stepMs = (len: number) => Math.max(55, 135 - (len - 3) * 2.5);

export function Snake() {
  const { ref, onPointerDown, onMouseDown } = useRootFocus<HTMLDivElement>();
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const game = useRef(fresh());
  const colours = useRef<Colours | null>(null);
  const size = useRef({ w: 0, h: 0, dpr: 1 });
  const swipe = useRef<{ x: number; y: number; id: number } | null>(null);
  const [status, setStatus] = useState<Status>('ready');
  const [score, setScore] = useState(0);
  const [best, setBest] = useState(0);
  const [newBest, setNewBest] = useState(false);
  const theme = useThemeVersion();

  useEffect(() => setBest(load<number>(BEST_KEY, 0) || 0), []);

  const draw = useCallback(() => {
    const c = canvas.current;
    const col = colours.current;
    if (!c || !col) return;
    const { w, h, dpr } = size.current;
    const ctx = c.getContext('2d');
    if (!ctx || !w || !h) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const cell = Math.max(4, Math.floor(Math.min(w, h) / N));
    const bw = cell * N;
    const ox = Math.floor((w - bw) / 2);
    const oy = Math.floor((h - bw) / 2);
    // board
    ctx.fillStyle = col['panel-2'];
    roundRect(ctx, ox, oy, bw, bw, Math.min(10, cell * 0.6));
    ctx.fill();
    ctx.strokeStyle = col.line;
    ctx.lineWidth = 1;
    roundRect(ctx, ox + 0.5, oy + 0.5, bw - 1, bw - 1, Math.min(10, cell * 0.6));
    ctx.stroke();
    // a faint dot at every crossing
    ctx.fillStyle = col.line;
    const dot = Math.max(1, cell * 0.08);
    for (let y = 1; y < N; y++) for (let x = 1; x < N; x++) ctx.fillRect(ox + x * cell - dot / 2, oy + y * cell - dot / 2, dot, dot);

    const g = game.current;
    // food
    ctx.fillStyle = col.warn;
    ctx.beginPath();
    ctx.arc(ox + (g.food.x + 0.5) * cell, oy + (g.food.y + 0.5) * cell, cell * 0.34, 0, Math.PI * 2);
    ctx.fill();
    // snake, tail first so the head sits on top
    const pad = Math.max(1, cell * 0.08);
    for (let i = g.snake.length - 1; i >= 0; i--) {
      const p = g.snake[i];
      ctx.fillStyle = i === 0 && g.dead ? col.warn : col.acc;
      ctx.globalAlpha = i === 0 ? 1 : 0.92 - Math.min(0.35, (i / g.snake.length) * 0.35);
      roundRect(ctx, ox + p.x * cell + pad, oy + p.y * cell + pad, cell - pad * 2, cell - pad * 2, cell * 0.28);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // eyes
    const hd = g.snake[0];
    const d = D[g.dir];
    const cx = ox + (hd.x + 0.5) * cell;
    const cy = oy + (hd.y + 0.5) * cell;
    const fx = d.x * cell * 0.16;
    const fy = d.y * cell * 0.16;
    const sx = -d.y * cell * 0.18;
    const sy = d.x * cell * 0.18;
    ctx.fillStyle = col['acc-ink'];
    for (const s of [1, -1]) {
      ctx.beginPath();
      ctx.arc(cx + fx + sx * s, cy + fy + sy * s, Math.max(1, cell * 0.08), 0, Math.PI * 2);
      ctx.fill();
    }
  }, []);

  // colours: read from the canvas so they follow Day/Dusk; re-read when <html>'s class changes
  useEffect(() => {
    if (!canvas.current) return;
    colours.current = readTokens(canvas.current, TOKENS);
    draw();
  }, [theme, draw]);

  // size: follow the container and keep the canvas sharp
  useEffect(() => {
    const el = wrap.current;
    const c = canvas.current;
    if (!el || !c) return;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      size.current = { w: r.width, h: r.height, dpr };
      c.width = Math.max(1, Math.round(r.width * dpr));
      c.height = Math.max(1, Math.round(r.height * dpr));
      c.style.width = `${r.width}px`;
      c.style.height = `${r.height}px`;
      draw();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [draw]);

  const over = useCallback(() => {
    play('error');
    setStatus('over');
    const s = game.current.snake.length - 3;
    setBest((b) => {
      if (s > b) {
        save(BEST_KEY, s);
        setNewBest(true);
        return s;
      }
      return b;
    });
  }, []);

  const step = useCallback(() => {
    const g = game.current;
    const next = g.queue.shift();
    if (next) g.dir = next;
    const d = D[g.dir];
    const h = { x: g.snake[0].x + d.x, y: g.snake[0].y + d.y };
    const willGrow = h.x === g.food.x && h.y === g.food.y;
    const body = willGrow || g.grow > 0 ? g.snake : g.snake.slice(0, -1);
    if (h.x < 0 || h.y < 0 || h.x >= N || h.y >= N || body.some((p) => p.x === h.x && p.y === h.y)) {
      g.dead = true;
      draw();
      over();
      return false;
    }
    g.snake.unshift(h);
    if (willGrow) {
      g.grow += 1;
      play('key');
      setScore(g.snake.length - 3);
      if (g.snake.length >= N * N) {
        draw();
        over();
        return false;
      }
      g.food = placeFood(g.snake);
    }
    if (g.grow > 0) g.grow -= 1;
    else g.snake.pop();
    draw();
    return true;
  }, [draw, over]);

  // the loop runs only while playing
  useEffect(() => {
    if (status !== 'run') return;
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    const tick = (t: number) => {
      acc += Math.min(250, t - last);
      last = t;
      let ms = stepMs(game.current.snake.length);
      while (acc >= ms) {
        acc -= ms;
        if (!step()) return;
        ms = stepMs(game.current.snake.length);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [status, step]);

  const restart = () => {
    game.current = fresh();
    setScore(0);
    setNewBest(false);
    setStatus('run');
    play('click');
    draw();
  };
  const turn = (d: Dir) => {
    if (status === 'over') return;
    const g = game.current;
    const lastDir = g.queue.length ? g.queue[g.queue.length - 1] : g.dir;
    if (d !== lastDir && d !== OPP[lastDir] && g.queue.length < 3) g.queue.push(d);
    if (status !== 'run') setStatus('run');
  };
  const togglePause = () => {
    if (status === 'run') setStatus('pause');
    else if (status === 'pause' || status === 'ready') setStatus('run');
    else restart();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    const map: Record<string, Dir> = { arrowup: 'up', w: 'up', arrowdown: 'down', s: 'down', arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right' };
    if (map[k]) turn(map[k]);
    else if (k === ' ' || k === 'p') togglePause();
    else if (k === 'enter' && status === 'over') restart();
    else if (k === 'escape' && status === 'run') setStatus('pause');
    else return;
    e.preventDefault();
  };

  const boardDown = (e: React.PointerEvent) => {
    swipe.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
  };
  const boardUp = (e: React.PointerEvent) => {
    const s = swipe.current;
    swipe.current = null;
    if (!s || s.id !== e.pointerId) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) {
      if (status === 'ready' || status === 'pause') setStatus('run');
      return;
    }
    turn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up');
  };

  return (
    <div
      ref={ref}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onMouseDown={onMouseDown}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null) && status === 'run') setStatus('pause');
      }}
      aria-label="Snake"
      className="@container flex h-full min-h-0 flex-col bg-[var(--vos-panel)] text-[var(--vos-ink)] outline-none select-none"
    >
      <div className="flex shrink-0 items-center gap-4 border-b border-[var(--vos-line)] px-3 py-2 text-[13px]">
        <span>
          <span className="font-mono text-[11px] tracking-[0.12em] text-[var(--vos-dim)]">SCORE </span>
          <b className="font-semibold tabular-nums">{score}</b>
        </span>
        <span>
          <span className="font-mono text-[11px] tracking-[0.12em] text-[var(--vos-dim)]">BEST </span>
          <b className="font-semibold tabular-nums">{best}</b>
        </span>
        <button type="button" tabIndex={-1} onClick={togglePause} disabled={status === 'over'} className="vos-btn ml-auto min-h-7 cursor-pointer disabled:opacity-40">
          {status === 'run' ? 'Pause' : status === 'pause' ? 'Resume' : 'Start'}
        </button>
      </div>
      <div className="relative min-h-0 flex-1 p-2">
        <div ref={wrap} className="absolute inset-2 touch-none" onPointerDown={boardDown} onPointerUp={boardUp} onPointerCancel={() => (swipe.current = null)}>
          <canvas ref={canvas} className="block" aria-label={`Snake board, score ${score}`} role="img" />
        </div>
        {status !== 'run' && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center p-4">
            <div className="pointer-events-auto max-w-[260px] rounded-xl border border-[var(--vos-line)] bg-[var(--vos-panel)] px-5 py-4 text-center shadow-[var(--vos-shadow)]">
              {status === 'over' ? (
                <>
                  <p className="text-[20px] font-bold [font-family:var(--font-display)]">Game over</p>
                  <p className="mt-1 text-[13.5px] text-[var(--vos-dim2)]">
                    Score {score}
                    {newBest && <span className="ml-1.5 font-semibold text-[var(--vos-acc)]">· new best</span>}
                  </p>
                  <button type="button" tabIndex={-1} onClick={restart} className="vos-btn vos-btn-acc mt-3 cursor-pointer">
                    Play again
                  </button>
                </>
              ) : (
                <>
                  <p className="text-[20px] font-bold [font-family:var(--font-display)]">{status === 'pause' ? 'Paused' : 'Snake'}</p>
                  <p className="mt-1 text-[13px] leading-snug text-[var(--vos-dim2)]">Arrows, WASD or a swipe to steer. Space pauses.</p>
                  <button type="button" tabIndex={-1} onClick={() => setStatus('run')} className="vos-btn vos-btn-acc mt-3 cursor-pointer">
                    {status === 'pause' ? 'Resume' : 'Start'}
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>
      {/* the pad: on narrow windows and touch screens */}
      <div className="hidden shrink-0 justify-center border-t border-[var(--vos-line)] py-2 @max-md:flex pointer-coarse:flex">
        <div className="grid grid-cols-3 grid-rows-2 gap-1.5">
          {(
            [
              ['up', 'col-start-2', 'M6 15l6-6 6 6'],
              ['left', 'col-start-1 row-start-2', 'M15 6l-6 6 6 6'],
              ['down', 'col-start-2 row-start-2', 'M6 9l6 6 6-6'],
              ['right', 'col-start-3 row-start-2', 'M9 6l6 6-6 6'],
            ] as [Dir, string, string][]
          ).map(([d, pos, path]) => (
            <button
              key={d}
              type="button"
              tabIndex={-1}
              aria-label={d}
              onPointerDown={(e) => {
                e.preventDefault();
                turn(d);
              }}
              className={`grid size-12 cursor-pointer place-items-center rounded-lg border border-[var(--vos-line)] bg-[var(--vos-panel-2)] active:bg-[var(--vos-sel)] ${pos}`}
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d={path} />
              </svg>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
