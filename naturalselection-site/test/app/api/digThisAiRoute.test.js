import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/digThisAi', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    runDigThisAi: vi.fn(),
  };
});

import { POST } from '@/app/api/dj-tools/dig-this/ai/route';
import { runDigThisAi } from '@/lib/digThisAi';

describe('POST /api/dj-tools/dig-this/ai', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects requests missing the x-llm-api-key header', async () => {
    const req = new Request('http://localhost/api/dj-tools/dig-this/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider: 'openai', mode: 'vibe', prompt: 'House' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    const data = await res.json();
    expect(data.error).toMatch(/API key/i);
  });

  it('validates mode requirements (vibe prompt and crate-gaps items)', async () => {
    const vibeReq = new Request('http://localhost/api/dj-tools/dig-this/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-llm-api-key': 'sk-test' },
      body: JSON.stringify({ provider: 'openai', mode: 'vibe', prompt: '' }),
    });
    const vibeRes = await POST(vibeReq);
    expect(vibeRes.status).toBe(400);

    const crateReq = new Request('http://localhost/api/dj-tools/dig-this/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-llm-api-key': 'sk-test' },
      body: JSON.stringify({ provider: 'openai', mode: 'crate-gaps', crateItems: [] }),
    });
    const crateRes = await POST(crateReq);
    expect(crateRes.status).toBe(400);
  });

  it('forwards valid BYOK requests and returns no-store JSON payload', async () => {
    runDigThisAi.mockResolvedValueOnce({
      provider: 'openai',
      model: 'gpt-4o-mini',
      mode: 'vibe',
      summary: 'Deep Detroit cuts.',
      notes: [],
      recommendations: [
        {
          id: 'ai-rec-0',
          category: 'Vibe Pick',
          artist: 'Moodymann',
          title: 'Shades of Jae',
          label: 'KDJ',
          year: '1999',
          bpmEstimate: 120,
          why: 'Soulful Detroit house staple.',
          bandcampSearchUrl: 'https://bandcamp.com/search?q=Moodymann',
        },
      ],
    });

    const req = new Request('http://localhost/api/dj-tools/dig-this/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-llm-api-key': 'sk-test' },
      body: JSON.stringify({
        provider: 'openai',
        mode: 'vibe',
        prompt: '120 BPM soulful Detroit house',
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    const data = await res.json();
    expect(data.recommendations[0].artist).toBe('Moodymann');
    expect(runDigThisAi).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: 'openai',
        apiKey: 'sk-test',
        mode: 'vibe',
      })
    );
  });

  it('rejects malformed JSON, unsupported provider/mode, missing track/prompt, and handles provider errors/timeouts', async () => {
    const badJson = await POST(
      new Request('http://localhost/api/dj-tools/dig-this/ai', {
        method: 'POST',
        headers: { 'x-llm-api-key': 'sk-test' },
        body: '{invalid',
      })
    );
    expect(badJson.status).toBe(400);

    const badProvider = await POST(
      new Request('http://localhost/api/dj-tools/dig-this/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-llm-api-key': 'sk-test' },
        body: JSON.stringify({ provider: 'unsupported-llm', mode: 'vibe', prompt: 'House' }),
      })
    );
    expect(badProvider.status).toBe(400);

    const badMode = await POST(
      new Request('http://localhost/api/dj-tools/dig-this/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-llm-api-key': 'sk-test' },
        body: JSON.stringify({ provider: 'openai', mode: 'invalid-mode' }),
      })
    );
    expect(badMode.status).toBe(400);

    const missingTrack = await POST(
      new Request('http://localhost/api/dj-tools/dig-this/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-llm-api-key': 'sk-test' },
        body: JSON.stringify({ provider: 'openai', mode: 'transitions' }),
      })
    );
    expect(missingTrack.status).toBe(400);

    const abortErr = new Error('aborted');
    abortErr.name = 'AbortError';
    runDigThisAi.mockRejectedValueOnce(abortErr);
    const timeoutRes = await POST(
      new Request('http://localhost/api/dj-tools/dig-this/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-llm-api-key': 'sk-test' },
        body: JSON.stringify({
          provider: 'openai',
          mode: 'transitions',
          track: { title: 'Glue', artist: 'Bicep' },
          labels: ['Ninja Tune'],
          tags: ['house'],
          credits: [{ name: 'Bicep' }],
        }),
      })
    );
    expect(timeoutRes.status).toBe(502);
    expect((await timeoutRes.json()).error).toMatch(/timed out/i);

    runDigThisAi.mockRejectedValueOnce(new Error('Provider 401 unauthorized'));
    const errRes = await POST(
      new Request('http://localhost/api/dj-tools/dig-this/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-llm-api-key': 'sk-test' },
        body: JSON.stringify({ provider: 'openai', mode: 'liner-notes', prompt: 'Warp Records' }),
      })
    );
    expect(errRes.status).toBe(502);
    expect((await errRes.json()).error).toContain('Provider 401');
  });
});
