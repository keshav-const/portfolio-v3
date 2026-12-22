'use client';

import { Link } from 'next-view-transitions';
import { usePathname } from 'next/navigation';
import React from 'react';

import { ThemeKey } from './ThemeKey';

/*
 * Every page except the desk: a slim bar with the way back to the desk and the page's address, then one
 * calm reading column.
 */
export function TopBar() {
  const path = usePathname();
  const parts = path.split('/').filter(Boolean);
  return (
    <nav className="bg-bar border-hard sticky top-0 z-40 flex h-9 items-center gap-1 border-b-[1.5px] px-2 font-mono text-[12.5px] dark:border-[#4a4436]">
      <Link href="/" className="hover:bg-accent flex items-center gap-2 px-2 font-bold" aria-label="Back to the KL-1 desk">
        <span aria-hidden>←</span>
        <span className="bg-signal size-3" aria-hidden /> KL-1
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
      <h1 className="serif mt-3 text-[clamp(3rem,8vw,4.6rem)] leading-[0.95] font-medium tracking-[-0.03em]">{title}</h1>
      {lede && <p className="serif text-muted-foreground mt-6 text-[1.35rem] leading-[1.45] italic">{lede}</p>}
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
          <span>KL-1 · Keshav Laddha</span>
          <Link href="/" className="hover:text-foreground underline-offset-4 hover:underline">
            Back to the desk
          </Link>
          <a href="https://github.com/keshav-const" target="_blank" rel="noreferrer" className="hover:text-foreground underline-offset-4 hover:underline">
            GitHub ↗
          </a>
        </div>
      </footer>
    </div>
  );
}
