'use client';

import type React from 'react';
import { useEffect, useRef, useState } from 'react';

/*
 * Small shared pieces for the Viyat OS apps: keep keyboard focus on the app's own root (never window), read
 * and write localStorage safely, follow reduced motion, and notice when the theme class on <html> changes.
 */

const FIELD = 'input,textarea,select,[contenteditable="true"]';

/** Focus the app root on mount and on any press that isn't in a text field; buttons don't steal the focus. */
export function useRootFocus<T extends HTMLElement>(autoFocus = true) {
  const ref = useRef<T>(null);
  useEffect(() => {
    if (autoFocus) ref.current?.focus({ preventScroll: true });
  }, [autoFocus]);
  const onPointerDown = (e: React.PointerEvent) => {
    const t = e.target as HTMLElement;
    if (t.closest(FIELD)) return;
    ref.current?.focus({ preventScroll: true });
  };
  const onMouseDown = (e: React.MouseEvent) => {
    const t = e.target as HTMLElement;
    if (t.closest(FIELD) || t.closest('a')) return;
    // a pressed button would take the focus (and Enter with it) away from the root
    if (t.closest('button')) e.preventDefault();
  };
  return { ref, onPointerDown, onMouseDown };
}

/** True when the key event came from a text field inside the app. */
export const fromField = (e: React.KeyboardEvent) => !!(e.target as HTMLElement).closest?.(FIELD);

export function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw == null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}

export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const m = window.matchMedia('(prefers-reduced-motion: reduce)');
    const f = () => setReduced(m.matches);
    f();
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);
  return reduced;
}

/** Bumps whenever the class, style or data-theme of <html> changes (Day/Dusk). */
export function useThemeVersion() {
  const [v, setV] = useState(0);
  useEffect(() => {
    const mo = new MutationObserver(() => setV((n) => n + 1));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style', 'data-theme'] });
    return () => mo.disconnect();
  }, []);
  return v;
}

/** Reads --vos-* colour tokens as resolved on an element. */
export function readTokens<K extends string>(el: Element, names: readonly K[]): Record<K, string> {
  const cs = getComputedStyle(el);
  const out = {} as Record<K, string>;
  for (const n of names) out[n] = cs.getPropertyValue(`--vos-${n}`).trim() || '#888';
  return out;
}
