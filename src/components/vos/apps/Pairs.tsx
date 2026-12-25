'use client';

import React, { useEffect, useRef, useState } from 'react';

import { play } from '../sound';
import { load, save, useReducedMotion, useRootFocus } from './kit';

/*
 * Pairs: a memory game with cards from the world of Ekatva (planets, landers, forts, comets...). Flip two;
 * a match stays face up, a miss turns back over. Easy is 4 x 4, Hard 6 x 4. Fewest moves per level is kept.
 * Keys: the arrows move the ring, Space or Enter flips, N deals again.
 */

type Level = 'easy' | 'hard';

const BEST_KEY = 'vos-pairs-best';
const LEVELS: Record<Level, { cols: number; rows: number; label: string }> = {
  easy: { cols: 4, rows: 4, label: 'Easy' },
  hard: { cols: 6, rows: 4, label: 'Hard' },
};
const MISS_MS = 850;

/* Twelve faces, line icons on the OS's 24-unit grid. */
const FACES: { name: string; art: React.ReactNode }[] = [
  {
    name: 'Ringed planet',
    art: (
      <>
        <circle cx="12" cy="12" r="5" />
        <path d="M7.3 10.2C4 11 2.2 12.4 2.7 13.6c.7 1.8 5.7 1.6 11.1-.4s9.1-5 8.4-6.8c-.4-1.1-2.3-1.3-4.9-.8" />
      </>
    ),
  },
  {
    name: 'Lander',
    art: (
      <>
        <path d="M9 4h6l2 7H7z" />
        <path d="M8 11l-3 7M16 11l3 7M3.5 18h3M17.5 18h3M10.5 11l-1 3h5l-1-3" />
      </>
    ),
  },
  {
    name: 'Fort tower',
    art: (
      <>
        <path d="M6.5 20V9h11v11M6.5 9V4.5h2.2v2h2.2v-2h2.2v2h2.2v-2h2.2V9" />
        <path d="M10.3 20v-3.5a1.7 1.7 0 0 1 3.4 0V20M4 20h16M11 12h2" />
      </>
    ),
  },
  {
    name: 'Tree',
    art: <path d="M12 3L7 10h3l-4.5 6.5h13L14 10h3zM12 16.5V21" />,
  },
  {
    name: 'Star',
    art: (
      <path d="M12 3.5l2.5 5.3 5.8.7-4.3 4 1.1 5.8L12 16.5l-5.1 2.8 1.1-5.8-4.3-4 5.8-.7z" />
    ),
  },
  {
    name: 'Comet',
    art: (
      <>
        <circle cx="16" cy="8" r="3.5" />
        <path d="M13.4 10.6L4 20M12.6 6.7L6.5 12.8M17.3 11.4l-6.1 6.1" />
      </>
    ),
  },
  {
    name: 'Antenna',
    art: (
      <>
        <circle cx="12" cy="7" r="1.4" />
        <path d="M8.6 3.6a4.8 4.8 0 0 0 0 6.8M15.4 3.6a4.8 4.8 0 0 1 0 6.8M12 8.6L8 21M12 8.6L16 21M9.4 16.6h5.2" />
      </>
    ),
  },
  {
    name: 'Crescent moon',
    art: <path d="M19.5 14.6A8 8 0 1 1 9.4 4.5a6.4 6.4 0 0 0 10.1 10.1z" />,
  },
  {
    name: 'Rock',
    art: (
      <path d="M3.5 18.5l2.5-7 4.5-4.5 5 1.5 3.5 4.5 1.5 5.5zM10.5 7l1.3 5.2 4.4 1.3M11.8 12.2L8 18.5" />
    ),
  },
  {
    name: 'Flag',
    art: <path d="M6 21V3.5M6 4.5h11.5l-2.8 4 2.8 4H6M4 21h4" />,
  },
  {
    name: 'Sun',
    art: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" />
      </>
    ),
  },
  {
    name: 'Compass',
    art: (
      <>
        <circle cx="12" cy="12" r="8.5" />
        <path d="M15.5 8.5l-2 5-5 2 2-5zM12 3.5v1.5M12 19v1.5" />
      </>
    ),
  },
];

function shuffle<T>(a: T[]): T[] {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}
function deal(level: Level): number[] {
  const { cols, rows } = LEVELS[level];
  const kinds = shuffle(FACES.map((_, i) => i)).slice(0, (cols * rows) / 2);
  return shuffle([...kinds, ...kinds]);
}
const clock = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export function Pairs() {
  const { ref, onPointerDown, onMouseDown } = useRootFocus<HTMLDivElement>();
  const reduced = useReducedMotion();
  const [level, setLevel] = useState<Level>('easy');
  const [cards, setCards] = useState<number[]>(() => Array(16).fill(0));
  const [open, setOpen] = useState<number[]>([]);
  const [matched, setMatched] = useState<boolean[]>(() =>
    Array(16).fill(false),
  );
  const [moves, setMoves] = useState(0);
  const [startAt, setStartAt] = useState<number | null>(null);
  const [endAt, setEndAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [cursor, setCursor] = useState(-1);
  const [best, setBest] = useState<Partial<Record<Level, number>>>({});
  const [newBest, setNewBest] = useState(false);
  const missTimer = useRef(0);

  const { cols, rows } = LEVELS[level];
  const won = endAt != null;

  // deal on the client only, so the server render and the first client render agree
  useEffect(() => {
    setCards(deal('easy'));
    setBest(load<Partial<Record<Level, number>>>(BEST_KEY, {}) || {});
  }, []);
  useEffect(() => () => window.clearTimeout(missTimer.current), []);

  // the clock ticks from the first flip until the last pair
  useEffect(() => {
    if (startAt == null || endAt != null) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [startAt, endAt]);

  const newGame = (lv: Level = level) => {
    window.clearTimeout(missTimer.current);
    play('click');
    setLevel(lv);
    const next = deal(lv);
    setCards(next);
    setOpen([]);
    setMatched(Array(next.length).fill(false));
    setMoves(0);
    setStartAt(null);
    setEndAt(null);
    setNewBest(false);
    setCursor((c) => (c >= next.length ? -1 : c));
  };

  const flip = (i: number) => {
    if (won || matched[i] || open.includes(i)) return;
    const t = Date.now();
    if (startAt == null) {
      setStartAt(t);
      setNow(t);
    }
    // a third card while a missed pair is still showing: turn the pair back at once
    if (open.length !== 1) {
      window.clearTimeout(missTimer.current);
      play('key');
      setOpen([i]);
      return;
    }
    const j = open[0];
    setMoves((m) => m + 1);
    if (cards[j] === cards[i]) {
      const next = matched.slice();
      next[i] = next[j] = true;
      setMatched(next);
      setOpen([]);
      if (next.every(Boolean)) {
        setEndAt(t);
        setNow(t);
        play('open');
        const total = moves + 1;
        const prev = best[level];
        if (prev == null || total < prev) {
          const b = { ...best, [level]: total };
          setBest(b);
          save(BEST_KEY, b);
          setNewBest(true);
        }
      } else play('click');
    } else {
      play('key');
      setOpen([j, i]);
      missTimer.current = window.setTimeout(() => setOpen([]), MISS_MS);
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    const cur = cursor < 0 ? 0 : cursor;
    const col = cur % cols;
    if (k === 'arrowleft') setCursor(col ? cur - 1 : cur);
    else if (k === 'arrowright') setCursor(col < cols - 1 ? cur + 1 : cur);
    else if (k === 'arrowup') setCursor(cur >= cols ? cur - cols : cur);
    else if (k === 'arrowdown')
      setCursor(cur + cols < cards.length ? cur + cols : cur);
    else if (k === ' ' || k === 'enter') {
      if (won) newGame();
      else if (cursor < 0) setCursor(cur);
      else flip(cur);
    } else if (k === 'n') newGame();
    else return;
    e.preventDefault();
  };

  const elapsed = startAt == null ? 0 : (endAt ?? now) - startAt;
  const left = matched.filter((m) => !m).length / 2;
  const status = won
    ? `All pairs in ${moves} moves, ${clock(elapsed)}.`
    : startAt == null
      ? 'Flip two cards to find a match; clear the board in as few moves as you can.'
      : `${left} pair${left === 1 ? '' : 's'} left · arrows and Space work too`;

  return (
    <div
      ref={ref}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onMouseDown={onMouseDown}
      aria-label="Pairs"
      className="@container flex h-full min-h-0 flex-col bg-[var(--vos-panel)] text-[var(--vos-ink)] outline-none select-none"
    >
      <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-[var(--vos-line)] px-3 py-2 text-[13px]">
        <div className="flex gap-1">
          {(Object.keys(LEVELS) as Level[]).map((lv) => (
            <button
              key={lv}
              type="button"
              tabIndex={-1}
              aria-pressed={level === lv}
              onClick={() => newGame(lv)}
              className="vos-opt cursor-pointer rounded-md px-2.5 py-1 text-[12.5px]"
            >
              {LEVELS[lv].label}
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
        <span>
          <span className="font-mono text-[11px] tracking-[0.12em] text-[var(--vos-dim)]">
            BEST{' '}
          </span>
          <b className="font-semibold tabular-nums">{best[level] ?? '–'}</b>
        </span>
      </div>

      <div className="grid min-h-0 flex-1 place-items-center p-3 [container-type:size]">
        <div
          role="grid"
          aria-label="Cards"
          className="grid gap-[1.6%]"
          style={{
            width: `min(100cqw, calc(100cqh * ${cols} / ${rows}))`,
            aspectRatio: `${cols} / ${rows}`,
            gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
            gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
          }}
        >
          {cards.map((face, i) => {
            const up = matched[i] || open.includes(i);
            const miss = open.length === 2 && open.includes(i);
            return (
              <button
                key={`${level}-${i}`}
                type="button"
                tabIndex={-1}
                role="gridcell"
                aria-label={up ? FACES[face].name : `Card ${i + 1}, face down`}
                disabled={won || matched[i]}
                onClick={() => {
                  setCursor(-1);
                  flip(i);
                }}
                className={`relative min-h-0 min-w-0 rounded-[10%] ${!up && !won ? 'cursor-pointer' : ''} ${
                  cursor === i
                    ? 'outline-2 outline-offset-2 outline-[var(--vos-acc)]'
                    : ''
                }`}
                style={{ perspective: '700px' }}
              >
                <span
                  className="absolute inset-0 block"
                  style={{
                    transformStyle: 'preserve-3d',
                    transform: up ? 'rotateY(180deg)' : 'none',
                    transition: reduced
                      ? 'none'
                      : 'transform 320ms cubic-bezier(.3,.7,.3,1)',
                  }}
                >
                  {/* back */}
                  <span
                    className="absolute inset-0 grid place-items-center rounded-[10%] border border-[var(--vos-line)] bg-[var(--vos-panel-2)] text-[var(--vos-dim)] hover:border-[var(--vos-dim)]"
                    style={{
                      backfaceVisibility: 'hidden',
                      WebkitBackfaceVisibility: 'hidden',
                    }}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      className="h-[34%] w-[34%] opacity-60"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden
                    >
                      <path
                        d="M12 4v16M4 12h16M7 7l10 10M17 7L7 17"
                        opacity=".35"
                      />
                      <circle cx="12" cy="12" r="2.2" />
                    </svg>
                  </span>
                  {/* face */}
                  <span
                    className={`absolute inset-0 grid place-items-center rounded-[10%] border ${
                      matched[i]
                        ? 'border-[var(--vos-line)] bg-[var(--vos-panel-2)] text-[var(--vos-acc)] opacity-70'
                        : miss
                          ? 'border-[var(--vos-warn)] bg-[var(--vos-panel)] text-[var(--vos-warn)]'
                          : 'border-[var(--vos-acc)] bg-[var(--vos-panel)] text-[var(--vos-acc)]'
                    }`}
                    style={{
                      backfaceVisibility: 'hidden',
                      WebkitBackfaceVisibility: 'hidden',
                      transform: 'rotateY(180deg)',
                    }}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      className="h-[58%] w-[58%]"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden
                    >
                      {FACES[face].art}
                    </svg>
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-3 border-t border-[var(--vos-line)] px-3 py-2 text-[13px]">
        <span
          className={`min-w-0 flex-1 truncate ${won ? 'font-semibold text-[var(--vos-ok)]' : 'text-[var(--vos-dim2)]'}`}
          aria-live="polite"
          title={status}
        >
          {status}
          {won && newBest && (
            <span className="ml-1.5 text-[var(--vos-acc)]">· new best</span>
          )}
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
