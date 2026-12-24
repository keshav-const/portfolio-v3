'use client';

import React, { useEffect, useRef, useState } from 'react';

import { play } from '../sound';
import { load, save } from './kit';

/*
 * Notepad: one plain-text note that saves itself to this browser as you type. Copy, download as .txt,
 * clear (asks first), and a monospaced toggle. Cmd/Ctrl+S saves at once.
 */

const KEY = 'vos-notepad';
const MONO_KEY = 'vos-notepad-mono';

function persist(t: string) {
  try {
    localStorage.setItem(KEY, JSON.stringify(t));
    return true;
  } catch {
    return false;
  }
}

export function Notepad() {
  const root = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState('');
  const [ready, setReady] = useState(false);
  const [mono, setMono] = useState(false);
  const [saved, setSaved] = useState<'saved' | 'saving' | 'error'>('saved');
  const [flash, setFlash] = useState('');
  const [asking, setAsking] = useState(false);

  // load after mount so the server render and the first client render agree
  useEffect(() => {
    setText(load<string>(KEY, '') || '');
    setMono(load<boolean>(MONO_KEY, false) === true);
    setReady(true);
    area.current?.focus({ preventScroll: true });
  }, []);

  const write = (t: string) => setSaved(persist(t) ? 'saved' : 'error');

  // autosave a moment after typing stops
  useEffect(() => {
    if (!ready) return;
    setSaved('saving');
    const id = window.setTimeout(() => setSaved(persist(text) ? 'saved' : 'error'), 350);
    return () => window.clearTimeout(id);
  }, [text, ready]);

  useEffect(() => {
    if (!flash) return;
    const id = window.setTimeout(() => setFlash(''), 1600);
    return () => window.clearTimeout(id);
  }, [flash]);

  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const chars = text.length;

  const copy = async () => {
    play('click');
    try {
      await navigator.clipboard.writeText(text);
      setFlash('Copied');
    } catch {
      const a = area.current;
      if (a) {
        a.select();
        const ok = document.execCommand?.('copy');
        setFlash(ok ? 'Copied' : 'Select and copy by hand');
      }
    }
  };
  const download = () => {
    play('click');
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const d = new Date();
    a.href = url;
    a.download = `note-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const clear = () => {
    play('close');
    setText('');
    write('');
    setAsking(false);
    area.current?.focus();
  };
  const toggleMono = () => {
    play('click');
    setMono((m) => {
      save(MONO_KEY, !m);
      return !m;
    });
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      write(text);
      setFlash('Saved');
    } else if (e.key === 'Escape' && asking) {
      e.preventDefault();
      setAsking(false);
    }
  };

  return (
    <div
      ref={root}
      tabIndex={-1}
      onKeyDown={onKeyDown}
      onPointerDown={(e) => {
        // a press anywhere outside the buttons puts the caret back in the note
        if (!(e.target as HTMLElement).closest('button,textarea,a')) {
          e.preventDefault();
          area.current?.focus();
        }
      }}
      aria-label="Notepad"
      className="@container flex h-full min-h-0 flex-col bg-[var(--vos-panel)] text-[var(--vos-ink)] outline-none"
    >
      <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-[var(--vos-line)] px-2 py-1.5">
        {asking ? (
          <>
            <span className="px-1 text-[13px]">Clear the whole note?</span>
            <button type="button" onClick={clear} className="vos-btn vos-btn-acc min-h-7 cursor-pointer">
              Clear
            </button>
            <button type="button" onClick={() => setAsking(false)} className="vos-btn min-h-7 cursor-pointer">
              Keep it
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={copy} disabled={!text} className="vos-btn min-h-7 cursor-pointer disabled:cursor-default disabled:opacity-40">
              Copy
            </button>
            <button type="button" onClick={download} disabled={!text} className="vos-btn min-h-7 cursor-pointer disabled:cursor-default disabled:opacity-40">
              <span className="@max-xs:hidden">Download</span> .txt
            </button>
            <button
              type="button"
              onClick={() => {
                play('click');
                setAsking(true);
              }}
              disabled={!text}
              className="vos-btn min-h-7 cursor-pointer disabled:cursor-default disabled:opacity-40"
            >
              Clear
            </button>
            <button type="button" aria-pressed={mono} onClick={toggleMono} className="vos-opt ml-auto min-h-7 cursor-pointer rounded-[7px] px-2.5 font-mono text-[12px]" title="Monospaced">
              Mono
            </button>
          </>
        )}
      </div>
      <textarea
        ref={area}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Notes stay in this browser only."
        spellCheck
        aria-label="Note"
        className={`min-h-0 flex-1 resize-none bg-transparent px-4 py-3 leading-relaxed text-[var(--vos-ink)] outline-none placeholder:text-[var(--vos-dim)] ${
          mono ? 'font-mono text-[13px]' : 'text-[14.5px]'
        }`}
      />
      <div className="flex shrink-0 items-center gap-3 border-t border-[var(--vos-line)] px-3 py-1.5 font-mono text-[11px] text-[var(--vos-dim)]">
        <span className="tabular-nums">
          {words} {words === 1 ? 'word' : 'words'} · {chars} {chars === 1 ? 'character' : 'characters'}
        </span>
        <span className={`ml-auto ${saved === 'error' ? 'text-[var(--vos-warn)]' : flash ? 'text-[var(--vos-ok)]' : ''}`} aria-live="polite">
          {flash || (saved === 'error' ? 'Not saved: storage is blocked' : saved === 'saving' ? 'Saving…' : ready ? 'Saved in this browser' : '')}
        </span>
      </div>
    </div>
  );
}
