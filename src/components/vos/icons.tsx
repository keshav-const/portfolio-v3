/*
 * Viyat OS line icons: one 24-unit grid, 1.6 stroke, round joins, drawn in currentColor so they take the
 * theme. The planet-and-ring mark is the OS's own logo.
 */
import React from 'react';

const P: Record<string, React.ReactNode> = {
  pairs: <path d="M4 6.5A1.5 1.5 0 0 1 5.5 5h6A1.5 1.5 0 0 1 13 6.5v11a1.5 1.5 0 0 1-1.5 1.5h-6A1.5 1.5 0 0 1 4 17.5zM13 7.5l4.8 1.3a1.5 1.5 0 0 1 1 1.8l-2.3 8.6M8.5 9.5v5M6 12h5" />,
  slide: <path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM15 16.5h4.5M17.5 14.5l2 2-2 2" />,
  lander: <path d="M9 4h6l2 7H7zM8 11l-3 6M16 11l3 6M3.5 17h3M17.5 17h3M10.5 11l-1 3h5l-1-3M3 21h18" />,
  // a test tube with a tick: the assistant's evals
  evals: (
    <>
      <path d="M9 3h6M10 3v6.5L5.2 18a2 2 0 0 0 1.8 3h10a2 2 0 0 0 1.8-3L14 9.5V3" />
      <path d="M9.5 15.5l1.8 1.8 3.4-3.6" />
    </>
  ),
  calculator: (
    <>
      <path d="M6 3h12v18H6z" />
      <path d="M9 6.5h6v3H9zM9 13h.01M12 13h.01M15 13h.01M9 16.5h.01M12 16.5h.01M15 16.5h.01" />
    </>
  ),
  notepad: (
    <>
      <path d="M6 4h12v17H6z" />
      <path d="M9 2.5v3M12 2.5v3M15 2.5v3M9 10h6M9 13.5h6M9 17h4" />
    </>
  ),
  snake: <path d="M4 17h5V11h6v6h5M20 17v-4M4 17v-3" />,
  mines: (
    <>
      <circle cx="12" cy="13" r="5.5" />
      <path d="M12 4v3M12 19v2M4 13H2.5M21.5 13H20M6.4 7.4l1.3 1.3M16.3 8.7l1.3-1.3M10.3 11.3l.01.01" />
    </>
  ),
  noughts: (
    <>
      <path d="M9 3v18M15 3v18M3 9h18M3 15h18" />
    </>
  ),
  apps: (
    <>
      <path d="M5 5h3v3H5zM10.5 5h3v3h-3zM16 5h3v3h-3zM5 10.5h3v3H5zM10.5 10.5h3v3h-3zM16 10.5h3v3h-3zM5 16h3v3H5zM10.5 16h3v3h-3zM16 16h3v3h-3z" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="6" />
      <path d="M20 20l-4.5-4.5" />
    </>
  ),
  desks: <path d="M3 6h7v5H3zM14 6h7v5h-7zM3 14h7v5H3zM14 14h7v5h-7z" />,
  logo: (
    <>
      <circle cx="12" cy="12" r="5" />
      <ellipse cx="12" cy="12" rx="10" ry="3.6" transform="rotate(-18 12 12)" />
    </>
  ),
  files: <path d="M3 7h7l2 2h9v10H3z" />,
  terminal: <path d="M5 8l4 4-4 4M12 16h7" />,
  resume: (
    <>
      <path d="M6 3h8l4 4v14H6z" />
      <path d="M14 3v4h4M9 12h6M9 15.5h6" />
    </>
  ),
  mail: (
    <>
      <path d="M3 6h18v12H3z" />
      <path d="M3 7l9 6 9-6" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" />
    </>
  ),
  about: (
    <>
      <circle cx="12" cy="8.5" r="3.5" />
      <path d="M5 20c1-3.6 3.6-5.5 7-5.5s6 1.9 7 5.5" />
    </>
  ),
  viyat: (
    <>
      <circle cx="12" cy="12" r="5" />
      <ellipse cx="12" cy="12" rx="10" ry="3.6" transform="rotate(-18 12 12)" />
    </>
  ),
  notes: (
    <>
      <path d="M5 4h14v16H5z" />
      <path d="M8 8h8M8 11.5h8M8 15h5" />
    </>
  ),
  close: <path d="M6 6l12 12M18 6L6 18" />,
  min: <path d="M6 12h12" />,
  max: <path d="M6 6h12v12H6z" />,
  restore: <path d="M8 8h10v10H8zM6 15V6h9" />,
  sound: (
    <>
      <path d="M4 9h3.5l4.5-4v14l-4.5-4H4z" />
      <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />
    </>
  ),
  mute: (
    <>
      <path d="M4 9h3.5l4.5-4v14l-4.5-4H4z" />
      <path d="M16 9.5l5 5M21 9.5l-5 5" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  windows: (
    <>
      <rect x="3" y="4" width="8" height="7" rx="1.5" />
      <rect x="13" y="4" width="8" height="7" rx="1.5" />
      <rect x="3" y="13" width="8" height="7" rx="1.5" />
      <rect x="13" y="13" width="8" height="7" rx="1.5" />
    </>
  ),
  moon: <path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z" />,
  download: <path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14" />,
  external: <path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6" />,
  back: <path d="M15 5l-7 7 7 7" />,
  chevron: <path d="M9 6l6 6-6 6" />,
  work: (
    <>
      <path d="M3 8h18v11H3z" />
      <path d="M9 8V5h6v3M3 13h18" />
    </>
  ),
  github: <path d="M9 19c-4 1.3-4-2-6-2.5M15 21v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12.3 12.3 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21" />,
};

export type IconName = keyof typeof P;

export function Icon({ name, size = 20, className = '', strokeWidth = 1.6 }: { name: IconName; size?: number; className?: string; strokeWidth?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={className}
    >
      {P[name]}
    </svg>
  );
}
