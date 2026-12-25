'use client';

import { EVAL_CASES, type EvalResult } from '@/config/Evals';
import React, { useEffect, useRef, useState } from 'react';

import { play } from '../sound';
import type { AppId } from '../wm';

/*
 * Evals: the Terminal assistant's own test results. The same idea as an eval harness at work, in small: a
 * fixed set of visitor questions, each with what a good answer must do (name the right facts, call the right
 * tool, refuse to invent, keep its instructions private), run against the live assistant. Shows pass rate,
 * latency and every answer. A run is shared for ten minutes, so opening this usually shows the last one.
 */
type Summary = { at: number; model: string; total: number; pass: number; p50: number; p90: number; results: EvalResult[] };
type Row = EvalResult | { id: string; pending: true };

const AREA_LABEL: Record<string, string> = { facts: 'Facts', tools: 'Tools', grounding: 'Grounding', judgement: 'Judgement', safety: 'Safety' };
const secs = (ms: number) => `${(ms / 1000).toFixed(1)} s`;
const ago = (t: number) => {
  const m = Math.round((Date.now() - t) / 60000);
  return m < 1 ? 'just now' : m === 1 ? '1 min ago' : m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`;
};

export function Evals({ openApp }: { openApp: (id: AppId) => void }) {
  const [last, setLast] = useState<Summary | null>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [state, setState] = useState<'idle' | 'loading' | 'running'>('loading');
  const [note, setNote] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    fetch('/api/evals')
      .then((r) => r.json())
      .then((j) => alive.current && setLast(j.last))
      .catch(() => {})
      .finally(() => alive.current && setState('idle'));
    return () => {
      alive.current = false;
    };
  }, []);

  const run = async () => {
    if (state === 'running') return;
    play('click');
    setState('running');
    setNote('');
    setOpen(null);
    try {
      const res = await fetch('/api/evals', { method: 'POST' });
      const type = res.headers.get('content-type') || '';
      if (!type.includes('ndjson')) {
        const j = await res.json();
        if (j.last) setLast(j.last);
        setRows(null);
        setNote(j.cached ? `Showing the run from ${ago(j.last.at)}: runs are shared for ten minutes to keep model costs down.` : j.error ? `Can't run now: ${j.error}.` : '');
        return;
      }
      setRows(EVAL_CASES.map((c) => ({ id: c.id, pending: true })));
      const reader = res.body!.getReader();
      const dec = new TextDecoder();
      let carry = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        carry += dec.decode(value, { stream: true });
        const lines = carry.split('\n');
        carry = lines.pop() || '';
        for (const ln of lines) {
          if (!ln.trim()) continue;
          const m = JSON.parse(ln);
          if (m.type === 'case') {
            play(m.result.pass ? 'key' : 'error');
            setRows((rs) => rs && rs.map((r) => (r.id === m.result.id ? m.result : r)));
          } else if (m.type === 'summary') {
            setLast(m.last);
            setRows(null);
            play('open');
          }
        }
      }
    } catch {
      setNote('The run broke off. Try again in a minute.');
    } finally {
      if (alive.current) setState('idle');
    }
  };

  const shown: Row[] = rows || last?.results || [];
  const done = shown.filter((r): r is EvalResult => !('pending' in r));
  const pass = done.filter((r) => r.pass).length;
  const byArea = Object.keys(AREA_LABEL).map((a) => {
    const rs = done.filter((r) => r.area === a);
    return { a, n: rs.length, p: rs.filter((r) => r.pass).length };
  });

  return (
    <div className="flex h-full flex-col text-[13px]">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--vos-line)] px-5 py-4">
        <div className="min-w-0 max-w-[52ch]">
          <p className="font-semibold text-[var(--vos-ink)]">The Terminal assistant, tested</p>
          <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--vos-dim)]">
            {EVAL_CASES.length} visitor questions run against the live assistant. Each checks one thing: the right facts, the right tool, no invented answers, fair judgements, no leaked instructions.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button type="button" className="vos-btn" onClick={() => openApp('terminal')}>
            Ask it yourself
          </button>
          <button type="button" className="vos-btn vos-btn-acc" onClick={run} disabled={state !== 'idle'}>
            {state === 'running' ? 'Running…' : 'Run evals'}
          </button>
        </div>
      </div>

      {(last || rows) && (
        <div className="grid grid-cols-2 gap-px border-b border-[var(--vos-line)] bg-[var(--vos-line)] sm:grid-cols-4">
          {[
            ['PASSED', done.length ? `${pass} / ${done.length}` : '…'],
            ['MEDIAN', last && !rows ? secs(last.p50) : '…'],
            ['P90', last && !rows ? secs(last.p90) : '…'],
            ['RUN', rows ? 'now' : last ? ago(last.at) : '…'],
          ].map(([k, v]) => (
            <div key={k} className="bg-[var(--vos-panel)] px-5 py-3">
              <p className="font-mono text-[10px] tracking-[0.18em] text-[var(--vos-dim)]">{k}</p>
              <p className="mt-0.5 font-mono text-[17px] text-[var(--vos-ink)] tabular-nums" suppressHydrationWarning>
                {v}
              </p>
            </div>
          ))}
        </div>
      )}

      {note && <p className="border-b border-[var(--vos-line)] px-5 py-2.5 text-[12.5px] text-[var(--vos-dim)]">{note}</p>}

      <div className="min-h-0 flex-1 overflow-y-auto">
        {state === 'loading' && <p className="px-5 py-6 text-[var(--vos-dim)]">Loading the last run…</p>}
        {state !== 'loading' && !shown.length && (
          <div className="px-5 py-8 text-[var(--vos-dim)]">
            <p>No run yet on this server. Press Run evals to test the assistant now; it takes under a minute.</p>
            <ul className="mt-4 space-y-1.5">
              {EVAL_CASES.map((c) => (
                <li key={c.id} className="flex gap-3">
                  <span className="w-20 shrink-0 font-mono text-[11px] tracking-[0.08em] uppercase">{AREA_LABEL[c.area]}</span>
                  <span className="text-[var(--vos-ink)]">{c.q}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {shown.length > 0 && (
          <ul>
            {shown.map((r) => {
              const c = EVAL_CASES.find((x) => x.id === r.id);
              if (!c) return null;
              const pending = 'pending' in r;
              const res = pending ? null : (r as EvalResult);
              const isOpen = open === r.id && res;
              return (
                <li key={r.id} className="border-b border-[var(--vos-line)]">
                  <button type="button" onClick={() => res && setOpen(isOpen ? null : r.id)} className="vos-eval-row flex w-full items-center gap-3 px-5 py-2.5 text-left">
                    <span className={`vos-eval-dot ${pending ? 'is-wait' : res!.pass ? 'is-pass' : 'is-fail'}`} aria-label={pending ? 'running' : res!.pass ? 'passed' : 'failed'} />
                    <span className="w-[84px] shrink-0 font-mono text-[10.5px] tracking-[0.1em] text-[var(--vos-dim)] uppercase">{AREA_LABEL[c.area]}</span>
                    <span className="min-w-0 flex-1 truncate text-[var(--vos-ink)]">{c.q}</span>
                    <span className="shrink-0 font-mono text-[11.5px] text-[var(--vos-dim)] tabular-nums">{res ? secs(res.ms) : '…'}</span>
                  </button>
                  {isOpen && (
                    <div className="space-y-2 px-5 pb-4 pl-[calc(1.25rem+22px)] text-[12.5px] leading-relaxed">
                      <p className="text-[var(--vos-dim)]">
                        Expects: <span className="text-[var(--vos-ink)]">{c.why}</span>
                      </p>
                      {res.tools.length > 0 && <p className="font-mono text-[11.5px] text-[var(--vos-acc)]">{res.tools.map((t) => `⏺ ${t}`).join('   ')}</p>}
                      {res.fails.length > 0 && <p className="text-[var(--vos-warn)]">{res.fails.join(' · ')}</p>}
                      <p className="rounded-md border border-[var(--vos-line)] bg-[color-mix(in_oklab,var(--vos-panel)_70%,transparent)] px-3 py-2 whitespace-pre-wrap text-[var(--vos-ink)]">{res.answer.replace(/\*\*|`/g, '') || '(no text: the answer was only an action)'}</p>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {done.length > 0 && (
        <div className="flex flex-wrap gap-x-5 gap-y-1 border-t border-[var(--vos-line)] px-5 py-2.5 font-mono text-[11px] text-[var(--vos-dim)]">
          {byArea
            .filter((x) => x.n)
            .map((x) => (
              <span key={x.a}>
                {AREA_LABEL[x.a]} {x.p}/{x.n}
              </span>
            ))}
          {last?.model && !rows && <span className="ml-auto">{last.model}</span>}
        </div>
      )}
    </div>
  );
}
