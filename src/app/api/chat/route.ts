import { systemPrompt } from '@/config/ChatPrompt';
import { createParser } from 'eventsource-parser';
import { NextRequest, NextResponse } from 'next/server';
import * as z from 'zod';

// the model fallbacks can take a while when Google is busy
export const maxDuration = 30;

const rateLimitStore = new Map<string, { count: number; resetTime: number }>();

const RATE_LIMIT_WINDOW = 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 5;

const chatSchema = z.object({
  message: z.string().min(1).max(2000),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'model']),
        parts: z.array(z.object({ text: z.string() })),
      }),
    )
    .optional()
    .default([]),
});

// Only the phrasing of an attempt to rewrite the rules is blanked; ordinary words ("character", "hack",
// "contact as soon as") pass, since the system instruction already tells the model to ignore such attempts.
function sanitizeInput(input: string): string {
  const injectionPatterns = [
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
  let sanitized = input;
  for (const pattern of injectionPatterns) sanitized = sanitized.replace(pattern, '[REDACTED]');
  return sanitized.trim().replace(/\s+/g, ' ').slice(0, 2000);
}

// Current models first; the list is only a starting guess, Google's own list fills in the rest.
// a lite model second: when the full one is busy, the lite one usually is not
const FALLBACK_MODELS = ['gemini-3.5-flash', 'gemini-3.5-flash-lite', 'gemini-3-flash', 'gemini-flash-latest', 'gemini-flash-lite-latest', 'gemini-2.5-flash-lite'];
let workingModel: string | null = null;

// Ask Google which models this key can call, newest Flash first (lite after full, previews last).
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

function getClientIP(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  const realIP = request.headers.get('x-real-ip');
  const cfConnectingIP = request.headers.get('cf-connecting-ip');

  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  if (realIP) {
    return realIP;
  }
  if (cfConnectingIP) {
    return cfConnectingIP;
  }

  return 'unknown';
}

function checkRateLimit(clientIP: string): {
  allowed: boolean;
  remaining: number;
} {
  const now = Date.now();
  const clientData = rateLimitStore.get(clientIP);

  if (!clientData || now > clientData.resetTime) {
    rateLimitStore.set(clientIP, {
      count: 1,
      resetTime: now + RATE_LIMIT_WINDOW,
    });
    return { allowed: true, remaining: RATE_LIMIT_MAX_REQUESTS - 1 };
  }

  if (clientData.count >= RATE_LIMIT_MAX_REQUESTS) {
    return { allowed: false, remaining: 0 };
  }

  clientData.count++;
  rateLimitStore.set(clientIP, clientData);

  return {
    allowed: true,
    remaining: RATE_LIMIT_MAX_REQUESTS - clientData.count,
  };
}

export async function POST(request: NextRequest) {
  try {
    const clientIP = getClientIP(request);
    const rateLimit = checkRateLimit(clientIP);

    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          error: 'Too many requests. Please try again later.',
          kind: 'rate',
          retryAfter: RATE_LIMIT_WINDOW / 1000,
        },
        {
          status: 429,
          headers: {
            'X-RateLimit-Limit': RATE_LIMIT_MAX_REQUESTS.toString(),
            'X-RateLimit-Remaining': rateLimit.remaining.toString(),
            'X-RateLimit-Reset': (Date.now() + RATE_LIMIT_WINDOW).toString(),
          },
        },
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.error('GEMINI_API_KEY not configured');
      return NextResponse.json(
        { error: 'AI service not configured', kind: 'offline', reason: 'no key on the server' },
        { status: 503 },
      );
    }

    const body = await request.json();
    const validatedData = chatSchema.parse(body);

    // The rules and facts go in as a system instruction, not as a pretend first turn.
    const baseBody = {
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: [
        ...validatedData.history.map((msg) => ({
          role: msg.role,
          parts: msg.parts.map((part) => ({ text: msg.role === 'user' ? sanitizeInput(part.text) : part.text })),
        })),
        { parts: [{ text: sanitizeInput(validatedData.message) }], role: 'user' },
      ],
      generationConfig: { maxOutputTokens: 1500, temperature: 0.6, topP: 0.9 },
    };
    // Gemini 3 and 2.5 think before answering, and the thinking counts against maxOutputTokens: left alone it
    // can use most of the budget and cut the answer short. Facts are all in the prompt, so little is needed.
    const thinking = (model: string) =>
      /^gemini-[3-9]/.test(model) ? { thinkingLevel: 'low' } : /^gemini-2\.5/.test(model) ? { thinkingBudget: 0 } : null;
    const bodyFor = (model: string, withThinking: boolean) => {
      const t = withThinking ? thinking(model) : null;
      return JSON.stringify(t ? { ...baseBody, generationConfig: { ...baseBody.generationConfig, thinkingConfig: t } } : baseBody);
    };

    // Models get retired (gemini-2.5-flash was shut down on 1 Dec 2026), so this tries GEMINI_MODEL if it is
    // set, then a short list of current ones, and on a 404 asks Google which models this key can use and picks
    // the newest Flash. The one that worked is remembered for this server instance. The key goes in a header.
    const candidates = [...new Set([process.env.GEMINI_MODEL, workingModel, ...FALLBACK_MODELS].filter(Boolean) as string[])];

    // A busy model (500/502/503/504), a timeout or a spent per-model quota (429) moves on to the next model,
    // after one short retry for the busy case; a missing or retired model (404) moves on at once and, the first
    // time, adds whatever Google lists for the key. A rejected key stops straight away: no model will help.
    // Everything stops after ~25 s so the Terminal is never left waiting.
    let response: Response | null = null;
    let kind: 'quota' | 'upstream' | 'timeout' | 'offline' | null = null;
    let reason = '';
    let listed = false;
    const tried: string[] = [];
    const t0 = Date.now();
    outer: for (let mi = 0; mi < candidates.length && mi < 8; mi++) {
      const model = candidates[mi];
      const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`;
      let withThinking = true;
      for (let attempt = 0; attempt < 3; attempt++) {
        const left = 25000 - (Date.now() - t0);
        if (left < 2500) break outer;
        try {
          response = await fetch(geminiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
            body: bodyFor(model, withThinking),
            signal: AbortSignal.timeout(Math.min(12000, left)),
          });
          if (response.ok) {
            kind = null;
            break;
          }
          const st = response.status;
          let detail = '';
          try {
            detail = ((await response.clone().json())?.error?.message as string) || '';
          } catch {}
          // what Google said goes to the Vercel logs; a short non-secret note goes under the Terminal's reply
          console.error('Gemini API error:', model, st, detail);
          if ([400, 401, 403].includes(st) && /api key|permission|unauthori[sz]ed/i.test(detail)) {
            kind = 'offline';
            reason = 'Gemini rejected the key';
            break outer;
          }
          // a model that doesn't take the thinking setting: same model again without it
          if (st === 400 && withThinking && thinking(model) && /thinking/i.test(detail)) {
            withThinking = false;
            continue;
          }
          kind = st === 429 ? 'quota' : [400, 404].includes(st) ? 'offline' : 'upstream';
          reason = st === 404 ? `model ${model} not found` : st === 429 ? 'Gemini quota' : st === 503 ? 'Gemini busy' : `Gemini ${st}`;
          // busy: one quick second try on the same model; anything else: next model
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
      if (!kind && response?.ok) {
        workingModel = model;
        break;
      }
      if (workingModel === model) workingModel = null;
      if (!listed && (response?.status === 404 || mi === candidates.length - 1)) {
        listed = true;
        for (const m of await listModels(apiKey)) if (!candidates.includes(m)) candidates.splice(mi + 1, 0, m);
      }
    }
    if (kind && tried.length > 1) reason = `${reason}; tried ${tried.length} models`;
    if (kind || !response) {
      const k = kind || 'upstream';
      return NextResponse.json({ error: 'The assistant is unavailable', kind: k, reason }, { status: k === 'quota' ? 429 : k === 'offline' ? 503 : 502 });
    }
    const upstream = response;

    const encoder = new TextEncoder();

    const stream = new ReadableStream({
      async start(controller) {
        try {
          const parser = createParser({
            onEvent: (event) => {
              try {
                const data = JSON.parse(event.data);
                // every text part, skipping any thought summaries
                const parts = (data?.candidates?.[0]?.content?.parts || []) as { text?: string; thought?: boolean }[];
                const text = parts.filter((pt) => !pt.thought && pt.text).map((pt) => pt.text).join('');
                if (text) {
                  // Send as Server-Sent Event format
                  const sseData = `data: ${JSON.stringify({ text })}\n\n`;
                  controller.enqueue(encoder.encode(sseData));
                }
              } catch (parseError) {
                console.error('Parse error:', parseError);
              }
            },
          });

          if (!upstream.body) {
            throw new Error('No response body');
          }

          const reader = upstream.body.getReader();
          const decoder = new TextDecoder();

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            parser.feed(decoder.decode(value));
          }

          // Send completion signal
          controller.enqueue(encoder.encode('data: {"done": true}\n\n'));
          controller.close();
        } catch (error) {
          console.error('Streaming error:', error);
          const errorData = `data: ${JSON.stringify({ error: 'Stream error occurred', kind: 'stream' })}\n\n`;
          controller.enqueue(encoder.encode(errorData));
          controller.close();
        }
      },
    });

    return new NextResponse(stream, {
      status: 200,
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
        'Access-Control-Allow-Origin': '*',
        'X-RateLimit-Limit': RATE_LIMIT_MAX_REQUESTS.toString(),
        'X-RateLimit-Remaining': rateLimit.remaining.toString(),
      },
    });
  } catch (error) {
    console.error('Chat API Error:', error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        {
          error: 'Invalid request data',
          kind: 'bad',
          details: error.errors,
        },
        { status: 400 },
      );
    }

    return NextResponse.json(
      { error: 'Internal server error', kind: 'upstream' },
      { status: 500 },
    );
  }
}

export async function GET() {
  return NextResponse.json({ error: 'Method not allowed' }, { status: 405 });
}
