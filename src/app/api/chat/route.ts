import { converse, type Event } from '@/lib/assistant';
import { NextRequest, NextResponse } from 'next/server';
import * as z from 'zod';

// model fallbacks and tool rounds can take a while when Google is busy
export const maxDuration = 45;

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
  // the visitor's time zone, for "what time is it in London" (how far ahead or behind them)
  tz: z.string().max(64).optional(),
});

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

    // The agent runs as events arrive. The reply waits for the first one: if it is an error (no model
    // answered), the Terminal gets a plain error status; otherwise everything streams as server-sent events.
    const encoder = new TextEncoder();
    const queue: Event[] = [];
    let wake: (() => void) | null = null;
    let finished = false;
    const push = (e: Event) => {
      queue.push(e);
      wake?.();
    };
    const run = converse(apiKey, validatedData.history, validatedData.message, push, 36000, validatedData.tz)
      .catch((e) => {
        console.error('Assistant failed:', e);
        push({ type: 'error', kind: 'upstream', reason: 'the assistant failed' });
      })
      .finally(() => {
        finished = true;
        wake?.();
      });
    const next = async () => {
      while (!queue.length && !finished) await new Promise<void>((r) => (wake = r));
      wake = null;
      return queue.shift();
    };

    const firstEvent = await next();
    if (!firstEvent || firstEvent.type === 'error') {
      const k = firstEvent?.type === 'error' ? firstEvent.kind : 'upstream';
      const reason = firstEvent?.type === 'error' ? firstEvent.reason : '';
      return NextResponse.json({ error: 'The assistant is unavailable', kind: k, reason }, { status: k === 'quota' ? 429 : k === 'offline' ? 503 : 502 });
    }

    const toSse = (e: Event) => {
      const d =
        e.type === 'text' ? { text: e.text } : e.type === 'tool' ? { tool: { name: e.name, args: e.args } } : e.type === 'action' ? { action: { act: e.act, value: e.value } } : e.type === 'error' ? { error: e.reason, kind: e.kind, reason: e.reason } : { done: true, model: e.model, rounds: e.rounds };
      return encoder.encode(`data: ${JSON.stringify(d)}\n\n`);
    };
    const stream = new ReadableStream({
      async start(controller) {
        controller.enqueue(toSse(firstEvent));
        for (let e = await next(); e; e = await next()) controller.enqueue(toSse(e));
        await run;
        controller.close();
      },
    });

    return new NextResponse(stream, {
      status: 200,
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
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
