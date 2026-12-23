'use client';

import { useTheme } from 'next-themes';
import { useEffect } from 'react';

import { clockTheme, onSky, skyMode } from './sky';

// Keeps the theme on the clock while the sky is following it; checks every half minute and when the tab comes back.
export function SkyClock() {
  const { theme, setTheme } = useTheme();
  useEffect(() => {
    const tick = () => {
      if (skyMode() !== 'clock') return;
      const t = clockTheme();
      if (theme !== t) setTheme(t);
    };
    tick();
    const i = setInterval(tick, 30000);
    const v = () => document.visibilityState === 'visible' && tick();
    document.addEventListener('visibilitychange', v);
    const off = onSky(tick);
    return () => {
      clearInterval(i);
      document.removeEventListener('visibilitychange', v);
      off();
    };
  }, [theme, setTheme]);
  return null;
}
