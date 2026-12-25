'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { play } from './sound';

/*
 * The window manager. Each app has one window: open or closed, minimised to the dock or not, a place and a
 * size, and a stacking order. The layout is kept for the browser session, so going to a project page and
 * coming back finds the desk as it was left. First-time places are worked out from the screen size.
 */
export type AppId =
  | 'files'
  | 'terminal'
  | 'resume'
  | 'mail'
  | 'settings'
  | 'about'
  | 'viyat'
  | 'calculator'
  | 'clock'
  | 'notepad'
  | 'snake'
  | 'mines'
  | 'noughts'
  | 'evals'
  | 'pairs'
  | 'slide'
  | 'lander';

export interface Win {
  open: boolean;
  min: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  z: number;
  // filled or snapped: the place and size to go back to (kept, so a reload remembers the window is filled)
  prev?: { x: number; y: number; w: number; h: number } | null;
  desk?: number; // which of the desks it lives on (0, 1, 2)
}

export type Wins = Record<AppId, Win>;

export type Kind = 'work' | 'tool' | 'game';
export const APPS: Record<AppId, { title: string; icon: AppId | 'logo'; kind: Kind }> = {
  files: { title: 'Files', icon: 'files', kind: 'work' },
  terminal: { title: 'Terminal', icon: 'terminal', kind: 'work' },
  resume: { title: 'Resume.pdf', icon: 'resume', kind: 'work' },
  mail: { title: 'Mail', icon: 'mail', kind: 'work' },
  about: { title: 'About Keshav', icon: 'about', kind: 'work' },
  viyat: { title: 'Viyat', icon: 'viyat', kind: 'game' },
  settings: { title: 'Settings', icon: 'settings', kind: 'tool' },
  calculator: { title: 'Calculator', icon: 'calculator', kind: 'tool' },
  clock: { title: 'Clock', icon: 'clock', kind: 'tool' },
  notepad: { title: 'Notepad', icon: 'notepad', kind: 'tool' },
  snake: { title: 'Snake', icon: 'snake', kind: 'game' },
  mines: { title: 'Mines', icon: 'mines', kind: 'game' },
  noughts: { title: 'Noughts & Crosses', icon: 'noughts', kind: 'game' },
  evals: { title: 'Evals', icon: 'evals', kind: 'work' },
  pairs: { title: 'Pairs', icon: 'pairs', kind: 'game' },
  slide: { title: 'Slide', icon: 'slide', kind: 'game' },
  lander: { title: 'Lander', icon: 'lander', kind: 'game' },
};
export const DESKS = 3;

export const MENU_H = 34;
const KEY = 'vos-wins-v2'; // v2: the Viyat window grew to hold the game
const DESK_KEY = 'vos-desk';

function initial(vw: number, vh: number): Wins {
  const top = MENU_H + 16;
  const bottom = vh - 110; // above the dock
  const c = (w: number, h: number, x: number, y: number, open = false): Win => ({
    open,
    min: false,
    w: Math.min(w, vw - 32),
    h: Math.min(h, bottom - top),
    x: Math.max(16, Math.min(x, vw - Math.min(w, vw - 32) - 16)),
    y: Math.max(top, Math.min(y, bottom - Math.min(h, bottom - top))),
    z: 1,
  });
  return {
    files: c(560, 400, 72, bottom - 400, vw >= 900),
    terminal: c(600, 420, Math.round(vw / 2 - 300), top + 40),
    resume: c(640, 820, vw - 700, top),
    mail: c(520, 600, Math.round(vw / 2 - 260), top + 20),
    about: c(580, 600, Math.round(vw / 2 - 290), top + 10),
    // the game plays inside this window, so it starts large
    viyat: c(Math.round(vw * 0.62), Math.round(vh * 0.68), Math.round(vw * 0.19), top + 20),
    settings: c(460, 460, vw - 520, top + 40),
    calculator: c(320, 470, vw - 400, top + 60),
    clock: c(520, 520, Math.round(vw / 2 - 260), top + 30),
    notepad: c(560, 460, Math.round(vw / 2 - 200), top + 60),
    snake: c(520, 600, Math.round(vw / 2 - 260), top + 10),
    mines: c(520, 600, Math.round(vw / 2 - 220), top + 10),
    noughts: c(440, 540, Math.round(vw / 2 - 220), top + 30),
    evals: c(720, 600, Math.round(vw / 2 - 360), top + 10),
    pairs: c(560, 520, Math.round(vw / 2 - 280), top + 20),
    slide: c(460, 540, Math.round(vw / 2 - 230), top + 20),
    lander: c(640, 520, Math.round(vw / 2 - 320), top + 20),
  };
}

export function useWindows() {
  const [wins, setWins] = useState<Wins | null>(null);
  const [focus, setFocus] = useState<AppId | null>(null);
  const zTop = useRef(10);
  const [desk, setDeskState] = useState(0);
  const deskRef = useRef(0);
  deskRef.current = desk;

  useEffect(() => {
    const vw = window.innerWidth, vh = window.innerHeight;
    let w = initial(vw, vh);
    let f: AppId | null = w.files.open ? 'files' : null;
    try {
      const saved = JSON.parse(sessionStorage.getItem(KEY) || 'null');
      if (saved?.wins) {
        w = { ...w, ...saved.wins };
        f = saved.focus ?? null;
      }
    } catch {}
    zTop.current = Math.max(10, ...Object.values(w).map((x) => x.z));
    setWins(w);
    setFocus(f);
    try {
      setDeskState(Math.min(DESKS - 1, Math.max(0, Number(sessionStorage.getItem(DESK_KEY)) || 0)));
    } catch {}
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem(DESK_KEY, String(desk));
    } catch {}
  }, [desk]);

  useEffect(() => {
    if (!wins) return;
    try {
      sessionStorage.setItem(KEY, JSON.stringify({ wins, focus }));
    } catch {}
  }, [wins, focus]);

  // keep every window reachable when the browser window shrinks
  useEffect(() => {
    const fit = () =>
      setWins((ws) => {
        if (!ws) return ws;
        const vw = window.innerWidth, vh = window.innerHeight;
        const out = { ...ws };
        for (const id of Object.keys(out) as AppId[]) {
          const o = out[id];
          const w = Math.min(o.w, vw - 16), h = Math.min(o.h, vh - MENU_H - 16);
          out[id] = { ...o, w, h, x: Math.max(0, Math.min(o.x, vw - w)), y: Math.max(MENU_H, Math.min(o.y, vh - 60)) };
        }
        return out;
      });
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  const set = useCallback((id: AppId, p: Partial<Win>) => setWins((ws) => (ws ? { ...ws, [id]: { ...ws[id], ...p } } : ws)), []);

  const raise = useCallback(
    (id: AppId) => {
      zTop.current += 1;
      set(id, { z: zTop.current });
      setFocus(id);
    },
    [set],
  );

  // a window that is open on another desk takes you to that desk; a closed or minimised one comes to this desk
  const open = useCallback(
    (id: AppId) => {
      if (wins && (!wins[id].open || wins[id].min)) play('open');
      zTop.current += 1;
      const z = zTop.current;
      const w = wins?.[id];
      const there = w && w.open && !w.min ? (w.desk ?? 0) : deskRef.current;
      if (there !== deskRef.current) setDeskState(there);
      setWins((ws) => (ws ? { ...ws, [id]: { ...ws[id], open: true, min: false, z, desk: there } } : ws));
      setFocus(id);
    },
    [wins],
  );

  // the front window of the desk you land on gets the focus
  const setDesk = useCallback(
    (n: number) => {
      const d = ((n % DESKS) + DESKS) % DESKS;
      if (d === deskRef.current) return;
      play('click');
      setDeskState(d);
      if (!wins) return;
      const top = (Object.keys(wins) as AppId[])
        .filter((id) => wins[id].open && !wins[id].min && (wins[id].desk ?? 0) === d)
        .sort((a, b) => wins[b].z - wins[a].z)[0];
      setFocus(top ?? null);
    },
    [wins],
  );

  const moveToDesk = useCallback((id: AppId, n: number) => {
    setWins((ws) => (ws ? { ...ws, [id]: { ...ws[id], desk: n } } : ws));
    setFocus((f) => (f === id ? null : f));
  }, []);

  const close = useCallback(
    (id: AppId) => {
      play('close');
      set(id, { open: false, min: false });
      setFocus((f) => (f === id ? null : f));
    },
    [set],
  );

  const minimise = useCallback(
    (id: AppId) => {
      play('close');
      set(id, { min: true });
      setFocus((f) => (f === id ? null : f));
    },
    [set],
  );

  // a dock press: open it, bring it forward, or tuck it away if it is already the front window
  const toggle = useCallback(
    (id: AppId) => {
      if (!wins) return;
      const w = wins[id];
      if (w.open && !w.min && focus === id) minimise(id);
      else open(id);
    },
    [wins, focus, minimise, open],
  );

  const closeAll = useCallback(() => {
    play('close');
    setWins((ws) => {
      if (!ws) return ws;
      const out = { ...ws };
      for (const id of Object.keys(out) as AppId[]) out[id] = { ...out[id], open: false, min: false };
      return out;
    });
    setFocus(null);
  }, []);

  const reset = useCallback(() => {
    try {
      sessionStorage.removeItem(KEY);
    } catch {}
    const w = initial(window.innerWidth, window.innerHeight);
    setWins(w);
    setFocus(w.files.open ? 'files' : null);
    setDeskState(0);
  }, []);

  return { wins, focus, set, raise, open, close, minimise, toggle, reset, closeAll, desk, setDesk, moveToDesk };
}
