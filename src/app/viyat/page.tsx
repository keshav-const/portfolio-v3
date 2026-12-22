import { Page, PageHead } from '@/components/os/Shell';
import TeaserPlayer from '@/components/viyat/TeaserPlayer';
import { generateMetadata as getMetadata } from '@/config/Meta';
import { Metadata } from 'next';
import React from 'react';

export const metadata: Metadata = getMetadata('/viyat');

export default function ViyatPage() {
  return (
    <Page wide>
      <div className="mx-auto max-w-[44rem]">
        <PageHead
          eyebrow="Off the clock"
          title="Viyat"
          lede="A space game I'm building in the browser with Three.js. This is a short teaser: start at Mission Control, then pick a planet to fly over to it and orbit it. Landing, the rover and exploring on foot are in the full game, which comes later."
        />
      </div>
      <div className="win overflow-hidden">
        <TeaserPlayer />
      </div>
      <ul className="text-muted-foreground mt-6 grid gap-x-8 gap-y-2 font-mono text-[12.5px] sm:grid-cols-3">
        <li>Drag to look around, scroll or pinch to zoom.</li>
        <li>Pick a destination from the bar at the bottom.</li>
        <li>Works on phones; graphics adjust to your device.</li>
      </ul>
    </Page>
  );
}
