'use client';

import React, { useEffect, useState } from 'react';

import { Icon, type IconName } from './icons';
import { play } from './sound';
import { type Toast, onToast } from './toast';

const LIFE = 5200;

export function Toasts() {
  const [list, setList] = useState<(Toast & { out?: boolean })[]>([]);
  useEffect(
    () =>
      onToast((t) => {
        play('open');
        setList((l) => [...l.slice(-2), t]);
        setTimeout(
          () =>
            setList((l) =>
              l.map((x) => (x.id === t.id ? { ...x, out: true } : x)),
            ),
          LIFE,
        );
        setTimeout(
          () => setList((l) => l.filter((x) => x.id !== t.id)),
          LIFE + 260,
        );
      }),
    [],
  );
  const dismiss = (id: number) => {
    setList((l) => l.map((x) => (x.id === id ? { ...x, out: true } : x)));
    setTimeout(() => setList((l) => l.filter((x) => x.id !== id)), 260);
  };
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed top-[46px] right-3 z-[75] flex w-[min(340px,calc(100vw-24px))] flex-col gap-2"
    >
      {list.map((t) => (
        <div
          key={t.id}
          role="status"
          className={`vos-toast pointer-events-auto flex gap-3 p-3 ${t.out ? 'vos-toast-out' : ''}`}
        >
          <span className="vos-appicon shrink-0" style={{ width: 36, height: 36, borderRadius: 10, boxShadow: "none" }}>
            <Icon name={(t.icon as IconName) || 'logo'} size={18} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold">{t.title}</p>
            {t.body && (
              <p className="mt-0.5 text-[12.5px] leading-snug text-[var(--vos-dim2)]">
                {t.body}
              </p>
            )}
            {t.action && (
              <button
                type="button"
                className="mt-1.5 text-[12.5px] font-semibold text-[var(--vos-acc)] hover:underline"
                onClick={() => {
                  t.action?.run();
                  dismiss(t.id);
                }}
              >
                {t.action.label}
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => dismiss(t.id)}
            className="vos-tbtn -mt-1 -mr-1 size-6 shrink-0"
            aria-label="Dismiss"
          >
            <Icon name="close" size={12} />
          </button>
        </div>
      ))}
    </div>
  );
}
