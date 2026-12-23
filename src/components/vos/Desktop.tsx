'use client';

import { heroConfig } from '@/config/Hero';
import { resumeConfig } from '@/config/Resume';
import { useTheme } from 'next-themes';
import React, { useEffect, useState } from 'react';

import { About, Mail, Resume, Settings, Viyat } from './apps/Small';
import { Files, type NotePreview } from './apps/Files';
import { Terminal } from './apps/Terminal';
import { Icon, type IconName } from './icons';
import { onSound, play, setSound, soundState } from './sound';
import { APPS, type AppId, useWindows } from './wm';
import { Win } from './Win';

/*
 * Viyat OS: the home page. The wallpaper is a photo taken in Viyat (the astronaut in the field below the fort
 * on Ekatva, at dusk). The name sits on the sky; the work opens in windows; the dock and the menu bar start
 * the apps. On a phone the apps are a grid of icons and each opens as a full-screen sheet.
 */
const DOCK: (AppId | '|')[] = ['files', 'terminal', 'resume', 'mail', 'about', '|', 'viyat', 'settings'];

function useMobile() {
  const [m, setM] = useState(false);
  useEffect(() => {
    const q = window.matchMedia('(max-width: 767px)');
    const f = () => setM(q.matches);
    f();
    q.addEventListener('change', f);
    return () => q.removeEventListener('change', f);
  }, []);
  return m;
}

function Clock() {
  const [t, setT] = useState('');
  useEffect(() => {
    const f = () =>
      setT(new Date().toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).replace(',', ''));
    f();
    const i = setInterval(f, 15000);
    return () => clearInterval(i);
  }, []);
  return <span suppressHydrationWarning>{t}</span>;
}

function Boot() {
  const [s, setS] = useState<'off' | 'on' | 'out'>('off');
  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem('vos-booted') === '1';
      sessionStorage.setItem('vos-booted', '1');
    } catch {}
    if (seen || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setS('on');
    const a = setTimeout(() => setS('out'), 1100);
    const b = setTimeout(() => setS('off'), 1500);
    const skip = () => setS('out');
    window.addEventListener('pointerdown', skip, { once: true });
    window.addEventListener('keydown', skip, { once: true });
    return () => {
      clearTimeout(a);
      clearTimeout(b);
      window.removeEventListener('pointerdown', skip);
      window.removeEventListener('keydown', skip);
    };
  }, []);
  if (s === 'off') return null;
  return (
    <div aria-hidden className={`vos-boot fixed inset-0 z-[90] grid place-items-center ${s === 'out' ? 'vos-boot-out' : ''}`}>
      <div className="flex flex-col items-center gap-5">
        <span className="text-[#f0a43a]">
          <Icon name="logo" size={56} strokeWidth={1.3} />
        </span>
        <p className="text-[15px] tracking-[0.3em] text-[#efe2d3]">VIYAT OS</p>
        <span className="block h-[3px] w-40 overflow-hidden rounded-full bg-[#2a1d14]">
          <span className="vos-boot-bar block h-full bg-[#f0a43a]" />
        </span>
      </div>
    </div>
  );
}

export default function Desktop({ chatEnabled, notes }: { chatEnabled: boolean; notes: NotePreview[] }) {
  const wm = useWindows();
  const mobile = useMobile();
  const { resolvedTheme, setTheme } = useTheme();
  const [snd, setSnd] = useState(true);
  const [picked, setPicked] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    setSnd(soundState().on);
    return onSound(() => setSnd(soundState().on));
  }, []);

  // ⌘K / Ctrl+K opens the Terminal from anywhere on the desk
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        wm.open('terminal');
      }
      if (e.key === 'Escape') setMenu(false);
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [wm]);

  const { wins, focus } = wm;
  const body = (id: AppId) => {
    switch (id) {
      case 'files':
        return <Files notes={notes} />;
      case 'terminal':
        return <Terminal chatEnabled={chatEnabled} openApp={wm.open} closeSelf={() => wm.close('terminal')} />;
      case 'resume':
        return <Resume mobile={mobile} />;
      case 'mail':
        return <Mail />;
      case 'about':
        return <About />;
      case 'viyat':
        return <Viyat />;
      case 'settings':
        return <Settings onReset={wm.reset} />;
    }
  };

  const icons: { key: string; label: string; icon: IconName; open: () => void; file?: boolean }[] = [
    { key: 'resume', label: 'Résumé.pdf', icon: 'resume', open: () => wm.open('resume'), file: true },
    { key: 'files', label: 'Projects', icon: 'files', open: () => wm.open('files') },
    { key: 'viyat', label: 'Viyat', icon: 'viyat', open: () => wm.open('viyat') },
  ];

  return (
    <div
      className="vos fixed inset-0 overflow-hidden select-none"
      onPointerDownCapture={(e) => {
        const t = e.target as HTMLElement;
        if (t.closest('button, a, [role=option], input[type=checkbox]')) play('click');
      }}
      onPointerDown={(e) => {
        if (e.target === e.currentTarget || (e.target as HTMLElement).classList.contains('vos-wall')) setPicked(null);
      }}
    >
      <Boot />
      <picture>
        <source
          type="image/webp"
          srcSet="/os/wall-1280.webp 1280w, /os/wall-1920.webp 1920w, /os/wall-2560.webp 2560w, /os/wall-3840.webp 3840w"
          sizes="100vw"
        />
        <img
          src="/os/wall-1920.jpg"
          alt=""
          fetchPriority="high"
          className="vos-wall absolute inset-0 h-full w-full object-cover object-[50%_40%] md:object-[50%_45%]"
        />
      </picture>

      {/* menu bar */}
      <header className="vos-bar absolute inset-x-0 top-0 z-[50] flex h-[34px] items-center gap-1 px-2 text-[13px]">
        <div className="relative">
          <button type="button" onClick={() => setMenu((m) => !m)} aria-expanded={menu} aria-haspopup="menu" className="vos-mbtn flex items-center gap-2 font-semibold">
            <span className="text-[var(--vos-acc)]">
              <Icon name="logo" size={17} />
            </span>
            Viyat
          </button>
          {menu && (
            <div role="menu" className="vos-menu absolute top-[30px] left-0 w-56 py-1.5" onClick={() => setMenu(false)}>
              <button role="menuitem" type="button" onClick={() => wm.open('about')} className="vos-mi">
                About Keshav
              </button>
              <button role="menuitem" type="button" onClick={() => wm.open('settings')} className="vos-mi">
                Settings…
              </button>
              <button role="menuitem" type="button" onClick={() => setSound({ on: !snd })} className="vos-mi">
                {snd ? 'Turn sound off' : 'Turn sound on'}
              </button>
              <hr className="my-1 border-[var(--vos-line)]" />
              <button role="menuitem" type="button" onClick={wm.reset} className="vos-mi">
                Put windows back
              </button>
              <button
                role="menuitem"
                type="button"
                onClick={() => {
                  try {
                    sessionStorage.removeItem('vos-booted');
                  } catch {}
                  location.reload();
                }}
                className="vos-mi"
              >
                Restart
              </button>
            </div>
          )}
        </div>
        <nav aria-label="Apps" className="hidden items-center md:flex">
          {(['files', 'terminal', 'resume', 'mail'] as AppId[]).map((id) => (
            <button key={id} type="button" onClick={() => wm.open(id)} className="vos-mbtn text-[var(--vos-dim2)]">
              {id === 'resume' ? 'Résumé' : APPS[id].title}
            </button>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-0.5 font-mono text-[12px] text-[var(--vos-dim2)]">
          <button type="button" onClick={() => setSound({ on: !snd })} className="vos-mbtn" aria-label={snd ? 'Turn sound off' : 'Turn sound on'} title={snd ? 'Sound on' : 'Sound off'}>
            <Icon name={snd ? 'sound' : 'mute'} size={16} />
          </button>
          <button
            type="button"
            onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
            className="vos-mbtn flex items-center gap-1.5"
            aria-label="Switch between dusk and day"
          >
            <Icon name={resolvedTheme === 'light' ? 'sun' : 'moon'} size={15} />
            <span className="hidden sm:inline" suppressHydrationWarning>
              {resolvedTheme === 'light' ? 'Day' : 'Dusk'}
            </span>
          </button>
          <span className="px-2">
            <Clock />
          </span>
        </div>
      </header>

      {/* the name on the sky: kept short so it stays in the clear sky above the trees */}
      <section className="vos-hero absolute top-[calc(34px+5vh)] left-[clamp(20px,5vw,80px)] z-[2] max-w-[88vw]">
        <p className="font-mono text-[11px] tracking-[0.16em] text-[#3a1d12] sm:text-[11.5px]">EKATVA · THE FORT FIELD · DUSK</p>
        <h1 className="mt-2.5 text-[clamp(40px,5.2vw,84px)] leading-[0.98] font-bold tracking-[-0.025em] text-[#24130c] [font-family:var(--font-display)] sm:whitespace-nowrap">
          {heroConfig.name}
        </h1>
        <p className="mt-3 max-w-[36rem] text-[clamp(15px,1.25vw,19px)] leading-[1.45] font-medium text-[#2e170e]">
          Backend, data and applied AI engineer. {heroConfig.status}.
        </p>
      </section>

      {/* desktop icons */}
      {!mobile && (
        <ul aria-label="Desktop" className="absolute top-[calc(34px+40vh)] right-[clamp(16px,4vw,64px)] z-[3] flex flex-col gap-5">
          {icons.map((ic) => (
            <li key={ic.key} className="relative">
              <button
                type="button"
                onClick={() => setPicked(ic.key)}
                onDoubleClick={ic.open}
                onKeyDown={(e) => e.key === 'Enter' && ic.open()}
                aria-label={`${ic.label}. Double-click to open`}
                aria-pressed={picked === ic.key}
                className="vos-dicon flex w-[112px] flex-col items-center gap-2"
              >
                {ic.file ? (
                  <span className="vos-doc" aria-hidden>
                    <i style={{ width: '60%', height: 4, margin: '0 auto 3px', background: '#2a1d14' }} />
                    <i style={{ height: 1.5, background: '#2a1d14' }} />
                    <i style={{ width: '92%' }} />
                    <i style={{ width: '80%' }} />
                    <i style={{ width: '88%' }} />
                    <i style={{ height: 1.5, background: '#2a1d14', marginTop: 3 }} />
                    <i style={{ width: '86%' }} />
                    <i style={{ width: '70%' }} />
                    <b>PDF</b>
                  </span>
                ) : (
                  <span className="vos-appicon" aria-hidden>
                    <Icon name={ic.icon} size={30} strokeWidth={1.5} />
                  </span>
                )}
                <span className="vos-dlabel">{ic.label}</span>
              </button>
              {picked === ic.key && ic.file && (
                <div className="vos-peek absolute top-1 right-[124px] w-48 p-3 text-[12.5px] leading-snug">
                  <b className="font-semibold">Résumé.pdf</b> · 1 page
                  <br />
                  Double-click to open
                  <br />
                  <a href={resumeConfig.url} download="Keshav-Laddha-Resume.pdf" className="font-semibold text-[var(--vos-acc)]">
                    Download ↓
                  </a>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {/* phone: the apps as a grid */}
      {mobile && (
        <nav aria-label="Apps" className="absolute inset-x-0 bottom-0 z-[3] px-4 pt-6 pb-[max(20px,env(safe-area-inset-bottom))]">
          <ul className="vos-grid grid grid-cols-4 gap-x-2 gap-y-4 rounded-3xl p-4">
            {(['files', 'terminal', 'resume', 'mail', 'about', 'viyat', 'settings'] as AppId[]).map((id) => (
              <li key={id}>
                <button type="button" onClick={() => wm.open(id)} className="flex w-full flex-col items-center gap-1.5">
                  <span className="vos-appicon size-[56px]">
                    <Icon name={APPS[id].icon} size={26} />
                  </span>
                  <span className="text-[11.5px] font-medium text-[var(--vos-ink)]">{id === 'resume' ? 'Résumé' : APPS[id].title.split(' ')[0]}</span>
                </button>
              </li>
            ))}
          </ul>
        </nav>
      )}

      {/* windows */}
      {wins &&
        (Object.keys(APPS) as AppId[])
          .filter((id) => !mobile || focus === id)
          .map((id) => (
            <Win
              key={id}
              title={APPS[id].title}
              icon={APPS[id].icon}
              win={wins[id]}
              focused={focus === id}
              mobile={mobile}
              onFocus={() => focus !== id && wm.raise(id)}
              onChange={(p) => wm.set(id, p)}
              onClose={() => wm.close(id)}
              onMin={() => wm.minimise(id)}
              minW={id === 'resume' ? 380 : 320}
              bodyClass={id === 'terminal' ? 'vos-term-bg' : ''}
            >
              {body(id)}
            </Win>
          ))}

      {/* dock */}
      {!mobile && (
        <nav aria-label="Dock" className="vos-dock absolute bottom-4 left-1/2 z-[40] flex h-[66px] -translate-x-1/2 items-center gap-1.5 px-2.5">
          {DOCK.map((id, i) =>
            id === '|' ? (
              <span key={i} aria-hidden className="mx-1 h-8 w-px bg-[var(--vos-line)]" />
            ) : (
              <button
                key={id}
                type="button"
                onClick={() => wm.toggle(id)}
                aria-label={`${APPS[id].title}${wins?.[id].open ? ' (open)' : ''}`}
                className="vos-dockbtn group relative"
                data-on={Boolean(wins?.[id].open)}
                data-front={focus === id}
              >
                <Icon name={APPS[id].icon} size={24} />
                <span className="vos-tip" aria-hidden>
                  {APPS[id].title}
                </span>
                <span className="vos-run" aria-hidden />
              </button>
            ),
          )}
        </nav>
      )}
    </div>
  );
}
