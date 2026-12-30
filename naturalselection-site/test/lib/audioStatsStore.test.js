import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  LISTENER_TTL_MS,
  S3_STATS_FLUSH_INTERVAL_MS,
  STATS_READ_CACHE_TTL_MS,
  sanitizeId,
  validateAction,
  validateDjToolEvent,
  getStatsSnapshot,
  recordPlay,
  recordDownload,
  recordHeartbeat,
  recordLeave,
  recordDjToolUsage,
  resetStatsStore,
} from '@/lib/audioStatsStore';

describe('audioStatsStore', () => {
  let tempDir;
  let tempFile;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ns-audio-stats-'));
    tempFile = path.join(tempDir, 'stats.json');
    process.env.AUDIO_STATS_FILE = tempFile;
    delete process.env.AWS_ACCESS_KEY_ID;
    delete process.env.AWS_SECRET_ACCESS_KEY;
    delete process.env.AUDIO_STATS_DISABLE_S3;
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    delete process.env.KV_REST_API_URL;
    delete process.env.KV_REST_API_TOKEN;
    resetStatsStore();
  });

  afterEach(() => {
    delete process.env.AUDIO_STATS_FILE;
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    vi.restoreAllMocks();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('validates ids and actions', () => {
    expect(sanitizeId(' track-1 ')).toBe('track-1');
    expect(sanitizeId('bad\u0000id')).toBe('badid');
    expect(sanitizeId('')).toBeNull();
    expect(sanitizeId(123)).toBeNull();
    expect(sanitizeId('a'.repeat(201))).toBeNull();

    expect(validateAction('play')).toBe('play');
    expect(validateAction('heartbeat')).toBe('heartbeat');
    expect(validateAction('leave')).toBe('leave');
    expect(validateAction('delete')).toBeNull();
    expect(validateAction(null)).toBeNull();
  });

  it('records plays, tracks active listeners, prunes stale sessions, and persists to disk', async () => {
    const t0 = 1_000_000;
    const snap1 = await recordPlay('mix-a', 'session-1', t0);
    expect(snap1.plays['mix-a']).toBe(1);
    expect(snap1.activeListeners).toBe(1);
    expect(snap1.activeByTrack['mix-a']).toBe(1);
    expect(snap1.storage).toBe('file');
    expect(fs.existsSync(tempFile)).toBe(true);

    const snap2 = await recordPlay('mix-a', 'session-2', t0 + 1000);
    expect(snap2.plays['mix-a']).toBe(2);
    expect(snap2.activeListeners).toBe(2);

    // Heartbeat refreshes session-1 while session-2 expires
    const snap3 = await recordHeartbeat('session-1', 'mix-b', t0 + LISTENER_TTL_MS - 1000);
    expect(snap3.activeListeners).toBe(2);
    expect(snap3.activeByTrack['mix-b']).toBe(1);

    const snap4 = await getStatsSnapshot(t0 + LISTENER_TTL_MS + 2000);
    expect(snap4.activeListeners).toBe(1);
    expect(snap4.activeByTrack['mix-b']).toBe(1);
    expect(snap4.activeByTrack['mix-a']).toBeUndefined();

    // Leave removes immediately
    const snap5 = await recordLeave('session-1', t0 + LISTENER_TTL_MS + 3000);
    expect(snap5.activeListeners).toBe(0);

    // Reloading fresh global state hydrates persisted play counts from disk
    delete globalThis.__nsAudioStats;
    const reloaded = await getStatsSnapshot(t0 + LISTENER_TTL_MS + 4000);
    expect(reloaded.plays['mix-a']).toBe(2);
  });

  it('rejects invalid arguments', async () => {
    await expect(recordPlay('')).rejects.toThrow('Invalid trackId');
    await expect(recordHeartbeat('')).rejects.toThrow('Invalid sessionId');
    await expect(recordLeave('')).rejects.toThrow('Invalid sessionId');
  });

  it('falls back to memory cleanly when disk write fails', async () => {
    vi.spyOn(fs, 'mkdirSync').mockImplementation(() => {
      throw new Error('EROFS');
    });
    const snap = await recordPlay('mix-ro', 's-1');
    expect(snap.plays['mix-ro']).toBe(1);
    expect(snap.storage).toBe('memory');
  });

  it('uses KV REST pipeline when configured and falls back on error', async () => {
    process.env.UPSTASH_REDIS_REST_URL = 'https://kv.example.com/';
    process.env.UPSTASH_REDIS_REST_TOKEN = 'secret-token';

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
      const body = JSON.parse(init.body);
      // Write pipeline calls return ok; snapshot pipeline returns structured replies
      if (body.length === 5) {
        return {
          ok: true,
          json: async () => [
            { result: ['stale-sess'] },
            { result: 1 },
            { result: 1 },
            { result: ['mix-kv', '7'] },
            { result: ['sess-1', 'mix-kv', 'stale-sess', 'old-mix'] },
          ],
        };
      }
      return { ok: true, json: async () => body.map(() => ({ result: 1 })) };
    });

    const playSnap = await recordPlay('mix-kv', 'sess-1', 100_000);
    expect(playSnap.storage).toBe('kv');
    expect(playSnap.plays['mix-kv']).toBe(7);
    expect(playSnap.activeListeners).toBe(1);
    expect(playSnap.activeByTrack['mix-kv']).toBe(1);
    expect(playSnap.activeByTrack['old-mix']).toBeUndefined();

    await recordHeartbeat('sess-1', 'mix-kv', 101_000);
    await recordLeave('sess-1', 102_000);
    expect(fetchSpy).toHaveBeenCalled();

    // Verify graceful fallback on KV error
    fetchSpy.mockResolvedValueOnce({ ok: false, status: 500 });
    const fallbackSnap = await getStatsSnapshot(103_000);
    expect(fallbackSnap.storage).toBe('file');
  });

  it('records downloads, accumulates listeningSeconds, and hydrates/flushes with S3 when configured', async () => {
    const t0 = 2_000_000;
    await recordPlay('mix-s3', 'sess-s3', t0);
    await recordHeartbeat('sess-s3', 'mix-s3', t0 + 20_000);
    const dlSnap = await recordDownload('mix-s3', t0 + 25_000);
    expect(dlSnap.downloads['mix-s3']).toBe(1);
    expect(dlSnap.listeningSeconds['mix-s3']).toBe(20);
    expect(dlSnap.recentEvents.length).toBeGreaterThanOrEqual(2);

    await expect(recordDownload('')).rejects.toThrow('Invalid trackId');

    // Test S3 hydration & flush
    process.env.AWS_ACCESS_KEY_ID = 'AKIAEXAMPLE';
    process.env.AWS_SECRET_ACCESS_KEY = 'SECRETEXAMPLE';
    delete process.env.AUDIO_STATS_DISABLE_S3;
    delete globalThis.__nsAudioStats;

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          plays: { 's3-hydrated': 12 },
          downloads: { 's3-hydrated': 3 },
          listeningSeconds: { 's3-hydrated': 600 },
          lastPlayedAt: { 's3-hydrated': '2026-12-24T00:00:00.000Z' },
          dailyPlays: { '2026-12-24': 12 },
        }),
      })
      .mockResolvedValue({ ok: true, status: 200 });

    const hydrated = await recordPlay('s3-hydrated', 'sess-2', t0 + 60_000);
    expect(hydrated.plays['s3-hydrated']).toBe(13);
    expect(hydrated.downloads['s3-hydrated']).toBe(3);
    expect(hydrated.storage).toBe('s3');

    await recordLeave('sess-2', t0 + 70_000);
    expect(fetchSpy).toHaveBeenCalled();

    delete process.env.AWS_ACCESS_KEY_ID;
    delete process.env.AWS_SECRET_ACCESS_KEY;
  });

  it('re-hydrates stale serverless instances on forceRefresh / TTL expiry and resolves S3 412 CAS conflicts without losing plays', async () => {
    process.env.AWS_ACCESS_KEY_ID = 'AKIAEXAMPLE';
    process.env.AWS_SECRET_ACCESS_KEY = 'SECRETEXAMPLE';

    // Simulated remote S3 object shared across separate serverless Lambda instances
    let remoteS3Doc = null;
    let remoteVersion = 0;
    let injectConflictOnce = false;

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init = {}) => {
      const method = (init.method || 'GET').toUpperCase();
      if (method === 'GET') {
        if (!remoteS3Doc) {
          return {
            ok: false,
            status: 404,
            headers: new Headers(),
          };
        }
        return {
          ok: true,
          status: 200,
          headers: new Headers({ etag: `"v${remoteVersion}"` }),
          json: async () => JSON.parse(JSON.stringify(remoteS3Doc)),
        };
      }

      if (method === 'PUT') {
        const ifMatch = init.headers?.['If-Match'] || null;
        const ifNoneMatch = init.headers?.['If-None-Match'] || null;

        if (injectConflictOnce) {
          injectConflictOnce = false;
          // Simulate another Lambda writing a play for a different track concurrently
          remoteVersion += 1;
          remoteS3Doc = {
            ...(remoteS3Doc || {}),
            plays: { ...(remoteS3Doc?.plays || {}), 'concurrent-track': 1 },
          };
          return {
            ok: false,
            status: 412,
            headers: new Headers(),
          };
        }

        if (ifNoneMatch === '*' && remoteS3Doc !== null) {
          return { ok: false, status: 412, headers: new Headers() };
        }
        if (ifMatch && ifMatch !== `"v${remoteVersion}"`) {
          return { ok: false, status: 412, headers: new Headers() };
        }

        remoteVersion += 1;
        remoteS3Doc = JSON.parse(Buffer.from(init.body).toString('utf8'));
        return {
          ok: true,
          status: 200,
          headers: new Headers({ etag: `"v${remoteVersion}"` }),
        };
      }

      return { ok: false, status: 405 };
    });

    const t0 = 5_000_000;

    // 1. Admin instance opens /musicadmin first when S3 has 0 plays
    const initialAdminSnap = await getStatsSnapshot({ now: t0, forceRefresh: true });
    expect(initialAdminSnap.plays).toEqual({});
    expect(initialAdminSnap.storage).toBe('s3');
    const savedAdminInstanceState = globalThis.__nsAudioStats;

    // 2. Separate serverless instance handles POST /api/audio-stats for "We Like It Hot" (the-soul-purpose-1)
    delete globalThis.__nsAudioStats;
    const playSnap = await recordPlay('the-soul-purpose-1', 'tab-listener-1', t0 + 1_000);
    expect(playSnap.plays['the-soul-purpose-1']).toBe(1);
    expect(playSnap.activeListeners).toBe(1);

    // Batch heartbeat within 30s does NOT trigger an extra S3 PUT yet, then flushes after 30s
    const vAfterPlay = remoteVersion;
    await recordHeartbeat('tab-listener-1', 'the-soul-purpose-1', t0 + 15_000);
    expect(remoteVersion).toBe(vAfterPlay);
    await recordHeartbeat(
      'tab-listener-1',
      'the-soul-purpose-1',
      t0 + 1_000 + S3_STATS_FLUSH_INTERVAL_MS + 1_000
    );
    expect(remoteVersion).toBe(vAfterPlay + 1);

    // 3. Concurrent write triggers 412 CAS retry and preserves BOTH plays
    injectConflictOnce = true;
    const casSnap = await recordPlay('the-soul-purpose-1', 'tab-listener-2', t0 + 35_000);
    expect(casSnap.plays['the-soul-purpose-1']).toBe(2);
    expect(casSnap.plays['concurrent-track']).toBe(1);

    // 4. Restore the warm Admin instance memory and refresh (/api/musicadmin/stats uses forceRefresh: true)
    globalThis.__nsAudioStats = savedAdminInstanceState;
    const refreshedAdminSnap = await getStatsSnapshot({ now: t0 + 36_000, forceRefresh: true });
    expect(refreshedAdminSnap.plays['the-soul-purpose-1']).toBe(2);
    expect(refreshedAdminSnap.plays['concurrent-track']).toBe(1);
    expect(refreshedAdminSnap.activeListeners).toBe(2);
    expect(refreshedAdminSnap.activeByTrack['the-soul-purpose-1']).toBe(2);

    // 5. Public GET also refreshes automatically after STATS_READ_CACHE_TTL_MS without forceRefresh
    remoteVersion += 1;
    remoteS3Doc.plays['the-soul-purpose-1'] = 3;
    const publicTtlSnap = await getStatsSnapshot(
      t0 + 36_000 + STATS_READ_CACHE_TTL_MS + 500
    );
    expect(publicTtlSnap.plays['the-soul-purpose-1']).toBe(3);

    delete process.env.AWS_ACCESS_KEY_ID;
    delete process.env.AWS_SECRET_ACCESS_KEY;
  });

  it('surfaces storageError when S3 fails and falls back to disk gracefully', async () => {
    process.env.AWS_ACCESS_KEY_ID = 'AKIAEXAMPLE';
    process.env.AWS_SECRET_ACCESS_KEY = 'SECRETEXAMPLE';

    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: false,
      status: 403,
      headers: new Headers(),
    });

    const snap = await recordPlay('the-soul-purpose-1', 'sess-err', 9_000_000);
    expect(snap.plays['the-soul-purpose-1']).toBe(1);
    expect(snap.storage).toBe('file');
    expect(snap.storageError).toContain('403');

    // Also cover S3 failure paths on recordDownload, recordHeartbeat, recordLeave, and getStatsSnapshot
    const dlErrSnap = await recordDownload('the-soul-purpose-1', 9_001_000);
    expect(dlErrSnap.downloads['the-soul-purpose-1']).toBe(1);

    const hbErrSnap = await recordHeartbeat('sess-err', 'the-soul-purpose-1', 9_040_000);
    expect(hbErrSnap.listeningSeconds['the-soul-purpose-1']).toBeGreaterThan(0);

    const leaveErrSnap = await recordLeave('sess-err', 9_045_000);
    expect(leaveErrSnap.activeListeners).toBe(0);

    const getErrSnap = await getStatsSnapshot({ now: 9_060_000, forceRefresh: true });
    expect(getErrSnap.plays['the-soul-purpose-1']).toBe(1);

    delete process.env.AWS_ACCESS_KEY_ID;
    delete process.env.AWS_SECRET_ACCESS_KEY;
  });

  it('records downloads and parses recentEvents over KV pipeline and falls back on write failure', async () => {
    process.env.UPSTASH_REDIS_REST_URL = 'https://kv.example.com';
    process.env.UPSTASH_REDIS_REST_TOKEN = 'kv-token';

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
      const body = JSON.parse(init.body);
      if (body[0]?.[0] === 'HGETALL' && body.length >= 5) {
        return {
          ok: true,
          json: async () => [
            { result: ['track-kv', '2'] },
            { result: ['track-kv', '40'] },
            { result: ['track-kv', '2026-12-28T00:00:00.000Z'] },
            { result: ['2026-12-28', '5'] },
            {
              result: [
                JSON.stringify({
                  type: 'download',
                  trackId: 'track-kv',
                  timestamp: '2026-12-28T00:00:00.000Z',
                }),
                'malformed-json',
              ],
            },
          ],
        };
      }
      if (body[0]?.[0] === 'ZRANGEBYSCORE') {
        return {
          ok: true,
          json: async () => [
            { result: [] },
            { result: 0 },
            { result: 0 },
            { result: ['track-kv', '5'] },
            { result: [] },
          ],
        };
      }
      return { ok: true, json: async () => body.map(() => ({ result: 1 })) };
    });

    const dlSnap = await recordDownload('track-kv', 123_000);
    expect(dlSnap.storage).toBe('kv');
    expect(dlSnap.downloads['track-kv']).toBe(2);
    expect(dlSnap.recentEvents).toHaveLength(1);

    // KV failure on mutations gracefully falls back to local disk
    fetchSpy.mockRejectedValue(new Error('KV unreachable'));
    expect((await recordPlay('track-fb', 's-fb', 124_000)).storage).toBe('file');
    expect((await recordHeartbeat('s-fb', 'track-fb', 125_000)).storage).toBe('file');
    expect((await recordDownload('track-fb', 126_000)).storage).toBe('file');
    expect((await recordLeave('s-fb', 127_000)).storage).toBe('file');
  });

  it('records and persists DJ tool usage across dig-this and bpm-counter', async () => {
    expect(validateDjToolEvent('dig-this', 'search')).toEqual({
      toolId: 'dig-this',
      action: 'search',
    });
    expect(validateDjToolEvent('bpm-counter', 'invalid')).toBeNull();

    await expect(recordDjToolUsage('invalid-tool', 'search')).rejects.toThrow(
      'Invalid DJ tool event'
    );

    const t0 = Date.UTC(2026, 11, 29, 12, 0, 0);
    await recordDjToolUsage('dig-this', 'search', 'Inner City – Good Life', t0);
    await recordDjToolUsage('dig-this', 'dig', 'Inner City – Good Life', t0 + 1_000);
    const snap = await recordDjToolUsage('bpm-counter', 'tap-session', '124.0 BPM', t0 + 2_000);

    expect(snap.djTools.usage['dig-this:search']).toBe(1);
    expect(snap.djTools.usage['dig-this:dig']).toBe(1);
    expect(snap.djTools.usage['bpm-counter:tap-session']).toBe(1);
    expect(snap.djTools.daily['2026-12-29']).toBe(3);
    expect(snap.djTools.lastUsedAt['dig-this']).toBe(new Date(t0 + 1_000).toISOString());
    expect(snap.djTools.recentEvents).toHaveLength(3);
    expect(snap.djTools.recentEvents[0]).toMatchObject({
      toolId: 'bpm-counter',
      action: 'tap-session',
      label: '124.0 BPM',
    });

    // Reset in-memory state and confirm persistence from disk
    resetStatsStore();
    const reloaded = await getStatsSnapshot({ now: t0 + 5_000, forceRefresh: true });
    expect(reloaded.djTools.usage['dig-this:search']).toBe(1);
    expect(reloaded.djTools.usage['bpm-counter:tap-session']).toBe(1);
  });
});
