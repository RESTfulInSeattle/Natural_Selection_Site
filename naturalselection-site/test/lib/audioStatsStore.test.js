import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  LISTENER_TTL_MS,
  sanitizeId,
  validateAction,
  getStatsSnapshot,
  recordPlay,
  recordHeartbeat,
  recordLeave,
  resetStatsStore,
} from '@/lib/audioStatsStore';

describe('audioStatsStore', () => {
  let tempDir;
  let tempFile;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ns-audio-stats-'));
    tempFile = path.join(tempDir, 'stats.json');
    process.env.AUDIO_STATS_FILE = tempFile;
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
});
