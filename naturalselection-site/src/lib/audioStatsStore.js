import fs from 'fs';
import path from 'path';
import { getS3Config, getS3Json, putS3Json } from '@/lib/s3Client';

export const LISTENER_TTL_MS = 45_000;
export const HEARTBEAT_INTERVAL_MS = 20_000;
export const S3_STATS_KEY = '_analytics/audio-stats.json';
export const S3_STATS_FLUSH_INTERVAL_MS = 30_000;
const DAILY_RETENTION_DAYS = 90;
const RECENT_EVENTS_LIMIT = 50;

const PLAYS_KEY = 'ns:audio:plays';
const DOWNLOADS_KEY = 'ns:audio:downloads';
const LISTEN_SECONDS_KEY = 'ns:audio:listen_seconds';
const LAST_PLAYED_KEY = 'ns:audio:last_played';
const DAILY_PLAYS_KEY = 'ns:audio:daily_plays';
const LISTENERS_ZSET_KEY = 'ns:audio:listeners';
const LISTENER_TRACKS_KEY = 'ns:audio:listener_tracks';
const VALID_ACTIONS = new Set(['play', 'heartbeat', 'leave', 'download']);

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

function isS3StatsEnabled() {
  if (process.env.AUDIO_STATS_DISABLE_S3 === '1') return false;
  return getS3Config().configured;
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

function formatDayKey(timestampMs = Date.now()) {
  return new Date(timestampMs).toISOString().slice(0, 10); // YYYY-MM-DD (UTC)
}

function sanitizeCounterMap(obj) {
  const out = {};
  if (!obj || typeof obj !== 'object') return out;
  for (const [k, v] of Object.entries(obj)) {
    const cleanKey = sanitizeId(k);
    const num = Number(v);
    if (cleanKey && Number.isFinite(num) && num >= 0) {
      out[cleanKey] = Math.floor(num);
    }
  }
  return out;
}

function sanitizeTimestampMap(obj) {
  const out = {};
  if (!obj || typeof obj !== 'object') return out;
  for (const [k, v] of Object.entries(obj)) {
    const cleanKey = sanitizeId(k);
    if (cleanKey && typeof v === 'string' && v.length <= 40) {
      out[cleanKey] = v;
    }
  }
  return out;
}

function pruneDailyPlays(dailyPlays) {
  if (!dailyPlays || typeof dailyPlays !== 'object') return {};
  const entries = Object.entries(dailyPlays)
    .filter(([day, count]) => /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(Number(count)))
    .sort(([a], [b]) => a.localeCompare(b));
  const sliced = entries.slice(-DAILY_RETENTION_DAYS);
  const out = {};
  for (const [day, count] of sliced) {
    out[day] = Math.max(0, Math.floor(Number(count)));
  }
  return out;
}

function getGlobalState() {
  if (!globalThis.__nsAudioStats) {
    globalThis.__nsAudioStats = {
      plays: {},
      downloads: {},
      listeningSeconds: {},
      lastPlayedAt: {},
      dailyPlays: {},
      recentEvents: [],
      activeSessions: new Map(), // sessionId -> { trackId: string | null, lastSeen: number }
      loadedFromDisk: false,
      loadedFromS3: false,
      fileWritable: true,
      lastS3FlushAt: 0,
      s3Dirty: false,
      storageBackend: null,
    };
  }
  return globalThis.__nsAudioStats;
}

function applyParsedPersistedState(state, parsed) {
  if (!parsed || typeof parsed !== 'object') return;
  if (parsed.plays) {
    const incomingPlays = sanitizeCounterMap(parsed.plays);
    for (const [k, v] of Object.entries(incomingPlays)) {
      state.plays[k] = Math.max(state.plays[k] || 0, v);
    }
  }
  if (parsed.downloads) {
    const incomingDownloads = sanitizeCounterMap(parsed.downloads);
    for (const [k, v] of Object.entries(incomingDownloads)) {
      state.downloads[k] = Math.max(state.downloads[k] || 0, v);
    }
  }
  if (parsed.listeningSeconds) {
    const incomingSeconds = sanitizeCounterMap(parsed.listeningSeconds);
    for (const [k, v] of Object.entries(incomingSeconds)) {
      state.listeningSeconds[k] = Math.max(state.listeningSeconds[k] || 0, v);
    }
  }
  if (parsed.lastPlayedAt) {
    Object.assign(state.lastPlayedAt, sanitizeTimestampMap(parsed.lastPlayedAt));
  }
  if (parsed.dailyPlays) {
    const incomingDaily = pruneDailyPlays(parsed.dailyPlays);
    for (const [day, count] of Object.entries(incomingDaily)) {
      state.dailyPlays[day] = Math.max(state.dailyPlays[day] || 0, count);
    }
  }
  if (Array.isArray(parsed.recentEvents) && state.recentEvents.length === 0) {
    state.recentEvents = parsed.recentEvents.slice(0, RECENT_EVENTS_LIMIT);
  }
}

function loadFromDiskIfNeeded(state) {
  if (state.loadedFromDisk) return;
  state.loadedFromDisk = true;
  const filePath = getStoreFilePath();
  try {
    if (!fs.existsSync(filePath)) return;
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    applyParsedPersistedState(state, parsed);
  } catch {
    // Ignore corrupt or inaccessible stats file and keep operating in memory
  }
}

async function hydrateFromS3IfNeeded(state) {
  if (state.loadedFromS3 || !isS3StatsEnabled()) return;
  state.loadedFromS3 = true;
  try {
    const s3Cfg = getS3Config();
    const s3Data = await getS3Json({
      bucket: s3Cfg.primaryBucket,
      key: S3_STATS_KEY,
    });
    if (s3Data) {
      applyParsedPersistedState(state, s3Data);
    }
    state.storageBackend = 's3';
  } catch {
    // Fall back gracefully if S3 object isn't accessible yet
  }
}

function serializePersistedPayload(state, now = Date.now()) {
  return {
    plays: state.plays,
    downloads: state.downloads,
    listeningSeconds: state.listeningSeconds,
    lastPlayedAt: state.lastPlayedAt,
    dailyPlays: pruneDailyPlays(state.dailyPlays),
    recentEvents: state.recentEvents.slice(0, RECENT_EVENTS_LIMIT),
    updatedAt: new Date(now).toISOString(),
  };
}

function persistToDisk(state, now = Date.now()) {
  if (!state.fileWritable) return false;
  const filePath = getStoreFilePath();
  try {
    const dir = path.dirname(filePath);
    fs.mkdirSync(dir, { recursive: true });
    const tmpPath = `${filePath}.${process.pid}.${now}.tmp`;
    const payload = JSON.stringify(serializePersistedPayload(state, now));
    fs.writeFileSync(tmpPath, payload, 'utf8');
    fs.renameSync(tmpPath, filePath);
    return true;
  } catch {
    state.fileWritable = false;
    return false;
  }
}

async function maybeFlushToS3(state, { force = false, now = Date.now() } = {}) {
  if (!isS3StatsEnabled() || !state.s3Dirty) return false;
  if (!force && state.lastS3FlushAt > 0 && now - state.lastS3FlushAt < S3_STATS_FLUSH_INTERVAL_MS) {
    return false;
  }

  try {
    const s3Cfg = getS3Config();
    state.lastS3FlushAt = now;
    state.s3Dirty = false;
    await putS3Json({
      bucket: s3Cfg.primaryBucket,
      key: S3_STATS_KEY,
      data: serializePersistedPayload(state, now),
      cacheControl: 'no-cache, no-store, must-revalidate',
    });
    state.storageBackend = 's3';
    return true;
  } catch {
    state.s3Dirty = true;
    return false;
  }
}

function appendRecentEvent(state, type, trackId, now = Date.now()) {
  state.recentEvents = [
    {
      type,
      trackId,
      timestamp: new Date(now).toISOString(),
    },
    ...state.recentEvents,
  ].slice(0, RECENT_EVENTS_LIMIT);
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
  const storage =
    state.storageBackend === 's3'
      ? 's3'
      : state.fileWritable
        ? 'file'
        : 'memory';

  return {
    activeListeners: state.activeSessions.size,
    plays: { ...state.plays },
    downloads: { ...state.downloads },
    listeningSeconds: { ...state.listeningSeconds },
    lastPlayedAt: { ...state.lastPlayedAt },
    dailyPlays: pruneDailyPlays(state.dailyPlays),
    recentEvents: [...state.recentEvents],
    activeByTrack,
    updatedAt: new Date(now).toISOString(),
    storage,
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

function parseKvNumericHash(raw) {
  const entries = parseHashReply(raw);
  const counts = {};
  for (const [key, value] of Object.entries(entries)) {
    const count = Number(value);
    if (Number.isFinite(count) && count >= 0) {
      counts[key] = Math.floor(count);
    }
  }
  return counts;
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

  let downloads = {};
  let listeningSeconds = {};
  let lastPlayedAt = {};
  let dailyPlays = {};
  try {
    const extResults = await runKvPipeline(kv, [
      ['HGETALL', DOWNLOADS_KEY],
      ['HGETALL', LISTEN_SECONDS_KEY],
      ['HGETALL', LAST_PLAYED_KEY],
      ['HGETALL', DAILY_PLAYS_KEY],
    ]);
    downloads = parseKvNumericHash(extResults?.[0]?.result);
    listeningSeconds = parseKvNumericHash(extResults?.[1]?.result);
    lastPlayedAt = parseHashReply(extResults?.[2]?.result);
    dailyPlays = pruneDailyPlays(parseKvNumericHash(extResults?.[3]?.result));
  } catch {
    // Keep base snapshot working if extended hash fetch is mocked or unavailable
  }

  const listenerCount = Number(results?.[2]?.result) || 0;
  const plays = parseKvNumericHash(results?.[3]?.result);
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
    downloads,
    listeningSeconds,
    lastPlayedAt,
    dailyPlays,
    recentEvents: [],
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
      // Fall back to local/S3 store if KV is temporarily unreachable
    }
  }

  const state = getGlobalState();
  loadFromDiskIfNeeded(state);
  await hydrateFromS3IfNeeded(state);
  return buildLocalSnapshot(state, now);
}

export async function recordPlay(trackId, sessionId = null, now = Date.now()) {
  const cleanTrackId = sanitizeId(trackId);
  if (!cleanTrackId) {
    throw new Error('Invalid trackId');
  }
  const cleanSessionId = sessionId ? sanitizeId(sessionId, 128) : null;
  const dayKey = formatDayKey(now);
  const isoNow = new Date(now).toISOString();

  const kv = getKvConfig();
  if (kv) {
    try {
      const commands = [
        ['HINCRBY', PLAYS_KEY, cleanTrackId, 1],
        ['HINCRBY', DAILY_PLAYS_KEY, dayKey, 1],
        ['HSET', LAST_PLAYED_KEY, cleanTrackId, isoNow],
      ];
      if (cleanSessionId) {
        commands.push(['ZADD', LISTENERS_ZSET_KEY, now, cleanSessionId]);
        commands.push(['HSET', LISTENER_TRACKS_KEY, cleanSessionId, cleanTrackId]);
      }
      await runKvPipeline(kv, commands);
      return await getKvSnapshot(kv, now);
    } catch {
      // Fall back to local/S3 store
    }
  }

  const state = getGlobalState();
  loadFromDiskIfNeeded(state);
  await hydrateFromS3IfNeeded(state);

  state.plays[cleanTrackId] = (state.plays[cleanTrackId] || 0) + 1;
  state.dailyPlays[dayKey] = (state.dailyPlays[dayKey] || 0) + 1;
  state.lastPlayedAt[cleanTrackId] = isoNow;
  appendRecentEvent(state, 'play', cleanTrackId, now);

  if (cleanSessionId) {
    state.activeSessions.set(cleanSessionId, { trackId: cleanTrackId, lastSeen: now });
  }
  persistToDisk(state, now);
  state.s3Dirty = true;
  await maybeFlushToS3(state, { now });
  return buildLocalSnapshot(state, now);
}

export async function recordDownload(trackId, now = Date.now()) {
  const cleanTrackId = sanitizeId(trackId);
  if (!cleanTrackId) {
    throw new Error('Invalid trackId');
  }

  const kv = getKvConfig();
  if (kv) {
    try {
      await runKvPipeline(kv, [['HINCRBY', DOWNLOADS_KEY, cleanTrackId, 1]]);
      return await getKvSnapshot(kv, now);
    } catch {
      // Fall back to local/S3 store
    }
  }

  const state = getGlobalState();
  loadFromDiskIfNeeded(state);
  await hydrateFromS3IfNeeded(state);

  state.downloads[cleanTrackId] = (state.downloads[cleanTrackId] || 0) + 1;
  appendRecentEvent(state, 'download', cleanTrackId, now);
  persistToDisk(state, now);
  state.s3Dirty = true;
  await maybeFlushToS3(state, { now });
  return buildLocalSnapshot(state, now);
}

export async function recordHeartbeat(sessionId, trackId = null, now = Date.now()) {
  const cleanSessionId = sanitizeId(sessionId, 128);
  if (!cleanSessionId) {
    throw new Error('Invalid sessionId');
  }
  const cleanTrackId = trackId ? sanitizeId(trackId) : null;
  const heartbeatSeconds = Math.round(HEARTBEAT_INTERVAL_MS / 1000);

  const kv = getKvConfig();
  if (kv) {
    try {
      const commands = [['ZADD', LISTENERS_ZSET_KEY, now, cleanSessionId]];
      if (cleanTrackId) {
        commands.push(['HSET', LISTENER_TRACKS_KEY, cleanSessionId, cleanTrackId]);
        commands.push(['HINCRBY', LISTEN_SECONDS_KEY, cleanTrackId, heartbeatSeconds]);
      }
      await runKvPipeline(kv, commands);
      return await getKvSnapshot(kv, now);
    } catch {
      // Fall back to local/S3 store
    }
  }

  const state = getGlobalState();
  loadFromDiskIfNeeded(state);
  await hydrateFromS3IfNeeded(state);

  const prev = state.activeSessions.get(cleanSessionId);
  if (cleanTrackId) {
    const elapsedSec = prev
      ? Math.min(60, Math.max(1, Math.round((now - prev.lastSeen) / 1000)))
      : heartbeatSeconds;
    state.listeningSeconds[cleanTrackId] =
      (state.listeningSeconds[cleanTrackId] || 0) + elapsedSec;
    state.s3Dirty = true;
  }

  state.activeSessions.set(cleanSessionId, {
    trackId: cleanTrackId,
    lastSeen: now,
  });

  if (cleanTrackId) {
    persistToDisk(state, now);
    await maybeFlushToS3(state, { now });
  }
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
      // Fall back to local/S3 store
    }
  }

  const state = getGlobalState();
  loadFromDiskIfNeeded(state);
  await hydrateFromS3IfNeeded(state);
  state.activeSessions.delete(cleanSessionId);
  await maybeFlushToS3(state, { force: true, now });
  return buildLocalSnapshot(state, now);
}

export function resetStatsStore() {
  globalThis.__nsAudioStats = {
    plays: {},
    downloads: {},
    listeningSeconds: {},
    lastPlayedAt: {},
    dailyPlays: {},
    recentEvents: [],
    activeSessions: new Map(),
    loadedFromDisk: true,
    loadedFromS3: true,
    fileWritable: true,
    lastS3FlushAt: 0,
    s3Dirty: false,
    storageBackend: null,
  };
}
