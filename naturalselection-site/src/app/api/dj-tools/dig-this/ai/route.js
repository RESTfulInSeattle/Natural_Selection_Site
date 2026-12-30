import { NextResponse } from 'next/server';
import { AI_PROVIDERS, AI_MODES, runDigThisAi } from '@/lib/digThisAi';

/**
 * Stateless BYOK (Bring Your Own Key) AI Crate Partner proxy.
 * Reads the user's LLM API key strictly from the `x-llm-api-key` header,
 * forwards the request to their chosen provider, and never stores or logs the key.
 */
export async function POST(request) {
  try {
    const apiKey = (request.headers.get('x-llm-api-key') || '').trim();
    if (!apiKey) {
      return NextResponse.json(
        { error: 'Please enter your LLM API key in the AI Crate Partner settings first.' },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        { error: 'Invalid JSON request body.' },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const provider = String(body.provider || 'openai').trim();
    if (!AI_PROVIDERS[provider]) {
      return NextResponse.json(
        { error: `Unsupported provider "${provider}".` },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const mode = String(body.mode || 'transitions').trim();
    if (!AI_MODES[mode]) {
      return NextResponse.json(
        { error: `Unsupported AI digging mode "${mode}".` },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const prompt = String(body.prompt || '').trim();
    const track = body.track && typeof body.track === 'object' ? body.track : null;
    const crateItems = Array.isArray(body.crateItems) ? body.crateItems : [];

    if (mode === 'vibe' && !prompt) {
      return NextResponse.json(
        { error: 'Describe a vibe, room, tempo, or genre to run a Vibe Search.' },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    if ((mode === 'transitions' || mode === 'liner-notes') && !track?.title && !prompt) {
      return NextResponse.json(
        { error: 'Dig a track first (or enter a prompt) before running this AI mode.' },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    if (mode === 'crate-gaps' && crateItems.length === 0) {
      return NextResponse.json(
        { error: 'Add at least one track to your Crate Bag before running the Crate Gap Analyzer.' },
        { status: 400, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    const result = await runDigThisAi({
      provider,
      apiKey,
      model: String(body.model || '').trim(),
      baseUrl: String(body.baseUrl || '').trim(),
      mode,
      track,
      labels: Array.isArray(body.labels) ? body.labels : [],
      tags: Array.isArray(body.tags) ? body.tags : [],
      credits: Array.isArray(body.credits) ? body.credits : [],
      crateItems,
      prompt,
    });

    return NextResponse.json(result, {
      status: 200,
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (err) {
    const message =
      err?.name === 'AbortError'
        ? 'The LLM provider timed out. Try again or pick a faster model.'
        : err?.message || 'Unable to complete AI crate request right now.';

    return NextResponse.json(
      { error: message },
      { status: 502, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
