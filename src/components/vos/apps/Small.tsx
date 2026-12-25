'use client';

import ContactForm from '@/components/contact/ContactForm';
import { about } from '@/config/About';
import { experiences } from '@/config/Experience';
import { heroConfig, socialLinks } from '@/config/Hero';
import { resumeConfig } from '@/config/Resume';
import { useTheme } from 'next-themes';
import React, { useEffect, useRef, useState } from 'react';

import { Icon } from '../icons';
import { nextTurn, onSky, setSkyMode, type SkyMode, skyMode, turnSky } from '../sky';
import { onSound, PACKS, play, setSound, soundState } from '../sound';
import { useGo } from '../useGo';
import { onWind, setWind, windOn } from '../Wind';

const plain = (s: string) => s.replace(/\*/g, '');

/* Resume.pdf: the PDF itself where the browser can show one, with Download and Open always at hand. */
export function Resume({ mobile }: { mobile: boolean }) {
  const url = resumeConfig.url;
  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-[var(--vos-line)] px-3 py-2">
        <span className="font-mono text-[11.5px] text-[var(--vos-dim)]">1 page · updated Dec 2026</span>
        <div className="ml-auto flex gap-2">
          <a href={url} target="_blank" rel="noreferrer" className="vos-btn">
            <Icon name="external" size={14} /> Open
          </a>
          <a href={url} download="Keshav-Laddha-Resume.pdf" className="vos-btn vos-btn-acc" onClick={() => play('click')}>
            <Icon name="download" size={14} /> Download
          </a>
        </div>
      </div>
      {mobile ? (
        // phones show PDFs badly inside a page: give the summary and the buttons instead
        <div className="space-y-3 overflow-y-auto p-4 text-[14px] leading-relaxed">
          <p className="font-semibold">{heroConfig.name}</p>
          <p className="text-[var(--vos-dim)]">{heroConfig.title}</p>
          {experiences.slice(0, 2).map((e) => (
            <div key={e.position}>
              <p className="font-semibold">
                {e.position} · {e.company}
              </p>
              <p className="font-mono text-[11.5px] text-[var(--vos-dim)]">
                {e.startDate} – {e.endDate}
              </p>
              <p className="mt-1 text-[13.5px]">{plain(e.description[0])}</p>
            </div>
          ))}
          <p className="text-[13px] text-[var(--vos-dim)]">The full one-page PDF opens with the buttons above.</p>
        </div>
      ) : (
        <object data={`${url}#view=FitH&toolbar=0`} type="application/pdf" className="min-h-0 w-full flex-1 bg-[#525659]" aria-label="Resume PDF">
          <div className="p-6 text-[14px]">
            This browser can&apos;t show the PDF here.{' '}
            <a href={url} className="underline">
              Open it in a new tab
            </a>
            .
          </div>
        </object>
      )}
    </div>
  );
}

/* Mail: the contact form. */
export function Mail() {
  return (
    <div className="vos-mail h-full overflow-y-auto p-4">
      <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
        {socialLinks.map((l) => (
          <a key={l.name} href={l.href} target={l.href.startsWith('mailto') ? undefined : '_blank'} rel="noreferrer" className="text-[var(--vos-acc)] hover:underline">
            {l.name}
          </a>
        ))}
      </div>
      <ContactForm />
    </div>
  );
}

/* About Keshav: the short bio, where he is now, and the way to the full pages. */
export function About() {
  const go = useGo();
  return (
    <div className="h-full overflow-y-auto">
      <div className="flex items-center gap-4 border-b border-[var(--vos-line)] p-5">
        <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-[var(--vos-acc)] text-[24px] font-bold text-[var(--vos-acc-ink)] [font-family:var(--font-display)]">
          KL
        </span>
        <div className="min-w-0">
          <h3 className="text-[22px] leading-tight font-bold [font-family:var(--font-display)]">{about.name}</h3>
          <p className="text-[13.5px] text-[var(--vos-dim)]">{heroConfig.title}</p>
          <p className="mt-1 inline-flex items-center gap-1.5 font-mono text-[11.5px]">
            <span className="size-1.5 rounded-full bg-[var(--vos-ok)]" aria-hidden /> {heroConfig.status}
          </p>
        </div>
      </div>
      <div className="space-y-3 p-5 text-[14px] leading-relaxed">
        {about.bio.map((b) => (
          <p key={b.slice(0, 20)}>{b}</p>
        ))}
      </div>
      <ol className="border-t border-[var(--vos-line)] px-5 py-3">
        {experiences.map((e) => (
          <li key={e.position + e.company} className="grid grid-cols-[6.5rem_1fr] gap-3 py-2 text-[13.5px]">
            <span className="font-mono text-[11.5px] text-[var(--vos-dim)]">
              {e.startDate}
              <br />– {e.endDate}
            </span>
            <span>
              <b className="font-semibold">{e.position}</b> · {e.company}
            </span>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2 border-t border-[var(--vos-line)] p-5">
        <button type="button" className="vos-btn vos-btn-acc" onClick={() => go('/about')}>
          Read more
        </button>
        <button type="button" className="vos-btn" onClick={() => go('/work-experience')}>
          Full experience
        </button>
      </div>
    </div>
  );
}

/* Viyat: the game behind the wallpaper, playable right here. Nothing of it loads until Play is pressed. */
export const GAME_URL = 'https://viyat.vercel.app';

export function Viyat() {
  const box = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  const full = () => box.current?.requestFullscreen?.().catch(() => {});
  const start = () => {
    play('open');
    setOn(true);
    // the game's own panels want room: the window fills the desk when it starts
    window.dispatchEvent(new CustomEvent('vos:fill', { detail: 'viyat' }));
  };
  return (
    <div className="flex h-full flex-col">
      <div ref={box} className="relative min-h-0 flex-1 bg-[#0b0806]">
        {on ? (
          <iframe
            src={GAME_URL}
            title="Viyat"
            className="absolute inset-0 h-full w-full border-0"
            allow="fullscreen; autoplay; gamepad; accelerometer; gyroscope"
            allowFullScreen
          />
        ) : (
          <>
            <picture className="absolute inset-0">
              <source type="image/webp" srcSet="/os/wall-1280.webp" />
              <img src="/os/wall-1920.jpg" alt="The astronaut in the field below the fort on Ekatva at dusk" className="h-full w-full object-cover object-[50%_40%]" />
            </picture>
            <div className="absolute inset-0 grid place-items-center bg-[#0b0806]/35">
              <button type="button" onClick={start} className="vos-btn vos-btn-acc min-h-12 px-6 text-[15px]">
                ▶ Play Viyat
              </button>
            </div>
          </>
        )}
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-t border-[var(--vos-line)] px-4 py-2.5">
        <p className="min-w-0 flex-1 text-[13px] leading-snug text-[var(--vos-dim2)]">
          <b className="font-semibold text-[var(--vos-ink)]">Viyat</b>: a space game I&apos;m building for the browser. Fly between planets, land, walk and drive. The wallpaper is a photo taken in it.
          {on && ' Press ? in the game for the controls.'}
        </p>
        {on && (
          <button type="button" onClick={full} className="vos-btn vos-btn-acc">
            <Icon name="max" size={14} /> Full screen
          </button>
        )}
        <a href={GAME_URL} target="_blank" rel="noreferrer" className="vos-btn">
          Open in a new tab ↗
        </a>
      </div>
    </div>
  );
}

/* Settings: the look, the sound and the desk. */
export function Settings({ onReset }: { onReset: () => void }) {
  const { theme, setTheme } = useTheme();
  const [snd, setSnd] = useState(soundState());
  useEffect(() => onSound(() => setSnd(soundState())), []);
  const [sky, setSky] = useState<SkyMode>('clock');
  useEffect(() => {
    setSky(skyMode());
    return onSky(() => setSky(skyMode()));
  }, []);
  const [wind, setWindOn] = useState(true);
  useEffect(() => {
    setWindOn(windOn());
    return onWind(() => setWindOn(windOn()));
  }, []);
  const turn = nextTurn();
  const themes = [
    { id: 'clock', label: 'Follow the clock', icon: 'clock' as const },
    { id: 'dark', label: 'Dusk', icon: 'moon' as const },
    { id: 'light', label: 'Day', icon: 'sun' as const },
    { id: 'system', label: 'Match system', icon: 'settings' as const },
  ];
  const pick = (id: string, from?: Element) => {
    if (id === 'clock') return setSkyMode('clock');
    setSkyMode('manual');
    turnSky(setTheme, id, { from });
  };
  const on = (id: string) => (id === 'clock' ? sky === 'clock' : sky === 'manual' && theme === id);
  return (
    <div className="h-full space-y-5 overflow-y-auto p-5 text-[14px]">
      <fieldset>
        <legend className="mb-2 font-mono text-[11px] tracking-[0.12em] text-[var(--vos-dim)]">APPEARANCE</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {themes.map((t) => (
            <button key={t.id} type="button" aria-pressed={on(t.id)} onClick={(e) => pick(t.id, e.currentTarget)} className="vos-opt flex flex-col items-center gap-1.5 rounded-lg p-3 text-[13px]">
              <Icon name={t.icon} size={20} />
              {t.label}
            </button>
          ))}
        </div>
        <p className="mt-2 text-[12.5px] text-[var(--vos-dim)]" suppressHydrationWarning>
          {sky === 'clock'
            ? `Midday from 06:30, dusk from 17:00 on your clock. It turns to ${turn.to} at ${turn.at}.`
            : 'Set by hand. Pick Follow the clock to let the sky change with the time of day.'}
        </p>
        <label className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-[var(--vos-line)] px-3 py-2.5">
          <span>Wind in the grass</span>
          <input type="checkbox" role="switch" checked={wind} onChange={(e) => setWind(e.target.checked)} className="vos-switch" />
        </label>
      </fieldset>
      <fieldset>
        <legend className="mb-2 font-mono text-[11px] tracking-[0.12em] text-[var(--vos-dim)]">SOUND</legend>
        <label className="flex items-center justify-between gap-3 rounded-lg border border-[var(--vos-line)] px-3 py-2.5">
          <span>Clicks and window sounds</span>
          <input type="checkbox" role="switch" checked={snd.on} onChange={(e) => setSound({ on: e.target.checked })} className="vos-switch" />
        </label>
        <label className="mt-2 flex items-center gap-3 rounded-lg border border-[var(--vos-line)] px-3 py-2.5">
          <span className="shrink-0">Volume</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={snd.vol}
            disabled={!snd.on}
            onChange={(e) => setSound({ vol: +e.target.value })}
            onPointerUp={() => play('click')}
            className="min-w-0 flex-1 accent-[var(--vos-acc)]"
          />
        </label>
        <div className="mt-2 flex items-center gap-3 rounded-lg border border-[var(--vos-line)] px-3 py-2.5">
          <span className="shrink-0">Keyboard</span>
          <div role="radiogroup" aria-label="Keyboard sound" className="ml-auto flex gap-1.5">
            {PACKS.map((pk) => (
              <button
                key={pk.id}
                type="button"
                role="radio"
                aria-checked={snd.pack === pk.id}
                disabled={!snd.on}
                onClick={() => {
                  setSound({ pack: pk.id });
                  // a few keys, so the choice can be heard
                  ['key', 'key', 'space', 'key', 'enter'].forEach((k, i) => setTimeout(() => play(k as 'key'), i * 110));
                }}
                className={`vos-chip ${snd.pack === pk.id ? 'is-on' : ''}`}
              >
                {pk.label}
              </button>
            ))}
          </div>
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 font-mono text-[11px] tracking-[0.12em] text-[var(--vos-dim)]">DESK</legend>
        <button type="button" onClick={onReset} className="vos-btn">
          Put every window back
        </button>
      </fieldset>
      <p className="text-[12.5px] leading-relaxed text-[var(--vos-dim)]">
        Viyat OS is this portfolio, built with Next.js. The wallpaper is rendered in Viyat. Sounds are made in your browser. Visits are counted with Umami.
      </p>
    </div>
  );
}
