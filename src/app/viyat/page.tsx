import PageHero, { PageSheet } from '@/components/common/PageHero';
import TeaserPlayer from '@/components/viyat/TeaserPlayer';
import { generateMetadata as getMetadata } from '@/config/Meta';
import { Metadata } from 'next';
import React from 'react';

export const metadata: Metadata = getMetadata('/viyat');

export default function ViyatPage() {
  return (
    <main>
      <PageHero
        image="viyat"
        eyebrow="Off the clock"
        title="Viyat"
        text={
          <>
            A space game I&apos;m building in the browser with Three.js. This is
            a short teaser: start at Mission Control, then pick a planet to fly
            over to it and orbit it. Landing, the rover and exploring on foot
            are in the full game, which comes later.
          </>
        }
      />
      <PageSheet className="px-4 pb-16">
        <div className="mx-auto max-w-5xl">
          <TeaserPlayer />
          <ul className="text-muted-foreground mt-6 grid gap-x-8 gap-y-2 text-sm sm:grid-cols-3">
            <li>Drag to look around, scroll or pinch to zoom.</li>
            <li>Pick a destination from the bar at the bottom.</li>
            <li>Works on phones; graphics adjust to your device.</li>
          </ul>
        </div>
      </PageSheet>
    </main>
  );
}
