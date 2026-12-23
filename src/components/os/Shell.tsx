'use client';

import { Link } from 'next-view-transitions';
import { usePathname } from 'next/navigation';
import React from 'react';

import { Icon } from '../vos/icons';
import { ThemeKey } from './ThemeKey';

/*
 * Every page except the desk: a slim bar with the way back to the desk and the page's address, then one
 * calm reading column.
 */
export function TopBar() {
  const path = usePathname();
  const parts = path.split('/').filter(Boolean);
  return (
    <nav className="vos-bar sticky top-0 z-40 flex h-[34px] items-center gap-1 px-2 font-mono text-[12.5px]">
      <Link href="/" className="vos-mbtn flex items-center gap-2 font-sans text-[13px] font-semibold" aria-label="Back to the Viyat OS desktop">
        <span aria-hidden>←</span>
        <span className="text-[var(--vos-acc)]">
          <Icon name="logo" size={16} />
        </span>
        Viyat
      </Link>
      <span className="flex min-w-0 items-center truncate">
        {parts.map((p, i) => {
          const href = '/' + parts.slice(0, i + 1).join('/');
          return i === parts.length - 1 ? (
            <span key={href} className="px-1">
              /{decodeURIComponent(p)}
            </span>
          ) : (
            <Link key={href} href={href} className="text-muted-foreground hover:text-foreground px-1">
              /{p}
            </Link>
          );
        })}
      </span>
      <span className="flex-1" />
      <ThemeKey />
    </nav>
  );
}

export function PageHead({
  eyebrow,
  title,
  lede,
  children,
}: {
  eyebrow: React.ReactNode;
  title: React.ReactNode;
  lede?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <header className="mb-14">
      <p className="text-muted-foreground font-mono text-[11.5px] tracking-[0.2em] uppercase">{eyebrow}</p>
      <h1 className="mt-3 text-[clamp(2.8rem,7vw,4.4rem)] leading-[0.98] font-bold tracking-[-0.025em] [font-family:var(--font-display)]">{title}</h1>
      {lede && <p className="text-muted-foreground mt-5 text-[1.2rem] leading-[1.5]">{lede}</p>}
      {children}
    </header>
  );
}

export function Page({ children, wide = false }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="bg-background flex min-h-dvh flex-col">
      <TopBar />
      <main className={`mx-auto w-full flex-1 px-5 pt-16 pb-24 sm:pt-24 ${wide ? 'max-w-5xl' : 'max-w-[44rem]'}`}>{children}</main>
      <footer className="border-border text-muted-foreground border-t-[1.5px] font-mono text-[11.5px]">
        <div className="mx-auto flex max-w-5xl flex-wrap gap-x-6 gap-y-2 px-5 py-5">
          <span>Viyat OS · Keshav Laddha</span>
          <Link href="/" className="hover:text-foreground underline-offset-4 hover:underline">
            Back to the desktop
          </Link>
          <a href="https://github.com/keshav-const" target="_blank" rel="noreferrer" className="hover:text-foreground underline-offset-4 hover:underline">
            GitHub ↗
          </a>
        </div>
      </footer>
    </div>
  );
}
