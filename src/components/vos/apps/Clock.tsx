'use client';

import React, { useEffect, useRef, useState } from 'react';

import { play } from '../sound';
import { fromField, useReducedMotion, useRootFocus } from './kit';

/*
 * Clock: the local time with an analogue face and a few world clocks, a stopwatch with laps, and a countdown
 * timer. All three stay mounted so the stopwatch and the timer keep going while another tab is showing.
 * Nothing time-dependent renders until after mount, so the server and the first client render agree.
 */

type Tab = 'clock' | 'stopwatch' | 'timer';
type KeyFn = (e: React.KeyboardEvent) => void;

const pad = (n: number, w = 2) => String(Math.floor(n)).padStart(w, '0');

/** The current time, updated every `ms`, or null before mount. */
function useNow(ms = 250) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), ms);
    return () => window.clearInterval(id);
  }, [ms]);
  return now;
}

export function Clock() {
  const [tab, setTab] = useState<Tab>('clock');
  const [timerDone, setTimerDone] = useState(false);
  const { ref, onPointerDown, onMouseDown } = useRootFocus<HTMLDivElement>();
  const keys = useRef<Partial<Record<Tab, KeyFn>>>({});

  const tabs: { id: Tab; label: string }[] = [
    { id: 'clock', label: 'Clock' },
    { id: 'stopwatch', label: 'Stopwatch' },
    { id: 'timer', label: 'Timer' },
  ];
  const pick = (t: Tab) => {
    play('click');
    setTab(t);
    if (t === 'timer') setTimerDone(false);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (!fromField(e) && (e.key === '1' || e.key === '2' || e.key === '3')) {
      pick(tabs[+e.key - 1].id);
      e.preventDefault();
      return;
    }
    keys.current[tab]?.(e);
  };

  return (
    <div
      ref={ref}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onMouseDown={onMouseDown}
      aria-label="Clock"
      className="@container flex h-full min-h-0 flex-col bg-[var(--vos-panel)] text-[var(--vos-ink)] outline-none"
    >
      <div role="tablist" aria-label="Clock modes" className="flex shrink-0 gap-1 border-b border-[var(--vos-line)] px-2 py-1.5">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            tabIndex={-1}
            aria-selected={tab === t.id}
            aria-current={tab === t.id}
            onClick={() => pick(t.id)}
            className="vos-place relative cursor-pointer rounded-md px-3 py-1.5 text-[13px]"
          >
            {t.label}
            {t.id === 'timer' && timerDone && tab !== 'timer' && (
              <span className="absolute top-1 right-1 size-1.5 rounded-full bg-[var(--vos-acc)]" aria-label="finished" />
            )}
          </button>
        ))}
      </div>
      <div className="relative min-h-0 flex-1">
        <div hidden={tab !== 'clock'} className="h-full">
          <ClockFace />
        </div>
        <div hidden={tab !== 'stopwatch'} className="h-full">
          <Stopwatch bind={(f) => (keys.current.stopwatch = f)} />
        </div>
        <div hidden={tab !== 'timer'} className="h-full">
          <Timer bind={(f) => (keys.current.timer = f)} onDone={() => setTimerDone(true)} />
        </div>
      </div>
    </div>
  );
}

/* ---------- Clock ---------- */

const WORLD = [
  { city: 'Bengaluru', tz: 'Asia/Kolkata' },
  { city: 'London', tz: 'Europe/London' },
  { city: 'New York', tz: 'America/New_York' },
  { city: 'San Francisco', tz: 'America/Los_Angeles' },
  { city: 'Tokyo', tz: 'Asia/Tokyo' },
];

/** Minutes the zone is ahead of UTC at `d`. */
function zoneOffset(d: Date, tz: string) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' })
      .formatToParts(d)
      .map((x) => [x.type, x.value]),
  );
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
  return Math.round((asUtc - Math.floor(d.getTime() / 1000) * 1000) / 60000);
}
const ymd = (d: Date, tz?: string) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);

function diffLabel(min: number) {
  if (min === 0) return 'Same time';
  const s = min > 0 ? '+' : '−';
  const a = Math.abs(min);
  const h = Math.floor(a / 60);
  const m = a % 60;
  return `${s}${h}h${m ? ` ${m}m` : ''}`;
}

function ClockFace() {
  const now = useNow(250);
  const [h12, setH12] = useState(false);
  useEffect(() => {
    // follow the visitor's own preference for a 12 or 24 hour clock
    setH12(new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hour12 === true);
  }, []);

  if (!now) return <div className="h-full" aria-hidden />;

  const sec = now.getSeconds();
  const min = now.getMinutes() + sec / 60;
  const hr = (now.getHours() % 12) + min / 60;
  const hh = h12 ? now.getHours() % 12 || 12 : now.getHours();
  const localOff = -now.getTimezoneOffset();
  const localDay = ymd(now);
  const tzName = Intl.DateTimeFormat().resolvedOptions().timeZone;

  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto">
      <div className="flex flex-col items-center gap-4 p-4 @md:flex-row @md:justify-center @md:gap-8 @md:p-6">
        <Analogue hr={hr} min={min} sec={sec} />
        <div className="text-center @md:text-left">
          <p className="leading-none font-semibold tabular-nums [font-family:var(--font-display)] text-[length:clamp(34px,11cqw,64px)]" aria-live="off">
            {pad(hh)}:{pad(now.getMinutes())}
            <span className="text-[0.5em] text-[var(--vos-dim)]">:{pad(sec)}</span>
            {h12 && <span className="ml-1 text-[0.35em] text-[var(--vos-dim)]">{now.getHours() < 12 ? 'AM' : 'PM'}</span>}
          </p>
          <p className="mt-2 text-[14px] text-[var(--vos-dim2)]">{now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
          <p className="mt-0.5 font-mono text-[11.5px] text-[var(--vos-dim)]">{tzName.replace(/_/g, ' ')}</p>
        </div>
      </div>
      <div className="border-t border-[var(--vos-line)] px-2 py-2">
        <p className="px-2 pb-1 font-mono text-[11px] tracking-[0.12em] text-[var(--vos-dim)]">WORLD</p>
        <ul>
          {WORLD.map((w) => {
            const off = zoneOffset(now, w.tz);
            const day = ymd(now, w.tz);
            const when = day === localDay ? 'Today' : day > localDay ? 'Tomorrow' : 'Yesterday';
            const time = new Intl.DateTimeFormat(undefined, { timeZone: w.tz, hour: '2-digit', minute: '2-digit', hour12: h12 }).format(now);
            return (
              <li key={w.tz} className="vos-row flex items-baseline gap-3 rounded-md px-2 py-1.5 text-[13.5px]">
                <span className="min-w-0 flex-1 truncate">{w.city}</span>
                <span className="vos-row-dim hidden font-mono text-[11.5px] @xs:inline">
                  {when} · {diffLabel(off - localOff)}
                </span>
                <span className="w-[5.5em] text-right font-semibold tabular-nums">{time}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

function Analogue({ hr, min, sec }: { hr: number; min: number; sec: number }) {
  const hand = (deg: number, len: number, w: number, color: string) => (
    <line x1="50" y1="50" x2="50" y2={50 - len} stroke={color} strokeWidth={w} strokeLinecap="round" transform={`rotate(${deg} 50 50)`} />
  );
  return (
    <svg viewBox="0 0 100 100" className="aspect-square w-[clamp(120px,38cqw,220px)] shrink-0" role="img" aria-label="Analogue clock">
      <circle cx="50" cy="50" r="47" fill="var(--vos-panel-2)" stroke="var(--vos-line)" strokeWidth="1.2" />
      {Array.from({ length: 60 }, (_, i) => {
        const big = i % 5 === 0;
        return (
          <line
            key={i}
            x1="50"
            y1={big ? 7 : 7.5}
            x2="50"
            y2={big ? 13 : 9.5}
            stroke={big ? 'var(--vos-ink)' : 'var(--vos-dim)'}
            strokeWidth={big ? 1.6 : 0.6}
            strokeLinecap="round"
            transform={`rotate(${i * 6} 50 50)`}
          />
        );
      })}
      {hand(hr * 30, 24, 3.4, 'var(--vos-ink)')}
      {hand(min * 6, 34, 2.2, 'var(--vos-ink)')}
      {hand(sec * 6, 38, 1, 'var(--vos-acc)')}
      <circle cx="50" cy="50" r="2.4" fill="var(--vos-acc)" />
    </svg>
  );
}

/* ---------- Stopwatch ---------- */

function fmtMs(ms: number) {
  const cs = Math.floor(ms / 10) % 100;
  const s = Math.floor(ms / 1000) % 60;
  const m = Math.floor(ms / 60000) % 60;
  const h = Math.floor(ms / 3600000);
  return `${h ? `${h}:${pad(m)}` : pad(m)}:${pad(s)}.${pad(cs)}`;
}

function Stopwatch({ bind }: { bind: (f: KeyFn) => void }) {
  const [running, setRunning] = useState(false);
  const [base, setBase] = useState(0); // ms banked before the current run
  const [since, setSince] = useState(0); // performance.now() when the current run started
  const [, setFrame] = useState(0);
  const [laps, setLaps] = useState<number[]>([]); // totals at each lap press

  useEffect(() => {
    if (!running) return;
    let raf = 0;
    const tick = () => {
      setFrame((n) => n + 1);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [running]);

  const elapsed = () => base + (running ? performance.now() - since : 0);
  const total = elapsed();

  const toggle = () => {
    play('click');
    if (running) {
      setBase(elapsed());
      setRunning(false);
    } else {
      setSince(performance.now());
      setRunning(true);
    }
  };
  const lap = () => {
    if (!running) return;
    play('key');
    setLaps((l) => [...l, elapsed()]);
  };
  const reset = () => {
    play('click');
    setRunning(false);
    setBase(0);
    setLaps([]);
  };

  bind((e) => {
    if (fromField(e)) return;
    const k = e.key.toLowerCase();
    if (k === ' ' || k === 'enter') toggle();
    else if (k === 'l') lap();
    else if (k === 'r' || k === 'escape') reset();
    else return;
    e.preventDefault();
  });

  const splits = laps.map((t, i) => t - (i ? laps[i - 1] : 0));
  const fast = splits.length > 2 ? Math.min(...splits) : -1;
  const slow = splits.length > 2 ? Math.max(...splits) : -1;
  const current = total - (laps.length ? laps[laps.length - 1] : 0);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 flex-col items-center gap-4 px-4 pt-6 pb-4">
        <p className="leading-none font-semibold tabular-nums [font-family:var(--font-display)] text-[length:clamp(36px,13cqw,72px)]">{fmtMs(total)}</p>
        <div className="flex gap-2">
          <button type="button" tabIndex={-1} onClick={running ? lap : reset} disabled={!running && total === 0} className="vos-btn min-w-[88px] justify-center disabled:opacity-40">
            {running ? 'Lap' : 'Reset'}
          </button>
          <button type="button" tabIndex={-1} onClick={toggle} className="vos-btn vos-btn-acc min-w-[88px] justify-center">
            {running ? 'Stop' : total ? 'Resume' : 'Start'}
          </button>
        </div>
        <p className="font-mono text-[11px] text-[var(--vos-dim)]">Space start/stop · L lap · R reset</p>
      </div>
      <ol className="min-h-0 flex-1 overflow-y-auto border-t border-[var(--vos-line)] px-2 py-1">
        {(laps.length > 0 || running) && (
          <li className="flex gap-3 px-2 py-1.5 text-[13.5px] text-[var(--vos-dim)]">
            <span className="w-16">Lap {laps.length + 1}</span>
            <span className="flex-1 text-right tabular-nums">{fmtMs(current)}</span>
            <span className="w-24 text-right tabular-nums">{fmtMs(total)}</span>
          </li>
        )}
        {splits
          .map((s, i) => ({ s, i }))
          .reverse()
          .map(({ s, i }) => (
            <li key={i} className="vos-row flex gap-3 rounded-md px-2 py-1.5 text-[13.5px]">
              <span className="w-16">Lap {i + 1}</span>
              <span
                className={`flex-1 text-right font-semibold tabular-nums ${s === fast ? 'text-[var(--vos-ok)]' : s === slow ? 'text-[var(--vos-warn)]' : ''}`}
                title={s === fast ? 'Fastest' : s === slow ? 'Slowest' : undefined}
              >
                {fmtMs(s)}
              </span>
              <span className="vos-row-dim w-24 text-right tabular-nums">{fmtMs(laps[i])}</span>
            </li>
          ))}
      </ol>
    </div>
  );
}

/* ---------- Timer ---------- */

const PRESETS = [1, 5, 10, 25];

function Timer({ bind, onDone }: { bind: (f: KeyFn) => void; onDone: () => void }) {
  const [dur, setDur] = useState(5 * 60000);
  const [left, setLeft] = useState(5 * 60000);
  const [endAt, setEndAt] = useState<number | null>(null); // Date.now() when it will finish, while running
  const [done, setDone] = useState(false);
  const [custom, setCustom] = useState('');
  const reduced = useReducedMotion();
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    if (endAt === null) return;
    const tick = () => {
      const r = endAt - Date.now();
      if (r <= 0) {
        setLeft(0);
        setEndAt(null);
        setDone(true);
        play('open');
        window.setTimeout(() => play('open'), 260);
        window.setTimeout(() => play('open'), 520);
        doneRef.current();
      } else setLeft(r);
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [endAt]);

  const running = endAt !== null;
  const set = (ms: number) => {
    play('click');
    setEndAt(null);
    setDone(false);
    setDur(ms);
    setLeft(ms);
  };
  const toggle = () => {
    play('click');
    if (running) {
      setLeft(Math.max(0, endAt - Date.now()));
      setEndAt(null);
    } else {
      const from = done || left <= 0 ? dur : left;
      setDone(false);
      setLeft(from);
      setEndAt(Date.now() + from);
    }
  };
  const reset = () => set(dur);
  const applyCustom = () => {
    const m = parseFloat(custom);
    if (!Number.isFinite(m) || m <= 0) return play('error');
    set(Math.round(Math.min(m, 999) * 60000));
    setCustom('');
  };

  bind((e) => {
    if (fromField(e)) return;
    const k = e.key.toLowerCase();
    if (k === ' ' || k === 'enter') toggle();
    else if (k === 'r' || k === 'escape') reset();
    else return;
    e.preventDefault();
  });

  const secs = Math.ceil(left / 1000);
  const label = `${secs >= 3600 ? `${Math.floor(secs / 3600)}:${pad((secs / 60) % 60)}` : pad(secs / 60)}:${pad(secs % 60)}`;
  const frac = dur ? left / dur : 0;
  const R = 44;
  const C = 2 * Math.PI * R;

  return (
    <div className="flex h-full min-h-0 flex-col items-center gap-3 overflow-y-auto px-4 py-4 @md:flex-row @md:justify-center @md:gap-8">
      <div className="relative grid aspect-square w-[clamp(150px,46cqw,240px)] shrink-0 place-items-center">
        <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden>
          <circle cx="50" cy="50" r={R} fill="none" stroke="var(--vos-panel-2)" strokeWidth="6" />
          <circle
            cx="50"
            cy="50"
            r={R}
            fill="none"
            stroke={done ? 'var(--vos-ok)' : 'var(--vos-acc)'}
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - (done ? 1 : frac))}
            style={{ transition: reduced || !running ? 'none' : 'stroke-dashoffset 250ms linear' }}
          />
        </svg>
        <div className="text-center" aria-live="polite">
          {done ? (
            <p className="text-[22px] font-semibold text-[var(--vos-ok)] [font-family:var(--font-display)]">Time&apos;s up</p>
          ) : (
            <p className="leading-none font-semibold tabular-nums [font-family:var(--font-display)] text-[length:clamp(28px,9cqw,48px)]" aria-live="off">
              {label}
            </p>
          )}
          <p className="mt-1 font-mono text-[11px] text-[var(--vos-dim)]">{running ? 'running' : done ? 'done' : left < dur ? 'paused' : `${Math.round(dur / 60000)} min`}</p>
        </div>
      </div>
      <div className="flex w-full max-w-[300px] flex-col gap-3">
        <div className="flex justify-center gap-2">
          <button type="button" tabIndex={-1} onClick={reset} disabled={!running && !done && left === dur} className="vos-btn min-w-[88px] justify-center disabled:opacity-40">
            Reset
          </button>
          <button type="button" tabIndex={-1} onClick={toggle} className="vos-btn vos-btn-acc min-w-[88px] justify-center">
            {running ? 'Pause' : done ? 'Again' : left < dur ? 'Resume' : 'Start'}
          </button>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {PRESETS.map((m) => (
            <button key={m} type="button" tabIndex={-1} aria-pressed={dur === m * 60000} onClick={() => set(m * 60000)} className="vos-opt cursor-pointer rounded-md py-1.5 text-[13px]">
              {m} min
            </button>
          ))}
        </div>
        <form
          className="flex gap-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            applyCustom();
          }}
        >
          <label className="flex min-w-0 flex-1 items-center gap-2 rounded-md border border-[var(--vos-line)] px-2.5 focus-within:border-[var(--vos-acc)]">
            <span className="sr-only">Custom minutes</span>
            <input
              type="number"
              inputMode="decimal"
              min={0.1}
              max={999}
              step="any"
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              placeholder="Minutes"
              className="h-8 min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-[var(--vos-dim)]"
            />
          </label>
          <button type="submit" className="vos-btn">
            Set
          </button>
        </form>
        <p className="text-center font-mono text-[11px] text-[var(--vos-dim)]">Space start/pause · R reset</p>
      </div>
    </div>
  );
}
