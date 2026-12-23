'use client';

import React, { useRef } from 'react';

import { Icon, type IconName } from './icons';
import { MENU_H, type Win as WinT } from './wm';

/*
 * A Viyat OS window: a solid panel (no glass) with a title bar you drag, minimise and close buttons, and a
 * grip in the corner to resize. Double-clicking the title bar fills the desk, and again puts it back. On a
 * phone every window is a full-screen sheet with a back button instead.
 */
export function Win({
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
  children,
}: {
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
  children: React.ReactNode;
}) {
  const drag = useRef<{ sx: number; sy: number; ox: number; oy: number; mode: 'move' | 'size'; ow: number; oh: number } | null>(null);
  const prev = useRef<Pick<WinT, 'x' | 'y' | 'w' | 'h'> | null>(null);
  if (!win.open || win.min) return null;

  const start = (mode: 'move' | 'size') => (e: React.PointerEvent) => {
    if (mobile || e.pointerType === 'touch' || (e.target as HTMLElement).closest('button')) return;
    drag.current = { sx: e.clientX, sy: e.clientY, ox: win.x, oy: win.y, ow: win.w, oh: win.h, mode };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    e.preventDefault();
  };
  const move = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.sx, dy = e.clientY - d.sy;
    if (d.mode === 'move') {
      onChange({
        x: Math.max(-d.ow + 120, Math.min(window.innerWidth - 120, d.ox + dx)),
        y: Math.max(MENU_H, Math.min(window.innerHeight - 48, d.oy + dy)),
      });
    } else {
      onChange({
        w: Math.max(minW, Math.min(window.innerWidth - win.x - 8, d.ow + dx)),
        h: Math.max(minH, Math.min(window.innerHeight - win.y - 8, d.oh + dy)),
      });
    }
  };
  const end = () => (drag.current = null);
  const fill = () => {
    if (prev.current) {
      onChange(prev.current);
      prev.current = null;
    } else {
      prev.current = { x: win.x, y: win.y, w: win.w, h: win.h };
      onChange({ x: 8, y: MENU_H + 8, w: window.innerWidth - 16, h: window.innerHeight - MENU_H - 100 });
    }
  };

  return (
    <section
      role="dialog"
      aria-label={title}
      data-focused={focused}
      onPointerDown={onFocus}
      className={`vos-win vos-open flex flex-col ${mobile ? 'fixed inset-0 z-[60] rounded-none' : 'absolute'}`}
      style={mobile ? undefined : { left: win.x, top: win.y, width: win.w, height: win.h, zIndex: win.z }}
    >
      <header
        className="vos-title flex h-10 shrink-0 items-center gap-2 pr-1.5 pl-3 select-none"
        onPointerDown={start('move')}
        onPointerMove={move}
        onPointerUp={end}
        onDoubleClick={mobile ? undefined : fill}
      >
        {mobile && (
          <button type="button" onClick={onClose} className="vos-tbtn -ml-2" aria-label={`Back from ${title}`}>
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
            <button type="button" onClick={onMin} className="vos-tbtn" aria-label={`Minimise ${title}`} title="Minimise to the dock">
              <Icon name="min" size={14} />
            </button>
          )}
          {!mobile && (
            <button type="button" onClick={onClose} className="vos-tbtn vos-tclose" aria-label={`Close ${title}`} title="Close">
              <Icon name="close" size={14} />
            </button>
          )}
        </div>
      </header>
      <div className={`relative min-h-0 flex-1 ${bodyClass}`}>{children}</div>
      {status && (
        <footer className="flex h-7 shrink-0 items-center gap-3 border-t border-[var(--vos-line)] px-3 font-mono text-[11px] text-[var(--vos-dim)]">
          {status}
        </footer>
      )}
      {!mobile && (
        <span
          aria-hidden
          className="absolute right-0 bottom-0 size-4 cursor-nwse-resize"
          onPointerDown={start('size')}
          onPointerMove={move}
          onPointerUp={end}
        />
      )}
    </section>
  );
}
