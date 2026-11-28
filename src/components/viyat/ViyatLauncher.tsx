'use client';

import { useLenis } from 'lenis/react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { usePathname } from 'next/navigation';
import React, { useCallback, useEffect, useRef, useState } from 'react';

const SRC = '/viyat/play/index.html';
const DISMISS_KEY = 'viyat-launcher-dismissed';

// The chat toggle is a 56px circle sitting 20px from the bottom right. When it is on the page the
// launcher stacks above it with a small gap instead of overlapping it.
const BOTTOM_ALONE = 20;
const BOTTOM_WITH_CHAT = 20 + 56 + 12;

function Thumb({ className = '' }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={`block shrink-0 overflow-hidden rounded-full bg-[#07090a] ring-1 ring-black/10 dark:ring-white/10 ${className}`}
    >
      {/* a plain img: this is a 40px crop of a still and does not need the image pipeline */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/viyat/ekatva.jpg"
        alt=""
        draggable={false}
        className="h-full w-full origin-[50%_44%] scale-[1.15] object-cover object-[82%_50%]"
      />
    </span>
  );
}

function readDismissed() {
  try {
    return sessionStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * A small bottom-right launcher for the Viyat teaser. It stays out of the way until the visitor has
 * scrolled past the first screen, and opens the teaser in a popup. The WebGL iframe exists only while
 * the popup is open.
 */
export default function ViyatLauncher({ chatEnabled = false }: { chatEnabled?: boolean }) {
  const pathname = usePathname();
  const reduce = useReducedMotion();
  const lenis = useLenis();
  const [scrolled, setScrolled] = useState(false);
  const [dismissed, setDismissed] = useState(true); // until we have read sessionStorage on the client
  const [open, setOpen] = useState(false);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // sessionStorage only exists on the client
    setDismissed(readDismissed());
  }, []);

  // Show once the reader is a little past the first screen. Short pages use a lower bar so the
  // launcher can still turn up on them.
  useEffect(() => {
    const check = () => {
      const vh = window.innerHeight;
      const maxScroll = document.documentElement.scrollHeight - vh;
      const bar = Math.min(vh * 0.9, Math.max(160, maxScroll * 0.5));
      setScrolled(maxScroll > 0 && window.scrollY > bar);
    };
    check();
    window.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', check);
    return () => {
      window.removeEventListener('scroll', check);
      window.removeEventListener('resize', check);
    };
  }, [pathname]);

  const close = useCallback(() => {
    // tell the teaser to stop rendering before the frame goes away
    try {
      frameRef.current?.contentWindow?.postMessage({ viyat: 'pause' }, window.location.origin);
    } catch {
      /* the frame may already be gone */
    }
    setOpen(false);
  }, []);

  // While open: lock page scroll, close on Escape, keep Tab inside the panel, and hand focus back.
  useEffect(() => {
    if (!open) return;
    const launcher = launcherRef.current;
    const html = document.documentElement;
    const prevOverflow = html.style.overflow;
    html.style.overflow = 'hidden';
    lenis?.stop();
    closeRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
        return;
      }
      if (e.key !== 'Tab' || !panelRef.current) return;
      const items = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), iframe, [tabindex]:not([tabindex="-1"])'),
      );
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || !panelRef.current.contains(active))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !panelRef.current.contains(active))) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      html.style.overflow = prevOverflow;
      lenis?.start();
      launcher?.focus({ preventScroll: true });
    };
  }, [open, close, lenis]);

  const dismiss = () => {
    try {
      sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      /* private mode: dismiss for this page view only */
    }
    setDismissed(true);
  };

  // the /viyat page already has the teaser front and centre
  if (pathname?.startsWith('/viyat')) return null;

  const showLauncher = !dismissed && (scrolled || open);
  const bottom = chatEnabled ? BOTTOM_WITH_CHAT : BOTTOM_ALONE;
  const ease = [0.22, 1, 0.36, 1] as const;

  return (
    <>
      <AnimatePresence>
        {showLauncher && (
          <motion.div
            key="launcher"
            className="fixed right-5 z-40 flex items-center"
            style={{ bottom }}
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduce ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: reduce ? 0.15 : 0.35, ease }}
          >
            <div className="group bg-card text-card-foreground border-border shadow-soft relative flex items-center rounded-full border p-1 sm:pr-1.5">
              <button
                ref={launcherRef}
                type="button"
                onClick={() => setOpen(true)}
                aria-haspopup="dialog"
                aria-expanded={open}
                aria-label="Viyat: play the space game teaser"
                className="focus-visible:ring-ring flex items-center gap-2.5 rounded-full outline-none focus-visible:ring-2 sm:pr-2"
              >
                <Thumb className="h-11 w-11 sm:h-8 sm:w-8" />
                <span className="hidden items-baseline gap-1.5 text-sm whitespace-nowrap sm:flex">
                  <span className="font-serif text-[15px] font-semibold">Viyat</span>
                  <span className="text-muted-foreground">· play the teaser</span>
                </span>
              </button>
              <button
                type="button"
                onClick={dismiss}
                aria-label="Hide the Viyat launcher"
                className="text-muted-foreground hover:text-foreground hover:bg-muted focus-visible:ring-ring bg-card border-border absolute -top-1.5 -left-1.5 grid h-5 w-5 place-items-center rounded-full border text-[11px] leading-none outline-none focus-visible:ring-2 sm:static sm:h-6 sm:w-6 sm:border-0 sm:bg-transparent sm:text-xs"
              >
                ✕
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {open && (
          <>
            <motion.div
              key="scrim"
              aria-hidden
              className="fixed inset-0 z-[69] bg-[#101813]/25 dark:bg-black/45"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduce ? 0.1 : 0.25 }}
              onClick={close}
            />
            <motion.div
              key="panel"
              ref={panelRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="viyat-popup-title"
              className="bg-card text-card-foreground shadow-lift border-border fixed inset-0 z-[70] flex flex-col overflow-hidden sm:inset-auto sm:right-5 sm:bottom-5 sm:h-[min(600px,85vh)] sm:w-[min(960px,92vw)] sm:rounded-[1.5rem] sm:border"
              style={{ transformOrigin: 'bottom right' }}
              initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.35, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.5, y: 16 }}
              transition={{ duration: reduce ? 0.12 : 0.42, ease }}
            >
              <div className="flex items-center gap-3 px-4 py-3 sm:px-5">
                <Thumb className="hidden h-9 w-9 sm:block" />
                <div className="min-w-0 flex-1">
                  <h2 id="viyat-popup-title" className="display text-2xl leading-none">
                    Viyat
                  </h2>
                  <p className="text-muted-foreground mt-1 text-[13px] leading-snug sm:truncate sm:text-sm">
                    A teaser of a space game I&apos;m building. The full game comes later.
                  </p>
                </div>
                <a
                  href={SRC}
                  target="_blank"
                  rel="noreferrer"
                  className="text-mint-ink hidden shrink-0 rounded-full px-3 py-1.5 text-sm font-medium underline-offset-4 hover:underline sm:inline"
                >
                  open full screen ↗
                </a>
                <button
                  ref={closeRef}
                  type="button"
                  onClick={close}
                  aria-label="Close the teaser"
                  className="hover:bg-muted focus-visible:ring-ring border-border grid h-9 w-9 shrink-0 place-items-center rounded-full border text-sm outline-none focus-visible:ring-2"
                >
                  ✕
                </button>
              </div>
              <div className="relative flex-1 bg-[#07090a]">
                <iframe
                  ref={frameRef}
                  src={SRC}
                  title="Viyat teaser"
                  className="absolute inset-0 h-full w-full border-0"
                  allow="fullscreen; autoplay"
                  allowFullScreen
                />
              </div>
              <a
                href={SRC}
                target="_blank"
                rel="noreferrer"
                className="text-mint-ink px-4 py-3 text-center text-sm font-medium sm:hidden"
              >
                open full screen ↗
              </a>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
