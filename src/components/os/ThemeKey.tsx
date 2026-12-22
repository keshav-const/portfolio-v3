'use client';

import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';

// day / night switch for KL-1: beige case by day, graphite and amber by night
export function ThemeKey({ className = '' }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const night = ready && resolvedTheme === 'dark';
  return (
    <button
      type="button"
      onClick={() => setTheme(night ? 'light' : 'dark')}
      className={`hover:bg-accent px-2 font-mono text-[12px] ${className}`}
      aria-label={night ? 'Switch to day' : 'Switch to night'}
    >
      {ready ? (night ? '☾ Night' : '☀ Day') : '◐'}
    </button>
  );
}
