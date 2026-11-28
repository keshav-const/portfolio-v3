import Image from 'next/image';
import { Link } from 'next-view-transitions';
import React from 'react';

import Section from '../common/Section';

// A small teaser for the side project. The section itself is a still image; the playable
// teaser lives on /viyat and only loads when someone presses Start.
export default function Viyat() {
  return (
    <Section id="viyat">
      <div className="shadow-lift relative overflow-hidden rounded-[1.75rem] bg-[#07090a] text-[#edf2ee]">
        <div className="grid md:grid-cols-[1fr_1.2fr]">
          <div className="relative z-10 flex flex-col justify-center p-6 sm:p-10">
            <p className="text-sm font-semibold text-[#f2c75a]">Off the clock</p>
            <h2 className="display mt-2 text-4xl sm:text-5xl">Viyat</h2>
            <p className="mt-2 font-serif text-xl text-[#b6e3a2] italic">An invented star system, in the browser.</p>
            <p className="mt-4 text-[15px] leading-relaxed text-[#b7c0bb]">
              A space game I&apos;m building from scratch in Three.js, with custom shaders, terrain made in a Web Worker
              and sound synthesised live. The teaser lets you visit Mission Control and orbit its four planets.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-4">
              <Link
                href="/viyat"
                className="inline-flex w-fit items-center gap-2 rounded-full bg-[#f2c75a] px-5 py-2.5 text-sm font-semibold text-[#1b2a1f] transition-transform hover:-translate-y-0.5"
              >
                Play the teaser →
              </Link>
              <a
                href="https://github.com/keshav-const/viyat"
                target="_blank"
                rel="noreferrer"
                className="text-sm text-[#b7c0bb] underline-offset-4 hover:text-[#edf2ee] hover:underline"
              >
                Code ↗
              </a>
            </div>
          </div>
          <div className="relative min-h-60 md:min-h-[22rem]">
            <Image
              src="/viyat/ekatva.jpg"
              alt="The planet Ekatva from orbit, with the survey ship in front of it"
              fill
              sizes="(min-width: 768px) 55vw, 100vw"
              className="object-cover object-[70%_50%]"
            />
            {/* blend the picture into the text side */}
            <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#07090a] via-transparent to-transparent md:bg-gradient-to-r" />
          </div>
        </div>
      </div>
    </Section>
  );
}
