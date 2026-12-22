'use client';

import { useEffect, useState } from 'react';

/*
 * A short power-on screen, once per browser session. Any key or click skips it; it does not show at all with
 * reduced motion.
 */
const LINES = ['KL-1 workstation · ROM 3.0', 'memory check ......... ok', 'console .............. ok', 'pipeline ............. 5 stages', 'mounting desk'];

export function Boot() {
  const [step, setStep] = useState(-1);
  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem('kl1-booted') === '1';
      sessionStorage.setItem('kl1-booted', '1');
    } catch {}
    if (seen || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setStep(0);
    const timers = LINES.map((_, i) => setTimeout(() => setStep(i + 1), 120 + i * 170));
    timers.push(setTimeout(() => setStep(99), 120 + LINES.length * 170 + 380));
    const skip = () => setStep(99);
    window.addEventListener('keydown', skip, { once: true });
    window.addEventListener('pointerdown', skip, { once: true });
    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener('keydown', skip);
      window.removeEventListener('pointerdown', skip);
    };
  }, []);
  if (step < 0) return null;
  return (
    <div
      aria-hidden
      className="fixed inset-0 z-[70] grid place-items-center bg-[#0b0a08] font-mono text-[13px] text-[#f0a43a] transition-opacity duration-300"
      style={{ opacity: step === 99 ? 0 : 1, pointerEvents: step === 99 ? 'none' : 'auto' }}
    >
      <div className="w-[min(30rem,86vw)] space-y-1">
        {LINES.slice(0, Math.min(step, LINES.length)).map((l) => (
          <p key={l}>{l}</p>
        ))}
        <p>
          <span className="cursor-blink">▍</span>
        </p>
      </div>
    </div>
  );
}
