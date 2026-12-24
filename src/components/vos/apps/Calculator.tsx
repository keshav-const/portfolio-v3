'use client';

import React, { useReducer } from 'react';

import { play } from '../sound';
import { useRootFocus } from './kit';

/*
 * Calculator: a plain four-function calculator that works left to right like a desk one (2 + 3 × 4 = 20),
 * with %, ±, backspace and a repeated = . Results are rounded to 12 significant digits so float noise
 * (0.1 + 0.2) never shows. Keys: digits, . , + - * / x, Enter or =, Backspace, Delete, Escape, %.
 */

type Op = '+' | '−' | '×' | '÷';
interface S {
  cur: string; // the number on the display, as typed
  acc: number | null; // the left side of a pending operation
  op: Op | null;
  expr: string; // the line above the result
  fresh: boolean; // the next digit starts a new number
  entered: boolean; // cur counts as the right side of the pending op
  done: boolean; // the last key was =
  err: string | null;
  last: { op: Op; b: number } | null; // for repeating =
}
type A = { t: 'digit'; d: string } | { t: 'dot' } | { t: 'op'; op: Op } | { t: 'eq' } | { t: 'pct' } | { t: 'neg' } | { t: 'clear' } | { t: 'back' };

const init: S = { cur: '0', acc: null, op: null, expr: '', fresh: true, entered: false, done: false, err: null, last: null };
const MAX_DIGITS = 16;

const clean = (n: number) => (Number.isFinite(n) ? parseFloat(n.toPrecision(12)) : n);
const num = (s: string) => {
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : 0;
};
function toStr(n: number) {
  if (Object.is(n, -0)) n = 0;
  const a = Math.abs(n);
  if (a !== 0 && (a >= 1e15 || a < 1e-6)) return n.toExponential(8).replace(/\.?0+e/, 'e');
  return String(n);
}
function apply(a: number, op: Op, b: number): number | null {
  switch (op) {
    case '+':
      return clean(a + b);
    case '−':
      return clean(a - b);
    case '×':
      return clean(a * b);
    case '÷':
      return b === 0 ? null : clean(a / b);
  }
}
/** 1234567.5 → 1,234,567.5 while keeping what was typed after the point. */
function fmt(s: string) {
  if (/e/i.test(s)) return s;
  const neg = s.startsWith('-');
  const body = neg ? s.slice(1) : s;
  const [i, f] = body.split('.');
  const g = i.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return (neg ? '−' : '') + g + (f !== undefined ? '.' + f : '');
}
const ZERO_DIV = "Can't divide by 0";

function reduce(s0: S, a: A): S {
  // after an error, any key starts over (and digits still count)
  const s = s0.err ? init : s0;
  if (s0.err && (a.t === 'clear' || a.t === 'back' || a.t === 'eq' || a.t === 'op' || a.t === 'pct' || a.t === 'neg')) return init;
  switch (a.t) {
    case 'digit': {
      const base = s.done ? { ...init } : s;
      if (base.fresh) return { ...base, cur: a.d, fresh: false, entered: true, done: false };
      const digits = base.cur.replace(/[-.]/g, '').length;
      if (digits >= MAX_DIGITS) return base;
      const cur = base.cur === '0' ? a.d : base.cur === '-0' ? '-' + a.d : base.cur + a.d;
      return { ...base, cur, entered: true };
    }
    case 'dot': {
      const base = s.done ? { ...init } : s;
      if (base.fresh) return { ...base, cur: '0.', fresh: false, entered: true, done: false };
      if (base.cur.includes('.') || /e/.test(base.cur)) return base;
      return { ...base, cur: base.cur + '.', entered: true };
    }
    case 'op': {
      if (s.op && s.acc !== null && !s.entered) return { ...s, op: a.op, expr: `${fmt(toStr(s.acc))} ${a.op}` };
      let acc = num(s.cur);
      if (s.op && s.acc !== null && s.entered) {
        const r = apply(s.acc, s.op, acc);
        if (r === null) return { ...init, err: ZERO_DIV, expr: `${fmt(toStr(s.acc))} ${s.op} ${fmt(s.cur)}` };
        acc = r;
      }
      return { ...s, acc, op: a.op, cur: toStr(acc), expr: `${fmt(toStr(acc))} ${a.op}`, fresh: true, entered: false, done: false };
    }
    case 'eq': {
      if (s.op && s.acc !== null) {
        const b = s.entered ? num(s.cur) : s.acc;
        const r = apply(s.acc, s.op, b);
        const expr = `${fmt(toStr(s.acc))} ${s.op} ${fmt(toStr(b))} =`;
        if (r === null) return { ...init, err: ZERO_DIV, expr };
        return { ...init, cur: toStr(r), expr, done: true, last: { op: s.op, b } };
      }
      if (s.done && s.last) {
        const x = num(s.cur);
        const r = apply(x, s.last.op, s.last.b);
        const expr = `${fmt(toStr(x))} ${s.last.op} ${fmt(toStr(s.last.b))} =`;
        if (r === null) return { ...init, err: ZERO_DIV, expr };
        return { ...s, cur: toStr(r), expr };
      }
      return { ...s, cur: toStr(num(s.cur)), fresh: true };
    }
    case 'pct': {
      const v = num(s.cur);
      const r = s.acc !== null && (s.op === '+' || s.op === '−') ? clean((s.acc * v) / 100) : clean(v / 100);
      return { ...s, cur: toStr(r), fresh: true, entered: true };
    }
    case 'neg': {
      if (/e/.test(s.cur)) return { ...s, cur: toStr(-num(s.cur)), entered: true };
      const cur = s.cur.startsWith('-') ? s.cur.slice(1) : '-' + s.cur;
      return { ...s, cur, entered: true };
    }
    case 'clear': {
      // C clears the number being typed; AC (or C pressed twice) clears everything
      if (s.entered && !s.done && s.cur !== '0') return { ...s, cur: '0', fresh: true, entered: false };
      return init;
    }
    case 'back': {
      if (s.fresh) return s.done ? { ...s, expr: '' } : s;
      let cur = s.cur.slice(0, -1);
      if (cur === '' || cur === '-') cur = '0';
      return { ...s, cur, fresh: cur === '0', entered: cur !== '0' };
    }
  }
}

interface Key {
  label: string;
  aria?: string;
  a: A;
  kind: 'num' | 'fn' | 'op' | 'eq';
}

export function Calculator() {
  const [s, dispatch] = useReducer(reduce, init);
  const { ref, onPointerDown, onMouseDown } = useRootFocus<HTMLDivElement>();

  const clearLabel = s.entered && !s.done && s.cur !== '0' && !s.err ? 'C' : 'AC';
  const keys: Key[] = [
    { label: clearLabel, aria: clearLabel === 'C' ? 'Clear entry' : 'All clear', a: { t: 'clear' }, kind: 'fn' },
    { label: '±', aria: 'Change sign', a: { t: 'neg' }, kind: 'fn' },
    { label: '%', aria: 'Percent', a: { t: 'pct' }, kind: 'fn' },
    { label: '÷', aria: 'Divide', a: { t: 'op', op: '÷' }, kind: 'op' },
    ...['7', '8', '9'].map((d): Key => ({ label: d, a: { t: 'digit', d }, kind: 'num' })),
    { label: '×', aria: 'Multiply', a: { t: 'op', op: '×' }, kind: 'op' },
    ...['4', '5', '6'].map((d): Key => ({ label: d, a: { t: 'digit', d }, kind: 'num' })),
    { label: '−', aria: 'Subtract', a: { t: 'op', op: '−' }, kind: 'op' },
    ...['1', '2', '3'].map((d): Key => ({ label: d, a: { t: 'digit', d }, kind: 'num' })),
    { label: '+', aria: 'Add', a: { t: 'op', op: '+' }, kind: 'op' },
    { label: '⌫', aria: 'Backspace', a: { t: 'back' }, kind: 'fn' },
    { label: '0', a: { t: 'digit', d: '0' }, kind: 'num' },
    { label: '.', aria: 'Decimal point', a: { t: 'dot' }, kind: 'num' },
    { label: '=', aria: 'Equals', a: { t: 'eq' }, kind: 'eq' },
  ];

  const press = (a: A) => {
    play('key');
    dispatch(a);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key;
    let a: A | null = null;
    if (/^[0-9]$/.test(k)) a = { t: 'digit', d: k };
    else if (k === '.' || k === ',') a = { t: 'dot' };
    else if (k === '+') a = { t: 'op', op: '+' };
    else if (k === '-' || k === '−') a = { t: 'op', op: '−' };
    else if (k === '*' || k === 'x' || k === 'X' || k === '×') a = { t: 'op', op: '×' };
    else if (k === '/' || k === '÷') a = { t: 'op', op: '÷' };
    else if (k === 'Enter' || k === '=') a = { t: 'eq' };
    else if (k === '%') a = { t: 'pct' };
    else if (k === 'Backspace') a = { t: 'back' };
    else if (k === 'Delete') a = { t: 'clear' };
    else if (k === 'Escape') {
      e.preventDefault();
      play('key');
      dispatch({ t: 'clear' });
      dispatch({ t: 'clear' });
      return;
    } else if (k === 'F9' || k === '_') a = { t: 'neg' };
    if (!a) return;
    e.preventDefault();
    press(a);
  };

  const shown = s.err ?? fmt(s.cur);
  const long = shown.length;
  // the result shrinks as it gets longer so it always fits the width
  const size = long > 14 ? 'text-[length:min(7.5cqw,36cqh)]' : long > 10 ? 'text-[length:min(10.5cqw,44cqh)]' : 'text-[length:min(14cqw,50cqh)]';

  return (
    <div
      ref={ref}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onMouseDown={onMouseDown}
      aria-label="Calculator"
      className="@container flex h-full min-h-0 flex-col bg-[var(--vos-panel)] text-[var(--vos-ink)] outline-none select-none"
    >
      <div className="flex shrink-0 flex-col items-end justify-end gap-1 border-b border-[var(--vos-line)] h-[30%] min-h-[88px] px-4 pt-3 pb-2 [container-type:size]">
        <p className="min-h-[1.3em] max-w-full truncate font-mono text-[length:clamp(11px,14cqh,15px)] text-[var(--vos-dim)]" aria-label="Expression">
          {s.expr}
        </p>
        <p
          className={`max-w-full truncate leading-none font-semibold tabular-nums [font-family:var(--font-display)] ${s.err ? 'text-[length:min(7cqw,30cqh)] text-[var(--vos-warn)]' : size}`}
          aria-live="polite"
          aria-atomic
        >
          {shown}
        </p>
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-4 grid-rows-5 gap-1.5 p-2 @sm:gap-2 @sm:p-3">
        {keys.map((k) => {
          const pending = k.kind === 'op' && k.a.t === 'op' && s.op === k.a.op && !s.entered;
          const tone =
            k.kind === 'op' || k.kind === 'eq'
              ? 'bg-[var(--vos-acc)] text-[var(--vos-acc-ink)] border-[var(--vos-acc)] hover:brightness-110'
              : k.kind === 'fn'
                ? 'bg-[var(--vos-panel-2)] border-[var(--vos-line)] text-[var(--vos-ink)] hover:border-[var(--vos-dim)]'
                : 'bg-[var(--vos-panel)] border-[var(--vos-line)] text-[var(--vos-ink)] hover:bg-[var(--vos-panel-2)]';
          return (
            <button
              key={k.aria ?? k.label}
              type="button"
              tabIndex={-1}
              aria-label={k.aria ?? k.label}
              aria-pressed={k.kind === 'op' ? pending : undefined}
              onClick={() => press(k.a)}
              className={`grid min-h-0 cursor-pointer place-items-center rounded-lg border text-[length:clamp(15px,6cqw,26px)] font-medium tabular-nums active:translate-y-px ${tone} ${
                pending ? 'shadow-[inset_0_0_0_2px_var(--vos-acc-ink)]' : ''
              }`}
            >
              {k.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
