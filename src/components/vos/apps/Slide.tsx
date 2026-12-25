'use client';

import React, { useEffect, useState } from 'react';

import { play } from '../sound';
import { load, save, useReducedMotion, useRootFocus } from './kit';

/*
 * Slide: put the numbered tiles back in order, 1 in the top left and the gap in the bottom right. Click or tap
 * a tile in line with the gap to slide it (a whole row or column moves at once); the arrows push the tile next
 * to the gap into it. Every deal is made by random legal moves from the solved board, so it can always be
 * solved. N deals again. Fewest moves per size is kept.
 */

type Size = 3 | 4;

const BEST_KEY = 'vos-slide-best';
const SIZES: Size[] = [3, 4];
type Best = Partial<Record<Size, { moves: number; ms: number }>>;

const solved = (n: number) => [
  ...Array.from({ length: n * n - 1 }, (_, i) => i + 1),
  0,
];
const isSolved = (t: number[]) =>
  t.every((v, i) => v === (i === t.length - 1 ? 0 : i + 1));

function neighbours(gap: number, n: number) {
  const r = Math.floor(gap / n);
  const c = gap % n;
  const out: number[] = [];
  if (r > 0) out.push(gap - n);
  if (r < n - 1) out.push(gap + n);
  if (c > 0) out.push(gap - 1);
  if (c < n - 1) out.push(gap + 1);
  return out;
}

function shuffled(n: number): number[] {
  const t = solved(n);
  const steps = n === 3 ? 90 : 240;
  let gap = t.length - 1;
  let prev = -1;
  for (let s = 0; s < steps || isSolved(t); s++) {
    const opts = neighbours(gap, n).filter((i) => i !== prev);
    const i = opts[Math.floor(Math.random() * opts.length)];
    t[gap] = t[i];
    t[i] = 0;
    prev = gap;
    gap = i;
  }
  return t;
}

const clock = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export function Slide() {
  const { ref, onPointerDown, onMouseDown } = useRootFocus<HTMLDivElement>();
  const reduced = useReducedMotion();
  const [size, setSize] = useState<Size>(3);
  const [tiles, setTiles] = useState<number[]>(() => solved(3));
  const [moves, setMoves] = useState(0);
  const [startAt, setStartAt] = useState<number | null>(null);
  const [endAt, setEndAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [best, setBest] = useState<Best>({});
  const [newBest, setNewBest] = useState(false);

  const n = size;
  const won = endAt != null;

  // deal on the client only, so the server render and the first client render agree
  useEffect(() => {
    setTiles(shuffled(3));
    setBest(load<Best>(BEST_KEY, {}) || {});
  }, []);

  useEffect(() => {
    if (startAt == null || endAt != null) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [startAt, endAt]);

  const newGame = (s: Size = size) => {
    play('click');
    setSize(s);
    setTiles(shuffled(s));
    setMoves(0);
    setStartAt(null);
    setEndAt(null);
    setNewBest(false);
  };

  /** Slide every tile between `from` and the gap one step toward the gap (same row or column only). */
  const slide = (from: number) => {
    if (won) return;
    const gap = tiles.indexOf(0);
    if (from === gap || from < 0 || from >= tiles.length) return;
    const gr = Math.floor(gap / n);
    const gc = gap % n;
    const fr = Math.floor(from / n);
    const fc = from % n;
    if (gr !== fr && gc !== fc) {
      play('error');
      return;
    }
    const step = gr === fr ? (fc > gc ? 1 : -1) : fr > gr ? n : -n;
    const next = tiles.slice();
    let g = gap;
    let count = 0;
    while (g !== from) {
      next[g] = next[g + step];
      g += step;
      count++;
    }
    next[from] = 0;
    const t = Date.now();
    const start = startAt ?? t;
    if (startAt == null) setStartAt(t);
    setNow(t);
    setTiles(next);
    const total = moves + count;
    setMoves(total);
    if (isSolved(next)) {
      setEndAt(t);
      play('open');
      const ms = t - start;
      const prev = best[size];
      if (
        !prev ||
        total < prev.moves ||
        (total === prev.moves && ms < prev.ms)
      ) {
        const b = { ...best, [size]: { moves: total, ms } };
        setBest(b);
        save(BEST_KEY, b);
        setNewBest(true);
      }
    } else play('key');
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    const gap = tiles.indexOf(0);
    const gr = Math.floor(gap / n);
    const gc = gap % n;
    // the arrow names the way the tile travels: Left pulls the tile on the gap's right into it
    if (k === 'arrowleft' || k === 'a') {
      if (gc < n - 1) slide(gap + 1);
    } else if (k === 'arrowright' || k === 'd') {
      if (gc > 0) slide(gap - 1);
    } else if (k === 'arrowup' || k === 'w') {
      if (gr < n - 1) slide(gap + n);
    } else if (k === 'arrowdown' || k === 's') {
      if (gr > 0) slide(gap - n);
    } else if (k === 'n' || (k === 'enter' && won)) newGame();
    else if (k === '3' || k === '4') newGame(+k as Size);
    else return;
    e.preventDefault();
  };

  const elapsed = startAt == null ? 0 : (endAt ?? now) - startAt;
  const b = best[size];
  const status = won
    ? `Solved in ${moves} moves, ${clock(elapsed)}.`
    : 'Tap a tile beside the gap (or use the arrows) to put 1 to ' +
      (n * n - 1) +
      ' back in order.';

  return (
    <div
      ref={ref}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onMouseDown={onMouseDown}
      aria-label="Slide puzzle"
      className="@container flex h-full min-h-0 flex-col bg-[var(--vos-panel)] text-[var(--vos-ink)] outline-none select-none"
    >
      <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-[var(--vos-line)] px-3 py-2 text-[13px]">
        <div className="flex gap-1">
          {SIZES.map((s) => (
            <button
              key={s}
              type="button"
              tabIndex={-1}
              aria-pressed={size === s}
              onClick={() => newGame(s)}
              className="vos-opt cursor-pointer rounded-md px-2.5 py-1 text-[12.5px]"
            >
              {s} × {s}
            </button>
          ))}
        </div>
        <span>
          <span className="font-mono text-[11px] tracking-[0.12em] text-[var(--vos-dim)]">
            MOVES{' '}
          </span>
          <b className="font-semibold tabular-nums">{moves}</b>
        </span>
        <span>
          <span className="font-mono text-[11px] tracking-[0.12em] text-[var(--vos-dim)]">
            TIME{' '}
          </span>
          <b className="font-semibold tabular-nums">{clock(elapsed)}</b>
        </span>
        <span title={b ? `${b.moves} moves in ${clock(b.ms)}` : 'No best yet'}>
          <span className="font-mono text-[11px] tracking-[0.12em] text-[var(--vos-dim)]">
            BEST{' '}
          </span>
          <b className="font-semibold tabular-nums">{b ? b.moves : '–'}</b>
        </span>
      </div>

      <div className="relative grid min-h-0 flex-1 place-items-center p-3 [container-type:size]">
        <div
          role="grid"
          aria-label={`${n} by ${n} puzzle`}
          className="relative size-[min(100cqw,100cqh)] rounded-[3%] border border-[var(--vos-line)] bg-[var(--vos-panel-2)]"
        >
          {tiles.map((v, i) => {
            if (!v) return null;
            const r = Math.floor(i / n);
            const c = i % n;
            const home = v - 1 === i;
            return (
              <button
                key={`${n}-${v}`}
                type="button"
                tabIndex={-1}
                role="gridcell"
                aria-label={`Tile ${v}`}
                onClick={() => slide(i)}
                disabled={won}
                className="absolute top-0 left-0 cursor-pointer p-[1.2%] disabled:cursor-default"
                style={{
                  width: `${100 / n}%`,
                  height: `${100 / n}%`,
                  transform: `translate(${c * 100}%, ${r * 100}%)`,
                  transition: reduced
                    ? 'none'
                    : 'transform 130ms cubic-bezier(.3,.7,.3,1)',
                }}
              >
                <span
                  className={`grid h-full w-full place-items-center rounded-[9%] border bg-[var(--vos-panel)] font-semibold tabular-nums [font-family:var(--font-display)] hover:border-[var(--vos-dim)] ${
                    won
                      ? 'border-[var(--vos-acc)] text-[var(--vos-acc)]'
                      : home
                        ? 'border-[var(--vos-line)] text-[var(--vos-acc)]'
                        : 'border-[var(--vos-line)] text-[var(--vos-ink)]'
                  }`}
                  style={{
                    fontSize: `calc(min(100cqw, 100cqh) / ${n} * 0.36)`,
                  }}
                >
                  {v}
                </span>
              </button>
            );
          })}
        </div>
        {won && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center p-4">
            <div className="pointer-events-auto max-w-[260px] rounded-xl border border-[var(--vos-line)] bg-[var(--vos-panel)] px-5 py-4 text-center shadow-[var(--vos-shadow)]">
              <p className="text-[20px] font-bold [font-family:var(--font-display)]">
                Solved
              </p>
              <p className="mt-1 text-[13.5px] text-[var(--vos-dim2)]">
                {moves} moves · {clock(elapsed)}
                {newBest && (
                  <span className="ml-1.5 font-semibold text-[var(--vos-acc)]">
                    · new best
                  </span>
                )}
              </p>
              <button
                type="button"
                tabIndex={-1}
                onClick={() => newGame()}
                className="vos-btn vos-btn-acc mt-3 cursor-pointer"
              >
                Play again
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-3 border-t border-[var(--vos-line)] px-3 py-2 text-[13px]">
        <span
          className={`min-w-0 flex-1 truncate ${won ? 'font-semibold text-[var(--vos-ok)]' : 'text-[var(--vos-dim2)]'}`}
          aria-live="polite"
          title={status}
        >
          {status}
        </span>
        <button
          type="button"
          tabIndex={-1}
          onClick={() => newGame()}
          className={`vos-btn min-h-7 cursor-pointer ${won ? 'vos-btn-acc' : ''}`}
        >
          New game
        </button>
      </div>
    </div>
  );
}
