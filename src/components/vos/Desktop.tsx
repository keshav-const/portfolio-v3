'use client';

import { heroConfig } from '@/config/Hero';
import { resumeConfig } from '@/config/Resume';
import { useTheme } from 'next-themes';
import React, { useEffect, useRef, useState } from 'react';

import { Boot } from './Boot';
import { ChartBackdrop, type Slot, chartLayout } from './Chart';
import { Toasts } from './Toasts';
import { launchFrom, type Layout, OTHER, snapRect, Win } from './Win';
import { Files, type NotePreview } from './apps/Files';
import { Calculator, Clock as ClockApp, Evals, Lander, Mines, Noughts, Notepad, Pairs, Slide, Snake } from './apps';
import { About, Mail, Resume, Settings, Viyat } from './apps/Small';
import { ControlCentre, Launcher } from './Panels';
import { Terminal } from './apps/Terminal';
import { Icon, type IconName } from './icons';
import { preloadDay, setSkyMode, turnSky } from './sky';
import { useGo } from './useGo';
import { Wind } from './Wind';
import { keySound, onSound, play, setSound, soundState } from './sound';
import { toast } from './toast';
import { APPS, type AppId, DESKS, useWindows } from './wm';

/*
 * Viyat OS: the home page. The wallpaper is a photo taken in Viyat (the astronaut in the field below the fort
 * on Ekatva, at dusk). The name sits on the sky; the work opens in windows; the dock and the menu bar start
 * the apps. On a phone the apps are a grid of icons and each opens as a full-screen sheet.
 */
const DOCK: (AppId | '|')[] = [
  'files',
  'terminal',
  'resume',
  'mail',
  'about',
  '|',
  'viyat',
  'settings',
];

// the smallest each window can be pulled to, where it is not the usual 320 x 220
const MIN: Partial<Record<AppId, [number, number]>> = {
  resume: [380, 220],
  calculator: [300, 420],
  clock: [340, 420],
  snake: [340, 420],
  mines: [340, 400],
  noughts: [300, 380],
  notepad: [320, 260],
  evals: [420, 360],
  pairs: [340, 400],
  slide: [340, 400],
  lander: [360, 420],
};

// the space beside a window that went to one side: the other windows, one press to put one there
function SnapAssist({ rect, ids, onPick, onClose }: { rect: { x: number; y: number; w: number; h: number }; ids: AppId[]; onPick: (id: AppId) => void; onClose: () => void }) {
  useEffect(() => {
    const f = (e: PointerEvent) => !(e.target as HTMLElement).closest('.vos-assist') && onClose();
    const t = setTimeout(() => window.addEventListener('pointerdown', f), 0);
    return () => {
      clearTimeout(t);
      window.removeEventListener('pointerdown', f);
    };
  }, [onClose]);
  return (
    <div className="vos-assist absolute z-[30] flex flex-col p-4" style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }}>
      <p className="mb-3 font-mono text-[11px] tracking-[0.14em] text-[var(--vos-dim)]">PUT A WINDOW BESIDE IT · ESC TO LEAVE</p>
      <ul className="grid min-h-0 flex-1 auto-rows-min grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2.5 overflow-y-auto">
        {ids.map((id) => (
          <li key={id}>
            <button type="button" onClick={() => onPick(id)} className="vos-assist-card flex w-full flex-col items-center gap-2 rounded-xl px-3 py-4 text-center">
              <span className="vos-appicon size-[46px]">
                <Icon name={APPS[id].icon} size={22} />
              </span>
              <span className="text-[13px] font-semibold">{APPS[id].title}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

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
      setT(
        new Date()
          .toLocaleString('en-GB', {
            weekday: 'short',
            day: 'numeric',
            month: 'short',
            hour: '2-digit',
            minute: '2-digit',
          })
          .replace(',', ''),
      );
    f();
    const i = setInterval(f, 15000);
    return () => clearInterval(i);
  }, []);
  return <span suppressHydrationWarning>{t}</span>;
}

export default function Desktop({ notes }: { notes: NotePreview[] }) {
  const wm = useWindows();
  // ?ask=… (the question links on the GitHub profile): open the Terminal, which sends the question itself
  const askOpened = useRef(false);
  useEffect(() => {
    if (askOpened.current || !wm.wins) return;
    askOpened.current = true;
    if (new URLSearchParams(location.search).get('ask')) wm.open('terminal');
  }, [wm.wins, wm]);
  const mobile = useMobile();
  const { resolvedTheme, setTheme } = useTheme();
  const [snd, setSnd] = useState(true);
  const [picked, setPicked] = useState<string | null>(null);
  const [menu, setMenu] = useState(false);
  const [ctx, setCtx] = useState<{ x: number; y: number } | null>(null);
  const [cc, setCc] = useState(false); // the control centre, from the clock
  const [launch, setLaunch] = useState(false); // every app, from the dock
  const go = useGo();
  // moving between desks: the windows slide in from the side you are going towards, and a strip names the desk
  const [slide, setSlide] = useState<{ dir: 'l' | 'r'; key: number } | null>(null);
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!slide || !layer.current || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    layer.current.animate(
      [
        { transform: `translateX(${slide.dir === 'r' ? 7 : -7}vw)`, opacity: 0.2 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 300, easing: 'cubic-bezier(0.2, 0.85, 0.25, 1)' },
    );
  }, [slide]);
  const [hud, setHud] = useState<number | null>(null);
  const hudT = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [dayIn, setDayIn] = useState(false); // the day photo has loaded and can fade in
  // the theme is only known in the browser: until then render as dusk, which the server also rendered
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const day = mounted && resolvedTheme === 'light';
  // once the day photo has been shown it stays in the page, so turning back to dusk fades it out instead of cutting
  const [dayKept, setDayKept] = useState(false);
  useEffect(() => {
    if (day) setDayKept(true);
  }, [day]);
  // fetch the day photo when the desk is idle, so the first turn to day is ready
  useEffect(() => {
    const ric = (window as Window & { requestIdleCallback?: (f: () => void) => number }).requestIdleCallback;
    const t = ric ? ric(() => preloadDay()) : window.setTimeout(() => preloadDay(), 4000);
    return () => {
      if (!ric) clearTimeout(t);
    };
  }, []);
  const turn = (from?: Element | { x: number; y: number } | null) => {
    setSkyMode('manual');
    turnSky(setTheme, day ? 'dark' : 'light', { from });
    toast({
      title: day ? 'Dusk on Ekatva' : 'Midday on Ekatva',
      body: `${day ? 'The sun is going down behind the fort.' : 'The sun is up over the fort field.'} Set by hand now; Settings can hand it back to your clock.`,
      icon: day ? 'moon' : 'sun',
    });
  };

  useEffect(() => {
    setSnd(soundState().on);
    return onSound(() => setSnd(soundState().on));
  }, []);

  // a first note after the boot screen, once a session, saying how the desk works
  useEffect(() => {
    if (mobile) return;
    let seen = false;
    try {
      seen = sessionStorage.getItem('vos-hello') === '1';
      sessionStorage.setItem('vos-hello', '1');
    } catch {}
    if (seen) return;
    const t = setTimeout(
      () =>
        toast({
          title: 'Welcome to Viyat OS',
          body: 'Drag windows by the title, pull any edge to resize, push one against a side to snap it. Right-click the desk for more.',
          action: {
            label: 'Open the Terminal  ⌘K',
            run: () => wm.open('terminal'),
          },
        }),
      1900,
    );
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mobile]);

  // the wallpaper drifts against the pointer (fine pointers only, not with reduced motion)
  useEffect(() => {
    if (
      !window.matchMedia('(pointer: fine)').matches ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;
    let raf = 0;
    const f = (e: PointerEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = document.documentElement;
        r.style.setProperty(
          '--px',
          `${(e.clientX / window.innerWidth - 0.5) * -14}px`,
        );
        r.style.setProperty(
          '--py',
          `${(e.clientY / window.innerHeight - 0.5) * -9}px`,
        );
      });
    };
    window.addEventListener('pointermove', f);
    return () => {
      window.removeEventListener('pointermove', f);
      cancelAnimationFrame(raf);
    };
  }, []);

  // the star chart (window switcher): Ctrl+` or ⌥/Alt+Tab, held to step through, let go to pick
  const [chart, setChart] = useState<{
    ids: AppId[];
    slots: Record<string, Slot>;
    sel: number;
    held: boolean;
  } | null>(null);
  const [glide, setGlide] = useState(false);
  const chartRef = useRef(chart);
  chartRef.current = chart;
  const openChart = (held = false) => {
    if (!wm.wins || mobile) return;
    const ws = wm.wins;
    const ids = (Object.keys(APPS) as AppId[])
      .filter((id) => ws[id].open && !ws[id].min && (ws[id].desk ?? 0) === wm.desk)
      .sort((a, b) => ws[b].z - ws[a].z);
    play('open');
    setCtx(null);
    setMenu(false);
    setGlide(true);
    // start on the window behind the front one, so one press and release swaps the two
    setChart({
      ids,
      slots: chartLayout(ids, ws),
      sel: ids.length > 1 ? 1 : 0,
      held,
    });
  };
  const closeChart = (pick?: AppId) => {
    if (pick) wm.open(pick);
    else play('close');
    setChart(null);
    setTimeout(() => setGlide(false), 380);
  };
  const step = (d: number) =>
    setChart((c) =>
      c && c.ids.length
        ? { ...c, sel: (c.sel + d + c.ids.length) % c.ids.length }
        : c,
    );
  useEffect(() => {
    const go = () => (chartRef.current ? closeChart() : openChart());
    window.addEventListener('vos:chart', go);
    return () => window.removeEventListener('vos:chart', go);
  });

  // ⌘K / Ctrl+K opens the Terminal from anywhere on the desk
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const c = chartRef.current;
      const chartKey =
        (e.ctrlKey && e.key === '`') || (e.altKey && e.key === 'Tab');
      if (chartKey) {
        e.preventDefault();
        if (!c) openChart(true);
        else step(e.shiftKey ? -1 : 1);
        return;
      }
      if (c) {
        if (['ArrowRight', 'ArrowDown', 'Tab'].includes(e.key)) {
          e.preventDefault();
          step(e.shiftKey && e.key === 'Tab' ? -1 : 1);
        } else if (['ArrowLeft', 'ArrowUp'].includes(e.key)) {
          e.preventDefault();
          step(-1);
        } else if (e.key === 'Enter') {
          e.preventDefault();
          closeChart(c.ids[c.sel]);
        } else if (e.key === 'Escape') closeChart();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        wm.open('terminal');
      }
      // desks: ⌥/Alt + 1, 2, 3, or Ctrl + ⌥/Alt + ← →
      if (e.altKey && !e.metaKey && /^Digit[1-9]$/.test(e.code)) {
        const n = Number(e.code.slice(5)) - 1;
        if (n < DESKS) {
          e.preventDefault();
          toDesk(n);
        }
        return;
      }
      if (e.altKey && e.ctrlKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        e.preventDefault();
        toDesk(wm.desk + (e.key === 'ArrowRight' ? 1 : -1));
        return;
      }
      // "/" on the desk (not while typing) opens Apps
      const typing = (e.target as HTMLElement).closest?.('input, textarea, [contenteditable=true], .vos-win');
      if (e.key === '/' && !typing && !mobile) {
        e.preventDefault();
        setLaunch(true);
      }
      if (e.key === 'Escape') {
        setMenu(false);
        setCtx(null);
        setCc(false);
        setWinMenu(false);
        setAssist(null);
      }
    };
    // typing in any text field on the desk sounds like a keyboard: letters, Space, Backspace and Enter each
    // have their own key (held keys repeat only for Backspace, like a real one being held down)
    const typeSound = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || (e.repeat && e.key !== 'Backspace')) return;
      const el = e.target as HTMLElement;
      const field = el.closest?.('textarea, [contenteditable=true], input:not([type]), input[type=text], input[type=search], input[type=email]');
      if (field) keySound(e.key);
    };
    window.addEventListener('keydown', typeSound, true);
    // letting go of the held key picks the window that is lit
    const up = (e: KeyboardEvent) => {
      const c = chartRef.current;
      if (c?.held && (e.key === 'Control' || e.key === 'Alt'))
        closeChart(c.ids[c.sel]);
    };
    window.addEventListener('keydown', k);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', k);
      window.removeEventListener('keydown', typeSound, true);
      window.removeEventListener('keyup', up);
    };
  });

  const { wins, focus } = wm;
  const toDesk = (n: number) => {
    const d = ((n % DESKS) + DESKS) % DESKS;
    if (d === wm.desk) return;
    wm.setDesk(d);
    setHud(d);
    if (hudT.current) clearTimeout(hudT.current);
    hudT.current = setTimeout(() => setHud(null), 900);
  };
  // the window manager switches desk itself when a window on another desk is opened: slide for that too
  const lastDesk = useRef(wm.desk);
  useEffect(() => {
    if (lastDesk.current !== wm.desk) setSlide({ dir: wm.desk > lastDesk.current ? 'r' : 'l', key: Date.now() });
    lastDesk.current = wm.desk;
  }, [wm.desk]);
  useEffect(() => {
    const f = (e: Event) => {
      const { id, desk } = (e as CustomEvent<{ id: AppId; desk: number }>).detail;
      if (desk === wm.desk) return;
      wm.moveToDesk(id, desk);
      toast({ title: `${APPS[id].title} moved to Desk ${desk + 1}`, body: 'Press the desk in the menu bar, or ⌥ and its number, to go there.', icon: 'desks' });
    };
    window.addEventListener('vos:todesk', f);
    return () => window.removeEventListener('vos:todesk', f);
  });
  // the Terminal assistant's arrange tool: "op", "op:app" or "side_by_side:left:right"
  useEffect(() => {
    const f = (e: Event) => {
      const [op, a, b] = String((e as CustomEvent<string>).detail).split(':');
      const id = a as AppId;
      const known = (x: string) => x in APPS;
      // a window has to be on screen before it can be placed: open it, then place it on the next frame
      const show = (x: AppId, then: () => void) => {
        if (!wins?.[x].open || wins[x].min) wm.open(x);
        else wm.raise(x);
        setTimeout(then, 60);
      };
      if (op === 'close_all') wm.closeAll();
      else if (op === 'reset') wm.reset();
      else if (op === 'desk') toDesk(Number(a) - 1);
      else if (!known(id)) return;
      else if (op === 'close') wm.close(id);
      else if (op === 'minimise') window.dispatchEvent(new CustomEvent('vos:tuck', { detail: id }));
      else if (op === 'fill' || op === 'left' || op === 'right') show(id, () => window.dispatchEvent(new CustomEvent('vos:place', { detail: { id, layout: op } })));
      else if (op === 'side_by_side' && known(b) && !mobile) {
        show(id, () => window.dispatchEvent(new CustomEvent('vos:place', { detail: { id, layout: 'left' } })));
        show(b as AppId, () => window.dispatchEvent(new CustomEvent('vos:place', { detail: { id: b, layout: 'right' } })));
      }
    };
    window.addEventListener('vos:wm', f);
    return () => window.removeEventListener('vos:wm', f);
  });
  const onDesk = (id: AppId) => (wins?.[id].desk ?? 0) === wm.desk;
  const shownHere = () =>
    wins ? (Object.keys(APPS) as AppId[]).filter((id) => wins[id].open && !wins[id].min && (wins[id].desk ?? 0) === wm.desk).sort((a, b) => wins[b].z - wins[a].z) : [];

  // split view. When a window goes to one side, the space left offers the other windows on this desk; the pick
  // takes that space. Two windows side by side share their edge: pulling it resizes both.
  const [assist, setAssist] = useState<{ id: AppId; rest: Layout } | null>(null);
  useEffect(() => {
    const f = (e: Event) => {
      const { id, layout } = (e as CustomEvent<{ id: AppId; layout: Layout }>).detail;
      const rest = OTHER[layout];
      if (!rest || mobile) return;
      const others = shownHere().filter((o) => o !== id);
      // already filled by a window that sits there exactly: nothing to offer
      const r0 = snapRect(rest);
      const taken = others.some((o) => wins && Math.abs(wins[o].x - r0.x) < 3 && Math.abs(wins[o].w - r0.w) < 3);
      setAssist(others.length && !taken ? { id, rest } : null);
    };
    window.addEventListener('vos:snapped', f);
    return () => window.removeEventListener('vos:snapped', f);
  });
  const placeWin = (id: AppId, l: Layout) => {
    wm.raise(id);
    window.dispatchEvent(new CustomEvent('vos:place', { detail: { id, layout: l } }));
  };
  const linkedChange = (id: AppId, p: Partial<NonNullable<typeof wins>[AppId]>) => {
    const o = wins?.[id];
    // only a sideways pull of an edge (same top and height) carries over to the neighbour; a snap or a
    // maximise (they keep the old rect in prev) moves this window alone
    if (!wins || !o || p.w === undefined || p.prev || (p.y ?? o.y) !== o.y || (p.h ?? o.h) !== o.h) return wm.set(id, p);
    const nx = p.x ?? o.x,
      nw = p.w;
    const right = o.x + o.w,
      nright = nx + nw;
    const same = (q: AppId) => q !== id && onDesk(q) && wins[q].open && !wins[q].min && Math.abs(wins[q].y - o.y) < 3 && Math.abs(wins[q].h - o.h) < 3;
    wm.set(id, p);
    for (const q of Object.keys(APPS) as AppId[]) {
      if (!same(q)) continue;
      const w = wins[q];
      // the window to the right shares the right edge
      if (nright !== right && Math.abs(w.x - (right + 8)) < 3) {
        const x = Math.min(nright + 8, w.x + w.w - 320);
        wm.set(q, { x, w: w.x + w.w - x });
      }
      // the window to the left shares the left edge
      if (nx !== o.x && Math.abs(w.x + w.w + 8 - o.x) < 3) wm.set(q, { w: Math.max(320, nx - 8 - w.x) });
    }
  };
  // tile every window on this desk into a grid; split the front two side by side
  const tile = () => {
    if (!wins) return;
    const ids = shownHere();
    if (!ids.length) return;
    const vw = innerWidth,
      top = 42,
      h0 = innerHeight - top - 100;
    const cols = Math.ceil(Math.sqrt((ids.length * (vw / h0)) / 1.4));
    const rows = Math.ceil(ids.length / cols);
    const chh = (h0 - (rows - 1) * 8) / rows;
    ids.forEach((id, i) => {
      const c = i % cols,
        rr = Math.floor(i / cols);
      const inRow = rr === rows - 1 ? ids.length - rr * cols : cols;
      const w = (vw - 8 - inRow * 8) / inRow;
      const o = wins[id];
      wm.set(id, { x: Math.round(8 + c * (w + 8)), y: Math.round(top + rr * (chh + 8)), w: Math.round(w), h: Math.round(chh), prev: o.prev ?? { x: o.x, y: o.y, w: o.w, h: o.h } });
    });
    play('open');
  };
  const split = () => {
    const [a, b] = shownHere();
    if (!a) return;
    placeWin(a, 'left');
    if (b) setTimeout(() => placeWin(b, 'right'), 30);
  };
  const [winMenu, setWinMenu] = useState(false);
  const body = (id: AppId) => {
    switch (id) {
      case 'files':
        return <Files notes={notes} />;
      case 'terminal':
        return (
          <Terminal openApp={wm.open} closeSelf={() => wm.close('terminal')} />
        );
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
      case 'calculator':
        return <Calculator />;
      case 'clock':
        return <ClockApp />;
      case 'notepad':
        return <Notepad />;
      case 'snake':
        return <Snake />;
      case 'mines':
        return <Mines />;
      case 'noughts':
        return <Noughts />;
      case 'pairs':
        return <Pairs />;
      case 'slide':
        return <Slide />;
      case 'lander':
        return <Lander />;
      case 'evals':
        return <Evals openApp={wm.open} />;
    }
  };

  const icons: {
    key: string;
    label: string;
    icon: IconName;
    open: () => void;
    file?: boolean;
  }[] = [
    {
      key: 'resume',
      label: 'Resume.pdf',
      icon: 'resume',
      open: () => wm.open('resume'),
      file: true,
    },
    {
      key: 'files',
      label: 'Projects',
      icon: 'files',
      open: () => wm.open('files'),
    },
    {
      key: 'viyat',
      label: 'Viyat',
      icon: 'viyat',
      open: () => wm.open('viyat'),
    },
  ];

  return (
    <div
      className="vos fixed inset-0 overflow-hidden select-none"
      onPointerDownCapture={(e) => {
        const t = e.target as HTMLElement;
        if (t.closest('button, a, [role=option], input[type=checkbox]'))
          play('click');
      }}
      onPointerDown={(e) => {
        if (
          e.target === e.currentTarget ||
          (e.target as HTMLElement).classList.contains('vos-wall')
        )
          setPicked(null);
        if (!(e.target as HTMLElement).closest('.vos-ctx')) setCtx(null);
      }}
      onContextMenu={(e) => {
        // the desk's own menu on the wallpaper; inside windows the browser's menu stays (copying text, links)
        const t = e.target as HTMLElement;
        if (
          mobile ||
          t.closest('.vos-win, .vos-bar, .vos-dock, a, input, textarea')
        )
          return;
        e.preventDefault();
        play('click');
        setCtx({
          x: Math.min(e.clientX, window.innerWidth - 236),
          y: Math.max(40, Math.min(e.clientY, window.innerHeight - 340)),
        });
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
      {/* day: the same field and fort under a midday sky, loaded only once someone turns to day, then faded in */}
      {(day || dayKept) && (
        <picture>
          <source
            type="image/webp"
            srcSet="/os/wall-day-1280.webp 1280w, /os/wall-day-1920.webp 1920w, /os/wall-day-2560.webp 2560w, /os/wall-day-3840.webp 3840w"
            sizes="100vw"
          />
          <img
            src="/os/wall-day-1920.jpg"
            alt=""
            onLoad={() => setDayIn(true)}
            ref={(im) => {
              if (im?.complete && im.naturalWidth) setDayIn(true);
            }}
            className={`vos-wall absolute inset-0 h-full w-full object-cover object-[50%_40%] md:object-[50%_45%] ${day && dayIn ? 'opacity-100' : 'opacity-0'}`}
          />
        </picture>
      )}
      <Wind day={day} />

      {/* menu bar */}
      <header className="vos-bar absolute inset-x-0 top-0 z-[50] flex h-[34px] items-center gap-1 px-2 text-[13px]">
        <div className="relative">
          <button
            type="button"
            onClick={() => setMenu((m) => !m)}
            aria-expanded={menu}
            aria-haspopup="menu"
            className="vos-mbtn flex items-center gap-2 font-semibold"
          >
            <span className="text-[var(--vos-acc)]">
              <Icon name="logo" size={17} />
            </span>
            Viyat
          </button>
          {menu && (
            <div
              role="menu"
              className="vos-menu absolute top-[30px] left-0 w-56 py-1.5"
              onClick={() => setMenu(false)}
            >
              <button
                role="menuitem"
                type="button"
                onClick={() => wm.open('about')}
                className="vos-mi"
              >
                About Keshav
              </button>
              <button
                role="menuitem"
                type="button"
                onClick={() => wm.open('settings')}
                className="vos-mi"
              >
                Settings…
              </button>
              <button
                role="menuitem"
                type="button"
                onClick={() => setSound({ on: !snd })}
                className="vos-mi"
              >
                {snd ? 'Turn sound off' : 'Turn sound on'}
              </button>
              <hr className="my-1 border-[var(--vos-line)]" />
              <button
                role="menuitem"
                type="button"
                onClick={() => openChart()}
                className="vos-mi"
              >
                Star chart{' '}
                <kbd className="float-right font-mono text-[11px] opacity-60">
                  ctrl `
                </kbd>
              </button>
              {focus && wins && (
                <>
                  {Array.from({ length: DESKS }, (_, d) => d)
                    .filter((d) => d !== wm.desk)
                    .map((d) => (
                      <button key={d} role="menuitem" type="button" className="vos-mi" onClick={() => window.dispatchEvent(new CustomEvent('vos:todesk', { detail: { id: focus, desk: d } }))}>
                        Move {APPS[focus].title} to Desk {d + 1}
                      </button>
                    ))}
                </>
              )}
              <button
                role="menuitem"
                type="button"
                onClick={wm.reset}
                className="vos-mi"
              >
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
        <div className="relative hidden md:block">
          <button type="button" onClick={() => setWinMenu((v) => !v)} aria-expanded={winMenu} aria-haspopup="menu" className="vos-mbtn text-[var(--vos-dim2)]">
            Window
          </button>
          {winMenu && (
            <div role="menu" className="vos-menu absolute top-[30px] left-0 z-[71] w-64 py-1.5" onClick={() => setWinMenu(false)}>
              <button role="menuitem" type="button" className="vos-mi" onClick={split}>
                Split the front two side by side
              </button>
              <button role="menuitem" type="button" className="vos-mi" onClick={tile}>
                Tile every window on this desk
              </button>
              {focus && (
                <>
                  <button role="menuitem" type="button" className="vos-mi" onClick={() => placeWin(focus, 'left')}>
                    {APPS[focus].title}: left half
                  </button>
                  <button role="menuitem" type="button" className="vos-mi" onClick={() => placeWin(focus, 'right')}>
                    {APPS[focus].title}: right half
                  </button>
                  <button role="menuitem" type="button" className="vos-mi" onClick={() => placeWin(focus, 'fill')}>
                    {APPS[focus].title}: fill the desk
                  </button>
                </>
              )}
              <button role="menuitem" type="button" className="vos-mi" onClick={() => openChart()}>
                Star chart <kbd className="float-right font-mono text-[11px] opacity-60">ctrl `</kbd>
              </button>
              <hr className="my-1 border-[var(--vos-line)]" />
              <p className="px-4 pt-0.5 pb-1 font-mono text-[10px] tracking-[0.12em] text-[var(--vos-dim)]">OPEN WINDOWS</p>
              {wins && (Object.keys(APPS) as AppId[]).filter((id) => wins[id].open).length === 0 && <p className="px-4 pb-1.5 text-[12.5px] text-[var(--vos-dim)]">None yet.</p>}
              {wins &&
                (Object.keys(APPS) as AppId[])
                  .filter((id) => wins[id].open)
                  .map((id) => (
                    <button key={id} role="menuitem" type="button" className="vos-mi flex items-center gap-2" onClick={() => wm.open(id)}>
                      <Icon name={APPS[id].icon} size={14} />
                      <span className="flex-1 truncate">{APPS[id].title}</span>
                      <span className="font-mono text-[10.5px] opacity-60">{wins[id].min ? 'DOCK' : `DESK ${(wins[id].desk ?? 0) + 1}`}</span>
                    </button>
                  ))}
            </div>
          )}
        </div>
        <nav aria-label="Apps" className="hidden items-center md:flex">
          {(['files', 'terminal', 'resume', 'mail'] as AppId[]).map((id) => (
            <button
              key={id}
              type="button"
              onClick={(e) => {
                launchFrom(id, e.currentTarget);
                wm.open(id);
              }}
              className="vos-mbtn text-[var(--vos-dim2)]"
            >
              {id === 'resume' ? 'Resume' : APPS[id].title}
            </button>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-0.5 font-mono text-[12px] text-[var(--vos-dim2)]">
          {!mobile && (
            <div role="group" aria-label="Desks" className="vos-desks mr-1 flex items-center gap-1">
              {Array.from({ length: DESKS }, (_, d) => {
                const n = wins ? (Object.keys(APPS) as AppId[]).filter((id) => wins[id].open && !wins[id].min && (wins[id].desk ?? 0) === d).length : 0;
                return (
                  <button
                    key={d}
                    type="button"
                    data-desk={d}
                    aria-pressed={wm.desk === d}
                    aria-label={`Desk ${d + 1}${n ? `, ${n} window${n > 1 ? 's' : ''}` : ''}`}
                    title={`Desk ${d + 1} · ⌥${d + 1} · drop a window here to move it`}
                    onClick={() => toDesk(d)}
                    className="vos-desk"
                  >
                    {d + 1}
                    {n > 0 && <i aria-hidden />}
                  </button>
                );
              })}
            </div>
          )}
          <button
            type="button"
            onClick={() => setSound({ on: !snd })}
            className="vos-mbtn"
            aria-label={snd ? 'Turn sound off' : 'Turn sound on'}
            title={snd ? 'Sound on' : 'Sound off'}
          >
            <Icon name={snd ? 'sound' : 'mute'} size={16} />
          </button>
          <button
            type="button"
            onClick={(e) => turn(e.currentTarget)}
            className="vos-mbtn flex items-center gap-1.5"
            aria-label="Switch between dusk and day"
          >
            <Icon name={day ? 'sun' : 'moon'} size={15} />
            <span className="hidden sm:inline" suppressHydrationWarning>
              {day ? 'Day' : 'Dusk'}
            </span>
          </button>
          <button type="button" data-cc-toggle onClick={() => setCc((v) => !v)} aria-expanded={cc} aria-label="Clock and calendar" className="vos-mbtn px-2">
            <Clock />
          </button>
        </div>
      </header>

      {/* the name on the sky: kept short so it stays in the clear sky above the trees */}
      <section className="vos-hero absolute top-[calc(34px+5vh)] left-[clamp(20px,5vw,80px)] z-[2] max-w-[88vw]">
        <p className="font-mono text-[11px] tracking-[0.16em] text-[#3a1d12] sm:text-[11.5px]">
          <span suppressHydrationWarning>
            EKATVA · THE FORT FIELD · {day ? 'MIDDAY' : 'DUSK'}
          </span>
        </p>
        <h1 className="mt-2.5 text-[clamp(40px,5.2vw,84px)] leading-[0.98] font-bold tracking-[-0.025em] text-[#24130c] [font-family:var(--font-display)] sm:whitespace-nowrap">
          {heroConfig.name}
        </h1>
        <p className="mt-3 max-w-[36rem] text-[clamp(15px,1.25vw,19px)] leading-[1.45] font-medium text-[#2e170e]">
          Applied AI and AI backend engineer. {heroConfig.status}.
        </p>
      </section>

      {/* desktop icons */}
      {!mobile && (
        <ul
          aria-label="Desktop"
          className="absolute top-[calc(34px+40vh)] right-[clamp(16px,4vw,64px)] z-[3] flex flex-col gap-5"
        >
          {icons.map((ic) => (
            <li key={ic.key} className="relative">
              <button
                type="button"
                onClick={() => setPicked(ic.key)}
                onDoubleClick={(e) => {
                  launchFrom(
                    ic.key,
                    e.currentTarget.querySelector('.vos-doc, .vos-appicon'),
                  );
                  ic.open();
                }}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter') return;
                  launchFrom(ic.key, e.currentTarget);
                  ic.open();
                }}
                aria-label={`${ic.label}. Double-click to open`}
                aria-pressed={picked === ic.key}
                className="vos-dicon flex w-[112px] flex-col items-center gap-2"
              >
                {ic.file ? (
                  <span className="vos-doc" aria-hidden>
                    <i
                      style={{
                        width: '60%',
                        height: 4,
                        margin: '0 auto 3px',
                        background: '#2a1d14',
                      }}
                    />
                    <i style={{ height: 1.5, background: '#2a1d14' }} />
                    <i style={{ width: '92%' }} />
                    <i style={{ width: '80%' }} />
                    <i style={{ width: '88%' }} />
                    <i
                      style={{
                        height: 1.5,
                        background: '#2a1d14',
                        marginTop: 3,
                      }}
                    />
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
                  <b className="font-semibold">Resume.pdf</b> · 1 page
                  <br />
                  Double-click to open
                  <br />
                  <a
                    href={resumeConfig.url}
                    download="Keshav-Laddha-Resume.pdf"
                    className="font-semibold text-[var(--vos-acc)]"
                  >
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
        <nav
          aria-label="Apps"
          className="absolute inset-x-0 bottom-0 z-[3] px-4 pt-6 pb-[max(20px,env(safe-area-inset-bottom))]"
        >
          <ul className="vos-grid grid grid-cols-4 gap-x-2 gap-y-4 rounded-3xl p-4">
            {(Object.keys(APPS) as AppId[]).map((id) => (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => wm.open(id)}
                  className="flex w-full flex-col items-center gap-1.5"
                >
                  <span className="vos-appicon size-[56px]">
                    <Icon name={APPS[id].icon} size={26} />
                  </span>
                  <span className="text-[11.5px] font-medium text-[var(--vos-ink)]">
                    {id === 'resume' ? 'Resume' : APPS[id].title.split(' ')[0]}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </nav>
      )}

      {/* windows: their own layer, above the name and the desktop icons, under the dock, menus and notes */}
      <div
        ref={layer}
        className={`pointer-events-none absolute inset-0 ${mobile ? 'z-[60]' : 'z-[10]'}`}
      >
        {chart && (
          <ChartBackdrop
            ids={chart.ids}
            slots={chart.slots}
            sel={chart.sel}
            others={(['files', 'terminal', 'resume', 'mail', 'about', 'viyat', 'settings'] as AppId[])
              .filter((id) => !chart.ids.includes(id))
              .map((id) => ({
                id,
                min: Boolean(wins?.[id].open && wins[id].min),
              }))}
            onClose={() => closeChart()}
            onOpen={(id) => closeChart(id)}
          />
        )}
        {wins &&
          (Object.keys(APPS) as AppId[])
            .filter((id) => !mobile || focus === id)
            .map((id) => (
              <Win
                key={id}
                id={id}
                title={APPS[id].title}
                icon={APPS[id].icon}
                win={wins[id]}
                focused={focus === id}
                mobile={mobile}
                onFocus={() => focus !== id && wm.raise(id)}
                onChange={(p) => linkedChange(id, p)}
                onClose={() => wm.close(id)}
                onMin={() => wm.minimise(id)}
                minW={MIN[id]?.[0] ?? 320}
                minH={MIN[id]?.[1] ?? 220}
                bodyClass={id === 'terminal' ? 'vos-term-bg' : ''}
                chart={chart?.slots[id] ?? null}
                chartGlide={glide}
                chartSel={Boolean(chart && chart.ids[chart.sel] === id)}
                away={!mobile && !onDesk(id)}
                onChartPick={() => closeChart(id)}
                onChartHover={() =>
                  setChart((c) =>
                    c ? { ...c, sel: c.ids.indexOf(id), held: false } : c,
                  )
                }
              >
                {body(id)}
              </Win>
            ))}
      </div>

      {assist && wins && (
        <SnapAssist
          rect={snapRect(assist.rest)}
          ids={shownHere().filter((o) => o !== assist.id)}
          onPick={(o) => {
            placeWin(o, assist.rest);
            setAssist(null);
          }}
          onClose={() => setAssist(null)}
        />
      )}
      <Toasts />
      {cc && <ControlCentre onClose={() => setCc(false)} openApp={wm.open} onTurn={(el) => turn(el)} day={day} />}
      {launch && <Launcher onClose={() => setLaunch(false)} openApp={wm.open} openPage={go} />}
      {hud !== null && (
        <div aria-live="polite" className="vos-hud pointer-events-none absolute top-[42%] left-1/2 z-[74] flex -translate-x-1/2 items-center gap-2 px-3 py-2.5">
          {Array.from({ length: DESKS }, (_, d) => (
            <span key={d} className="vos-hud-desk" data-on={d === hud}>
              Desk {d + 1}
            </span>
          ))}
        </div>
      )}

      {/* right-click on the desk */}
      {ctx && (
        <div
          role="menu"
          className="vos-menu vos-ctx absolute z-[70] w-56 py-1.5"
          style={{ left: ctx.x, top: ctx.y }}
          onClick={() => setCtx(null)}
        >
          <button
            role="menuitem"
            type="button"
            className="vos-mi"
            onClick={() => wm.open('terminal')}
          >
            New Terminal{' '}
            <kbd className="float-right font-mono text-[11px] opacity-60">
              ⌘K
            </kbd>
          </button>
          <button
            role="menuitem"
            type="button"
            className="vos-mi"
            onClick={() => wm.open('files')}
          >
            Open Files
          </button>
          <button
            role="menuitem"
            type="button"
            className="vos-mi"
            onClick={() => wm.open('viyat')}
          >
            Play Viyat
          </button>
          <button role="menuitem" type="button" className="vos-mi" onClick={() => setLaunch(true)}>
            All apps{' '}
            <kbd className="float-right font-mono text-[11px] opacity-60">/</kbd>
          </button>
          <button role="menuitem" type="button" className="vos-mi" onClick={() => toDesk(wm.desk + 1)}>
            Next desk{' '}
            <kbd className="float-right font-mono text-[11px] opacity-60">⌥{((wm.desk + 1) % DESKS) + 1}</kbd>
          </button>
          <hr className="my-1 border-[var(--vos-line)]" />
          <button
            role="menuitem"
            type="button"
            className="vos-mi"
            onClick={(e) => turn({ x: e.clientX, y: e.clientY })}
          >
            {day ? 'Turn to dusk' : 'Turn to day'}
          </button>
          <button
            role="menuitem"
            type="button"
            onClick={() => openChart()}
            className="vos-mi"
          >
            Star chart{' '}
            <kbd className="float-right font-mono text-[11px] opacity-60">
              ctrl `
            </kbd>
          </button>
          <button
            role="menuitem"
            type="button"
            className="vos-mi"
            onClick={wm.reset}
          >
            Put windows back
          </button>
          <button
            role="menuitem"
            type="button"
            className="vos-mi"
            onClick={() => wm.closeAll()}
          >
            Close every window
          </button>
          <hr className="my-1 border-[var(--vos-line)]" />
          <a
            role="menuitem"
            href={resumeConfig.url}
            download="Keshav-Laddha-Resume.pdf"
            className="vos-mi"
            onClick={() =>
              toast({
                title: 'Resume.pdf',
                body: 'Downloading the one-page resume.',
                icon: 'download',
              })
            }
          >
            Download resume
          </a>
          <button
            role="menuitem"
            type="button"
            className="vos-mi"
            onClick={() => wm.open('settings')}
          >
            Settings…
          </button>
        </div>
      )}

      {/* dock */}
      {!mobile && (
        <nav
          aria-label="Dock"
          className="vos-dock absolute bottom-4 left-1/2 z-[40] flex h-[66px] -translate-x-1/2 items-center gap-1.5 px-2.5"
        >
          {DOCK.map((id, i) =>
            id === '|' ? (
              <span
                key={i}
                aria-hidden
                className="mx-1 h-8 w-px bg-[var(--vos-line)]"
              />
            ) : (
              <button
                key={id}
                type="button"
                onClick={() => {
                  const w = wins?.[id];
                  // the front window tucks into its button (animated by the window itself); anything else comes forward
                  if (w?.open && !w.min && focus === id && !mobile)
                    window.dispatchEvent(
                      new CustomEvent('vos:tuck', { detail: id }),
                    );
                  else wm.open(id);
                }}
                data-dock={id}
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
          <span aria-hidden className="mx-1 h-8 w-px bg-[var(--vos-line)]" />
          <button
            type="button"
            onClick={() => setLaunch((v) => !v)}
            aria-label="Apps: every app, and a search"
            aria-pressed={launch}
            className="vos-dockbtn group relative"
            data-front={launch}
          >
            <Icon name="apps" size={22} />
            <span className="vos-tip" aria-hidden>
              Apps · /
            </span>
          </button>
          <button
            type="button"
            onClick={() => (chart ? closeChart() : openChart())}
            aria-label="Star chart: every open window"
            aria-pressed={Boolean(chart)}
            className="vos-dockbtn group relative"
            data-front={Boolean(chart)}
          >
            <Icon name="windows" size={22} />
            <span className="vos-tip" aria-hidden>
              Star chart · ctrl `
            </span>
          </button>
        </nav>
      )}
    </div>
  );
}
