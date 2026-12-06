'use client';

import { type PageHeroName, pageHeroes } from '@/config/PageHeroes';
import placeholders from '@/config/page-hero-placeholders.json';
import { useReducedMotion } from 'motion/react';
import { useTheme } from 'next-themes';
import React, { useEffect, useRef, useState } from 'react';

/*
 * The header of an inner page: a band of landscape behind the title, pulled up under the floating navbar like the
 * home hero, with the page content sliding over it as a sheet (see PageSheet). Loads like the home meadow: a tiny
 * inlined placeholder paints at once, the real picture (sized to the screen, AVIF with a WebP fallback) is decoded
 * off the main thread and then fades in. In dark mode it uses the evening grade where there is one.
 */

const LAND = [1280, 1920, 2560];
const PORT = [750, 1125];
const set = (base: string, widths: number[]) =>
  widths.map((w) => `${base}-${w}.avif ${w}w`).join(', ');

function Placeholder({
  name,
  mode,
  className,
}: {
  name: PageHeroName;
  mode: 'day' | 'dusk';
  className?: string;
}) {
  const ph = placeholders as Record<string, string>;
  return (
    <div className={`absolute inset-0 ${className ?? ''}`}>
      <div
        className="absolute inset-0 bg-cover bg-center landscape:hidden"
        style={{ backgroundImage: `url(${ph[`${name}-${mode}-port`]})` }}
      />
      <div
        className="absolute inset-0 bg-cover bg-center portrait:hidden"
        style={{ backgroundImage: `url(${ph[`${name}-${mode}-land`]})` }}
      />
    </div>
  );
}

function Backdrop({ name }: { name: PageHeroName }) {
  const { dusk, focus } = pageHeroes[name];
  const wash = 'wash' in pageHeroes[name];
  const { resolvedTheme } = useTheme();
  const [mode, setMode] = useState<'day' | 'dusk' | null>(null);
  const [ready, setReady] = useState(false);
  const img = useRef<HTMLImageElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (resolvedTheme)
      setMode(dusk && resolvedTheme === 'dark' ? 'dusk' : 'day');
  }, [resolvedTheme, dusk]);

  useEffect(() => {
    const el = img.current;
    if (!mode || !el) return;
    let live = true;
    setReady(false);
    const done = () =>
      el.decode().then(
        () => live && setReady(true),
        () => live && setReady(true),
      );
    if (el.complete && el.naturalWidth) done();
    else el.addEventListener('load', done, { once: true });
    return () => {
      live = false;
    };
  }, [mode]);

  // the picture drifts down a little slower than the page as it scrolls away, so the header has depth
  useEffect(() => {
    const el = layer.current;
    if (!el || reduce) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = Math.min(window.scrollY, window.innerHeight);
      el.style.transform = `translate3d(0, ${y * 0.3}px, 0) scale(${1 + (y / window.innerHeight) * 0.06})`;
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
    };
  }, [reduce]);

  const base = mode ? `/page-heroes/${name}-${mode}` : '';
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
    >
      <div
        ref={layer}
        className="absolute inset-0 origin-top will-change-transform"
      >
        <Placeholder
          name={name}
          mode="day"
          className={dusk ? 'dark:hidden' : ''}
        />
        {dusk && (
          <Placeholder name={name} mode="dusk" className="hidden dark:block" />
        )}
        {mode && (
          <picture key={mode}>
            <source
              media="(orientation: portrait)"
              type="image/avif"
              srcSet={set(`${base}-port`, PORT)}
              sizes="100vw"
            />
            <source
              media="(orientation: portrait)"
              type="image/webp"
              srcSet={`${base}-port-1125.webp`}
            />
            <source
              type="image/avif"
              srcSet={set(`${base}-land`, LAND)}
              sizes="100vw"
            />
            <img
              ref={img}
              src={`${base}-land-1920.webp`}
              alt=""
              decoding="async"
              fetchPriority="high"
              data-ready={ready}
              style={{ objectPosition: focus }}
              className="meadow-img absolute inset-0 h-full w-full object-cover"
            />
          </picture>
        )}
      </div>
      {/* a soft wash behind the words so they read over the picture, and a darkening toward the sheet's edge */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_70%_at_50%_45%,rgba(251,248,239,0.62),transparent_72%)] dark:bg-[radial-gradient(ellipse_60%_70%_at_50%_45%,rgba(12,20,16,0.55),transparent_72%)]" />
      {wash && (
        <div className="absolute inset-0 bg-[#fbf8ef]/35 dark:bg-[#0b140d]/45" />
      )}
      <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-b from-transparent to-[#0b140d]/25" />
    </div>
  );
}

interface PageHeroProps {
  image: PageHeroName;
  eyebrow?: string;
  title?: React.ReactNode;
  text?: React.ReactNode;
  /** a shorter band, for article pages whose title sits in the content */
  compact?: boolean;
  children?: React.ReactNode;
}

export default function PageHero({
  image,
  eyebrow,
  title,
  text,
  compact,
  children,
}: PageHeroProps) {
  return (
    <section
      className={`relative isolate -mt-[4.25rem] overflow-hidden px-4 ${
        compact
          ? 'pt-28 pb-20 sm:pt-32 sm:pb-24'
          : 'pt-32 pb-24 sm:pt-40 sm:pb-32'
      }`}
    >
      <Backdrop name={image} />
      <div className="page-hero-copy animate-fade-in-blur mx-auto max-w-3xl text-center">
        {eyebrow && <p className="eyebrow text-foreground/80">{eyebrow}</p>}
        {title && (
          <h1 className="display mt-2 text-[2.6rem] leading-[1.05] sm:text-6xl">
            {title}
          </h1>
        )}
        {text && (
          <p className="text-foreground/85 mx-auto mt-4 max-w-2xl text-base leading-relaxed font-medium sm:text-lg">
            {text}
          </p>
        )}
        {children}
      </div>
    </section>
  );
}

/** The page body: a sheet that overlaps the bottom of the header, as on the home page. */
export function PageSheet({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`bg-background relative z-10 -mt-10 rounded-t-[2.5rem] pt-6 shadow-[0_-24px_60px_-20px_rgba(10,25,12,0.45)] sm:-mt-14 sm:rounded-t-[3.5rem] ${className ?? ''}`}
    >
      <span
        aria-hidden
        className="bg-border mx-auto block h-1.5 w-14 rounded-full"
      />
      {children}
    </div>
  );
}
