'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { Icon } from '../vos/icons';

/*
 * Moving between pages in Viyat OS: a dusk-toned sheet slides up over the page you leave, names the one that is
 * opening while an amber bar runs, then lifts off the new page, which settles in from slightly below. It starts
 * on the click (or on a Terminal / Files command, via the 'kl1:go' event) and lifts once the new page is there.
 * Skipped with reduced motion.
 */
const MIN_MS = 420;

const NAMES: Record<string, string> = {
  '/': 'Desktop',
  '/projects': 'Projects',
  '/work-experience': 'Work',
  '/about': 'About',
  '/blog': 'Notes',
  '/viyat': 'Viyat',
  '/contact': 'Mail',
  '/resume': 'Résumé',
};
const nameOf = (p: string) => {
  if (NAMES[p]) return NAMES[p];
  const last = p.split('/').filter(Boolean).pop() || '';
  return last.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
};

export function Transit() {
  const path = usePathname();
  const [trip, setTrip] = useState<{ to: string; key: number } | null>(null);
  const [leaving, setLeaving] = useState(false);
  const started = useRef(0);
  const last = useRef(path);

  const begin = (to: string) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (to === last.current) return;
    started.current = performance.now();
    setLeaving(false);
    setTrip({ to, key: Date.now() });
  };

  // links: catch the click before the router moves
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented && !(e.target as HTMLElement).closest('a')) return;
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement).closest('a');
      if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || url.pathname === location.pathname) return;
      begin(url.pathname);
    };
    const onGo = (e: Event) => begin((e as CustomEvent<string>).detail);
    document.addEventListener('click', onClick, true);
    window.addEventListener('kl1:go', onGo);
    return () => {
      document.removeEventListener('click', onClick, true);
      window.removeEventListener('kl1:go', onGo);
    };
  }, []);

  // the new page is in: let the bar finish, then lift the sheet
  useEffect(() => {
    if (path === last.current) return;
    last.current = path;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!trip) {
      // back / forward buttons: a shorter pass
      started.current = performance.now() - MIN_MS / 2;
      setLeaving(false);
      setTrip({ to: path, key: Date.now() });
    }
    const wait = Math.max(0, MIN_MS - (performance.now() - started.current));
    const t1 = setTimeout(() => {
      setLeaving(true);
      document.documentElement.classList.add('vos-arrive');
    }, wait);
    const t2 = setTimeout(() => {
      setTrip(null);
      document.documentElement.classList.remove('vos-arrive');
    }, wait + 420);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);

  // never get stuck if a navigation is cancelled
  useEffect(() => {
    if (!trip) return;
    const t = setTimeout(() => setTrip(null), 4000);
    return () => clearTimeout(t);
  }, [trip]);

  if (!trip) return null;
  return (
    <div key={trip.key} aria-hidden className={`vos-transit fixed inset-0 z-[80] grid place-items-center ${leaving ? 'vos-transit-out' : ''}`}>
      <div className="vos-transit-card flex flex-col items-center gap-4">
        <span className="text-[var(--vos-acc)]">
          <Icon name="logo" size={34} strokeWidth={1.4} />
        </span>
        <p className="text-[13px] tracking-[0.24em] text-[var(--vos-dim)]">OPENING</p>
        <p className="-mt-2 text-[clamp(28px,4vw,44px)] leading-none font-bold text-[var(--vos-ink)] [font-family:var(--font-display)]">{nameOf(trip.to)}</p>
        <span className="block h-[3px] w-44 overflow-hidden rounded-full bg-[var(--vos-line)]">
          <span className="vos-transit-bar block h-full bg-[var(--vos-acc)]" />
        </span>
      </div>
    </div>
  );
}
