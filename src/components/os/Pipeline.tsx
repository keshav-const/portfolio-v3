'use client';

import { instructions, stages } from '@/config/Desk';
import { projects } from '@/config/Projects';
import { Link } from 'next-view-transitions';
import { useEffect, useRef, useState } from 'react';

/*
 * Inside the machine: a five-stage CPU pipeline. Every tick each instruction moves one stage to the right, a
 * new one is fetched and the oldest is retired into the log. The instructions are the real techniques used in
 * the projects, so the log doubles as a list of them; each links to its project. Hover to pause.
 */
const N = instructions.length;
const name = (slug: string) => projects.find((p) => p.projectDetailsPageSlug === `/projects/${slug}`)?.title ?? slug;

export function Pipeline() {
  const [cycle, setCycle] = useState(12);
  const [paused, setPaused] = useState(false);
  const still = useRef(false);
  useEffect(() => {
    still.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t = setInterval(() => {
      if (!still.current && !document.hidden) setCycle((c) => c + 1);
    }, 1400);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    still.current = paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, [paused]);

  // stage i holds instruction (cycle - i)
  const at = (k: number) => instructions[((k % N) + N) % N];
  const retired = [1, 2, 3, 4].map((i) => ({ ins: at(cycle - stages.length - i + 1), k: cycle - stages.length - i + 1 }));

  return (
    <div className="flex h-full flex-col gap-3 p-3" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <ol className="grid grid-cols-5 gap-1.5" aria-label="Pipeline stages">
        {stages.map((s, i) => {
          const ins = at(cycle - i);
          return (
            <li key={s.key} className="relative">
              <p className="text-muted-foreground mb-1 font-mono text-[10px] tracking-widest">{s.key}</p>
              <Link
                href={`/projects/${ins.p}`}
                key={cycle - i}
                className="border-hard bg-background hover:bg-accent block h-[4.4rem] overflow-hidden border-[1.5px] px-1.5 py-1 dark:border-[#4a4436]"
                title={`${ins.op} ${ins.arg} · ${name(ins.p)}`}
              >
                <span className="text-signal-ink block font-mono text-[11px] font-bold">{ins.op}</span>
                <span className="text-muted-foreground line-clamp-3 block font-mono text-[9.5px] leading-tight break-words">{ins.arg}</span>
              </Link>
              {i < stages.length - 1 && (
                <span aria-hidden className="bg-signal absolute top-[2.85rem] -right-[0.42rem] h-[1.5px] w-[0.42rem]">
                  <span className="pulse-dot" style={{ animationDelay: `${i * 0.12}s` }} key={cycle} />
                </span>
              )}
            </li>
          );
        })}
      </ol>
      <div className="border-border min-h-0 flex-1 border-t-[1.5px] border-dashed pt-2">
        <p className="text-muted-foreground mb-1.5 font-mono text-[10px] tracking-widest">RETIRED · WHERE IT RUNS</p>
        <ul className="space-y-1 font-mono text-[11.5px]">
          {retired.map(({ ins, k }, i) => (
            <li key={k} style={{ opacity: 1 - i * 0.2 }}>
              <Link href={`/projects/${ins.p}`} className="group flex gap-2 hover:underline">
                <span className="text-muted-foreground w-10 tabular-nums">{String(((k % 4096) + 4096) % 4096).padStart(4, '0')}</span>
                <span className="w-16 font-semibold">{ins.op}</span>
                <span className="text-signal-ink truncate">{name(ins.p)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function PipelineStatus() {
  return (
    <>
      <span className="truncate">5 stages · hover to pause</span>
      <span className="ml-auto shrink-0">click to open</span>
    </>
  );
}
