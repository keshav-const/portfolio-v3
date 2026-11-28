'use client';

import placeholders from '@/config/meadow-placeholders.json';
import { useTheme } from 'next-themes';
import React, { useEffect, useRef, useState } from 'react';

/*
 * The meadow behind the hero.
 *
 * Loading is staged so the page never stutters:
 * 1. A 48px placeholder, inlined in the HTML, paints instantly (light: day, dark: dusk).
 * 2. After the page is interactive and the browser is idle, the full picture is requested.
 *    The browser picks the size it needs (up to 3840px wide, AVIF where supported).
 * 3. The picture is decoded off the main thread (img.decode) and only then faded in,
 *    with an opacity transition, which the GPU handles without repainting.
 */

const LAND = [1280, 1920, 2560, 3840];
const PORT = [750, 1125, 1500];
const srcset = (mode: string, shape: string, widths: number[], ext: string) =>
  widths.map((w) => `/meadow/meadow-${mode}-${shape}-${w}.${ext} ${w}w`).join(', ');

function whenIdle(fn: () => void) {
  const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
  if (w.requestIdleCallback) w.requestIdleCallback(fn, { timeout: 1200 });
  else setTimeout(fn, 200);
}

function Placeholder({ mode, className }: { mode: 'day' | 'dusk'; className: string }) {
  const ph = placeholders as Record<string, string>;
  return (
    <div className={`absolute inset-0 ${className}`}>
      <div
        className="absolute inset-0 bg-cover bg-bottom landscape:hidden"
        style={{ backgroundImage: `url(${ph[`${mode}-port`]})` }}
      />
      <div
        className="absolute inset-0 bg-cover bg-bottom portrait:hidden"
        style={{ backgroundImage: `url(${ph[`${mode}-land`]})` }}
      />
    </div>
  );
}

export default function MeadowBackdrop() {
  const { resolvedTheme } = useTheme();
  const [mode, setMode] = useState<'day' | 'dusk' | null>(null);
  const [ready, setReady] = useState(false);
  const img = useRef<HTMLImageElement>(null);

  // choose the picture only after mount, once the real theme is known, and when the browser is idle
  useEffect(() => {
    if (!resolvedTheme) return;
    const next = resolvedTheme === 'dark' ? 'dusk' : 'day';
    whenIdle(() => {
      setReady(false);
      setMode(next);
    });
  }, [resolvedTheme]);

  useEffect(() => {
    const el = img.current;
    if (!el || !mode) return;
    let live = true;
    const show = () => live && setReady(true);
    const done = () => el.decode().then(show, show);
    if (el.complete && el.naturalWidth) done();
    else el.addEventListener('load', done, { once: true });
    return () => {
      live = false;
      el.removeEventListener('load', done);
    };
  }, [mode]);

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <Placeholder mode="day" className="dark:hidden" />
      <Placeholder mode="dusk" className="hidden dark:block" />
      {mode && (
        <picture key={mode}>
          <source
            media="(orientation: portrait)"
            type="image/avif"
            srcSet={srcset(mode, 'port', PORT, 'avif')}
            sizes="100vw"
          />
          <source
            media="(orientation: portrait)"
            type="image/webp"
            srcSet={srcset(mode, 'port', PORT, 'webp')}
            sizes="100vw"
          />
          <source type="image/avif" srcSet={srcset(mode, 'land', LAND, 'avif')} sizes="100vw" />
          {/* eslint-disable-next-line @next/next/no-img-element -- sizes are pre-generated; next/image would re-encode them */}
          <img
            ref={img}
            src={`/meadow/meadow-${mode}-land-1920.webp`}
            srcSet={srcset(mode, 'land', LAND, 'webp')}
            sizes="100vw"
            alt=""
            decoding="async"
            data-ready={ready}
            className="meadow-img absolute inset-0 h-full w-full object-cover object-bottom"
          />
        </picture>
      )}
    </div>
  );
}
