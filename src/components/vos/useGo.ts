'use client';

import { useTransitionRouter } from 'next-view-transitions';
import { useCallback } from 'react';

// Go to another page of the site: start the page-change animation first, then navigate.
export function useGo() {
  const router = useTransitionRouter();
  return useCallback(
    (href: string) => {
      window.dispatchEvent(new CustomEvent('kl1:go', { detail: href }));
      setTimeout(() => router.push(href), 200);
    },
    [router],
  );
}
