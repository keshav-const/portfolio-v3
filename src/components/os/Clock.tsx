'use client';

import { useEffect, useState } from 'react';

// the visitor's own time, in the menu bar
export function Clock({ className = '' }: { className?: string }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(t);
  }, []);
  if (!now) return <span className={className}>--:--</span>;
  const day = now.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
  const time = now.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  return (
    <span className={`tabular-nums ${className}`}>
      {day} {time}
    </span>
  );
}
