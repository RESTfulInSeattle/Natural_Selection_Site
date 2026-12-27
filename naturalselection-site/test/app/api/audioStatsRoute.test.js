import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { GET, POST } from '@/app/api/audio-stats/route';
import { resetStatsStore } from '@/lib/audioStatsStore';

function makePostRequest(payload) {
  return new Request('http://localhost:3000/api/audio-stats', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: typeof payload === 'string' ? payload : JSON.stringify(payload),
  });
}

describe('/api/audio-stats route', () => {
  let tempDir;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ns-audio-route-'));
    process.env.AUDIO_STATS_FILE = path.join(tempDir, 'stats.json');
    resetStatsStore();
  });

  afterEach(() => {
    delete process.env.AUDIO_STATS_FILE;
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('returns initial stats via GET', async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.activeListeners).toBe(0);
    expect(data.plays).toEqual({});
    expect(res.headers.get('Cache-Control')).toContain('no-store');
  });

  it('tracks play, heartbeat, and leave via POST', async () => {
    const playRes = await POST(
      makePostRequest({ action: 'play', trackId: 'just-do-you', sessionId: 'sess-a' })
    );
    expect(playRes.status).toBe(200);
    const playData = await playRes.json();
    expect(playData.plays['just-do-you']).toBe(1);
    expect(playData.activeListeners).toBe(1);

    const hbRes = await POST(
      makePostRequest({ action: 'heartbeat', trackId: 'just-do-you', sessionId: 'sess-a' })
    );
    expect(hbRes.status).toBe(200);
    expect((await hbRes.json()).activeListeners).toBe(1);

    const leaveRes = await POST(makePostRequest({ action: 'leave', sessionId: 'sess-a' }));
    expect(leaveRes.status).toBe(200);
    expect((await leaveRes.json()).activeListeners).toBe(0);

    const dlRes = await POST(makePostRequest({ action: 'download', trackId: 'just-do-you' }));
    expect(dlRes.status).toBe(200);
    expect((await dlRes.json()).downloads['just-do-you']).toBe(1);
  });

  it('rejects malformed or incomplete POST payloads', async () => {
    expect((await POST(makePostRequest('not-json'))).status).toBe(400);
    expect((await POST(makePostRequest({ action: 'bogus' }))).status).toBe(400);
    expect((await POST(makePostRequest({ action: 'play' }))).status).toBe(400);
    expect((await POST(makePostRequest({ action: 'download' }))).status).toBe(400);
    expect((await POST(makePostRequest({ action: 'heartbeat' }))).status).toBe(400);
    expect((await POST(makePostRequest({ action: 'leave' }))).status).toBe(400);
  });
});
