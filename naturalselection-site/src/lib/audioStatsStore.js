import fs from 'fs';
import path from 'path';

export const LISTENER_TTL_MS = 45_000;
export const HEARTBEAT_INTERVAL_MS = 20_000;

const PLAYS_KEY = 'ns:audio:plays';
const LISTENERS_ZSET_KEY = 'ns:audio:listeners';
const LISTENER_TRACKS_KEY = 'ns:audio:listener_tracks';
const VALID_ACTIONS = new Set(['play', 'heartbeat', 'leave']);

function getStoreFilePath() {
  return process.env.AUDIO_STATS_FILE || path.join(process.cwd(), '.data', 'audio-stats.json');
}

function getKvConfig() {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  if (url && token) {
    return { url: url.replace(/\/$/, ''), token };
  }
  return null;
}

export function sanitizeId(value, maxLength = 200) {
  if (typeof value !== 'string') return null;
  const cleaned = value.trim().replace(/[\u0000-\u001f\u007f]/g, '');
  if (!cleaned || cleaned.length > maxLength) return null;
  return cleaned;
}

export function validateAction(action) {
  return typeof action === 'string' && VALID_ACTIONS.has(action) ? action : null;
}

function getGlobalState() {
  if (!globalThis.__nsAudioStats) {
    globalThis.__nsAudioStats = {
      plays: {},
      activeSessions: new Map(), // sessionId -> { trackId: string | null, lastSeen: number }
      loadedFromDisk: false,
      fileWritable: true,
    };
  }
  return globalThis.__nsAudioStats;
}

function loadFromDiskIfNeeded(state) {
  if (state.loadedFromDisk) return;
  state.loadedFromDisk = true;
  const filePath = getStoreFilePath();
  try {
    if (!fs.existsSync(filePath)) return;
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.plays === 'object' && parsed.plays !== null) {
      const nextPlays = {};
      for (const [k, v] of Object.entries(parsed.plays)) {
        const cleanKey = sanitizeId(k);
        const count = Number(v);
        if (cleanKey && Number.isFinite(count) && count >= 0) {
          nextPlays[cleanKey] = Math.floor(count);
        }
      }
      state.plays = nextPlays;
    }
  } catch {
    // Ignore corrupt or inaccessible stats file and keep operating in memory
  }
}

function persistToDisk(state) {
  if (!state.fileWritable) return false;
  const filePath = getStoreFilePath();
  try {
    const dir = path.dirname(filePath);
    fs.mkdirSync(dir, { recursive: true });
    const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
    const payload = JSON.stringify({
      plays: state.plays,
      updatedAt: new Date().toISOString(),
    });
    fs.writeFileSync(tmpPath, payload, 'utf8');
    fs.renameSync(tmpPath, filePath);
    return true;
  } catch {
    state.fileWritable = false;
    return false;
  }
}

function pruneExpiredSessions(state, now = Date.now()) {
  const cutoff = now - LISTENER_TTL_MS;
  for (const [sessionId, entry] of state.activeSessions.entries()) {
    if (!entry || entry.lastSeen < cutoff) {
      state.activeSessions.delete(sessionId);
    }
  }
}

function buildLocalSnapshot(state, now = Date.now()) {
  pruneExpiredSessions(state, now);
  const activeByTrack = {};
  for (const entry of state.activeSessions.values()) {
    if (entry.trackId) {
      activeByTrack[entry.trackId] = (activeByTrack[entry.trackId] || 0) + 1;
    }
  }
  return {
    activeListeners: state.activeSessions.size,
    plays: { ...state.plays },
    activeByTrack,
    updatedAt: new Date(now).toISOString(),
    storage: state.fileWritable ? 'file' : 'memory',
  };
}

async function runKvPipeline(kv, commands) {
  const response = await fetch(`${kv.url}/pipeline`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${kv.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(commands),
    cache: 'no-store',
  });
  if (!response.ok) {
    throw new Error(`KV pipeline failed with status ${response.status}`);
  }
  return response.json();
}

function parseHashReply(raw) {
  const result = {};
  if (Array.isArray(raw)) {
    for (let i = 0; i < raw.length; i += 2) {
      if (raw[i] !== undefined && raw[i + 1] !== undefined) {
        result[String(raw[i])] = raw[i + 1];
      }
    }
  } else if (raw && typeof raw === 'object') {
    Object.assign(result, raw);
  }
  return result;
}

function parseKvPlays(raw) {
  const entries = parseHashReply(raw);
  const plays = {};
  for (const [key, value] of Object.entries(entries)) {
    const count = Number(value);
    if (Number.isFinite(count) && count >= 0) {
      plays[key] = Math.floor(count);
    }
  }
  return plays;
}

async function getKvSnapshot(kv, now = Date.now()) {
  const cutoff = now - LISTENER_TTL_MS;
  const results = await runKvPipeline(kv, [
    ['ZRANGEBYSCORE', LISTENERS_ZSET_KEY, '-inf', String(cutoff)],
    ['ZREMRANGEBYSCORE', LISTENERS_ZSET_KEY, '-inf', String(cutoff)],
    ['ZCARD', LISTENERS_ZSET_KEY],
    ['HGETALL', PLAYS_KEY],
    ['HGETALL', LISTENER_TRACKS_KEY],
  ]);

  const expiredIds = Array.isArray(results?.[0]?.result) ? results[0].result : [];
  if (expiredIds.length > 0) {
    await runKvPipeline(kv, [['HDEL', LISTENER_TRACKS_KEY, ...expiredIds]]);
  }

  const listenerCount = Number(results?.[2]?.result) || 0;
  const plays = parseKvPlays(results?.[3]?.result);
  const trackMap = parseHashReply(results?.[4]?.result);
  const expiredSet = new Set(expiredIds);
  const activeByTrack = {};
  for (const [sessionId, trackId] of Object.entries(trackMap)) {
    if (!expiredSet.has(sessionId) && trackId) {
      activeByTrack[trackId] = (activeByTrack[trackId] || 0) + 1;
    }
  }

  return {
    activeListeners: listenerCount,
    plays,
    activeByTrack,
    updatedAt: new Date(now).toISOString(),
    storage: 'kv',
  };
}

export async function getStatsSnapshot(now = Date.now()) {
  const kv = getKvConfig();
  if (kv) {
    try {
      return await getKvSnapshot(kv, now);
    } catch {
      // Fall back to local store if KV is temporarily unreachable
    }
  }

  const state = getGlobalState();
  loadFromDiskIfNeeded(state);
  return buildLocalSnapshot(state, now);
}

export async function recordPlay(trackId, sessionId = null, now = Date.now()) {
  const cleanTrackId = sanitizeId(trackId);
  if (!cleanTrackId) {
    throw new Error('Invalid trackId');
  }
  const cleanSessionId = sessionId ? sanitizeId(sessionId, 128) : null;

  const kv = getKvConfig();
  if (kv) {
    try {
      const commands = [['HINCRBY', PLAYS_KEY, cleanTrackId, 1]];
      if (cleanSessionId) {
        commands.push(['ZADD', LISTENERS_ZSET_KEY, now, cleanSessionId]);
        commands.push(['HSET', LISTENER_TRACKS_KEY, cleanSessionId, cleanTrackId]);
      }
      await runKvPipeline(kv, commands);
      return await getKvSnapshot(kv, now);
    } catch {
      // Fall back to local store
    }
  }

  const state = getGlobalState();
  loadFromDiskIfNeeded(state);
  state.plays[cleanTrackId] = (state.plays[cleanTrackId] || 0) + 1;
  if (cleanSessionId) {
    state.activeSessions.set(cleanSessionId, { trackId: cleanTrackId, lastSeen: now });
  }
  persistToDisk(state);
  return buildLocalSnapshot(state, now);
}

export async function recordHeartbeat(sessionId, trackId = null, now = Date.now()) {
  const cleanSessionId = sanitizeId(sessionId, 128);
  if (!cleanSessionId) {
    throw new Error('Invalid sessionId');
  }
  const cleanTrackId = trackId ? sanitizeId(trackId) : null;

  const kv = getKvConfig();
  if (kv) {
    try {
      const commands = [['ZADD', LISTENERS_ZSET_KEY, now, cleanSessionId]];
      if (cleanTrackId) {
        commands.push(['HSET', LISTENER_TRACKS_KEY, cleanSessionId, cleanTrackId]);
      }
      await runKvPipeline(kv, commands);
      return await getKvSnapshot(kv, now);
    } catch {
      // Fall back to local store
    }
  }

  const state = getGlobalState();
  loadFromDiskIfNeeded(state);
  state.activeSessions.set(cleanSessionId, {
    trackId: cleanTrackId,
    lastSeen: now,
  });
  return buildLocalSnapshot(state, now);
}

export async function recordLeave(sessionId, now = Date.now()) {
  const cleanSessionId = sanitizeId(sessionId, 128);
  if (!cleanSessionId) {
    throw new Error('Invalid sessionId');
  }

  const kv = getKvConfig();
  if (kv) {
    try {
      await runKvPipeline(kv, [
        ['ZREM', LISTENERS_ZSET_KEY, cleanSessionId],
        ['HDEL', LISTENER_TRACKS_KEY, cleanSessionId],
      ]);
      return await getKvSnapshot(kv, now);
    } catch {
      // Fall back to local store
    }
  }

  const state = getGlobalState();
  loadFromDiskIfNeeded(state);
  state.activeSessions.delete(cleanSessionId);
  return buildLocalSnapshot(state, now);
}

export function resetStatsStore() {
  globalThis.__nsAudioStats = {
    plays: {},
    activeSessions: new Map(),
    loadedFromDisk: true,
    fileWritable: true,
  };
}
