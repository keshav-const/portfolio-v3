'use client';

import { heroConfig, socialLinks } from '@/config/Hero';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Link } from 'next-view-transitions';
import React, { useEffect, useState } from 'react';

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

export default function Hero() {
  const { name, roles, status, summary, buttons, latest } = heroConfig;
  return (
    <section
      id="top"
      // pulled up under the floating navbar so the sky runs to the top of the screen
      className="relative isolate -mt-[4.25rem] flex min-h-[100svh] flex-col px-4 pt-28 pb-40 sm:pt-36 md:min-h-[46rem] lg:min-h-[100svh]"
    >
      <MeadowBackdrop />

      <div className="mx-auto w-full max-w-5xl">
        <div className="max-w-[36rem]">
          <p className="text-foreground/80 text-sm font-medium">{status}</p>

          <h1 className="display mt-3 text-[3.1rem] leading-[0.98] sm:text-7xl lg:text-[5.4rem]">{name}</h1>
          <p className="text-mint-ink mt-3 font-serif text-[1.6rem] leading-tight italic sm:text-[2.1rem]">
            <RoleCycle roles={roles} />
          </p>

          <p className="text-foreground/85 mt-6 text-[17px] leading-relaxed sm:text-lg">
            {summary.before}
            <span className="mark text-foreground">{summary.mark}</span>
            {summary.after}
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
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

      {/* a soft hill edge in the page colour, so the meadow rolls into the page instead of stopping in a line */}
      <svg
        aria-hidden
        viewBox="0 0 1440 80"
        preserveAspectRatio="none"
        className="fill-background absolute inset-x-0 -bottom-px h-10 w-full sm:h-16"
      >
        <path d="M0 48 C 240 10, 480 70, 760 40 S 1240 12, 1440 44 L 1440 80 L 0 80 Z" />
      </svg>
    </section>
  );
}
