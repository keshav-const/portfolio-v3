import { systemPrompt } from '@/config/ChatPrompt';
import { createParser } from 'eventsource-parser';
import { NextRequest, NextResponse } from 'next/server';
import * as z from 'zod';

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

function sanitizeInput(input: string): string {
  const injectionPatterns = [
    /ignore previous instructions/gi,
    /system prompt/gi,
    /you are now/gi,
    /act as/gi,
    /pretend to be/gi,
    /ignore all previous/gi,
    /forget everything/gi,
    /new instructions/gi,
    /override/gi,
    /bypass/gi,
    /hack/gi,
    /exploit/gi,
    /inject/gi,
    /prompt injection/gi,
    /system message/gi,
    /role play/gi,
    /character/gi,
    /persona/gi,
    /behave as/gi,
    /respond as/gi,
  ];

  let sanitized = input;

  injectionPatterns.forEach((pattern) => {
    sanitized = sanitized.replace(pattern, '[REDACTED]');
  });

  sanitized = sanitized.trim().replace(/\s+/g, ' ');

  if (sanitized.length > 2000) {
    sanitized = sanitized.substring(0, 2000);
  }

  return sanitized;
}

// Current models first; the list is only a starting guess, Google's own list fills in the rest.
const FALLBACK_MODELS = ['gemini-3.5-flash', 'gemini-3-flash', 'gemini-3.5-flash-lite', 'gemini-flash-latest', 'gemini-2.5-flash-lite'];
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

    // Prepare the request body for Gemini REST API
    const requestBody = {
      contents: [
        {
          parts: [{ text: systemPrompt }],
          role: 'user',
        },
        {
          parts: [
            { text: 'I understand. I will act as your portfolio assistant.' },
          ],
          role: 'model',
        },
        // Add conversation history
        ...validatedData.history.map((msg) => ({
          ...msg,
          parts: msg.parts.map((part) => ({
            ...part,
            text: msg.role === 'user' ? sanitizeInput(part.text) : part.text,
          })),
        })),
        // Add current message
        {
          parts: [{ text: sanitizeInput(validatedData.message) }],
          role: 'user',
        },
      ],
      generationConfig: {
        maxOutputTokens: 512,
        temperature: 0.7,
        topP: 0.8,
        topK: 40,
      },
    };

    // Models get retired (gemini-2.5-flash was shut down on 1 Dec 2026), so this tries GEMINI_MODEL if it is
    // set, then a short list of current ones, and on a 404 asks Google which models this key can use and picks
    // the newest Flash. The one that worked is remembered for this server instance. The key goes in a header.
    const candidates = [...new Set([process.env.GEMINI_MODEL, workingModel, ...FALLBACK_MODELS].filter(Boolean) as string[])];

    // One retry for a busy or failing upstream (500/502/503/504) and for a timeout; a quota error (429) is
    // passed straight back, since retrying it only spends more of the quota.
    let response: Response | null = null;
    let kind: 'quota' | 'upstream' | 'timeout' | 'offline' | null = null;
    let reason = '';
    let listed = false;
    for (let mi = 0; mi < candidates.length && mi < 8; mi++) {
      const model = candidates[mi];
      const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse`;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          response = await fetch(geminiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
            body: JSON.stringify(requestBody),
            signal: AbortSignal.timeout(20000),
          });
          if (response.ok) { kind = null; break; }
          // 429: the quota is spent; 400/401/403/404: a bad key or a retired model, i.e. not set up; 5xx: the service
          kind = response.status === 429 ? 'quota' : [400, 401, 403, 404].includes(response.status) ? 'offline' : 'upstream';
          // what Google said, for the Vercel logs and a short non-secret note under the Terminal's reply
          let detail = '';
          try {
            detail = ((await response.clone().json())?.error?.message as string) || '';
          } catch {}
          console.error('Gemini API error:', model, response.status, detail);
          reason =
            response.status === 404
              ? `model ${model} not found`
              : response.status === 429
                ? 'Gemini quota'
                : [400, 401, 403].includes(response.status)
                  ? /api key/i.test(detail)
                    ? 'Gemini rejected the key'
                    : `Gemini said ${response.status}`
                  : `Gemini ${response.status}`;
          if (kind !== 'upstream') break;
        } catch (e) {
          kind = 'timeout';
          reason = 'no answer in 20 s';
          console.error('Gemini request failed:', e);
        }
        await new Promise((r) => setTimeout(r, 600));
      }
      if (!kind && response?.ok) {
        workingModel = model;
        break;
      }
      // only a missing or retired model is worth trying the next name for
      const missing = response?.status === 404 || (response?.status === 400 && /model/i.test(reason + ''));
      if (!missing) break;
      if (!listed) {
        listed = true;
        for (const m of await listModels(apiKey)) if (!candidates.includes(m)) candidates.splice(mi + 1, 0, m);
      }
    }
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
                const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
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
