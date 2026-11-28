import About from '@/components/landing/About';
import CTA from '@/components/landing/CTA';
import Experience from '@/components/landing/Experience';
import Github from '@/components/landing/Github';
import Hero from '@/components/landing/Hero';
import Work from '@/components/landing/Projects';
import React from 'react';

export default function page() {
  return (
    <main>
      <Hero />
      {/* the rest of the page is a sheet that slides up over the pinned meadow */}
      <div className="bg-background relative z-10 -mt-10 rounded-t-[2.5rem] pt-6 shadow-[0_-24px_60px_-20px_rgba(10,25,12,0.45)] sm:-mt-14 sm:rounded-t-[3.5rem]">
        <span aria-hidden className="bg-border mx-auto block h-1.5 w-14 rounded-full" />
        <Work />
        <About />
        <Experience />
        <Github />
        <CTA />
      </div>
    </main>
  );
}
