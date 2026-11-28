'use client';

import placeholders from '@/config/meadow-placeholders.json';
import { useTheme } from 'next-themes';
import React, { useEffect, useRef, useState } from 'react';

/*
 * The painted meadow behind the hero, in four depth layers (sky, far hills, middle meadow, foreground grass)
 * so the hero can move them at different speeds on scroll.
 *
 * Loading is staged so the page never stutters:
 * 1. A 48px placeholder of the whole picture, inlined in the HTML, paints instantly.
 * 2. Once the page is interactive and the browser is idle, the layers are requested at the size the screen needs
 *    (up to 3840px wide, AVIF with a WebP fallback).
 * 3. Every layer is decoded off the main thread (img.decode) and only when all four are ready do they fade in,
 *    with an opacity transition the GPU handles without repainting.
 */

export const LAYERS = ['sky', 'far', 'mid', 'fore'] as const;
const LAND = [1280, 1920, 2560, 3840];
const PORT = [750, 1125, 1500];
const avif = (mode: string, shape: string, layer: string, widths: number[]) =>
  widths.map((w) => `/meadow/${mode}-${shape}-${layer}-${w}.avif ${w}w`).join(', ');

function whenIdle(fn: () => void) {
  const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
  if (w.requestIdleCallback) w.requestIdleCallback(fn, { timeout: 1200 });
  else setTimeout(fn, 200);
}

function Placeholder({ mode, className }: { mode: 'day' | 'dusk'; className: string }) {
  const ph = placeholders as Record<string, string>;
  return (
    <div className={`absolute inset-0 ${className}`}>
      <div className="absolute inset-0 bg-cover bg-bottom landscape:hidden" style={{ backgroundImage: `url(${ph[`${mode}-port`]})` }} />
      <div className="absolute inset-0 bg-cover bg-bottom portrait:hidden" style={{ backgroundImage: `url(${ph[`${mode}-land`]})` }} />
    </div>
  );
}

export default function MeadowBackdrop() {
  const { resolvedTheme } = useTheme();
  const [mode, setMode] = useState<'day' | 'dusk' | null>(null);
  const [ready, setReady] = useState(false);
  const imgs = useRef<(HTMLImageElement | null)[]>([]);

  // choose the pictures only after mount, once the real theme is known, and when the browser is idle
  useEffect(() => {
    if (!resolvedTheme) return;
    const next = resolvedTheme === 'dark' ? 'dusk' : 'day';
    whenIdle(() => {
      setReady(false);
      setMode(next);
    });
  }, [resolvedTheme]);

  useEffect(() => {
    if (!mode) return;
    let live = true;
    const loaded = (el: HTMLImageElement) =>
      new Promise<void>((res) => {
        const done = () => el.decode().then(res, res);
        if (el.complete && el.naturalWidth) done();
        else {
          el.addEventListener('load', done, { once: true });
          el.addEventListener('error', () => res(), { once: true });
        }
      });
    const els = imgs.current.filter(Boolean) as HTMLImageElement[];
    Promise.all(els.map(loaded)).then(() => live && setReady(true));
    return () => {
      live = false;
    };
  }, [mode]);

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <Placeholder mode="day" className="dark:hidden" />
      <Placeholder mode="dusk" className="hidden dark:block" />
      {mode &&
        LAYERS.map((layer, i) => (
          <div
            key={`${mode}-${layer}`}
            data-layer={layer}
            // a little taller than the frame so moving layers never show an edge
            className="absolute inset-x-0 -top-[4%] -bottom-[2%] origin-bottom will-change-transform"
          >
            <picture>
              <source media="(orientation: portrait)" type="image/avif" srcSet={avif(mode, 'port', layer, PORT)} sizes="100vw" />
              <source media="(orientation: portrait)" type="image/webp" srcSet={`/meadow/${mode}-port-${layer}-1125.webp`} />
              <source type="image/avif" srcSet={avif(mode, 'land', layer, LAND)} sizes="100vw" />
              {/* eslint-disable-next-line @next/next/no-img-element -- sizes are pre-generated; next/image would re-encode them */}
              <img
                ref={(el) => {
                  imgs.current[i] = el;
                }}
                src={`/meadow/${mode}-land-${layer}-1920.webp`}
                alt=""
                decoding="async"
                data-ready={ready}
                className="meadow-img absolute inset-0 h-full w-full object-cover object-bottom"
              />
            </picture>
          </div>
        ))}
    </div>
  );
}
