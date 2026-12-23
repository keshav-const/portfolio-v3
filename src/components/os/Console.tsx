'use client';

import { heroConfig } from '@/config/Hero';
import { projects } from '@/config/Projects';
import { useTheme } from 'next-themes';
import { useTransitionRouter } from 'next-view-transitions';
import React, { useEffect, useRef, useState } from 'react';

/*
 * The KL-1 console. Slash commands open pages or print short answers; plain questions go to the chat
 * assistant when the server has a key for it (the key never reaches the browser), otherwise the console
 * says which commands it knows.
 */
type Line = { id: number; who: 'sys' | 'me'; text: string; busy?: boolean };

const slug = (href: string) => href.split('/').pop() as string;
const ROUTES: Record<string, { href: string; say: string }> = {
  projects: { href: '/projects', say: 'Opening the project list.' },
  about: { href: '/about', say: 'Opening About.' },
  experience: { href: '/work-experience', say: 'Opening Experience.' },
  resume: { href: '/resume', say: 'Opening the résumé.' },
  contact: { href: '/contact', say: 'Opening Contact.' },
  viyat: { href: '/viyat', say: 'Loading Viyat, the space game.' },
  notes: { href: '/blog', say: 'Opening Notes.' },
};
for (const p of projects) ROUTES[slug(p.projectDetailsPageSlug)] = { href: p.projectDetailsPageSlug, say: `Opening ${p.title}.` };

export const CHIPS = ['/projects', '/rasta', '/promptlens', '/about', '/resume', '/contact', '/viyat', '/help'];

const HELP = [
  'Pages:    /projects  /about  /experience  /resume  /contact  /notes  /viyat',
  `Projects: ${projects.map((p) => '/' + slug(p.projectDetailsPageSlug)).join('  ')}`,
  'Other:    /whoami  /stack  /theme  /clear',
].join('\n');

export function Console({ chatEnabled, onReady }: { chatEnabled: boolean; onReady?: (run: (c: string) => void) => void }) {
  const router = useTransitionRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const [lines, setLines] = useState<Line[]>([]);
  const [value, setValue] = useState('');
  const [past, setPast] = useState<string[]>([]);
  const [pi, setPi] = useState(-1);
  const [busy, setBusy] = useState(false);
  const id = useRef(1);
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const history = useRef<{ role: 'user' | 'model'; parts: { text: string }[] }[]>([]);

  const push = (who: Line['who'], text: string, extra: Partial<Line> = {}) => {
    const l = { id: id.current++, who, text, ...extra };
    setLines((ls) => [...ls, l]);
    return l.id;
  };
  const patch = (lid: number, p: Partial<Line>) => setLines((ls) => ls.map((l) => (l.id === lid ? { ...l, ...p } : l)));

  // type a reply out a few characters at a time
  const type = (text: string) =>
    new Promise<void>((done) => {
      const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const lid = push('sys', still ? text : '', { busy: !still });
      if (still) return done();
      let i = 0;
      const step = () => {
        i = Math.min(text.length, i + 3);
        patch(lid, { text: text.slice(0, i), busy: i < text.length });
        if (i < text.length) setTimeout(step, 12);
        else done();
      };
      step();
    });

  useEffect(() => {
    let live = true;
    (async () => {
      await new Promise((r) => setTimeout(r, 350));
      if (!live) return;
      await type(`Hi, I'm ${heroConfig.name}. This console opens my work.`);
      await type(chatEnabled ? 'Type a command, or ask a question in plain words.' : 'Start with /projects, or pick a command below ↓');
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    box.current?.scrollTo({ top: box.current.scrollHeight, behavior: 'smooth' });
  }, [lines]);

  const ask = async (q: string) => {
    const lid = push('sys', '', { busy: true });
    setBusy(true);
    let acc = '';
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: q, history: history.current.slice(-10) }),
      });
      if (!res.ok || !res.body) throw new Error(String(res.status));
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      for (;;) {
        const { done, value: chunk } = await reader.read();
        if (done) break;
        for (const ln of dec.decode(chunk).split('\n')) {
          if (!ln.startsWith('data: ')) continue;
          try {
            const d = JSON.parse(ln.slice(6));
            if (d.text) {
              acc += d.text;
              patch(lid, { text: acc });
            }
          } catch {}
        }
      }
      history.current.push({ role: 'user', parts: [{ text: q }] }, { role: 'model', parts: [{ text: acc }] });
      patch(lid, { busy: false, text: acc || 'No answer came back. Try /help.' });
    } catch {
      patch(lid, { busy: false, text: 'The assistant is not answering right now. Commands still work: /help' });
    } finally {
      setBusy(false);
    }
  };

  const run = async (raw: string) => {
    const cmd = raw.trim();
    if (!cmd || busy) return;
    push('me', cmd);
    setPast((p) => [cmd, ...p].slice(0, 30));
    setPi(-1);
    if (!cmd.startsWith('/')) {
      if (chatEnabled) return ask(cmd);
      return type('I only understand commands for now. Try /help.');
    }
    const word = cmd.slice(1).toLowerCase().split(/\s+/)[0];
    if (word === 'clear') return setLines([]);
    if (word === 'help') return type(HELP);
    if (word === 'whoami') return type(`${heroConfig.name}. ${heroConfig.title}.\n${heroConfig.status}.`);
    if (word === 'stack') return type(heroConfig.stack.join(' · '));
    if (word === 'theme') {
      const next = resolvedTheme === 'dark' ? 'light' : 'dark';
      setTheme(next);
      return type(next === 'dark' ? 'Night mode.' : 'Day mode.');
    }
    const r = ROUTES[word];
    if (r) {
      await type(r.say);
      window.dispatchEvent(new CustomEvent('kl1:go', { detail: r.href }));
      setTimeout(() => router.push(r.href), 220);
      return;
    }
    return type(`No command called /${word}. Try /help.`);
  };

  useEffect(() => {
    onReady?.(run);
  });

  return (
    <div className="flex h-full flex-col">
      <div ref={box} className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3" aria-live="polite">
        {lines.map((l) =>
          l.who === 'me' ? (
            <p key={l.id} className="text-right">
              <span className="bg-foreground text-background inline-block max-w-[85%] px-2.5 py-1.5 text-left font-mono text-[13px]">
                {l.text}
              </span>
            </p>
          ) : (
            <div key={l.id}>
              <p className="text-signal-ink mb-1 font-mono text-[10.5px] font-semibold tracking-wider">KL-1</p>
              <p className="bg-accent text-accent-foreground border-signal inline-block max-w-[92%] border-l-[3px] px-3 py-2 font-mono text-[13px] leading-relaxed whitespace-pre-wrap">
                {l.text}
                {l.busy && <span className="cursor-blink">▍</span>}
              </p>
            </div>
          ),
        )}
      </div>
      <div className="border-border flex flex-wrap gap-1.5 border-t-[1.5px] p-2">
        {CHIPS.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => run(c)}
            className="key bg-card hover:bg-accent px-2 py-0.5 font-mono text-[11.5px]"
          >
            {c}
          </button>
        ))}
      </div>
      <form
        className="border-border flex items-center gap-2 border-t-[1.5px] p-2"
        onSubmit={(e) => {
          e.preventDefault();
          run(value);
          setValue('');
        }}
      >
        <span className="text-signal-ink font-mono text-sm" aria-hidden>
          ›
        </span>
        <input
          ref={input}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowUp' && past.length) {
              e.preventDefault();
              const n = Math.min(past.length - 1, pi + 1);
              setPi(n);
              setValue(past[n]);
            } else if (e.key === 'ArrowDown') {
              e.preventDefault();
              const n = pi - 1;
              setPi(n);
              setValue(n >= 0 ? past[n] : '');
            }
          }}
          placeholder={chatEnabled ? 'Ask, or type /help' : 'Type /help for commands…'}
          aria-label="Console command"
          autoComplete="off"
          spellCheck={false}
          className="placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent font-mono text-[13.5px] outline-none"
        />
        <button type="submit" className="key bg-card hover:bg-accent px-2.5 py-0.5 font-mono text-[12px]" disabled={busy}>
          Run ↵
        </button>
      </form>
    </div>
  );
}
