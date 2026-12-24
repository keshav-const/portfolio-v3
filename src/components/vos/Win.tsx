'use client';

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';

import { Icon, type IconName } from './icons';
import type { Slot } from './Chart';
import { MENU_H, type Win as WinT } from './wm';

/*
 * A Viyat OS window: a solid panel (no glass) with a title bar you drag, and minimise, fill and close buttons.
 * Every edge and corner resizes it. Dragging it against the left or right edge of the screen snaps it to that
 * half, against the menu bar fills the desk; double-clicking the title bar fills it too, and again puts it back.
 * Closing shrinks it away, minimising sends it down into its dock button, and it comes back up out of it.
 * On a phone every window is a full-screen sheet with a back button instead.
 */
type Edge = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';
type Snap = 'left' | 'right' | 'fill' | null;
export type Layout = 'fill' | 'left' | 'right' | 'left2' | 'right1' | 'left1' | 'right2';
const LAYOUTS: { id: Layout; label: string; box: [number, number] }[] = [
  { id: 'fill', label: 'Fill the desk', box: [0, 1] },
  { id: 'left', label: 'Left half', box: [0, 0.5] },
  { id: 'right', label: 'Right half', box: [0.5, 1] },
  { id: 'left2', label: 'Left two thirds', box: [0, 0.667] },
  { id: 'right1', label: 'Right third', box: [0.667, 1] },
  { id: 'left1', label: 'Left third', box: [0, 0.333] },
  { id: 'right2', label: 'Right two thirds', box: [0.333, 1] },
];
// the space left beside a window placed in a layout, where another window can go
export const OTHER: Partial<Record<Layout, Layout>> = { left: 'right', right: 'left', left2: 'right1', right1: 'left2', left1: 'right2', right2: 'left1' };
const EDGES: Edge[] = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];
const DOCK_H = 100; // room kept for the dock under a filled window

// Where a window grows from when it opens: the thing that launched it (a desktop icon, a menu item, a Files row)
// if that was noted, otherwise its button in the dock.
const origins = new Map<string, DOMRect>();
export function launchFrom(id: string, el: Element | null | undefined) {
  if (el) origins.set(id, el.getBoundingClientRect());
}

function dockDelta(id: string, el: HTMLElement | null, from?: DOMRect) {
  const btn = document.querySelector<HTMLElement>(`[data-dock="${id}"]`);
  const b = from ?? btn?.getBoundingClientRect();
  if (!b || !el) return null;
  const a = el.getBoundingClientRect();
  return {
    x: b.left + b.width / 2 - (a.left + a.width / 2),
    y: b.top + b.height / 2 - (a.top + a.height / 2),
  };
}

// the place a layout gives a window: an 8px margin round the desk and an 8px gap between two windows
export function snapRect(s: Layout) {
  const vw = window.innerWidth,
    vh = window.innerHeight;
  const top = MENU_H + 8,
    h = vh - top - DOCK_H;
  if (s === 'fill') return { x: 8, y: top, w: vw - 16, h };
  const inner = vw - 24; // two windows and the gap between them
  const share = s === 'left' || s === 'right' ? 0.5 : s === 'left2' || s === 'right2' ? 2 / 3 : 1 / 3;
  const w = Math.round(inner * share);
  const leftSide = s.startsWith('left');
  return { x: leftSide ? 8 : vw - w - 8, y: top, w, h };
}

export function Win({
  id,
  title,
  icon,
  win,
  focused,
  mobile,
  onFocus,
  onChange,
  onClose,
  onMin,
  tools,
  status,
  minW = 320,
  minH = 220,
  bodyClass = '',
  chart = null,
  chartGlide = false,
  chartSel = false,
  onChartPick,
  onChartHover,
  away = false,
  children,
}: {
  id: string;
  title: string;
  icon: IconName;
  win: WinT;
  focused: boolean;
  mobile: boolean;
  onFocus: () => void;
  onChange: (p: Partial<WinT>) => void;
  onClose: () => void;
  onMin: () => void;
  tools?: React.ReactNode;
  status?: React.ReactNode;
  minW?: number;
  minH?: number;
  bodyClass?: string;
  chart?: Slot | null; // where it sits in the star chart, while the chart is open
  chartGlide?: boolean; // gliding into or back out of the chart
  chartSel?: boolean;
  onChartPick?: () => void;
  onChartHover?: () => void;
  away?: boolean; // on another desk: kept alive (a game keeps running, the Terminal keeps its lines) but hidden
  children: React.ReactNode;
}) {
  const el = useRef<HTMLElement>(null);
  const drag = useRef<{
    sx: number;
    sy: number;
    o: Pick<WinT, 'x' | 'y' | 'w' | 'h'>;
    mode: 'move' | Edge;
    freed?: boolean;
  } | null>(null);
  const [grow, setGrow] = useState<'size' | 'all' | null>(null); // animate the size while a filled window lets go
  const prev = win.prev ?? null;
  const [snap, setSnap] = useState<Snap>(null);
  const [leaving, setLeaving] = useState<'close' | 'min' | null>(null);
  const [anim, setAnim] = useState<'open' | 'rise'>('open');
  const [busy, setBusy] = useState(false); // dragging or resizing: no text selection, iframes ignore the pointer
  const shown = win.open && !win.min;

  // opening, or coming back from the dock: start small at whatever launched it and grow into place
  useLayoutEffect(() => {
    if (!shown || mobile || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const from = origins.get(id);
    origins.delete(id);
    const d = dockDelta(id, el.current, from);
    if (d && el.current) {
      el.current.style.setProperty('--dx', `${d.x}px`);
      el.current.style.setProperty('--dy', `${d.y}px`);
      setAnim('rise');
    }
  }, [shown, mobile, id]);
  useEffect(() => {
    if (!shown) setLeaving(null);
  }, [shown]);
  // the dock asks for a tuck (pressing the button of the front window) so it animates like the minimise button
  const leaveRef = useRef<(how: 'close' | 'min') => void>(() => {});
  useEffect(() => {
    const f = (e: Event) =>
      (e as CustomEvent<string>).detail === id && leaveRef.current('min');
    window.addEventListener('vos:tuck', f);
    // an app can ask for its window to fill the desk (the game does when it starts)
    const g = (e: Event) => (e as CustomEvent<string>).detail === id && fillRef.current(true);
    window.addEventListener('vos:fill', g);
    return () => {
      window.removeEventListener('vos:tuck', f);
      window.removeEventListener('vos:fill', g);
    };
  }, [id]);
  const fillRef = useRef<(only?: boolean) => void>(() => {});
  const placeRef = useRef<(l: Layout) => void>(() => {});
  // the layouts menu: hold the pointer on the fill button, or right-click it
  const [layouts, setLayouts] = useState(false);
  const hover = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    const f = (e: Event) => {
      const d = (e as CustomEvent<{ id: string; layout: Layout }>).detail;
      if (d.id === id) placeRef.current(d.layout);
    };
    window.addEventListener('vos:place', f);
    return () => window.removeEventListener('vos:place', f);
  }, [id]);

  if (!shown) return null;

  const reduced = () =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const leave = (how: 'close' | 'min') => {
    if (mobile || reduced()) return how === 'close' ? onClose() : onMin();
    if (how === 'min') {
      const d = dockDelta(id, el.current);
      if (d && el.current) {
        el.current.style.setProperty('--dx', `${d.x}px`);
        el.current.style.setProperty('--dy', `${d.y}px`);
      }
    }
    setLeaving(how);
    setTimeout(how === 'close' ? onClose : onMin, how === 'close' ? 150 : 260);
  };
  leaveRef.current = leave;

  const start = (mode: 'move' | Edge) => (e: React.PointerEvent) => {
    if (mobile || e.button !== 0 || (e.target as HTMLElement).closest('button'))
      return;
    drag.current = {
      sx: e.clientX,
      sy: e.clientY,
      o: { x: win.x, y: win.y, w: win.w, h: win.h },
      mode,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setBusy(true);
    e.preventDefault();
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const vw = window.innerWidth,
      vh = window.innerHeight;
    const dx = e.clientX - d.sx,
      dy = e.clientY - d.sy;
    if (d.mode === 'move') {
      // a filled or snapped window stays put until it is really pulled, then goes back to its old size under
      // the pointer (same spot of the title bar in the hand); dropping it on the menu bar fills it again
      if (prev && !d.freed) {
        if (Math.hypot(dx, dy) < 28) return;
        d.freed = true;
        const fx = (d.sx - d.o.x) / d.o.w;
        d.o = { ...prev, x: d.sx - fx * prev.w, y: d.o.y };
        if (!reduced()) {
          setGrow('size');
          setTimeout(() => setGrow(null), 220);
        }
        onChange({ w: prev.w, h: prev.h, prev: null });
      }
      onChange({
        x: Math.max(-d.o.w + 120, Math.min(vw - 120, d.o.x + dx)),
        y: Math.max(MENU_H, Math.min(vh - 48, d.o.y + dy)),
      });
      setSnap(
        e.clientX <= 6
          ? 'left'
          : e.clientX >= vw - 6
            ? 'right'
            : e.clientY <= MENU_H + 4
              ? 'fill'
              : null,
      );
      return;
    }
    let { x, y, w, h } = d.o;
    const m = d.mode;
    if (m.includes('e')) w = Math.max(minW, Math.min(vw - x - 4, d.o.w + dx));
    if (m.includes('s')) h = Math.max(minH, Math.min(vh - y - 4, d.o.h + dy));
    if (m.includes('w')) {
      const nx = Math.max(0, Math.min(d.o.x + d.o.w - minW, d.o.x + dx));
      w = d.o.w + (d.o.x - nx);
      x = nx;
    }
    if (m.includes('n')) {
      const ny = Math.max(MENU_H, Math.min(d.o.y + d.o.h - minH, d.o.y + dy));
      h = d.o.h + (d.o.y - ny);
      y = ny;
    }
    onChange({ x, y, w, h, prev: null });
  };
  const end = (e?: React.PointerEvent) => {
    // let go over one of the desk buttons in the menu bar: the window moves to that desk
    if (drag.current?.mode === 'move' && e && e.clientY <= MENU_H) {
      const hit = document.elementsFromPoint(e.clientX, e.clientY).find((n) => (n as HTMLElement).dataset?.desk);
      if (hit) {
        const p = drag.current.o;
        onChange({ x: p.x, y: Math.max(MENU_H + 8, p.y) });
        window.dispatchEvent(new CustomEvent('vos:todesk', { detail: { id, desk: Number((hit as HTMLElement).dataset.desk) } }));
        drag.current = null;
        setSnap(null);
        setBusy(false);
        return;
      }
    }
    if (drag.current?.mode === 'move' && snap) {
      const keep = prev ?? { x: win.x, y: win.y, w: win.w, h: win.h };
      animate();
      onChange({ ...snapRect(snap), prev: keep });
      if (snap !== 'fill') snapped(snap);
    }
    drag.current = null;
    setSnap(null);
    setBusy(false);
  };
  const animate = () => {
    if (reduced()) return;
    setGrow('all');
    setTimeout(() => setGrow(null), 260);
  };
  // tell the desk a window went to one side, so it can offer the other windows for the space left
  const snapped = (l: Layout) => window.dispatchEvent(new CustomEvent('vos:snapped', { detail: { id, layout: l } }));
  const place = (l: Layout) => {
    setLayouts(false);
    animate();
    onChange({ ...snapRect(l), prev: prev ?? { x: win.x, y: win.y, w: win.w, h: win.h } });
    if (l !== 'fill') snapped(l);
  };
  placeRef.current = place;
  const fill = (only = false) => {
    if (prev && only) return;
    animate();
    if (prev) onChange({ ...prev, prev: null });
    else onChange({ ...snapRect('fill'), prev: { x: win.x, y: win.y, w: win.w, h: win.h } });
  };
  fillRef.current = fill;
  const filled = Boolean(prev);

  const cls =
    leaving === 'close'
      ? 'vos-leave'
      : leaving === 'min'
        ? 'vos-to-dock'
        : anim === 'rise'
          ? 'vos-from-dock'
          : 'vos-open';

  return (
    <>
      {snap && !mobile && (
        <div
          aria-hidden
          className="vos-snap fixed z-[45]"
          style={{
            left: snapRect(snap).x,
            top: snapRect(snap).y,
            width: snapRect(snap).w,
            height: snapRect(snap).h,
          }}
        />
      )}
      <section
        ref={el}
        role="dialog"
        aria-label={title}
        data-focused={focused}
        data-busy={busy}
        onPointerDown={onFocus}
        onAnimationEnd={(e) =>
          e.target === e.currentTarget && anim === 'rise' && setAnim('open')
        }
        aria-hidden={away || undefined}
        className={`vos-win ${away ? 'vos-away' : 'pointer-events-auto'} ${cls} ${mobile ? 'fixed inset-0 z-[60] rounded-none' : 'absolute'} ${busy ? 'select-none' : ''}`}
        data-chart={chart ? (chartSel ? 'on' : 'off') : undefined}
        style={
          mobile
            ? undefined
            : {
                left: win.x,
                top: win.y,
                width: win.w,
                height: win.h,
                zIndex: win.z,
                ...(grow
                  ? {
                      transition: (grow === 'all' ? ['left', 'top', 'width', 'height'] : ['width', 'height'])
                        .map((p) => `${p} 220ms cubic-bezier(0.2, 0.85, 0.25, 1)`)
                        .join(', '),
                    }
                  : null),
                ...(chart || chartGlide
                  ? {
                      transformOrigin: '0 0',
                      transform: chart ? `translate(${chart.x - win.x}px, ${chart.y - win.y}px) scale(${chart.s})` : 'none',
                      transition: 'transform 360ms cubic-bezier(0.2, 0.85, 0.25, 1), box-shadow 180ms ease, filter 180ms ease',
                    }
                  : null),
              }
        }
      >
        {/* the frame clips its contents to the rounded corners; the resize edges sit just outside it */}
        <div className="vos-win-in flex h-full flex-col">
          <header
            className="vos-title flex h-10 shrink-0 items-center gap-2 pr-1.5 pl-3 select-none"
            onPointerDown={start('move')}
            onPointerMove={move}
            onPointerUp={end}
            onPointerCancel={end}
            onDoubleClick={mobile ? undefined : () => fill()}
          >
            {mobile && (
              <button
                type="button"
                onClick={onClose}
                className="vos-tbtn -ml-2"
                aria-label={`Back from ${title}`}
              >
                <Icon name="back" size={18} />
              </button>
            )}
            <span className="text-[var(--vos-acc)]">
              <Icon name={icon} size={16} />
            </span>
            <h2 className="truncate text-[13px] font-semibold">{title}</h2>
            <div className="ml-auto flex items-center gap-1">
              {tools}
              {!mobile && (
                <>
                  <button
                    type="button"
                    onClick={() => leave('min')}
                    className="vos-tbtn"
                    aria-label={`Minimise ${title}`}
                    title="Minimise to the dock"
                  >
                    <Icon name="min" size={14} />
                  </button>
                  <span
                    className="relative"
                    onPointerEnter={() => {
                      if (hover.current) clearTimeout(hover.current);
                      hover.current = setTimeout(() => setLayouts(true), 450);
                    }}
                    onPointerLeave={() => {
                      if (hover.current) clearTimeout(hover.current);
                      hover.current = setTimeout(() => setLayouts(false), 260);
                    }}
                  >
                  <button
                    type="button"
                    onClick={() => fill()}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      setLayouts((v) => !v);
                    }}
                    className="vos-tbtn"
                    aria-label={
                      filled
                        ? `Restore ${title}`
                        : `Fill the screen with ${title}`
                    }
                    title={filled ? 'Restore' : 'Fill the screen'}
                  >
                    <Icon name={filled ? 'restore' : 'max'} size={14} />
                  </button>
                  {layouts && (
                    <div role="menu" aria-label={`Place ${title}`} className="vos-menu vos-layouts absolute top-[30px] right-0 z-50 w-[212px] p-2" onPointerDown={(e) => e.stopPropagation()}>
                      <p className="px-1 pb-1.5 font-mono text-[10px] tracking-[0.12em] text-[var(--vos-dim)]">PLACE THIS WINDOW</p>
                      <div className="grid grid-cols-4 gap-1.5">
                        {LAYOUTS.map((l) => (
                          <button key={l.id} type="button" role="menuitem" title={l.label} aria-label={l.label} onClick={() => place(l.id)} className="vos-layout">
                            <i style={{ left: `calc(3px + ${l.box[0] * 100}% - ${l.box[0] * 6}px + ${l.box[0] > 0 ? 1 : 0}px)`, width: `calc(${(l.box[1] - l.box[0]) * 100}% - ${(l.box[1] - l.box[0]) * 6}px - ${l.box[0] > 0 || l.box[1] < 1 ? 1 : 0}px)` }} />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  </span>
                  <button
                    type="button"
                    onClick={() => leave('close')}
                    className="vos-tbtn vos-tclose"
                    aria-label={`Close ${title}`}
                    title="Close"
                  >
                    <Icon name="close" size={14} />
                  </button>
                </>
              )}
            </div>
          </header>
          <div className={`relative min-h-0 flex-1 ${bodyClass}`}>
            {children}
          </div>
          {status && (
            <footer className="flex h-7 shrink-0 items-center gap-3 border-t border-[var(--vos-line)] px-3 font-mono text-[11px] text-[var(--vos-dim)]">
              {status}
            </footer>
          )}
        </div>
        {chart && (
          // in the chart the window is a picture of itself: one click picks it
          <span
            aria-hidden
            className="absolute inset-0 z-30 cursor-pointer rounded-[inherit]"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={onChartPick}
            onPointerEnter={onChartHover}
          />
        )}
        {!mobile && !chart && (
          <>
            {EDGES.map((d) => (
              <span
                key={d}
                aria-hidden
                className={`vos-edge vos-edge-${d}`}
                onPointerDown={start(d)}
                onPointerMove={move}
                onPointerUp={end}
                onPointerCancel={end}
              />
            ))}
            <span
              aria-hidden
              className="vos-grip pointer-events-none absolute right-1 bottom-1"
            />
          </>
        )}
      </section>
    </>
  );
}
