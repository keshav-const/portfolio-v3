import { ctaConfig } from '@/config/CTA';
import { Link } from 'next-view-transitions';
import React from 'react';

import Section from '../common/Section';

export default function CTA() {
  const c = ctaConfig;
  return (
    <Section id="contact">
      <div className="bg-primary text-primary-foreground shadow-lift relative overflow-hidden rounded-3xl px-6 py-12 sm:px-12 sm:py-16">
        <div className="relative max-w-2xl">
          <p className="text-sm font-semibold opacity-70">{c.eyebrow}</p>
          <h2 className="display mt-2 text-[2.2rem] leading-[1.08] sm:text-[3rem]">
            {c.heading}
          </h2>
          <p className="mt-4 text-base opacity-75 sm:text-lg">{c.text}</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              href={c.primary.href}
              className="bg-citrus inline-flex items-center justify-center rounded-full px-5 py-3 text-sm font-semibold text-[#1b2a1f] shadow-[0_1px_0_rgba(255,255,255,0.5)_inset,0_8px_20px_-8px_rgba(0,0,0,0.5)] transition-transform hover:-translate-y-0.5"
            >
              {c.primary.text} →
            </Link>
            <a
              href={c.secondary.href}
              target="_blank"
              rel="noreferrer"
              className="border-primary-foreground/20 hover:bg-primary-foreground/10 inline-flex items-center justify-center rounded-full border px-5 py-3 text-sm font-semibold transition-colors"
            >
              {c.secondary.text}
            </a>
          </div>
        </div>
      </div>
    </Section>
  );
}
