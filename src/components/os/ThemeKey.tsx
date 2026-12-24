'use client';

import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';

import { setSkyMode, turnSky } from '../vos/sky';

// dusk / day switch for the reading pages, the same as the one in the desktop's menu bar
export function ThemeKey({ className = '' }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const night = ready && resolvedTheme === 'dark';
  return (
    <button
      type="button"
      onClick={(e) => {
        setSkyMode('manual');
        turnSky(setTheme, night ? 'light' : 'dark', { from: e.currentTarget });
      }}
      className={`vos-mbtn font-mono text-[12px] ${className}`}
      aria-label={night ? 'Switch to day' : 'Switch to dusk'}
    >
      {ready ? (night ? '☾ Dusk' : '☀ Day') : '◐'}
    </button>
  );
}
