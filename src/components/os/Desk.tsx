'use client';

import { deskItems } from '@/config/Desk';
import { heroConfig } from '@/config/Hero';
import { projects } from '@/config/Projects';
import { Link, useTransitionRouter } from 'next-view-transitions';
import React, { useCallback, useEffect, useRef, useState } from 'react';

import { Boot } from './Boot';
import { Clock } from './Clock';
import { Console } from './Console';
import { PixelIcon } from './PixelIcon';
import { Pipeline, PipelineStatus } from './Pipeline';
import { ThemeKey } from './ThemeKey';
import { type WinState, Window } from './Window';

/*
 * The home page: the KL-1 desk. Icons on the left open pages (double-click, or Enter; one tap on touch).
 * Windows can be dragged by their title bars, closed, and reopened from the dock. Every page the desk opens is
 * a plain reading page with its own address.
 */
type WinId = 'console' | 'cpu' | 'shelf';
const TITLES: Record<WinId, { title: string; icon: 'console' | 'chip' | 'folder' }> = {
  console: { title: 'console', icon: 'console' },
  cpu: { title: 'inside · cpu', icon: 'chip' },
  shelf: { title: 'on the desk', icon: 'folder' },
};

function useWindows() {
  const [w, setW] = useState<Record<WinId, WinState>>({
    console: { open: true, x: 0, y: 0, z: 3 },
    cpu: { open: true, x: 0, y: 0, z: 2 },
    shelf: { open: true, x: 0, y: 0, z: 1 },
  });
  const [focus, setFocus] = useState<WinId>('console');
  const top = useRef(10);
  const raise = useCallback((id: WinId) => {
    top.current += 1;
    setFocus(id);
    setW((s) => ({ ...s, [id]: { ...s[id], open: true, z: top.current } }));
  }, []);
  const move = (id: WinId) => (x: number, y: number) => setW((s) => ({ ...s, [id]: { ...s[id], x, y } }));
  const close = (id: WinId) => () => setW((s) => ({ ...s, [id]: { ...s[id], open: false } }));
  const toggle = (id: WinId) => (w[id].open && focus === id ? close(id)() : raise(id));
  return { w, focus, raise, move, close, toggle };
}

// icon positions the visitor dragged to, kept in their own browser only
const POS_KEY = 'kl1-icons';
function readPos(): Record<string, [number, number]> {
  try {
    return JSON.parse(localStorage.getItem(POS_KEY) || '{}');
  } catch {
    return {};
  }
}

function DeskIcon({
  item,
  selected,
  onSelect,
  pos,
  onPos,
}: {
  item: (typeof deskItems)[number];
  selected: boolean;
  onSelect: () => void;
  pos: [number, number];
  onPos: (p: [number, number], done: boolean) => void;
}) {
  const router = useTransitionRouter();
  const open = () => {
    window.dispatchEvent(new CustomEvent('kl1:go', { detail: item.href }));
    router.push(item.href);
  };
  const drag = useRef<{ sx: number; sy: number; ox: number; oy: number; moved: boolean } | null>(null);
  const moved = useRef(false);
  return (
    <button
      type="button"
      onPointerDown={(e) => {
        if (e.pointerType === 'touch') return;
        drag.current = { sx: e.clientX, sy: e.clientY, ox: pos[0], oy: pos[1], moved: false };
        moved.current = false;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        const dx = e.clientX - d.sx;
        const dy = e.clientY - d.sy;
        if (!d.moved && Math.hypot(dx, dy) < 5) return;
        d.moved = moved.current = true;
        onPos([d.ox + dx, d.oy + dy], false);
      }}
      onPointerUp={(e) => {
        const d = drag.current;
        drag.current = null;
        // drop on a 12px grid so icons line up
        if (d?.moved) onPos([Math.round((d.ox + e.clientX - d.sx) / 12) * 12, Math.round((d.oy + e.clientY - d.sy) / 12) * 12], true);
      }}
      onClick={(e) => {
        if (moved.current) return;
        onSelect();
        // one tap opens on touch screens; a mouse needs a double-click, like a desk
        if ((e.nativeEvent as PointerEvent).pointerType === 'touch') open();
      }}
      onDoubleClick={() => !moved.current && open()}
      onKeyDown={(e) => e.key === 'Enter' && open()}
      style={{ transform: `translate(${pos[0]}px, ${pos[1]}px)` }}
      className="group relative z-10 flex w-[5.5rem] cursor-default touch-none flex-col items-center gap-1.5 py-1.5 outline-none"
      aria-label={`${item.label}: ${item.note}`}
      title="Double-click to open · drag to move"
    >
      <span className={`p-1 ${selected ? 'bg-signal/25' : ''} group-focus-visible:outline-signal group-focus-visible:outline-2`}>
        <PixelIcon name={item.icon} size={44} />
      </span>
      <span
        className={`px-1 font-mono text-[11.5px] leading-tight font-semibold ${selected ? 'bg-signal text-background' : ''}`}
      >
        {item.label}
      </span>
    </button>
  );
}

function Intro() {
  return (
    <div className="flex flex-col justify-center">
      <p className="text-muted-foreground flex items-center gap-2 font-mono text-[11.5px] tracking-[0.18em] uppercase">
        <span className="bg-ok size-2" aria-hidden /> {heroConfig.status}
      </p>
      <h1 className="serif mt-5 text-[clamp(4rem,7vw,6.6rem)] leading-[0.86] font-medium tracking-[-0.035em]">
        Keshav
        <br />
        <em className="font-normal">Laddha.</em>
      </h1>
      <p className="serif mt-6 text-[1.6rem] leading-[1.15] tracking-tight">
        Applied AI &amp; AI backend engineer.
        <br />
        <em className="text-muted-foreground">Software engineer, front to back.</em>
      </p>
      <p className="mt-5 max-w-[28rem] font-mono text-[13.5px] leading-[1.7]">
        {heroConfig.summary.before}
        <mark className="bg-accent text-accent-foreground px-0.5">{heroConfig.summary.mark}</mark>
        {heroConfig.summary.after}
      </p>
      <p className="text-muted-foreground mt-7 font-mono text-[11px] tracking-[0.18em] uppercase">Hiring?</p>
      <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-3">
        <Link href="/resume" className="key bg-card hover:bg-accent inline-flex items-center gap-2 px-3.5 py-2 font-mono text-[13px] font-semibold">
          <PixelIcon name="doc" size={18} /> Read the resume →
        </Link>
        <Link href="/projects" className="font-mono text-[13px] font-semibold underline underline-offset-4 hover:text-signal-ink">
          See the work →
        </Link>
        <Link href="/contact" className="font-mono text-[13px] font-semibold underline underline-offset-4 hover:text-signal-ink">
          Get in touch →
        </Link>
      </div>
    </div>
  );
}

function Shelf() {
  return (
    <ul className="divide-border divide-y-[1.5px]">
      {projects.map((p, i) => {
        const s = p.projectDetailsPageSlug.split('/').pop() as string;
        const item = deskItems.find((d) => d.id === s);
        return (
          <li key={p.title}>
            <Link href={p.projectDetailsPageSlug} className="group hover:bg-accent flex items-start gap-3 px-3 py-2.5">
              <span className="text-muted-foreground mt-1 font-mono text-[10.5px]">{String(i + 1).padStart(2, '0')}</span>
              <span className="min-w-0 flex-1">
                <span className="serif block text-[1.3rem] leading-tight">{p.title}</span>
                <span className="text-muted-foreground block truncate font-mono text-[11px]">{item?.note ?? p.kind}</span>
              </span>
              <span className="text-signal-ink mt-1 font-mono text-sm transition-transform group-hover:translate-x-0.5">→</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export default function Desk({ chatEnabled }: { chatEnabled: boolean }) {
  const { w, focus, raise, move, close, toggle } = useWindows();
  const [sel, setSel] = useState<string | null>(null);
  const runRef = useRef<((c: string) => void) | null>(null);
  const [pos, setPos] = useState<Record<string, [number, number]>>({});
  useEffect(() => setPos(readPos()), []);
  const placeIcon = (id: string) => (p: [number, number], done: boolean) =>
    setPos((s) => {
      const n = { ...s, [id]: p };
      if (done)
        try {
          localStorage.setItem(POS_KEY, JSON.stringify(n));
        } catch {}
      return n;
    });

  useEffect(() => {
    const off = (e: PointerEvent) => !(e.target as HTMLElement).closest('[data-icons]') && setSel(null);
    window.addEventListener('pointerdown', off);
    return () => window.removeEventListener('pointerdown', off);
  }, []);

  const win = (id: WinId, extra: { className?: string; bodyClassName?: string; status?: React.ReactNode }, body: React.ReactNode) => (
    <Window
      title={TITLES[id].title}
      icon={TITLES[id].icon}
      state={w[id]}
      focused={focus === id}
      onFocus={() => focus !== id && raise(id)}
      onMove={move(id)}
      onClose={close(id)}
      {...extra}
    >
      {body}
    </Window>
  );

  return (
    <div className="desk-bg scan flex min-h-dvh flex-col lg:h-dvh lg:overflow-hidden">
      <Boot />
      {/* menu bar */}
      <nav className="bg-bar border-hard z-40 flex h-9 shrink-0 items-center gap-1 border-b-[1.5px] px-2 font-mono text-[12.5px] dark:border-[#4a4436]">
        <span className="flex items-center gap-2 px-2 font-bold">
          <span className="bg-signal size-3" aria-hidden /> KL-1
        </span>
        <Link href="/projects" className="hover:bg-accent hidden px-2 sm:block">
          Projects
        </Link>
        <Link href="/about" className="hover:bg-accent hidden px-2 sm:block">
          About
        </Link>
        <button type="button" className="hover:bg-accent hidden px-2 sm:block" onClick={() => (raise('console'), runRef.current?.('/help'))}>
          Help
        </button>
        {Object.keys(pos).length > 0 && (
          <button
            type="button"
            className="hover:bg-accent hidden px-2 lg:block"
            onClick={() => {
              setPos({});
              try {
                localStorage.removeItem(POS_KEY);
              } catch {}
            }}
          >
            Tidy icons
          </button>
        )}
        <span className="flex-1" />
        <ThemeKey />
        <Clock className="hidden px-2 sm:inline" />
      </nav>

      <main className="relative flex-1 lg:min-h-0">
        <div className="mx-auto grid h-full max-w-[1500px] gap-8 px-4 py-6 sm:px-6 lg:grid-cols-[5.5rem_minmax(20rem,26rem)_minmax(0,1fr)_minmax(18rem,22rem)] lg:gap-7 lg:py-7">
          {/* icons: a column on wide screens, a grid of tiles below the intro on small ones */}
          <div data-icons className="order-2 hidden flex-col flex-wrap content-start gap-y-1 lg:order-none lg:flex">
            {deskItems.map((it) => (
              <DeskIcon
                key={it.id}
                item={it}
                selected={sel === it.id}
                onSelect={() => setSel(it.id)}
                pos={pos[it.id] ?? [0, 0]}
                onPos={placeIcon(it.id)}
              />
            ))}
          </div>

          <Intro />

          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:hidden">
            {deskItems.map((it) => (
              <li key={it.id}>
                <Link href={it.href} className="win flex items-center gap-2.5 p-2.5 hover:bg-accent">
                  <PixelIcon name={it.icon} size={32} />
                  <span className="min-w-0">
                    <span className="block font-mono text-[12.5px] font-semibold">{it.label}</span>
                    <span className="text-muted-foreground block truncate font-mono text-[10.5px]">{it.note}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>

          {win(
            'console',
            {
              className: 'h-[30rem] lg:h-full lg:max-h-[46rem] lg:self-center',
              status: (
                <>
                  <span className="bg-ok size-1.5" aria-hidden /> online
                  <span className="ml-auto">↑ ↓ history</span>
                </>
              ),
            },
            <Console chatEnabled={chatEnabled} onReady={(r) => (runRef.current = r)} />,
          )}

          <div className="flex flex-col gap-7 lg:min-h-0 lg:justify-center">
            {win('cpu', { status: <PipelineStatus /> }, <Pipeline />)}
            {win('shelf', { bodyClassName: 'overflow-y-auto' }, <Shelf />)}
          </div>
        </div>
      </main>

      {/* dock: reopen windows, and the availability light */}
      <footer className="bg-bar border-hard z-40 hidden h-10 shrink-0 items-center gap-1.5 border-t-[1.5px] px-2 font-mono text-[12px] lg:flex dark:border-[#4a4436]">
        {(Object.keys(TITLES) as WinId[]).map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => toggle(id)}
            className={`box-btn flex h-7 items-center gap-1.5 px-2 ${w[id].open && focus === id ? 'bg-accent' : ''} ${w[id].open ? '' : 'opacity-60'}`}
            aria-pressed={w[id].open}
          >
            <PixelIcon name={TITLES[id].icon} size={16} />
            {TITLES[id].title}
          </button>
        ))}
        <span className="flex-1" />
        <Link href="/contact" className="box-btn flex h-7 items-center gap-2 px-2.5">
          <span className="bg-ok size-2" aria-hidden /> Available
        </Link>
      </footer>
    </div>
  );
}
