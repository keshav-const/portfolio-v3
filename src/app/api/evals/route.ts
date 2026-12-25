import { EVAL_CASES, grade, type EvalResult } from '@/config/Evals';
import { converse } from '@/lib/assistant';
import { NextRequest, NextResponse } from 'next/server';

/*
 * Runs the Terminal assistant's test set (src/config/Evals.ts) and streams one JSON line per case, then a
 * summary. Each run costs model calls, so a run is shared: anyone opening Evals within ten minutes of the
 * last run sees that run, and one address can start at most one run in ten minutes. GET returns the last run.
 */
export const maxDuration = 60;

type Summary = { at: number; model: string; total: number; pass: number; p50: number; p90: number; results: EvalResult[] };
let last: Summary | null = null;
let running = false;
const SHARE_MS = 10 * 60 * 1000;
const byIp = new Map<string, number>();

const ipOf = (r: NextRequest) => r.headers.get('x-forwarded-for')?.split(',')[0].trim() || r.headers.get('x-real-ip') || 'unknown';
const pct = (xs: number[], p: number) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))];
};

export async function GET() {
  return NextResponse.json({ last, running });
}

export async function POST(request: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return NextResponse.json({ error: 'no key on the server', last }, { status: 503 });
  if (last && Date.now() - last.at < SHARE_MS) return NextResponse.json({ cached: true, last });
  if (running) return NextResponse.json({ error: 'a run is already going; try again in a minute', last }, { status: 409 });
  const ip = ipOf(request);
  if (Date.now() - (byIp.get(ip) || 0) < SHARE_MS) return NextResponse.json({ error: 'one run per ten minutes', last }, { status: 429 });
  byIp.set(ip, Date.now());
  running = true;

  const enc = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (o: unknown) => controller.enqueue(enc.encode(JSON.stringify(o) + '\n'));
      send({ type: 'start', total: EVAL_CASES.length, ids: EVAL_CASES.map((c) => c.id) });
      const results: EvalResult[] = [];
      let model = '';
      const one = async (i: number) => {
        const c = EVAL_CASES[i];
        const t0 = Date.now();
        let answer = '';
        let error = '';
        const tools: { name: string; args: Record<string, unknown> }[] = [];
        try {
          await converse(
            apiKey,
            [],
            c.q,
            (e) => {
              if (e.type === 'text') answer += e.text;
              else if (e.type === 'tool') tools.push({ name: e.name, args: e.args });
              else if (e.type === 'error') error = e.reason;
              else if (e.type === 'done') model = e.model;
            },
            22000,
            'Asia/Kolkata',
          );
        } catch (e) {
          error = String(e);
        }
        const fails = error ? [`no answer: ${error}`] : grade(c, answer, tools);
        const r: EvalResult = { id: c.id, area: c.area, q: c.q, why: c.why, pass: !fails.length, fails, ms: Date.now() - t0, tools: tools.map((t) => `${t.name}(${Object.values(t.args).join(', ')})`), answer: answer.slice(0, 900), error: error || undefined };
        results[i] = r;
        send({ type: 'case', result: r });
      };
      try {
        // three at a time keeps the run inside a minute without crowding the model
        let next = 0;
        await Promise.all(
          Array.from({ length: 3 }, async () => {
            while (next < EVAL_CASES.length) await one(next++);
          }),
        );
        const done = results.filter(Boolean);
        const ms = done.filter((r) => !r.error).map((r) => r.ms);
        last = { at: Date.now(), model, total: done.length, pass: done.filter((r) => r.pass).length, p50: pct(ms, 50), p90: pct(ms, 90), results: done };
        send({ type: 'summary', last });
      } finally {
        running = false;
        controller.close();
      }
    },
  });
  return new NextResponse(stream, { headers: { 'Content-Type': 'application/x-ndjson', 'Cache-Control': 'no-cache' } });
}
