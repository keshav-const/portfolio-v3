'use client';

import Image from 'next/image';
import React, { useState } from 'react';

const SRC = 'https://viyat.vercel.app';

// The full game, from its own site. Nothing of it loads until the visitor presses Play,
// so it never costs anything to people who are only reading the portfolio.
export default function TeaserPlayer() {
  const [on, setOn] = useState(false);
  return (
    <div className="shadow-lift border-border relative mt-8 aspect-[3/4] overflow-hidden rounded-[1.75rem] border bg-[#07090a] sm:aspect-video">
      {on ? (
        <iframe
          src={SRC}
          title="Viyat"
          className="absolute inset-0 h-full w-full"
          allow="fullscreen; autoplay; gamepad; accelerometer; gyroscope"
          allowFullScreen
        />
      ) : (
        <>
          <Image
            src="/viyat/ekatva.jpg"
            alt="The planet Ekatva from orbit"
            fill
            sizes="(min-width: 1024px) 1024px, 100vw"
            className="object-cover object-[70%_50%] opacity-80"
            priority
          />
          <div className="absolute inset-0 grid place-items-center bg-gradient-to-t from-[#07090a]/80 to-transparent">
            <div className="flex flex-col items-center gap-3">
              <button
                type="button"
                onClick={() => setOn(true)}
                className="bg-citrus rounded-full px-6 py-3.5 text-base font-semibold text-[#1b2a1f] shadow-[0_10px_30px_-10px_rgba(0,0,0,0.7)] transition-transform hover:-translate-y-0.5"
              >
                ▶ Play Viyat
              </button>
              <a href={SRC} target="_blank" rel="noreferrer" className="text-sm text-[#e8eee9]/80 underline-offset-4 hover:underline">
                or open it in its own tab ↗
              </a>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
