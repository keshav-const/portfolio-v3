import { systemPrompt } from '@/config/ChatPrompt';
import { experiences } from '@/config/Experience';
import { socialLinks } from '@/config/Hero';
import { projects } from '@/config/Projects';
import { createParser } from 'eventsource-parser';

/*
 * The Terminal assistant, shared by /api/chat (one visitor's question) and /api/evals (the test set).
 *
 * It is a small agent: Gemini gets tools and decides when to use them. Some look things up on the server (a
 * project's full details, the roles, the links, the time anywhere); some are actions the Terminal carries out
 * in the visitor's browser (open an app, a project or a page; switch day and dusk; sound on or off). Each round streams; when a
 * round ends with tool calls, the results go back and the next round starts, up to four rounds. Every step
 * is reported as an event, so the Terminal can show which tools ran.
 *
 * Models get retired (gemini-2.5-flash was shut down on 1 Dec 2026), so the first round tries GEMINI_MODEL if
 * set, then a short list of current models, then whatever Google lists for the key. The key stays on the
 * server and goes in a header.
 */

export type Act = 'open' | 'theme' | 'sound' | 'wind' | 'window';
export type Turn = { role: 'user' | 'model'; parts: { text: string }[] };
export type Event =
  | { type: 'text'; text: string }
  | { type: 'tool'; name: string; args: Record<string, unknown> }
  | { type: 'action'; act: Act; value: string }
  | { type: 'error'; kind: 'quota' | 'upstream' | 'timeout' | 'offline' | 'stream'; reason: string }
  | { type: 'done'; model: string; rounds: number };

const slug = (href: string) => href.split('/').pop() as string;
const plain = (s: string) => s.replace(/\*/g, '');

export const APP_TARGETS = ['files', 'resume', 'mail', 'about', 'viyat', 'settings', 'calculator', 'clock', 'notepad', 'snake', 'mines', 'noughts', 'pairs', 'slide', 'lander', 'evals'];
export const PAGE_TARGETS = ['experience', 'notes', 'contact', 'projects'];
export const PROJECT_TARGETS = projects.map((p) => slug(p.projectDetailsPageSlug));
const OPEN_TARGETS = [...APP_TARGETS, ...PROJECT_TARGETS, ...PAGE_TARGETS];
const WINDOW_TARGETS = [...APP_TARGETS, 'terminal'];
const WINDOW_OPS = ['close', 'minimise', 'fill', 'left', 'right', 'side_by_side', 'close_all', 'reset', 'desk'];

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
      {
        name: 'get_time',
        description: "The current date and time in a city, country or IANA time zone, and how far it is from the visitor's own clock. Use it for any question about the time or date somewhere.",
        parameters: { type: 'OBJECT', properties: { place: { type: 'STRING', description: 'a city, a country or an IANA zone such as Europe/London; "here" for the visitor' } }, required: ['place'] },
      },
      {
        name: 'get_weather',
        description: 'The weather right now and today\'s high and low in a city or place anywhere, from Open-Meteo. Use it for any question about weather, temperature, rain or wind somewhere.',
        parameters: { type: 'OBJECT', properties: { place: { type: 'STRING', description: 'a city or place name, e.g. Delhi or London' } }, required: ['place'] },
      },
      {
        name: 'set_theme',
        description: 'Change the look of Viyat OS: day (midday sky), dusk, or clock (follow the time of day). Use when the visitor asks for light or dark, day or night.',
        parameters: { type: 'OBJECT', properties: { mode: { type: 'STRING', enum: ['day', 'dusk', 'clock'] } }, required: ['mode'] },
      },
      {
        name: 'set_sound',
        description: 'Turn the OS sounds (clicks, keys, window sounds) on or off.',
        parameters: { type: 'OBJECT', properties: { on: { type: 'BOOLEAN' } }, required: ['on'] },
      },
      {
        name: 'set_wind',
        description: 'Start or stop the wind moving the grass in the wallpaper.',
        parameters: { type: 'OBJECT', properties: { on: { type: 'BOOLEAN' } }, required: ['on'] },
      },
      {
        name: 'arrange',
        description:
          "Manage the windows on the visitor's desk. op: close, minimise or fill (maximise) one window; left or right to snap it to half the screen; side_by_side puts target on the left and target2 on the right (opening them if needed); close_all; reset puts every window back where it started; desk switches to desk 1, 2 or 3. The Terminal itself is 'terminal'.",
        parameters: {
          type: 'OBJECT',
          properties: {
            op: { type: 'STRING', enum: WINDOW_OPS },
            target: { type: 'STRING', enum: WINDOW_TARGETS },
            target2: { type: 'STRING', enum: WINDOW_TARGETS },
            desk: { type: 'INTEGER', description: '1, 2 or 3, for op desk' },
          },
          required: ['op'],
        },
      },
    ],
  },
];

// Places people ask about whose zone isn't named after them; anything else is matched against the zone
// names the runtime knows (Europe/London, America/New_York…), so no outside service is needed.
const ZONE_ALIAS: Record<string, string> = {
  india: 'Asia/Kolkata', delhi: 'Asia/Kolkata', 'new delhi': 'Asia/Kolkata', mumbai: 'Asia/Kolkata', bangalore: 'Asia/Kolkata', bengaluru: 'Asia/Kolkata', jaipur: 'Asia/Kolkata', chennai: 'Asia/Kolkata', hyderabad: 'Asia/Kolkata', pune: 'Asia/Kolkata', kolkata: 'Asia/Kolkata',
  uk: 'Europe/London', england: 'Europe/London', britain: 'Europe/London', 'united kingdom': 'Europe/London', scotland: 'Europe/London', edinburgh: 'Europe/London', manchester: 'Europe/London',
  usa: 'America/New_York', us: 'America/New_York', 'united states': 'America/New_York', america: 'America/New_York', boston: 'America/New_York', washington: 'America/New_York', 'washington dc': 'America/New_York', miami: 'America/New_York', atlanta: 'America/New_York',
  'san francisco': 'America/Los_Angeles', sf: 'America/Los_Angeles', seattle: 'America/Los_Angeles', 'silicon valley': 'America/Los_Angeles', california: 'America/Los_Angeles', 'los angeles': 'America/Los_Angeles', la: 'America/Los_Angeles', 'san jose': 'America/Los_Angeles',
  texas: 'America/Chicago', austin: 'America/Chicago', dallas: 'America/Chicago', houston: 'America/Chicago', canada: 'America/Toronto', montreal: 'America/Toronto', ottawa: 'America/Toronto',
  japan: 'Asia/Tokyo', china: 'Asia/Shanghai', beijing: 'Asia/Shanghai', germany: 'Europe/Berlin', munich: 'Europe/Berlin', france: 'Europe/Paris', spain: 'Europe/Madrid', italy: 'Europe/Rome', netherlands: 'Europe/Amsterdam', ireland: 'Europe/Dublin',
  australia: 'Australia/Sydney', uae: 'Asia/Dubai', 'abu dhabi': 'Asia/Dubai', 'saudi arabia': 'Asia/Riyadh', russia: 'Europe/Moscow', brazil: 'America/Sao_Paulo', korea: 'Asia/Seoul', 'south korea': 'Asia/Seoul', vietnam: 'Asia/Ho_Chi_Minh', thailand: 'Asia/Bangkok', indonesia: 'Asia/Jakarta', nepal: 'Asia/Kathmandu', pakistan: 'Asia/Karachi', bangladesh: 'Asia/Dhaka', 'sri lanka': 'Asia/Colombo', 'new zealand': 'Pacific/Auckland', utc: 'UTC', gmt: 'UTC',
};
let ZONES: string[] | null = null;
function zoneFor(place: string, visitorTz?: string): string | null {
  const q = place.trim().toLowerCase().replace(/[.?!]/g, '');
  if (!q || q === 'here' || q === 'local' || q === 'my time') return visitorTz || null;
  if (ZONE_ALIAS[q]) return ZONE_ALIAS[q];
  ZONES ??= (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.('timeZone') || [];
  const exact = ZONES.find((z) => z.toLowerCase() === q);
  if (exact) return exact;
  const key = q.replace(/\s+/g, '_');
  return ZONES.find((z) => z.toLowerCase().split('/').pop() === key) || null;
}
const offsetMin = (zone: string, at: Date) => {
  const p = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'longOffset' }).formatToParts(at).find((x) => x.type === 'timeZoneName')?.value || 'GMT';
  const m = p.match(/GMT([+-])(\d{2}):?(\d{2})?/);
  return m ? (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] || 0)) : 0;
};
function timeIn(place: string, visitorTz?: string) {
  const zone = zoneFor(place, visitorTz);
  if (!zone) return { error: `don't know where "${place}" is; try a city or an IANA zone like Europe/London` };
  const now = new Date();
  const fmt = (z: string) => new Intl.DateTimeFormat('en-GB', { timeZone: z, weekday: 'long', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZoneName: 'short' }).format(now);
  const out: Record<string, unknown> = { place, zone, now: fmt(zone) };
  if (visitorTz && visitorTz !== zone) {
    const d = offsetMin(zone, now) - offsetMin(visitorTz, now);
    const h = Math.abs(d) / 60;
    out.visitor = { zone: visitorTz, now: fmt(visitorTz) };
    out.difference = d === 0 ? 'same time as the visitor' : `${Number.isInteger(h) ? h : h.toFixed(1)} h ${d > 0 ? 'ahead of' : 'behind'} the visitor`;
  }
  return out;
}

// weather from Open-Meteo: free, no key, so nothing secret is involved. Cached ten minutes per place.
const WMO: Record<number, string> = {
  0: 'clear', 1: 'mainly clear', 2: 'partly cloudy', 3: 'overcast', 45: 'fog', 48: 'freezing fog', 51: 'light drizzle', 53: 'drizzle', 55: 'heavy drizzle', 56: 'freezing drizzle', 57: 'freezing drizzle',
  61: 'light rain', 63: 'rain', 65: 'heavy rain', 66: 'freezing rain', 67: 'freezing rain', 71: 'light snow', 73: 'snow', 75: 'heavy snow', 77: 'snow grains', 80: 'light showers', 81: 'showers', 82: 'heavy showers',
  85: 'snow showers', 86: 'heavy snow showers', 95: 'thunderstorm', 96: 'thunderstorm with hail', 99: 'thunderstorm with heavy hail',
};
const weatherCache = new Map<string, { at: number; out: unknown }>();
async function weatherIn(place: string) {
  const q = place.trim().replace(/[?!.]+$/, '').slice(0, 80);
  if (!q) return { error: 'which place?' };
  const key = q.toLowerCase();
  const hit = weatherCache.get(key);
  if (hit && Date.now() - hit.at < 600000) return hit.out;
  try {
    const signal = AbortSignal.timeout(4000);
    const g = await (await fetch(`https://geocoding-api.open-meteo.com/v1/search?count=1&language=en&format=json&name=${encodeURIComponent(q)}`, { signal })).json();
    const loc = g?.results?.[0];
    if (!loc) return { error: `couldn't find a place called "${q}"` };
    const f = await (
      await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${loc.latitude}&longitude=${loc.longitude}&timezone=auto&forecast_days=1&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,precipitation,is_day&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max`,
        { signal },
      )
    ).json();
    const c = f?.current, d = f?.daily;
    if (!c) return { error: 'the weather service did not answer' };
    const out = {
      place: [loc.name, loc.admin1, loc.country].filter(Boolean).join(', '),
      local_time: String(c.time).replace('T', ' '),
      now: `${Math.round(c.temperature_2m)}°C, ${WMO[c.weather_code] ?? 'unknown sky'}${c.is_day ? '' : ' (night)'}`,
      feels_like: `${Math.round(c.apparent_temperature)}°C`,
      humidity: `${c.relative_humidity_2m}%`,
      wind: `${Math.round(c.wind_speed_10m)} km/h`,
      today: d ? { high: `${Math.round(d.temperature_2m_max[0])}°C`, low: `${Math.round(d.temperature_2m_min[0])}°C`, chance_of_rain: `${d.precipitation_probability_max?.[0] ?? 0}%` } : undefined,
      source: 'Open-Meteo',
    };
    weatherCache.set(key, { at: Date.now(), out });
    return out;
  } catch {
    return { error: 'the weather service did not answer in time' };
  }
}

async function runTool(name: string, args: Record<string, unknown>, visitorTz?: string): Promise<{ result: unknown; action?: { act: Act; value: string } }> {
  if (name === 'open') {
    const target = String(args.target || '').toLowerCase();
    if (!OPEN_TARGETS.includes(target)) return { result: { ok: false, error: `unknown target; one of ${OPEN_TARGETS.join(', ')}` } };
    return { result: { ok: true, opened: target }, action: { act: 'open', value: target } };
  }
  if (name === 'get_time') return { result: timeIn(String(args.place || ''), visitorTz) };
  if (name === 'get_weather') return { result: await weatherIn(String(args.place || '')) };
  if (name === 'set_theme') {
    const mode = String(args.mode || '');
    if (!['day', 'dusk', 'clock'].includes(mode)) return { result: { ok: false, error: 'mode is day, dusk or clock' } };
    return { result: { ok: true, mode }, action: { act: 'theme', value: mode } };
  }
  if (name === 'set_sound') {
    const on = args.on === true || args.on === 'true';
    return { result: { ok: true, sound: on ? 'on' : 'off' }, action: { act: 'sound', value: on ? 'on' : 'off' } };
  }
  if (name === 'set_wind') {
    const on = args.on === true || args.on === 'true';
    return { result: { ok: true, wind: on ? 'on' : 'off' }, action: { act: 'wind', value: on ? 'on' : 'off' } };
  }
  if (name === 'arrange') {
    const op = String(args.op || '');
    const t = String(args.target || '').toLowerCase();
    const t2 = String(args.target2 || '').toLowerCase();
    if (!WINDOW_OPS.includes(op)) return { result: { ok: false, error: `op is one of ${WINDOW_OPS.join(', ')}` } };
    if (op === 'desk') {
      const d = Number(args.desk);
      if (![1, 2, 3].includes(d)) return { result: { ok: false, error: 'desk is 1, 2 or 3' } };
      return { result: { ok: true, desk: d }, action: { act: 'window', value: `desk:${d}` } };
    }
    if (op === 'close_all' || op === 'reset') return { result: { ok: true, op }, action: { act: 'window', value: op } };
    if (!WINDOW_TARGETS.includes(t)) return { result: { ok: false, error: `target is one of ${WINDOW_TARGETS.join(', ')}` } };
    if (op === 'side_by_side') {
      if (!WINDOW_TARGETS.includes(t2) || t2 === t) return { result: { ok: false, error: 'side_by_side needs two different windows, target and target2' } };
      return { result: { ok: true, left: t, right: t2 }, action: { act: 'window', value: `side_by_side:${t}:${t2}` } };
    }
    return { result: { ok: true, op, window: t }, action: { act: 'window', value: `${op}:${t}` } };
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

/**
 * Start one round. `waitMs` bounds the wait for the reply to start (the headers); once it streams, only the
 * whole budget can cut it, so a long answer is never stopped halfway by the start timer.
 */
async function post(apiKey: string, model: string, contents: Content[], withThinking: boolean, waitMs: number, deadline: number) {
  const ac = new AbortController();
  const start = setTimeout(() => ac.abort(new Error('no reply in time')), waitMs);
  const all = setTimeout(() => ac.abort(new Error('out of time')), Math.max(0, deadline - Date.now()));
  (all as { unref?: () => void }).unref?.();
  try {
    const res = await fetch(urlFor(model), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: bodyFor(model, contents, withThinking),
      signal: ac.signal,
    });
    clearTimeout(start);
    if (!res.ok) clearTimeout(all);
    return res;
  } catch (e) {
    clearTimeout(start);
    clearTimeout(all);
    throw e;
  }
}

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
        // the first model gets a short wait for its reply to start, so a slow one leaves time for the next
        const res = await post(apiKey, model, contents, withThinking, Math.min(mi === 0 && candidates.length > 1 ? 5000 : 11000, left), deadline);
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
export async function converse(apiKey: string, history: Turn[], message: string, emit: (e: Event) => void, budgetMs = 36000, visitorTz?: string) {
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
    const responses = await Promise.all(
      calls.map(async (p) => {
        const { name, args = {} } = p.functionCall!;
        emit({ type: 'tool', name, args });
        const { result, action } = await runTool(name, args, visitorTz);
        if (action) emit({ type: 'action', ...action });
        return { functionResponse: { name, response: { result } } };
      }),
    );
    contents.push({ role: 'user', parts: responses });
    const left = deadline - Date.now();
    if (left < 2500) return emit({ type: 'error', kind: 'timeout', reason: 'no answer in time' });
    try {
      res = await post(apiKey, model, contents, withThinking, Math.min(15000, left), deadline);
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
