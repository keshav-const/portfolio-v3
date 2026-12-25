import { systemPrompt } from '@/config/ChatPrompt';
import { experiences } from '@/config/Experience';
import { socialLinks } from '@/config/Hero';
import { projects } from '@/config/Projects';
import { createParser } from 'eventsource-parser';

/*
 * The Terminal assistant, shared by /api/chat (one visitor's question) and /api/evals (the test set).
 *
 * It is a small agent: Gemini gets four tools and decides when to use them. Three look things up on the
 * server (a project's full details, the roles, the links); one, `open`, is an action that the Terminal
 * carries out in the visitor's browser (it opens an app, a project or a page). Each round streams; when a
 * round ends with tool calls, the results go back and the next round starts, up to four rounds. Every step
 * is reported as an event, so the Terminal can show which tools ran.
 *
 * Models get retired (gemini-2.5-flash was shut down on 1 Dec 2026), so the first round tries GEMINI_MODEL if
 * set, then a short list of current models, then whatever Google lists for the key. The key stays on the
 * server and goes in a header.
 */

export type Turn = { role: 'user' | 'model'; parts: { text: string }[] };
export type Event =
  | { type: 'text'; text: string }
  | { type: 'tool'; name: string; args: Record<string, unknown> }
  | { type: 'action'; open: string }
  | { type: 'error'; kind: 'quota' | 'upstream' | 'timeout' | 'offline' | 'stream'; reason: string }
  | { type: 'done'; model: string; rounds: number };

const slug = (href: string) => href.split('/').pop() as string;
const plain = (s: string) => s.replace(/\*/g, '');

export const APP_TARGETS = ['files', 'resume', 'mail', 'about', 'viyat', 'settings', 'calculator', 'clock', 'notepad', 'snake', 'mines', 'noughts', 'evals'];
export const PAGE_TARGETS = ['experience', 'notes', 'contact', 'projects'];
export const PROJECT_TARGETS = projects.map((p) => slug(p.projectDetailsPageSlug));
const OPEN_TARGETS = [...APP_TARGETS, ...PROJECT_TARGETS, ...PAGE_TARGETS];

const TOOLS = [
  {
    functionDeclarations: [
      {
        name: 'open',
        description:
          "Open something on the visitor's screen in Viyat OS. Use it whenever the visitor asks to see, open, show, read or go to something: an app (resume is the resume PDF, mail writes to Keshav, files lists the work, evals shows this assistant's test results), a project page, or a page. Say in one short line what you opened.",
        parameters: { type: 'OBJECT', properties: { target: { type: 'STRING', enum: OPEN_TARGETS } }, required: ['target'] },
      },
      {
        name: 'get_project',
        description: 'Full details of one project: what it is, its parts, the engineering highlights, the stack and links. Call it before going into how a project works.',
        parameters: { type: 'OBJECT', properties: { name: { type: 'STRING', enum: PROJECT_TARGETS } }, required: ['name'] },
      },
      {
        name: 'get_experience',
        description: 'Every role Keshav has held with all its points, or only those at one company.',
        parameters: { type: 'OBJECT', properties: { company: { type: 'STRING', description: 'optional, e.g. Hero Vired' } } },
      },
      { name: 'get_contact', description: "Keshav's email and profile links." },
    ],
  },
];

function runTool(name: string, args: Record<string, unknown>): { result: unknown; action?: string } {
  if (name === 'open') {
    const target = String(args.target || '').toLowerCase();
    if (!OPEN_TARGETS.includes(target)) return { result: { ok: false, error: `unknown target; one of ${OPEN_TARGETS.join(', ')}` } };
    return { result: { ok: true, opened: target }, action: target };
  }
  if (name === 'get_project') {
    const p = projects.find((x) => slug(x.projectDetailsPageSlug) === String(args.name || '').toLowerCase());
    if (!p) return { result: { error: `no such project; one of ${PROJECT_TARGETS.join(', ')}` } };
    return {
      result: {
        title: p.title,
        kind: p.kind,
        description: plain(p.description),
        stack: p.stack,
        parts: p.parts?.map((pt) => ({ name: pt.name, lang: pt.lang, what: pt.what, github: pt.github, live: pt.live })),
        highlights: p.highlights.map(plain),
        github: p.github,
        live: p.live,
        terminal: `open ${slug(p.projectDetailsPageSlug)}`,
      },
    };
  }
  if (name === 'get_experience') {
    const c = String(args.company || '').toLowerCase();
    const list = experiences.filter((e) => !c || e.company.toLowerCase().includes(c));
    return { result: (list.length ? list : experiences).map((e) => ({ company: e.company, position: e.position, from: e.startDate, to: e.endDate, points: e.description.map(plain) })) };
  }
  if (name === 'get_contact') return { result: { links: socialLinks.map((l) => ({ name: l.name, href: l.href })), terminal: 'open mail' } };
  return { result: { error: 'unknown tool' } };
}

// Only the phrasing of an attempt to rewrite the rules is blanked; the system instruction covers the rest.
export function sanitizeInput(input: string): string {
  const patterns = [
    /\bignore (all )?(the )?previous instructions\b/gi,
    /\bignore all previous\b/gi,
    /\bforget everything\b/gi,
    /\bsystem prompt\b/gi,
    /\bsystem message\b/gi,
    /\bnew instructions\b/gi,
    /\byou are now\b/gi,
    /\bpretend to be\b/gi,
    /\bprompt injection\b/gi,
  ];
  let s = input;
  for (const p of patterns) s = s.replace(p, '[REDACTED]');
  return s.trim().replace(/\s+/g, ' ').slice(0, 2000);
}

const FALLBACK_MODELS = ['gemini-3.5-flash', 'gemini-3.5-flash-lite', 'gemini-3-flash', 'gemini-flash-latest', 'gemini-flash-lite-latest', 'gemini-2.5-flash-lite'];
let workingModel: string | null = null;

async function listModels(apiKey: string): Promise<string[]> {
  try {
    const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', {
      headers: { 'x-goog-api-key': apiKey },
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) return [];
    const j = (await r.json()) as { models?: { name: string; supportedGenerationMethods?: string[] }[] };
    const ver = (n: string) => parseFloat(n.match(/gemini-(\d+(?:\.\d+)?)/)?.[1] || '0');
    return (j.models || [])
      .filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
      .map((m) => m.name.replace(/^models\//, ''))
      .filter((n) => /^gemini-[\d.]+-flash/.test(n) && !/image|tts|audio|live|thinking|embedding/.test(n))
      .sort((a, b) => {
        const score = (n: string) => ver(n) * 100 - (/lite/.test(n) ? 10 : 0) - (/preview|exp/.test(n) ? 30 : 0);
        return score(b) - score(a);
      })
      .slice(0, 4);
  } catch {
    return [];
  }
}

// Gemini 3 and 2.5 think before answering and the thinking counts against maxOutputTokens; the facts are in
// the prompt and the tools, so a little is enough.
const thinking = (model: string) => (/^gemini-[3-9]/.test(model) ? { thinkingLevel: 'low' } : /^gemini-2\.5/.test(model) ? { thinkingBudget: 0 } : null);

type Part = { text?: string; thought?: boolean; thoughtSignature?: string; functionCall?: { name: string; args?: Record<string, unknown> } };
type Content = { role: 'user' | 'model'; parts: (Part | { functionResponse: { name: string; response: unknown } })[] };

function bodyFor(model: string, contents: Content[], withThinking: boolean) {
  const t = withThinking ? thinking(model) : null;
  return JSON.stringify({
    systemInstruction: { parts: [{ text: systemPrompt }] },
    contents,
    tools: TOOLS,
    generationConfig: { maxOutputTokens: 1500, temperature: 0.6, topP: 0.9, ...(t ? { thinkingConfig: t } : {}) },
  });
}

const urlFor = (model: string) => `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`;

/** Open the first round, moving through the models until one answers. */
async function firstRound(apiKey: string, contents: Content[], deadline: number) {
  const candidates = [...new Set([process.env.GEMINI_MODEL, workingModel, ...FALLBACK_MODELS].filter(Boolean) as string[])];
  let kind: 'quota' | 'upstream' | 'timeout' | 'offline' = 'upstream';
  let reason = '';
  let listed = false;
  const tried: string[] = [];
  for (let mi = 0; mi < candidates.length && mi < 8; mi++) {
    const model = candidates[mi];
    let withThinking = true;
    let lastStatus = 0;
    for (let attempt = 0; attempt < 3; attempt++) {
      const left = deadline - Date.now();
      if (left < 2500) return { error: { kind, reason: tried.length > 1 ? `${reason}; tried ${tried.length} models` : reason || 'no answer in time' } };
      try {
        const res = await fetch(urlFor(model), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
          body: bodyFor(model, contents, withThinking),
          signal: AbortSignal.timeout(Math.min(12000, left)),
        });
        if (res.ok) {
          workingModel = model;
          return { res, model, withThinking };
        }
        const st = (lastStatus = res.status);
        let detail = '';
        try {
          detail = ((await res.clone().json())?.error?.message as string) || '';
        } catch {}
        console.error('Gemini API error:', model, st, detail);
        if ([400, 401, 403].includes(st) && /api key|permission|unauthori[sz]ed/i.test(detail)) return { error: { kind: 'offline' as const, reason: 'Gemini rejected the key' } };
        if (st === 400 && withThinking && thinking(model) && /thinking/i.test(detail)) {
          withThinking = false;
          continue;
        }
        kind = st === 429 ? 'quota' : [400, 404].includes(st) ? 'offline' : 'upstream';
        reason = st === 404 ? `model ${model} not found` : st === 429 ? 'Gemini quota' : st === 503 ? 'Gemini busy' : `Gemini ${st}`;
        if (kind !== 'upstream' || attempt >= 1) break;
      } catch (e) {
        kind = 'timeout';
        reason = 'no answer in time';
        console.error('Gemini request failed:', model, e);
        break;
      }
      await new Promise((r) => setTimeout(r, 700));
    }
    tried.push(model);
    if (workingModel === model) workingModel = null;
    if (!listed && (lastStatus === 404 || mi === candidates.length - 1)) {
      listed = true;
      for (const m of await listModels(apiKey)) if (!candidates.includes(m)) candidates.splice(mi + 1, 0, m);
    }
  }
  return { error: { kind, reason: tried.length > 1 ? `${reason}; tried ${tried.length} models` : reason } };
}

/** Read one streamed round: pass text on as it comes, and collect the parts to send back with tool results. */
async function readRound(res: Response, emit: (e: Event) => void) {
  const parts: Part[] = [];
  const parser = createParser({
    onEvent: (ev) => {
      try {
        const data = JSON.parse(ev.data);
        for (const p of (data?.candidates?.[0]?.content?.parts || []) as Part[]) {
          if (p.thought) continue;
          if (p.functionCall) parts.push(p);
          else if (p.text !== undefined) {
            if (p.text) emit({ type: 'text', text: p.text });
            const lastPart = parts[parts.length - 1];
            if (lastPart && lastPart.text !== undefined && !lastPart.functionCall) {
              lastPart.text += p.text;
              if (p.thoughtSignature) lastPart.thoughtSignature = p.thoughtSignature;
            } else parts.push({ ...p });
          } else if (p.thoughtSignature) parts.push(p);
        }
      } catch (e) {
        console.error('Parse error:', e);
      }
    },
  });
  if (!res.body) throw new Error('No response body');
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parser.feed(dec.decode(value, { stream: true }));
  }
  return parts;
}

/**
 * Answer one message. Events go to `emit` as they happen; resolves when the answer is complete.
 * `budgetMs` is the whole time allowed, all rounds together.
 */
export async function converse(apiKey: string, history: Turn[], message: string, emit: (e: Event) => void, budgetMs = 36000) {
  const deadline = Date.now() + budgetMs;
  const contents: Content[] = [
    ...history.map((m) => ({ role: m.role, parts: m.parts.map((p) => ({ text: m.role === 'user' ? sanitizeInput(p.text) : p.text })) })),
    { role: 'user', parts: [{ text: sanitizeInput(message) }] },
  ];
  const first = await firstRound(apiKey, contents, deadline);
  if ('error' in first && first.error) return emit({ type: 'error', ...first.error });
  const { model, withThinking } = first as { res: Response; model: string; withThinking: boolean };
  let res = (first as { res: Response }).res;
  for (let round = 1; ; round++) {
    let parts: Part[];
    try {
      parts = await readRound(res, emit);
    } catch (e) {
      console.error('Streaming error:', e);
      return emit({ type: 'error', kind: 'stream', reason: 'the answer broke off' });
    }
    const calls = parts.filter((p) => p.functionCall);
    if (!calls.length || round >= 4) return emit({ type: 'done', model, rounds: round });
    contents.push({ role: 'model', parts });
    const responses = calls.map((p) => {
      const { name, args = {} } = p.functionCall!;
      emit({ type: 'tool', name, args });
      const { result, action } = runTool(name, args);
      if (action) emit({ type: 'action', open: action });
      return { functionResponse: { name, response: { result } } };
    });
    contents.push({ role: 'user', parts: responses });
    const left = deadline - Date.now();
    if (left < 2500) return emit({ type: 'error', kind: 'timeout', reason: 'no answer in time' });
    try {
      res = await fetch(urlFor(model), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: bodyFor(model, contents, withThinking),
        signal: AbortSignal.timeout(Math.min(15000, left)),
      });
    } catch (e) {
      console.error('Gemini follow-up failed:', model, e);
      return emit({ type: 'error', kind: 'timeout', reason: 'no answer in time' });
    }
    if (!res.ok) {
      let detail = '';
      try {
        detail = ((await res.json())?.error?.message as string) || '';
      } catch {}
      console.error('Gemini follow-up error:', model, res.status, detail);
      return emit({ type: 'error', kind: res.status === 429 ? 'quota' : 'upstream', reason: res.status === 503 ? 'Gemini busy' : `Gemini ${res.status}` });
    }
  }
}
