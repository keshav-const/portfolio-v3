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
          lede="A space game I'm building in the browser with Three.js. This is the whole game: pick a vessel at Mission Control, fly to a planet, send the lander down, then walk or drive the rover across it."
        />
      </div>
      <div className="win overflow-hidden">
        <TeaserPlayer />
      </div>
      <ul className="text-muted-foreground mt-6 grid gap-x-8 gap-y-2 font-mono text-[12.5px] sm:grid-cols-3">
        <li>Press ? (or F1) in the game for every control.</li>
        <li>A gamepad works on the surfaces.</li>
        <li>On a phone the touch controls appear with the first touch.</li>
      </ul>
    </Page>
  );
}
