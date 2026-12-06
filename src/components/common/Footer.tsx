import { footerConfig } from '@/config/Footer';
import { Link } from 'next-view-transitions';
import React from 'react';

export default function Footer() {
  const f = footerConfig;
  return (
    <footer className="meadow-sheet quiet px-4 pt-4 pb-10">
      <div className="border-border text-muted-foreground mx-auto flex max-w-5xl flex-col gap-3 border-t pt-6 text-sm sm:flex-row sm:items-center sm:justify-between">
        <p>
          © {new Date().getFullYear()} {f.name}
        </p>
        <Link className="hover:text-foreground underline-offset-4 hover:underline" href={f.game.href}>
          Off the clock: {f.game.text} →
        </Link>
      </div>
    </footer>
  );
}
