'use client';

import { heroConfig, socialLinks } from '@/config/Hero';
import { projects } from '@/config/Projects';
import { useTheme } from 'next-themes';
import React, { useEffect, useRef, useState } from 'react';

import { kindOf, quip } from '../quips';
import { setSkyMode, turnSky } from '../sky';
import { setWind } from '../Wind';
import { play, setSound, soundState } from '../sound';
import { useGo } from '../useGo';
import type { AppId } from '../wm';

/*
 * The Terminal. Words it knows run as commands (with or without a leading slash); anything else is a question
 * for the assistant, answered by Gemini on the server when the site has a key (the key never reaches the
 * browser). When the assistant can't answer (quota spent, too many questions, the service down, a timeout,
 * no connection) the Terminal says so in its own voice, picked from a few lines per case, never a raw error.
 */
type Line = { id: number; who: 'sys' | 'me'; text: string; busy?: boolean; tone?: 'warn'; md?: boolean; tools?: string[] };

// The assistant writes a little markdown: **bold**, `code`, [links](url), '- ' lists and the odd heading.
// This turns that into Terminal text instead of showing the marks; a half-streamed '**' just waits.
function inline(text: string, go: (href: string) => void, key: string, cmd?: (c: string) => void): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  const re = /\*\*([^*]+)\*\*|`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)|(https?:\/\/[^\s)]+)|\*([^*\s][^*]*)\*/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let n = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const k = `${key}-${n++}`;
    if (m[1]) out.push(<strong key={k} className="font-semibold text-[var(--vos-ink)]">{m[1]}</strong>);
    else if (m[2] && cmd && /^(open|cat|ls|help|neofetch|whoami|stack|links|theme)\b/.test(m[2])) {
      const c = m[2];
      out.push(
        <button key={k} type="button" className="vos-code cursor-pointer hover:underline" title={`Run ${c}`} onClick={() => cmd(c)}>
          {c}
        </button>,
      );
    } else if (m[2]) out.push(<code key={k} className="vos-code">{m[2]}</code>);
    else if (m[6]) out.push(<em key={k}>{m[6]}</em>);
    else {
      const label = m[3] || m[5];
      const href = m[4] || m[5];
      const internal = href.startsWith('/');
      out.push(
        <a
          key={k}
          href={href}
          target={internal ? undefined : '_blank'}
          rel={internal ? undefined : 'noreferrer'}
          className="text-[var(--vos-acc)] underline decoration-dotted underline-offset-2 hover:decoration-solid"
          onClick={(e) => {
            if (internal) {
              e.preventDefault();
              go(href);
            }
          }}
        >
          {label}
        </a>,
      );
    }
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function Markdown({ text, go, cmd }: { text: string; go: (href: string) => void; cmd?: (c: string) => void }) {
  const lines = text.replace(/\r/g, '').split('\n');
  const blocks: React.ReactNode[] = [];
  let list: React.ReactNode[] = [];
  const flush = () => {
    if (list.length) blocks.push(<ul key={`u${blocks.length}`} className="my-1 space-y-0.5">{list}</ul>);
    list = [];
  };
  lines.forEach((raw, i) => {
    const li = raw.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)$/);
    if (li) {
      list.push(
        <li key={i} className="flex gap-2">
          <span className="shrink-0 text-[var(--vos-acc)]">›</span>
          <span>{inline(li[1], go, `l${i}`, cmd)}</span>
        </li>,
      );
      return;
    }
    flush();
    const h = raw.match(/^#{1,6}\s+(.*)$/);
    if (h) blocks.push(<p key={i} className="mt-1 font-semibold text-[var(--vos-ink)]">{inline(h[1], go, `h${i}`, cmd)}</p>);
    else if (!raw.trim()) blocks.push(<div key={i} className="h-2" />);
    else blocks.push(<p key={i}>{inline(raw, go, `p${i}`, cmd)}</p>);
  });
  flush();
  return <>{blocks}</>;
}

const slug = (href: string) => href.split('/').pop() as string;
const PAGES: Record<string, string> = { experience: '/work-experience', work: '/work-experience', notes: '/blog', blog: '/blog', projects: '/projects', contact: '/contact' };
for (const p of projects) PAGES[slug(p.projectDetailsPageSlug)] = p.projectDetailsPageSlug;
const APP_WORDS: Record<string, AppId> = {
  files: 'files', finder: 'files', resume: 'resume', cv: 'resume', mail: 'mail', email: 'mail',
  about: 'about', settings: 'settings', prefs: 'settings', viyat: 'viyat', game: 'viyat', terminal: 'terminal',
  calculator: 'calculator', calc: 'calculator', clock: 'clock', timer: 'clock', stopwatch: 'clock', notepad: 'notepad',
  snake: 'snake', mines: 'mines', minesweeper: 'mines', noughts: 'noughts', tictactoe: 'noughts', evals: 'evals', tests: 'evals', pairs: 'pairs', memory: 'pairs', slide: 'slide', puzzle: 'slide', lander: 'lander',
};

// real shell commands this terminal doesn't have; a lone one of these is a command typed by habit, not a question
const SHELL_WORDS = new Set(
  'pwd mkdir rmdir touch mv cp ln vi vim nvim nano emacs less more head tail grep find locate chmod chown sh bash zsh fish git npm npx pnpm yarn node python python3 pip pip3 go cargo make docker kubectl top htop ps kill killall ssh scp curl wget ping ifconfig ip uname which whereis tree du df env export alias unalias su apt brew dnf pacman systemctl reboot shutdown tar zip unzip diff awk sed xargs tmux screen'.split(' '),
);

// how a tool call reads in the Terminal, above the answer
const TOOL_LABEL: Record<string, (a: Record<string, unknown>) => string> = {
  open: (a) => `open ${a.target}`,
  get_project: (a) => `read project ${a.name}`,
  get_experience: (a) => (a.company ? `read experience at ${a.company}` : 'read experience'),
  get_contact: () => 'read contact links',
  get_time: (a) => `clock ${a.place}`,
  get_weather: (a) => `weather ${a.place}`,
  set_theme: (a) => `theme ${a.mode}`,
  set_sound: (a) => `sound ${a.on ? 'on' : 'off'}`,
  set_wind: (a) => `wind ${a.on ? 'on' : 'off'}`,
  arrange: (a) =>
    a.op === 'side_by_side' ? `place ${a.target} | ${a.target2}` : a.op === 'desk' ? `desk ${a.desk}` : a.op === 'close_all' ? 'close all windows' : a.op === 'reset' ? 'put windows back' : `${a.op} ${a.target}`,
};

const HELP = `Commands
  ls                  what's on this ship
  open <name>         open an app or a project: open files, open rasta
                      apps: calculator, clock, notepad, evals
                      games: snake, mines, noughts, pairs, slide, lander
  cat resume          read the resume
  whoami · stack      who I am, what I use
  neofetch            the system card
  theme day|dusk|clock  switch the look, or follow your clock
  chart               every open window, side by side (ctrl + backtick)
  sound on|off        clicks and blips
  history · clear · exit
Or just ask a question in plain words.`;

const NEOFETCH = () => `      .-~~~-.        ${heroConfig.name}
    .'  ___  '.      ------------------
   /  .'   '.  \\     OS      Viyat OS (web)
  |  (  ●  )   |~~   Host    keshav-const
   \\  '.___.'  /     Role    ${heroConfig.status}
    '.       .'      Shell   vsh, with Gemini
      '-...-'        Stack   ${heroConfig.stack.slice(0, 5).join(', ')}
                     Edu     LNMIIT Jaipur, ECE 2022–26
                     Theme   dusk on Ekatva`;

export function Terminal({ openApp, closeSelf }: { openApp: (id: AppId) => void; closeSelf: () => void }) {
  const go = useGo();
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
  const say = (text: string, extra: Partial<Line> = {}) => {
    push('sys', text, extra);
  };

  const greeted = useRef(false);
  useEffect(() => {
    if (greeted.current) return;
    greeted.current = true;
    say(`Viyat OS · vsh\nHi, I'm ${heroConfig.name.split(' ')[0]}'s terminal. Type help, or ask me anything about his work.`);
    // arrived from a question link (?ask=…): send it once, then drop it from the address so a reload doesn't ask again
    const url = new URL(location.href);
    const q = url.searchParams.get('ask')?.trim().slice(0, 300);
    if (q)
      setTimeout(() => {
        url.searchParams.delete('ask');
        window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
        run(q);
      }, 400);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    box.current?.scrollTo({ top: box.current.scrollHeight });
  }, [lines]);

  const ask = async (q: string) => {
    const lid = push('sys', quip('thinking'), { busy: true });
    setBusy(true);
    let acc = '';
    const tools: string[] = [];
    let lastTick = 0;
    const fail = (k: Parameters<typeof quip>[0], why?: string) => {
      play('error');
      const line = why ? `${quip(k)}\n(${why})` : quip(k);
      patch(lid, { busy: false, text: acc ? `${acc}\n\n${line}` : line, tone: 'warn' });
    };
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: q, history: history.current.slice(-10), tz: Intl.DateTimeFormat().resolvedOptions().timeZone }),
      });
      if (!res.ok || !res.body) {
        let body: { kind?: string; reason?: string } | undefined;
        try {
          body = await res.json();
        } catch {}
        return fail(kindOf(res.status, body), body?.reason);
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let carry = '';
      for (;;) {
        const { done, value: chunk } = await reader.read();
        if (done) break;
        carry += dec.decode(chunk, { stream: true });
        const parts = carry.split('\n');
        carry = parts.pop() || '';
        for (const ln of parts) {
          if (!ln.startsWith('data: ')) continue;
          try {
            const d = JSON.parse(ln.slice(6));
            if (d.error) return fail(kindOf(500, d), d.reason);
            if (d.tool) {
              tools.push((TOOL_LABEL[d.tool.name] || ((a: Record<string, unknown>) => `${d.tool.name} ${JSON.stringify(a)}`))(d.tool.args || {}));
              patch(lid, { tools: [...tools], md: true });
              play('key');
            }
            if (d.action) setTimeout(() => doAction(d.action.act, d.action.value), 250);
            if (d.text) {
              acc += d.text;
              // a faint tick as the answer comes in, no faster than a typist
              if (performance.now() - lastTick > 70) {
                lastTick = performance.now();
                play('tick');
              }
              patch(lid, { text: acc, md: true });
            }
          } catch {}
        }
      }
      if (!acc) return fail('empty');
      history.current.push({ role: 'user', parts: [{ text: q }] }, { role: 'model', parts: [{ text: acc }] });
      patch(lid, { busy: false, text: acc, md: true });
    } catch {
      fail(navigator.onLine === false ? 'network' : 'upstream');
    } finally {
      setBusy(false);
    }
  };

  // open an app, a project or a page by its name; used by `open` and by the assistant's open tool
  const openTarget = (target: string): boolean => {
    if (APP_WORDS[target]) {
      if (APP_WORDS[target] !== 'terminal') openApp(APP_WORDS[target]);
      return true;
    }
    if (PAGES[target]) {
      go(PAGES[target]);
      return true;
    }
    return false;
  };

  // what the assistant's action tools do here, in the visitor's browser
  const doAction = (act: string, value: string) => {
    if (act === 'open') openTarget(value);
    else if (act === 'sound') setSound({ on: value === 'on' });
    else if (act === 'wind') setWind(value === 'on');
    // the windows themselves are the desktop's business: it hears this and moves them
    else if (act === 'window') window.dispatchEvent(new CustomEvent('vos:wm', { detail: value }));
    else if (act === 'theme') {
      if (value === 'clock') setSkyMode('clock');
      else {
        setSkyMode('manual');
        turnSky(setTheme, value === 'day' ? 'light' : 'dark', { from: { x: innerWidth / 2, y: innerHeight / 2 } });
      }
    }
  };

  const run = async (raw: string) => {
    const cmd = raw.trim();
    if (!cmd || busy) return;
    push('me', cmd);
    setPast((p) => [cmd, ...p].slice(0, 40));
    setPi(-1);
    const [w0, ...rest] = cmd.replace(/^\//, '').split(/\s+/);
    const word = w0.toLowerCase();
    const arg = rest.join(' ').toLowerCase();

    switch (word) {
      case 'help':
      case 'man':
      case '?':
        return say(HELP);
      case 'clear':
      case 'cls':
        return setLines([]);
      case 'exit':
      case 'quit':
        return closeSelf();
      case 'history':
        return say(past.length ? past.slice().reverse().map((p, i) => `${String(i + 1).padStart(3)}  ${p}`).join('\n') : 'Nothing yet.');
      case 'ls':
        return say(
          `apps/      files  terminal  resume  mail  about  viyat  settings\n           calculator  clock  notepad  evals\n           snake  mines  noughts  pairs  slide  lander\nprojects/  ${projects.map((p) => slug(p.projectDetailsPageSlug)).join('  ')}\npages/     experience  notes  contact`,
        );
      case 'whoami':
        return say(`${heroConfig.name}\n${heroConfig.title}\n${heroConfig.status}`);
      case 'stack':
        return say(heroConfig.stack.join(' · '));
      case 'neofetch':
      case 'fastfetch':
        return say(NEOFETCH());
      case 'date':
        return say(new Date().toString());
      case 'echo':
        return say(rest.join(' ') || '…');
      case 'sudo':
        return say('Nice try. This ship has exactly one captain, and he is busy shipping.', { tone: 'warn' });
      case 'rm':
        return say("Nothing gets deleted on this ship. The resume took too long to write.", { tone: 'warn' });
      case 'links':
      case 'contact':
        if (word === 'contact' && !arg) {
          openApp('mail');
          return say('Opening Mail.');
        }
        return say(socialLinks.map((l) => `${l.name.padEnd(9)} ${l.href.replace('mailto:', '')}`).join('\n'));
      case 'theme': {
        if (arg === 'clock' || arg === 'auto') {
          setSkyMode('clock');
          return say('Following your clock: midday from 06:30, dusk from 17:00.');
        }
        const next = arg === 'day' || arg === 'light' ? 'light' : arg === 'dusk' || arg === 'dark' || arg === 'night' ? 'dark' : resolvedTheme === 'dark' ? 'light' : 'dark';
        setSkyMode('manual');
        turnSky(setTheme, next, { from: { x: innerWidth / 2, y: innerHeight / 2 } });
        return say(next === 'dark' ? 'Dusk. The lamps come on.' : 'Day. Shades off.');
      }
      case 'chart':
      case 'windows':
        window.dispatchEvent(new Event('vos:chart'));
        return say('Star chart up. Arrows to move, Return to pick, Esc to leave. Ctrl+` does it from anywhere.');
      case 'sound': {
        const on = arg ? arg === 'on' : !soundState().on;
        setSound({ on });
        return say(on ? 'Sound on. Click away.' : 'Sound off. Silent running.');
      }
      case 'cat':
      case 'open':
      case 'cd': {
        const target = arg.replace(/^\.?\/?/, '').replace(/\.(pdf|app|md)$/, '');
        if (!target) return say(`${word} what? Try: ${word} files`);
        if (APP_WORDS[target]) {
          if (APP_WORDS[target] === 'terminal') return say("You're already here.");
          openApp(APP_WORDS[target]);
          return say(`Opening ${target}.`);
        }
        if (PAGES[target]) {
          say(`Opening ${target}…`);
          return go(PAGES[target]);
        }
        // plain words ("open his resume", "show me rasta") are for the assistant, which can open things too
        if (target.includes(' ')) return ask(cmd);
        play('error');
        return say(`${word}: ${target}: no such file or app. ls shows what's here.`, { tone: 'warn' });
      }
    }
    if (APP_WORDS[word] && !rest.length) {
      if (APP_WORDS[word] === 'terminal') return say("You're already here.");
      openApp(APP_WORDS[word]);
      return say(`Opening ${word}.`);
    }
    if (PAGES[word] && !rest.length) {
      say(`Opening ${word}…`);
      return go(PAGES[word]);
    }
    // a lone word that looks like a shell command gets the manual; any other word ("hello", "thanks", "weather") is for the assistant
    if (!cmd.includes(' ') && (SHELL_WORDS.has(word) || /^[-./~]|[/=|<>]/.test(cmd))) {
      play('error');
      return say(quip('unknown'), { tone: 'warn' });
    }
    // questions always go to the server: it knows whether it has a key, even when this page was built before one was added
    return ask(cmd);
  };

  const CHIPS = ['help', 'ls', 'open files', 'cat resume', 'neofetch', 'What did he build at Hero Vired?'];

  return (
    <div className="vos-term flex h-full flex-col" onClick={() => input.current?.focus()}>
      <div ref={box} className="min-h-0 flex-1 overflow-y-auto px-4 py-3 font-mono text-[13px] leading-relaxed" aria-live="polite">
        {lines.map((l) =>
          l.who === 'me' ? (
            <p key={l.id} className="mt-2 whitespace-pre-wrap">
              <span className="text-[var(--vos-acc)]">keshav@viyat</span>
              <span className="text-[var(--vos-dim)]">:~$ </span>
              {l.text}
            </p>
          ) : (
            l.md && l.tone !== 'warn' ? (
              <div key={l.id} className="vos-md mt-1 max-w-[76ch]">
                {l.tools?.map((t, i) => (
                  <p key={i} className="vos-toolcall">
                    <span aria-hidden>⏺</span> {t}
                  </p>
                ))}
                <Markdown text={l.text} go={go} cmd={l.busy ? undefined : run} />
                {l.busy && <span className="cursor-blink">▍</span>}
              </div>
            ) : (
              <p key={l.id} className={`mt-1 whitespace-pre-wrap ${l.tone === 'warn' ? 'text-[var(--vos-warn)]' : ''}`}>
                {l.text}
                {l.busy && <span className="cursor-blink">▍</span>}
              </p>
            )
          ),
        )}
      </div>
      <div className="flex flex-wrap gap-1.5 border-t border-[var(--vos-line)] px-3 py-2">
        {CHIPS.map((c) => (
          <button key={c} type="button" onClick={() => run(c)} className="vos-chip">
            {c}
          </button>
        ))}
      </div>
      <form
        className="flex items-center gap-2 border-t border-[var(--vos-line)] px-4 py-2.5 font-mono text-[13px]"
        onSubmit={(e) => {
          e.preventDefault();
          run(value);
          setValue('');
        }}
      >
        <label htmlFor="vsh" className="shrink-0">
          <span className="text-[var(--vos-acc)]">keshav@viyat</span>
          <span className="text-[var(--vos-dim)]">:~$</span>
        </label>
        <input
          id="vsh"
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
            } else if (e.key === 'l' && e.ctrlKey) {
              e.preventDefault();
              setLines([]);
            }
          }}
          placeholder="type help, or ask a question"
          autoComplete="off"
          spellCheck={false}
          autoFocus
          className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-[var(--vos-dim)]"
        />
      </form>
    </div>
  );
}
