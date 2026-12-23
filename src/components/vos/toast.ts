'use client';

// Notifications: a small note slides in under the menu bar and leaves on its own. Anything can post one.
export interface Toast {
  id: number;
  title: string;
  body?: string;
  icon?: string;
  action?: { label: string; run: () => void };
}

let n = 0;
const subs = new Set<(t: Toast) => void>();

export function toast(t: Omit<Toast, 'id'>) {
  const full = { ...t, id: ++n };
  subs.forEach((f) => f(full));
}

export function onToast(f: (t: Toast) => void) {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
}
