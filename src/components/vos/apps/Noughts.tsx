'use client';

import React, { useEffect, useState } from 'react';

import { play } from '../sound';
import { useRootFocus } from './kit';

/*
 * Noughts and crosses against the computer (Easy plays loosely, Hard never loses) or two players on one
 * screen. Who starts swaps every round. Keys: 1-9 (reading order) or the arrows and Enter, N for a new round.
 */

type Mark = 'X' | 'O';
type Mode = 'easy' | 'hard' | 'two';
type Board = (Mark | null)[];

const LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];
const MODES: { id: Mode; label: string }[] = [
  { id: 'easy', label: 'Easy' },
  { id: 'hard', label: 'Hard' },
  { id: 'two', label: '2 players' },
];

function winner(b: Board): { mark: Mark; line: number[] } | null {
  for (const l of LINES) {
    const m = b[l[0]];
    if (m && m === b[l[1]] && m === b[l[2]]) return { mark: m, line: l };
  }
  return null;
}
const free = (b: Board) => b.flatMap((v, i) => (v ? [] : [i]));
const other = (m: Mark): Mark => (m === 'X' ? 'O' : 'X');
const pickOne = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

function minimax(b: Board, turn: Mark, me: Mark, depth: number): number {
  const w = winner(b);
  if (w) return w.mark === me ? 10 - depth : depth - 10;
  const f = free(b);
  if (!f.length) return 0;
  let best = turn === me ? -Infinity : Infinity;
  for (const i of f) {
    b[i] = turn;
    const s = minimax(b, other(turn), me, depth + 1);
    b[i] = null;
    best = turn === me ? Math.max(best, s) : Math.min(best, s);
  }
  return best;
}

function bestMove(b: Board, me: Mark): number {
  const f = free(b);
  if (f.length === 9) return pickOne([0, 2, 4, 6, 8]);
  let top = -Infinity;
  let moves: number[] = [];
  for (const i of f) {
    const t = b.slice();
    t[i] = me;
    const s = minimax(t, other(me), me, 0);
    if (s > top) {
      top = s;
      moves = [i];
    } else if (s === top) moves.push(i);
  }
  return pickOne(moves);
}

function looseMove(b: Board, me: Mark): number {
  const f = free(b);
  const finishing = (m: Mark) =>
    f.filter((i) => {
      const t = b.slice();
      t[i] = m;
      return winner(t)?.mark === m;
    });
  const win = finishing(me);
  if (win.length && Math.random() < 0.7) return pickOne(win);
  const block = finishing(other(me));
  if (block.length && Math.random() < 0.45) return pickOne(block);
  return pickOne(f);
}

export function Noughts() {
  const { ref, onPointerDown, onMouseDown } = useRootFocus<HTMLDivElement>();
  const [mode, setMode] = useState<Mode>('hard');
  const [board, setBoard] = useState<Board>(() => Array(9).fill(null));
  const [round, setRound] = useState(0);
  const [score, setScore] = useState({ X: 0, O: 0, draw: 0 });
  const [cursor, setCursor] = useState(-1);

  const starter: Mark = round % 2 === 0 ? 'X' : 'O';
  const count = board.filter(Boolean).length;
  const turn: Mark = count % 2 === 0 ? starter : other(starter);
  const win = winner(board);
  const draw = !win && count === 9;
  const over = !!win || draw;
  const vsCpu = mode !== 'two';
  const cpuTurn = vsCpu && turn === 'O' && !over;

  const place = (i: number) => {
    if (over || board[i]) return;
    const next = board.slice();
    next[i] = turn;
    setBoard(next);
    const w = winner(next);
    if (w) {
      setScore((s) => ({ ...s, [w.mark]: s[w.mark] + 1 }));
      play(vsCpu && w.mark === 'O' ? 'error' : 'open');
    } else if (next.every(Boolean)) {
      setScore((s) => ({ ...s, draw: s.draw + 1 }));
      play('close');
    } else play('click');
  };

  // the computer plays O, after a short beat
  useEffect(() => {
    if (!cpuTurn) return;
    const id = window.setTimeout(() => place(mode === 'hard' ? bestMove(board, 'O') : looseMove(board, 'O')), 380);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cpuTurn, board, mode]);

  const human = (i: number) => {
    if (cpuTurn) return;
    place(i);
  };
  const newRound = () => {
    play('click');
    setBoard(Array(9).fill(null));
    setRound((r) => r + 1);
  };
  const pickMode = (m: Mode) => {
    play('click');
    setMode(m);
    setBoard(Array(9).fill(null));
    setRound(0);
    setScore({ X: 0, O: 0, draw: 0 });
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    const cur = cursor < 0 ? 4 : cursor;
    if (/^[1-9]$/.test(k)) {
      setCursor(+k - 1);
      human(+k - 1);
    } else if (k === 'arrowleft') setCursor(cur % 3 ? cur - 1 : cur);
    else if (k === 'arrowright') setCursor(cur % 3 < 2 ? cur + 1 : cur);
    else if (k === 'arrowup') setCursor(cur >= 3 ? cur - 3 : cur);
    else if (k === 'arrowdown') setCursor(cur < 6 ? cur + 3 : cur);
    else if (k === 'enter' || k === ' ') {
      if (over) newRound();
      else if (cursor < 0) setCursor(cur);
      else human(cur);
    } else if (k === 'n') newRound();
    else return;
    e.preventDefault();
  };

  const name = (m: Mark) => (vsCpu ? (m === 'X' ? 'You' : 'Computer') : m);
  const status = win
    ? vsCpu
      ? win.mark === 'X'
        ? 'You win.'
        : 'The computer wins.'
      : `${win.mark} wins.`
    : draw
      ? 'A draw.'
      : cpuTurn
        ? 'Computer is thinking…'
        : vsCpu
          ? 'Your move (X)'
          : `${turn} to move`;

  return (
    <div
      ref={ref}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onMouseDown={onMouseDown}
      aria-label="Noughts and crosses"
      className="@container flex h-full min-h-0 flex-col bg-[var(--vos-panel)] text-[var(--vos-ink)] outline-none select-none"
    >
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-[var(--vos-line)] px-3 py-2">
        <div className="flex gap-1">
          {MODES.map((m) => (
            <button key={m.id} type="button" tabIndex={-1} aria-pressed={mode === m.id} onClick={() => pickMode(m.id)} className="vos-opt cursor-pointer rounded-md px-2.5 py-1 text-[12.5px]">
              {m.label}
            </button>
          ))}
        </div>
        <div className="ml-auto flex gap-3 font-mono text-[11.5px] text-[var(--vos-dim)]">
          <span>
            {name('X')} <b className="text-[13px] text-[var(--vos-acc)] tabular-nums">{score.X}</b>
          </span>
          <span>
            Draw <b className="text-[13px] text-[var(--vos-ink)] tabular-nums">{score.draw}</b>
          </span>
          <span>
            {name('O')} <b className="text-[13px] text-[var(--vos-ink)] tabular-nums">{score.O}</b>
          </span>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 place-items-center p-3 [container-type:size]">
        <div role="grid" aria-label="Board" className="grid size-[min(100cqw,100cqh)] grid-cols-3 grid-rows-3 gap-[2%]">
          {board.map((v, i) => {
            const lit = win?.line.includes(i);
            return (
              <button
                key={i}
                type="button"
                tabIndex={-1}
                role="gridcell"
                aria-label={`Square ${i + 1}${v ? `, ${v}` : ''}`}
                disabled={over || !!v || cpuTurn}
                onClick={() => {
                  setCursor(-1);
                  human(i);
                }}
                className={`grid place-items-center rounded-[12%] border border-[var(--vos-line)] p-[18%] ${
                  lit ? 'bg-[var(--vos-sel)] text-[var(--vos-sel-ink)] border-[var(--vos-acc)]' : 'bg-[var(--vos-panel-2)]'
                } ${!v && !over && !cpuTurn ? 'cursor-pointer hover:border-[var(--vos-dim)]' : ''} ${over && !lit ? 'opacity-60' : ''} ${
                  cursor === i ? 'outline-2 -outline-offset-4 outline-[var(--vos-acc)]' : ''
                }`}
              >
                {v && <MarkGlyph m={v} lit={!!lit} />}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-3 border-t border-[var(--vos-line)] px-3 py-2 text-[13px]">
        <span className={`min-w-0 flex-1 truncate font-semibold ${win ? (vsCpu && win.mark === 'O' ? 'text-[var(--vos-warn)]' : 'text-[var(--vos-ok)]') : ''}`} aria-live="polite">
          {status}
        </span>
        <button type="button" tabIndex={-1} onClick={newRound} className={`vos-btn min-h-7 cursor-pointer ${over ? 'vos-btn-acc' : ''}`}>
          New round
        </button>
      </div>
    </div>
  );
}

function MarkGlyph({ m, lit }: { m: Mark; lit: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-full w-full" fill="none" strokeWidth="2.6" strokeLinecap="round" aria-hidden>
      {m === 'X' ? (
        <path d="M5 5l14 14M19 5L5 19" stroke={lit ? 'currentColor' : 'var(--vos-acc)'} />
      ) : (
        <circle cx="12" cy="12" r="7.5" stroke="currentColor" />
      )}
    </svg>
  );
}
