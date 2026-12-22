'use client';

import React, { useRef } from 'react';

import { type IconName, PixelIcon } from './PixelIcon';

/*
 * A KL-1 window: pinstriped title bar, square close box, hard shadow. Drag it by the title bar (mouse or pen;
 * on touch screens windows stay in the layout). The offset is a transform, so the window keeps its place in
 * the page layout until it is moved.
 */
export interface WinState {
  open: boolean;
  x: number;
  y: number;
  z: number;
}

export function Window({
  title,
  icon,
  state,
  focused,
  onFocus,
  onMove,
  onClose,
  className = '',
  bodyClassName = '',
  children,
  status,
}: {
  title: string;
  icon: IconName;
  state: WinState;
  focused: boolean;
  onFocus: () => void;
  onMove: (x: number, y: number) => void;
  onClose?: () => void;
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
  status?: React.ReactNode;
}) {
  const drag = useRef<{ sx: number; sy: number; ox: number; oy: number } | null>(null);
  if (!state.open) return null;
  return (
    <section
      aria-label={title}
      data-focus={focused}
      onPointerDown={onFocus}
      className={`win win-open relative flex flex-col ${className}`}
      style={{ transform: `translate(${state.x}px, ${state.y}px)`, zIndex: state.z }}
    >
      <header
        className="win-title flex h-8 shrink-0 cursor-grab touch-none items-center gap-2 px-2 select-none active:cursor-grabbing"
        onPointerDown={(e) => {
          if (e.pointerType === 'touch' || (e.target as HTMLElement).closest('button')) return;
          drag.current = { sx: e.clientX, sy: e.clientY, ox: state.x, oy: state.y };
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          onMove(d.ox + e.clientX - d.sx, d.oy + e.clientY - d.sy);
        }}
        onPointerUp={() => (drag.current = null)}
        onDoubleClick={() => onMove(0, 0)}
        title="Drag to move · double-click to put it back"
      >
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="box-btn hover:bg-signal grid size-4 place-items-center"
          >
            <span className="sr-only">Close</span>
          </button>
        ) : (
          <span className="box-btn size-4" aria-hidden />
        )}
        <span className="stripes h-3 flex-1" aria-hidden />
        <span className="flex items-center gap-1.5 font-mono text-[12px] font-semibold tracking-wide">
          <PixelIcon name={icon} size={16} />
          {title}
        </span>
        <span className="stripes h-3 flex-1" aria-hidden />
      </header>
      <div className={`min-h-0 flex-1 ${bodyClassName}`}>{children}</div>
      {status && (
        <footer className="border-border text-muted-foreground flex h-7 shrink-0 items-center gap-3 border-t-[1.5px] px-2.5 font-mono text-[11px]">
          {status}
        </footer>
      )}
    </section>
  );
}
