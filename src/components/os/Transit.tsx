'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

/*
 * Moving between pages is a trip across the board inside KL-1: the page you leave and the page you open are two
 * chips, and the request runs between them along the bus as packets while the five pipeline stages tick over.
 * It starts on the click (or on a console command, via the 'kl1:go' event) and lifts once the new page is
 * there, after at least one full pass. Skipped with reduced motion.
 */
const STAGES = ['FETCH', 'DECODE', 'EXECUTE', 'MEMORY', 'WRITE BACK'];
const MIN_MS = 620;
const TRACES = [
  'M250 200 H400 L430 170 H570 L600 200 H750',
  'M250 168 H380 L420 128 H580 L620 168 H750',
  'M250 232 H380 L420 272 H580 L620 232 H750',
];

function Chip({ x, label, side }: { x: number; label: string; side: 'from' | 'to' }) {
  const pins = [150, 170, 190, 210, 230, 250];
  return (
    <g>
      {pins.map((y) => (
        <rect key={`l${y}`} x={x - 106} y={y - 3} width={12} height={6} className="fill-[var(--px-m)]" />
      ))}
      {pins.map((y) => (
        <rect key={`r${y}`} x={x + 94} y={y - 3} width={12} height={6} className="fill-[var(--px-m)]" />
      ))}
      {[-60, -30, 0, 30, 60].map((d) => (
        <rect key={`t${d}`} x={x + d - 3} y={112} width={6} height={12} className="fill-[var(--px-m)]" />
      ))}
      {[-60, -30, 0, 30, 60].map((d) => (
        <rect key={`b${d}`} x={x + d - 3} y={276} width={6} height={12} className="fill-[var(--px-m)]" />
      ))}
      <rect x={x - 94} y={124} width={188} height={152} className="fill-card stroke-hard" strokeWidth={3} />
      <rect x={x - 94} y={124} width={188} height={152} className="fill-none stroke-[var(--signal)]" strokeWidth={1} opacity={0.5} />
      <text x={x} y={174} textAnchor="middle" className="fill-muted-foreground font-mono text-[13px] tracking-[0.2em]">
        {side === 'from' ? 'LEAVING' : 'OPENING'}
      </text>
      <text x={x} y={214} textAnchor="middle" className="fill-foreground font-mono text-[19px] font-bold">
        {label.length > 16 ? label.slice(0, 15) + '…' : label}
      </text>
      <circle cx={x - 78} cy={140} r={4} className={side === 'to' ? 'transit-led fill-[var(--signal)]' : 'fill-[var(--px-m)]'} />
    </g>
  );
}

export function Transit() {
  const path = usePathname();
  const [trip, setTrip] = useState<{ from: string; to: string; key: number } | null>(null);
  const [leaving, setLeaving] = useState(false);
  const started = useRef(0);
  const last = useRef(path);

  const begin = (to: string) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (to === last.current) return;
    started.current = performance.now();
    setLeaving(false);
    setTrip({ from: last.current, to, key: Date.now() });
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

  // the new page is in: let the packets finish their pass, then lift the board
  useEffect(() => {
    if (path === last.current) return;
    const prev = last.current;
    last.current = path;
    if (!trip) {
      // back / forward buttons: a shorter trip
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      started.current = performance.now() - MIN_MS / 2;
      setLeaving(false);
      setTrip({ from: prev, to: path, key: Date.now() });
    }
    const wait = Math.max(0, MIN_MS - (performance.now() - started.current));
    const t1 = setTimeout(() => setLeaving(true), wait);
    const t2 = setTimeout(() => setTrip(null), wait + 260);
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
  const name = (p: string) => (p === '/' ? '/desk' : '/' + p.split('/').filter(Boolean).pop());
  return (
    <div
      key={trip.key}
      aria-hidden
      className={`desk-bg fixed inset-0 z-[80] grid place-items-center transition-[opacity,clip-path] duration-[260ms] ease-in ${
        leaving ? 'opacity-0 [clip-path:inset(0_0_100%_0)]' : 'transit-in opacity-100 [clip-path:inset(0_0_0_0)]'
      }`}
    >
      <div className="w-[min(64rem,96vw)]">
        <svg viewBox="0 0 1000 400" className="w-full">
          {TRACES.map((d, i) => (
            <path key={d} d={d} className="transit-trace stroke-[var(--px-m)]" style={{ animationDelay: `${i * 50}ms` }} fill="none" strokeWidth={3} pathLength={1} />
          ))}
          {TRACES.map((d, i) => (
            <rect key={'p' + d} width={14} height={8} x={-7} y={-4} className="transit-packet fill-[var(--signal)]" style={{ offsetPath: `path('${d}')`, animationDelay: `${120 + i * 70}ms` }} />
          ))}
          <Chip x={140} label={name(trip.from)} side="from" />
          <Chip x={860} label={name(trip.to)} side="to" />
          <text x={500} y={330} textAnchor="middle" className="fill-muted-foreground font-mono text-[13px] tracking-[0.18em]">
            JMP {trip.to}
          </text>
        </svg>
        <ol className="mx-auto mt-2 grid max-w-xl grid-cols-5 gap-1.5 font-mono text-[10.5px] tracking-widest">
          {STAGES.map((s, i) => (
            <li key={s} className="text-center">
              <span className="transit-cell border-hard block h-2.5 border-[1.5px] dark:border-[#5a5242]" style={{ animationDelay: `${80 + i * 95}ms` }} />
              <span className="text-muted-foreground mt-1.5 block">{s}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
