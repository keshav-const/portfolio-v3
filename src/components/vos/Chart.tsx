'use client';

import React from 'react';

import { Icon } from './icons';
import { APPS, type AppId, MENU_H, type Wins } from './wm';

/*
 * The star chart: every open window glides into a tiled view over a dark chart of orbits, each one named like a
 * star, joined in the order you last used them. Pick one (click, arrows and Return, or let go of the keys) and they
 * all glide back with that one in front. Apps that are minimised or not open sit along the bottom, one click away.
 */
export interface Slot {
  x: number;
  y: number;
  w: number;
  h: number;
  s: number;
}

export function chartLayout(ids: AppId[], wins: Wins): Record<string, Slot> {
  const vw = window.innerWidth,
    vh = window.innerHeight;
  const top = MENU_H + 70,
    bottom = vh - 190,
    left = 48,
    right = vw - 48;
  const n = ids.length;
  if (!n) return {};
  const cols = Math.ceil(
    Math.sqrt((n * ((right - left) / (bottom - top))) / 1.6),
  );
  const c = Math.max(1, Math.min(n, cols));
  const rows = Math.ceil(n / c);
  const cw = (right - left) / c,
    ch = (bottom - top) / rows;
  const out: Record<string, Slot> = {};
  ids.forEach((id, i) => {
    const w = wins[id];
    const r = Math.floor(i / c),
      col = i % c;
    const inRow = r === rows - 1 ? n - r * c : c; // centre a short last row
    const rowLeft = left + ((c - inRow) * cw) / 2;
    const s = Math.min(1, (cw * 0.84) / w.w, (ch * 0.78) / w.h);
    const sw = w.w * s,
      sh = w.h * s;
    out[id] = {
      x: rowLeft + col * cw + (cw - sw) / 2,
      y: top + r * ch + (ch - sh) / 2 - 10,
      w: sw,
      h: sh,
      s,
    };
  });
  return out;
}

export function ChartBackdrop({
  ids,
  slots,
  sel,
  others,
  onClose,
  onOpen,
}: {
  ids: AppId[];
  slots: Record<string, Slot>;
  sel: number;
  others: { id: AppId; min: boolean }[];
  onClose: () => void;
  onOpen: (id: AppId) => void;
}) {
  const vw = typeof window === 'undefined' ? 1440 : window.innerWidth;
  const vh = typeof window === 'undefined' ? 900 : window.innerHeight;
  const centres = ids
    .map((id) => slots[id])
    .filter(Boolean)
    .map((s) => [s.x + s.w / 2, s.y + s.h / 2]);
  return (
    <>
      <div
        className="vos-chart pointer-events-auto absolute inset-0"
        onPointerDown={onClose}
        aria-hidden
      >
        <svg
          className="absolute inset-0 h-full w-full"
          viewBox={`0 0 ${vw} ${vh}`}
          preserveAspectRatio="none"
        >
          {[0.22, 0.36, 0.5, 0.66].map((k, i) => (
            <ellipse
              key={k}
              cx={vw / 2}
              cy={vh * 0.46}
              rx={vw * k}
              ry={vh * k * 0.62}
              className="vos-chart-orbit"
              style={{ animationDelay: `${i * 60}ms` }}
            />
          ))}
          <line
            x1={vw / 2}
            y1={MENU_H + 20}
            x2={vw / 2}
            y2={vh - 120}
            className="vos-chart-axis"
          />
          <line
            x1={40}
            y1={vh * 0.46}
            x2={vw - 40}
            y2={vh * 0.46}
            className="vos-chart-axis"
          />
          {centres.length > 1 && (
            <polyline
              points={centres.map((p) => p.join(',')).join(' ')}
              className="vos-chart-line"
            />
          )}
          {centres.map(([x, y], i) => (
            <circle
              key={i}
              cx={x}
              cy={y}
              r={i === sel ? 5 : 3}
              className={i === sel ? 'vos-chart-star-on' : 'vos-chart-star'}
            />
          ))}
        </svg>
        <p className="absolute top-[52px] left-1/2 -translate-x-1/2 font-mono text-[11px] tracking-[0.2em] text-[var(--vos-dim)]">
          STAR CHART · {ids.length} {ids.length === 1 ? 'WINDOW' : 'WINDOWS'}{' '}
          OPEN · ← → TO MOVE · RETURN TO PICK · ESC TO LEAVE
        </p>
      </div>
      {/* names under each window */}
      {ids.map((id, i) => {
        const s = slots[id];
        if (!s) return null;
        return (
          <p
            key={id}
            className={`vos-chart-name pointer-events-none absolute z-[999] text-center ${i === sel ? 'is-on' : ''}`}
            style={{ left: s.x, top: s.y + s.h + 12, width: s.w }}
          >
            <span className="block text-[15px] font-semibold [font-family:var(--font-display)]">
              {APPS[id].title}
            </span>
            <span className="font-mono text-[10.5px] tracking-[0.12em] opacity-70">
              {i === 0
                ? 'IN FRONT'
                : `${i + 1}${['ST', 'ND', 'RD'][i] || 'TH'} BACK`}
            </span>
          </p>
        );
      })}
      {ids.length === 0 && (
        <p className="pointer-events-none absolute top-[40%] left-1/2 -translate-x-1/2 text-[15px] text-[var(--vos-dim2)]">
          No windows are open. Pick one below.
        </p>
      )}
      {others.length > 0 && (
        <div className="pointer-events-auto absolute bottom-[104px] left-1/2 z-[999] flex -translate-x-1/2 flex-wrap justify-center gap-2">
          {others.map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => onOpen(o.id)}
              className="vos-chart-chip flex items-center gap-2"
            >
              <Icon name={APPS[o.id].icon} size={14} />
              {APPS[o.id].title}
              <span className="font-mono text-[10px] opacity-60">
                {o.min ? 'IN THE DOCK' : 'CLOSED'}
              </span>
            </button>
          ))}
        </div>
      )}
    </>
  );
}
