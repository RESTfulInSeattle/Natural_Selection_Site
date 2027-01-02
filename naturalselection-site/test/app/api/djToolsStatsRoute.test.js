import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { POST } from '@/app/api/dj-tools/stats/route';
import { getStatsSnapshot, resetStatsStore } from '@/lib/audioStatsStore';
import { trackDjToolUsage, DJ_TOOLS_STATS_ENDPOINT } from '@/lib/djToolsStats';

describe('/api/dj-tools/stats route', () => {
  let tempDir;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ns-dj-tools-stats-'));
    process.env.AUDIO_STATS_FILE = path.join(tempDir, 'stats.json');
    process.env.AUDIO_STATS_DISABLE_S3 = '1';
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    resetStatsStore();
  });

  afterEach(() => {
    resetStatsStore();
    fs.rmSync(tempDir, { recursive: true, force: true });
    delete process.env.AUDIO_STATS_FILE;
    delete process.env.AUDIO_STATS_DISABLE_S3;
  });

  it('returns 400 on invalid JSON payload', async () => {
    const req = new Request('http://localhost:3000/api/dj-tools/stats', {
      method: 'POST',
      body: '{invalid-json',
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it('returns 400 on invalid toolId or action', async () => {
    const req = new Request('http://localhost:3000/api/dj-tools/stats', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ toolId: 'unknown-tool', action: 'tap-session' }),
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it('records valid BPM Counter and Dig This usage events and persists them', async () => {
    const req1 = new Request('http://localhost:3000/api/dj-tools/stats', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        toolId: 'bpm-counter',
        action: 'tap-session',
        label: '124.0 BPM',
      }),
    });
    const res1 = await POST(req1);
    expect(res1.status).toBe(200);
    const body1 = await res1.json();
    expect(body1.ok).toBe(true);
    expect(body1.djTools.usage['bpm-counter:tap-session']).toBe(1);

    const req2 = new Request('http://localhost:3000/api/dj-tools/stats', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        toolId: 'bpm-counter',
        action: 'log-bpm',
        label: '124 BPM (House Crate)',
      }),
    });
    const res2 = await POST(req2);
    expect(res2.status).toBe(200);

    const snapshot = await getStatsSnapshot({ forceRefresh: true });
    expect(snapshot.djTools.usage['bpm-counter:tap-session']).toBe(1);
    expect(snapshot.djTools.usage['bpm-counter:log-bpm']).toBe(1);
    expect(snapshot.djTools.recentEvents).toHaveLength(2);
    expect(snapshot.djTools.recentEvents[0].label).toBe('124 BPM (House Crate)');

    // Event without optional label
    const req3 = new Request('http://localhost:3000/api/dj-tools/stats', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ toolId: 'dig-this', action: 'search' }),
    });
    expect((await POST(req3)).status).toBe(200);
  });

  it('tracks client usage fire-and-forget and swallows network/runtime errors', () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce({ ok: true })
      .mockRejectedValueOnce(new Error('offline'))
      .mockImplementationOnce(() => {
        throw new Error('sync throw');
      });

    trackDjToolUsage('bpm-counter', 'tap-session', '120 BPM');
    expect(fetchSpy).toHaveBeenCalledWith(
      DJ_TOOLS_STATS_ENDPOINT,
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ toolId: 'bpm-counter', action: 'tap-session', label: '120 BPM' }),
      })
    );

    trackDjToolUsage('dig-this', 'search');
    trackDjToolUsage('find-on-bandcamp', 'resolve');
    fetchSpy.mockRestore();
  });
});
