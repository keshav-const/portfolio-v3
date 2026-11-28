'use client';

import { heroConfig, socialLinks } from '@/config/Hero';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Link } from 'next-view-transitions';
import React, { useEffect, useRef, useState } from 'react';

import { TrackedLink } from '../common/TrackedLink';
import MeadowBackdrop from './MeadowBackdrop';

// The role line cycles through the three roles. With reduced motion it stays on the first one.
function RoleCycle({ roles }: { roles: string[] }) {
  const reduce = useReducedMotion();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reduce) return;
    const t = setInterval(() => setI((v) => (v + 1) % roles.length), 2800);
    return () => clearInterval(t);
  }, [reduce, roles.length]);
  return (
    <span className="relative inline-grid align-bottom">
      {/* every role is laid out invisibly so the line never changes width or jumps */}
      {roles.map((r) => (
        <span key={r} aria-hidden className="invisible col-start-1 row-start-1">
          {r}
        </span>
      ))}
      <span className="sr-only">{roles.join(', ')}</span>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={roles[i]}
          aria-hidden
          className="col-start-1 row-start-1"
          initial={{ y: '55%', opacity: 0 }}
          animate={{ y: '0%', opacity: 1 }}
          exit={{ y: '-55%', opacity: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          {roles[i]}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

// How far each depth layer moves as the page scrolls over the hero (p goes 0 → 1 over one screen).
// Near layers grow and drop faster than far ones, so it feels like walking forward into the meadow.
const DEPTH: Record<string, { y: number; s: number }> = {
  // a slow push into the picture as the page slides over it
  scene: { y: 4, s: 0.14 },
}

function useMeadowScroll(ref: React.RefObject<HTMLElement | null>) {
  const reduce = useReducedMotion();
  useEffect(() => {
    const el = ref.current;
    if (!el || reduce) return;
    let frame = 0;
    let last = -1;
    const update = () => {
      frame = 0;
      const p = Math.min(1, Math.max(0, window.scrollY / window.innerHeight));
      if (p === last) return;
      last = p;
      el.querySelectorAll<HTMLElement>('[data-layer]').forEach((layer) => {
        const d = DEPTH[layer.dataset.layer ?? ''];
        if (d) layer.style.transform = `translate3d(0, ${d.y * p}%, 0) scale(${1 + d.s * p})`;
      });
      const copy = el.querySelector<HTMLElement>('[data-hero-copy]');
      if (copy) {
        copy.style.transform = `translate3d(0, ${-70 * p}px, 0)`;
        copy.style.opacity = String(Math.max(0, 1 - p * 1.5));
      }
      const dim = el.querySelector<HTMLElement>('[data-hero-dim]');
      if (dim) dim.style.opacity = String(p * 0.55);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    // the layers mount a moment after the page, so apply the current position again when they appear
    const mo = new MutationObserver(() => {
      last = -1;
      onScroll();
    });
    mo.observe(el, { childList: true, subtree: true });
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(frame);
      mo.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [ref, reduce]);
}

export default function Hero() {
  const { name, roles, status, summary, buttons, latest } = heroConfig;
  const ref = useRef<HTMLElement>(null);
  useMeadowScroll(ref);
  return (
    <section
      ref={ref}
      id="top"
      // pinned behind the page: the content below slides up over the meadow like a sheet.
      // Pulled up under the floating navbar so the sky runs to the top of the screen.
      className="sticky top-0 isolate -mt-[4.25rem] flex h-[100svh] min-h-[40rem] flex-col overflow-hidden px-4 pt-28 pb-40 sm:pt-36"
    >
      <MeadowBackdrop />
      {/* darkens the meadow a little as the sheet covers it, for depth */}
      <div aria-hidden data-hero-dim className="pointer-events-none absolute inset-0 -z-10 bg-[#0b140d] opacity-0" />

      {/* a faint wash of light behind the words, so they read over the busy picture */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[75%] bg-[radial-gradient(ellipse_55%_60%_at_50%_42%,rgba(251,248,239,0.55),transparent_70%)] dark:bg-[radial-gradient(ellipse_55%_60%_at_50%_42%,rgba(12,20,32,0.5),transparent_70%)]"
      />
      <div data-hero-copy className="mx-auto w-full max-w-5xl text-center will-change-transform">
        <div className="mx-auto max-w-[40rem]">
          <p className="text-foreground/80 text-sm font-medium">{status}</p>

          <h1 className="display mt-3 text-[3.1rem] leading-[0.98] sm:text-7xl lg:text-[5.4rem]">{name}</h1>
          <p className="text-mint-ink mt-3 font-serif text-[1.6rem] leading-tight italic sm:text-[2.1rem]">
            <RoleCycle roles={roles} />
          </p>

          <p className="text-foreground/90 mx-auto mt-6 max-w-[34rem] text-[17px] leading-relaxed font-medium sm:text-lg">
            {summary.before}
            <span className="mark text-foreground">{summary.mark}</span>
            {summary.after}
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            {buttons.map((b) => {
              const primary = b.variant === 'default';
              return (
                <Link
                  key={b.text}
                  href={b.href}
                  className={
                    primary
                      ? 'bg-primary text-primary-foreground shadow-btn inline-flex items-center justify-center rounded-full px-5 py-3 text-sm font-semibold transition-transform hover:-translate-y-0.5'
                      : 'bg-card/90 border-border shadow-soft inline-flex items-center justify-center rounded-full border px-5 py-3 text-sm font-semibold transition-transform hover:-translate-y-0.5'
                  }
                >
                  {b.text}
                </Link>
              );
            })}
            {socialLinks.map((l) => (
              <TrackedLink
                key={l.name}
                href={l.href}
                aria-label={l.name}
                className="bg-card/90 border-border shadow-soft text-foreground grid size-11 place-items-center rounded-full border transition-transform hover:-translate-y-0.5 [&_svg]:size-5"
                track={{
                  name: 'external_link_click',
                  data: { url: l.href, text: l.name, location: 'hero_social' },
                }}
              >
                {l.icon}
              </TrackedLink>
            ))}
          </div>

          <Link
            href={latest.href}
            className="bg-card/85 border-border shadow-soft group mt-6 inline-flex max-w-full items-center gap-3 rounded-2xl border py-2 pr-4 pl-2 text-sm"
          >
            <span className="bg-citrus shrink-0 rounded-xl px-2 py-1 text-xs font-semibold text-[#1b2a1f]">
              {latest.label}
            </span>
            <span className="min-w-0 truncate">{latest.text}</span>
            <span aria-hidden className="transition-transform group-hover:translate-x-0.5">
              →
            </span>
          </Link>
        </div>
      </div>

    </section>
  );
}
