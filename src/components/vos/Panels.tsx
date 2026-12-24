'use client';

import { projects } from '@/config/Projects';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import { Icon, type IconName } from './icons';
import { nextTurn, onSky, setSkyMode, skyMode } from './sky';
import { onSound, setSound, soundState } from './sound';
import { APPS, type AppId, type Kind } from './wm';
import { onWind, setWind, windOn } from './Wind';

/*
 * Two panels that drop from the menu bar and the dock.
 * The control centre (press the clock): the time, this month's calendar, and the switches people reach for most.
 * Apps (the grid button in the dock, or "/" on the desk): every app in one place, grouped, with a search that also
 * finds the projects.
 */

function useNow(every = 1000) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const i = setInterval(() => setNow(new Date()), every);
    return () => clearInterval(i);
  }, [every]);
  return now;
}

function Toggle({ label, icon, on, onClick }: { label: string; icon: IconName; on: boolean; onClick: () => void }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className="vos-cc-tog flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[12.5px] leading-tight">
      <span className="vos-cc-dot grid size-7 shrink-0 place-items-center rounded-full">
        <Icon name={icon} size={15} />
      </span>
      <span>
        <b className="block font-semibold">{label}</b>
        <span className="text-[11px] opacity-70">{on ? 'On' : 'Off'}</span>
      </span>
    </button>
  );
}

export function ControlCentre({ onClose, openApp, onTurn, day }: { onClose: () => void; openApp: (id: AppId) => void; onTurn: (from: Element) => void; day: boolean }) {
  const now = useNow();
  const [month, setMonth] = useState(0); // months from this one
  const [snd, setSnd] = useState(true);
  const [wind, setW] = useState(true);
  const [sky, setSky] = useState<'clock' | 'manual'>('clock');
  useEffect(() => {
    setSnd(soundState().on);
    setW(windOn());
    setSky(skyMode());
    const a = onSound(() => setSnd(soundState().on));
    const b = onWind(() => setW(windOn()));
    const c = onSky(() => setSky(skyMode()));
    return () => {
      a();
      b();
      c();
    };
  }, []);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const f = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node) && !(e.target as HTMLElement).closest('[data-cc-toggle]')) onClose();
    };
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('pointerdown', f);
    window.addEventListener('keydown', k);
    return () => {
      window.removeEventListener('pointerdown', f);
      window.removeEventListener('keydown', k);
    };
  }, [onClose]);

  const grid = useMemo(() => {
    if (!now) return null;
    const first = new Date(now.getFullYear(), now.getMonth() + month, 1);
    const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    const lead = (first.getDay() + 6) % 7; // weeks start on Monday
    const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
    while (cells.length % 7) cells.push(null);
    const isThis = month === 0;
    return { first, cells, today: isThis ? now.getDate() : -1 };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now?.getDate(), month]);

  const turn = nextTurn();
  return (
    <div ref={ref} role="dialog" aria-label="Control centre" className="vos-menu vos-cc absolute top-[38px] right-2 z-[76] w-[min(340px,calc(100vw-16px))] p-3">
      <div className="flex items-end justify-between px-1">
        <div>
          <p className="font-mono text-[34px] leading-none font-semibold tabular-nums" suppressHydrationWarning>
            {now ? now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '--:--'}
            <span className="ml-1 text-[15px] text-[var(--vos-dim)]">{now ? String(now.getSeconds()).padStart(2, '0') : ''}</span>
          </p>
          <p className="mt-1 text-[12.5px] text-[var(--vos-dim)]" suppressHydrationWarning>
            {now?.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          </p>
        </div>
        <button type="button" className="vos-btn" onClick={() => (openApp('clock'), onClose())}>
          <Icon name="clock" size={14} /> Clock
        </button>
      </div>

      {grid && (
        <div className="mt-3 rounded-xl border border-[var(--vos-line)] p-2.5">
          <div className="mb-1.5 flex items-center justify-between px-1">
            <b className="text-[13px] font-semibold">{grid.first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</b>
            <span className="flex gap-1">
              <button type="button" className="vos-tbtn" aria-label="Previous month" onClick={() => setMonth((m) => m - 1)}>
                ‹
              </button>
              {month !== 0 && (
                <button type="button" className="vos-tbtn px-1.5 text-[11px]" onClick={() => setMonth(0)}>
                  Today
                </button>
              )}
              <button type="button" className="vos-tbtn" aria-label="Next month" onClick={() => setMonth((m) => m + 1)}>
                ›
              </button>
            </span>
          </div>
          <div className="grid grid-cols-7 text-center font-mono text-[11px]">
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
              <span key={i} className="py-1 text-[var(--vos-dim)]">
                {d}
              </span>
            ))}
            {grid.cells.map((d, i) => (
              <span key={i} className={`mx-auto grid size-7 place-items-center rounded-full text-[12px] ${d === grid.today ? 'bg-[var(--vos-acc)] font-bold text-[var(--vos-acc-ink)]' : i % 7 > 4 ? 'text-[var(--vos-dim)]' : ''}`}>
                {d ?? ''}
              </span>
            ))}
          </div>
        </div>
      )}

      <div className="mt-3 grid grid-cols-2 gap-2">
        <Toggle label="Sound" icon={snd ? 'sound' : 'mute'} on={snd} onClick={() => setSound({ on: !snd })} />
        <Toggle label="Wind" icon="viyat" on={wind} onClick={() => setWind(!wind)} />
        <Toggle label="Follow the clock" icon="clock" on={sky === 'clock'} onClick={() => setSkyMode(sky === 'clock' ? 'manual' : 'clock')} />
        <button type="button" onClick={(e) => onTurn(e.currentTarget)} className="vos-cc-tog flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[12.5px] leading-tight" aria-pressed={day}>
          <span className="vos-cc-dot grid size-7 shrink-0 place-items-center rounded-full">
            <Icon name={day ? 'sun' : 'moon'} size={15} />
          </span>
          <span>
            <b className="block font-semibold">{day ? 'Midday' : 'Dusk'}</b>
            <span className="text-[11px] opacity-70">Turn to {day ? 'dusk' : 'day'}</span>
          </span>
        </button>
      </div>
      <p className="mt-2.5 px-1 text-[11.5px] text-[var(--vos-dim)]" suppressHydrationWarning>
        {sky === 'clock' ? `The sky turns to ${turn.to} at ${turn.at}.` : 'The sky is set by hand.'}
      </p>
    </div>
  );
}

const GROUPS: { kind: Kind; label: string }[] = [
  { kind: 'work', label: 'WORK' },
  { kind: 'tool', label: 'TOOLS' },
  { kind: 'game', label: 'GAMES' },
];

export function Launcher({ onClose, openApp, openPage }: { onClose: () => void; openApp: (id: AppId) => void; openPage: (href: string) => void }) {
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.focus();
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);

  const ids = Object.keys(APPS) as AppId[];
  const s = q.trim().toLowerCase();
  const apps = ids.filter((id) => !s || APPS[id].title.toLowerCase().includes(s) || id.includes(s));
  const found = s ? projects.filter((p) => p.title.toLowerCase().includes(s) || p.stack.some((t) => t.toLowerCase().includes(s))).slice(0, 4) : [];
  const results: { key: string; run: () => void }[] = [
    ...apps.map((id) => ({ key: id, run: () => openApp(id) })),
    ...found.map((p) => ({ key: p.title, run: () => openPage(p.projectDetailsPageSlug) })),
  ];
  const pick = (i: number) => {
    results[i]?.run();
    onClose();
  };

  return (
    <div className="vos-launch-bg pointer-events-auto absolute inset-0 z-[65] grid place-items-center p-4" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-label="Apps" className="vos-menu vos-launch w-[min(640px,100%)] p-4">
        <label className="flex items-center gap-2 rounded-xl border border-[var(--vos-line)] bg-[var(--vos-panel-2)] px-3 py-2">
          <Icon name="search" size={16} className="text-[var(--vos-dim)]" />
          <input
            ref={input}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setSel(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
                e.preventDefault();
                setSel((x) => Math.min(results.length - 1, x + 1));
              } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
                e.preventDefault();
                setSel((x) => Math.max(0, x - 1));
              } else if (e.key === 'Enter') pick(sel);
            }}
            placeholder="Find an app or a project"
            className="min-w-0 flex-1 bg-transparent text-[14px] outline-none placeholder:text-[var(--vos-dim)]"
            aria-label="Find an app or a project"
          />
          <kbd className="font-mono text-[10.5px] text-[var(--vos-dim)]">esc</kbd>
        </label>
        {GROUPS.map((g) => {
          const list = apps.filter((id) => APPS[id].kind === g.kind);
          if (!list.length) return null;
          return (
            <section key={g.kind} className="mt-4">
              <p className="mb-2 px-1 font-mono text-[10.5px] tracking-[0.14em] text-[var(--vos-dim)]">{g.label}</p>
              <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                {list.map((id) => {
                  const i = results.findIndex((r) => r.key === id);
                  return (
                    <li key={id}>
                      <button type="button" onClick={() => pick(i)} onPointerEnter={() => setSel(i)} data-sel={i === sel && Boolean(s)} className="vos-launch-app flex w-full flex-col items-center gap-1.5 rounded-xl p-2.5 text-center">
                        <span className="vos-appicon size-[52px]">
                          <Icon name={APPS[id].icon} size={24} />
                        </span>
                        <span className="text-[12px] leading-tight font-medium">{APPS[id].title}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
        {found.length > 0 && (
          <section className="mt-4">
            <p className="mb-2 px-1 font-mono text-[10.5px] tracking-[0.14em] text-[var(--vos-dim)]">PROJECTS</p>
            <ul>
              {found.map((p) => {
                const i = results.findIndex((r) => r.key === p.title);
                return (
                  <li key={p.title}>
                    <button type="button" onClick={() => pick(i)} onPointerEnter={() => setSel(i)} data-sel={i === sel} className="vos-row flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-[13px]">
                      <Icon name="files" size={15} />
                      <b className="font-semibold">{p.title}</b>
                      <span className="vos-row-dim truncate">{p.description}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
        {results.length === 0 && <p className="mt-6 mb-2 text-center text-[13px] text-[var(--vos-dim)]">Nothing called that here.</p>}
      </div>
    </div>
  );
}
