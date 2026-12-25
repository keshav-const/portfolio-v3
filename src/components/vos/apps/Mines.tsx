'use client';

import React, { useEffect, useRef, useState } from 'react';

import { play } from '../sound';
import { load, save, useRootFocus } from './kit';

/*
 * Mines: clear the field without opening a mine. The first open is always safe (and opens a patch). A number
 * says how many of the eight squares around it hide a mine; a flag marks a square you have worked out is a
 * mine, so you don't open it by mistake. There are only as many flags as mines, and flags wait until the
 * field is opened (before that there is nothing to reason from). Click to open; right-click, long-press or
 * Flag mode to flag; click a number whose flags are all placed to open the rest around it.
 * Keyboard: arrows move, Space or Enter opens, F flags, N starts over.
 */

type Level = 'easy' | 'medium';
type State = 'idle' | 'play' | 'won' | 'lost';
interface Cell {
  mine: boolean;
  n: number;
  open: boolean;
  flag: boolean;
}

const LEVELS: Record<Level, { label: string; cols: number; rows: number; mines: number }> = {
  easy: { label: 'Easy', cols: 9, rows: 9, mines: 10 },
  medium: { label: 'Medium', cols: 16, rows: 16, mines: 40 },
};
const BEST_KEY = 'vos-mines-best';
const NUM_TONE = ['', 'text-[var(--vos-acc)]', 'text-[var(--vos-ok)]', 'text-[var(--vos-warn)]'];

const empty = (lv: Level): Cell[] => Array.from({ length: LEVELS[lv].cols * LEVELS[lv].rows }, () => ({ mine: false, n: 0, open: false, flag: false }));

function around(i: number, cols: number, rows: number) {
  const x = i % cols;
  const y = Math.floor(i / cols);
  const out: number[] = [];
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = x + dx;
      const ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < cols && ny < rows) out.push(ny * cols + nx);
    }
  return out;
}

/** Lays the mines anywhere but the first cell and its neighbours. */
function lay(board: Cell[], lv: Level, safe: number): Cell[] {
  const { cols, rows, mines } = LEVELS[lv];
  const keep = new Set([safe, ...around(safe, cols, rows)]);
  const pool = board.map((_, i) => i).filter((i) => !keep.has(i));
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const set = new Set(pool.slice(0, mines));
  const b = board.map((c, i) => ({ ...c, mine: set.has(i) }));
  b.forEach((c, i) => (c.n = around(i, cols, rows).filter((j) => b[j].mine).length));
  return b;
}

/** Opens cells from `start`, spreading through zeros. */
function flood(b: Cell[], start: number[], cols: number, rows: number) {
  const stack = [...start];
  while (stack.length) {
    const i = stack.pop()!;
    const c = b[i];
    if (c.open || c.flag) continue;
    c.open = true;
    if (c.n === 0 && !c.mine) for (const j of around(i, cols, rows)) if (!b[j].open && !b[j].flag) stack.push(j);
  }
}

export function Mines() {
  const { ref, onPointerDown, onMouseDown } = useRootFocus<HTMLDivElement>();
  const [level, setLevel] = useState<Level>('easy');
  const [board, setBoard] = useState<Cell[]>(() => empty('easy'));
  const [state, setState] = useState<State>('idle');
  const [hit, setHit] = useState(-1);
  const [startAt, setStartAt] = useState(0);
  const [secs, setSecs] = useState(0);
  const [flagMode, setFlagMode] = useState(false);
  const [cursor, setCursor] = useState(-1);
  const [best, setBest] = useState<Partial<Record<Level, number>>>({});
  const [newBest, setNewBest] = useState(false);
  const [cell, setCell] = useState(28);
  const area = useRef<HTMLDivElement>(null);
  const press = useRef<{ timer: number; i: number; x: number; y: number } | null>(null);
  const suppress = useRef<{ i: number; t: number } | null>(null);

  const { cols, rows, mines } = LEVELS[level];
  const flags = board.filter((c) => c.flag).length;

  useEffect(() => setBest(load<Partial<Record<Level, number>>>(BEST_KEY, {}) || {}), []);

  // the timer
  useEffect(() => {
    if (state !== 'play') return;
    const id = window.setInterval(() => setSecs(Math.floor((Date.now() - startAt) / 1000)), 250);
    return () => window.clearInterval(id);
  }, [state, startAt]);

  // cells scale to the space they have
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect();
      setCell(Math.max(12, Math.min(52, Math.floor(Math.min((r.width - 18 - cols) / cols, (r.height - 18 - rows) / rows)))));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [cols, rows]);

  const reset = (lv: Level = level) => {
    setLevel(lv);
    setBoard(empty(lv));
    setState('idle');
    setHit(-1);
    setSecs(0);
    setNewBest(false);
    setTip('');
    setCursor((c) => (c >= 0 ? Math.min(c, LEVELS[lv].cols * LEVELS[lv].rows - 1) : c));
  };

  const finish = (b: Cell[], t0: number) => {
    if (b.some((c) => !c.mine && !c.open)) return b;
    const t = Math.max(1, Math.round((Date.now() - t0) / 1000));
    setSecs(t);
    setState('won');
    play('open');
    const prev = best[level];
    if (prev === undefined || t < prev) {
      const nb = { ...best, [level]: t };
      setBest(nb);
      save(BEST_KEY, nb);
      setNewBest(true);
    }
    return b.map((c) => (c.mine ? { ...c, flag: true } : c));
  };

  const open = (i: number) => {
    if (state === 'won' || state === 'lost' || board[i].flag) return;
    let b: Cell[];
    let t0 = startAt;
    if (state === 'idle') {
      b = lay(board, level, i);
      t0 = Date.now();
      setStartAt(t0);
      setState('play');
    } else b = board.map((c) => ({ ...c }));
    const c = b[i];
    let targets = [i];
    if (c.open) {
      // chord: a number with exactly that many flags around opens the rest
      const ns = around(i, cols, rows);
      const f = ns.filter((j) => b[j].flag).length;
      if (!c.n || f !== c.n) return;
      targets = ns.filter((j) => !b[j].flag && !b[j].open);
      if (!targets.length) return;
    }
    const boom = targets.find((j) => b[j].mine);
    if (boom !== undefined) {
      setHit(boom);
      setState('lost');
      play('error');
      setBoard(b.map((x) => (x.mine ? { ...x, open: true } : x)));
      return;
    }
    flood(b, targets, cols, rows);
    play('click');
    setBoard(finish(b, t0));
  };

  const [tip, setTip] = useState('');
  const flag = (i: number) => {
    if (state === 'won' || state === 'lost' || board[i].open) return;
    // a flag means "I've worked out this is a mine": nothing to work out before the first open
    if (state === 'idle') {
      play('error');
      setTip('Open a square first: flags mark mines you have worked out from the numbers.');
      return;
    }
    if (!board[i].flag && flags >= mines) {
      play('error');
      setTip(`All ${mines} flags are out. Take one back first.`);
      return;
    }
    setTip('');
    play('key');
    setBoard((bd) => bd.map((x, j) => (j === i && !x.open ? { ...x, flag: !x.flag } : x)));
  };

  const act = (i: number) => (flagMode && !board[i].open ? flag(i) : open(i));

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    const cur = cursor < 0 ? Math.floor(rows / 2) * cols + Math.floor(cols / 2) : cursor;
    const x = cur % cols;
    const y = Math.floor(cur / cols);
    if (k === 'arrowleft') setCursor(y * cols + Math.max(0, x - 1));
    else if (k === 'arrowright') setCursor(y * cols + Math.min(cols - 1, x + 1));
    else if (k === 'arrowup') setCursor(Math.max(0, y - 1) * cols + x);
    else if (k === 'arrowdown') setCursor(Math.min(rows - 1, y + 1) * cols + x);
    else if (k === ' ' || k === 'enter') {
      if (cursor < 0) setCursor(cur);
      else open(cur);
    } else if (k === 'f') {
      if (cursor < 0) setCursor(cur);
      else flag(cur);
    } else if (k === 'n' || k === 'escape') reset();
    else return;
    e.preventDefault();
  };

  const cellDown = (e: React.PointerEvent, i: number) => {
    if (e.pointerType === 'mouse') return;
    if (press.current) window.clearTimeout(press.current.timer);
    const timer = window.setTimeout(() => {
      press.current = null;
      suppress.current = { i, t: Date.now() };
      if (navigator.vibrate) navigator.vibrate(12);
      flag(i);
    }, 420);
    press.current = { timer, i, x: e.clientX, y: e.clientY };
  };
  const cellMove = (e: React.PointerEvent) => {
    const p = press.current;
    if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 10) {
      window.clearTimeout(p.timer);
      press.current = null;
    }
  };
  const cellUp = () => {
    if (press.current) window.clearTimeout(press.current.timer);
    press.current = null;
  };
  const recentLong = (i: number) => {
    const s = suppress.current;
    return !!s && s.i === i && Date.now() - s.t < 800;
  };

  const status =
    state === 'won'
      ? `Cleared in ${secs} s${newBest ? ' · new best' : ''}`
      : state === 'lost'
        ? 'Boom. That one was a mine.'
        : tip
          ? tip
          : state === 'idle'
            ? 'Open any square. Each number counts the mines touching it.'
            : flagMode
              ? 'Flag mode: tap the squares you know are mines.'
              : 'Open every square that is not a mine. Flag the ones you are sure of.';
  const b = best[level];

  return (
    <div
      ref={ref}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onMouseDown={onMouseDown}
      aria-label="Mines"
      className="@container flex h-full min-h-0 flex-col bg-[var(--vos-panel)] text-[var(--vos-ink)] outline-none select-none"
    >
      <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-[var(--vos-line)] px-3 py-2 text-[13px]">
        <div className="flex gap-1">
          {(Object.keys(LEVELS) as Level[]).map((lv) => (
            <button
              key={lv}
              type="button"
              tabIndex={-1}
              aria-pressed={level === lv}
              onClick={() => {
                play('click');
                reset(lv);
              }}
              className="vos-opt cursor-pointer rounded-md px-2.5 py-1 text-[12.5px]"
            >
              {LEVELS[lv].label}
            </button>
          ))}
        </div>
        <button
          type="button"
          tabIndex={-1}
          aria-pressed={flagMode}
          onClick={() => {
            play('click');
            setFlagMode((f) => !f);
          }}
          title="Taps place flags instead of opening squares. A flag marks a square you are sure is a mine."
          className="vos-opt inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1 text-[12.5px]"
        >
          <FlagGlyph size={13} /> Flag mode
        </button>
        <div className="ml-auto flex items-center gap-3 font-mono text-[12px]">
          <span title="Mines left to flag" className="inline-flex items-center gap-1">
            <MineGlyph size={12} /> <b className="tabular-nums">{mines - flags}</b>
          </span>
          <span title="Time" className="tabular-nums">
            {secs} s
          </span>
        </div>
      </div>

      <div ref={area} className="relative grid min-h-0 flex-1 place-items-center overflow-hidden p-2">
        <div
          role="grid"
          aria-label={`Minefield ${cols} by ${rows}`}
          className="grid touch-manipulation gap-px rounded-md border border-[var(--vos-line)] bg-[var(--vos-line)]"
          style={{ gridTemplateColumns: `repeat(${cols}, ${cell}px)`, gridAutoRows: `${cell}px` }}
          onContextMenu={(e) => e.preventDefault()}
        >
          {board.map((c, i) => {
            const shown = c.open || (state === 'lost' && c.flag);
            const wrongFlag = state === 'lost' && c.flag && !c.mine;
            const bg = c.open
              ? i === hit
                ? 'bg-[var(--vos-warn)] text-[var(--vos-panel)]'
                : 'bg-[var(--vos-panel)]'
              : c.flag
                ? 'vos-mine-flagged cursor-pointer'
                : 'vos-mine-hidden cursor-pointer';
            return (
              <button
                key={i}
                type="button"
                tabIndex={-1}
                role="gridcell"
                aria-label={c.open ? (c.mine ? 'mine' : c.n ? `${c.n}` : 'empty') : c.flag ? 'flagged' : 'hidden'}
                onPointerDown={(e) => cellDown(e, i)}
                onPointerMove={cellMove}
                onPointerUp={cellUp}
                onPointerCancel={cellUp}
                onClick={() => {
                  if (recentLong(i)) return;
                  setCursor(-1);
                  act(i);
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  if (recentLong(i)) return;
                  flag(i);
                }}
                style={{ fontSize: Math.max(10, Math.round(cell * 0.55)) }}
                className={`relative grid place-items-center leading-none font-bold tabular-nums [font-family:var(--font-display)] ${bg} ${
                  c.open && c.n && !c.mine ? (NUM_TONE[c.n] ?? 'text-[var(--vos-ink)]') : ''
                } ${cursor === i ? 'z-10 outline-2 -outline-offset-2 outline-[var(--vos-acc)]' : ''}`}
              >
                {c.open && c.mine ? <MineGlyph size={Math.round(cell * 0.55)} /> : c.open && c.n ? c.n : !c.open && c.flag ? <FlagGlyph size={Math.round(cell * 0.55)} /> : null}
                {wrongFlag && shown && <span className="absolute inset-0 grid place-items-center text-[var(--vos-warn)]">✕</span>}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-3 border-t border-[var(--vos-line)] px-3 py-2 text-[13px]">
        <span className={`min-w-0 flex-1 truncate ${tip ? 'text-[var(--vos-warn)]' : state === 'idle' || state === 'play' ? 'text-[var(--vos-dim)]' : 'font-semibold'} ${state === 'lost' ? 'text-[var(--vos-warn)]' : state === 'won' ? 'text-[var(--vos-ok)]' : ''}`} aria-live="polite">
          {status}
        </span>
        <span className="hidden font-mono text-[11.5px] text-[var(--vos-dim)] @xs:inline">Best {b !== undefined ? `${b} s` : '—'}</span>
        <button
          type="button"
          tabIndex={-1}
          onClick={() => {
            play('click');
            reset();
          }}
          className={`vos-btn min-h-7 cursor-pointer ${state === 'won' || state === 'lost' ? 'vos-btn-acc' : ''}`}
        >
          New game
        </button>
      </div>
    </div>
  );
}

function FlagGlyph({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M6 21V4" />
      <path d="M6 4h11l-2.5 4L17 12H6" fill="var(--vos-flag)" stroke="var(--vos-flag)" />
    </svg>
  );
}

function MineGlyph({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <circle cx="12" cy="12" r="5.5" fill="currentColor" />
      <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1" />
    </svg>
  );
}
