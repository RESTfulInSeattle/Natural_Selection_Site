import fs from 'fs';
import path from 'path';
import {
  getS3Config,
  getS3JsonWithMeta,
  putS3JsonWithMeta,
} from '@/lib/s3Client';

export const LISTENER_TTL_MS = 65_000;
export const HEARTBEAT_INTERVAL_MS = 20_000;
export const S3_STATS_KEY = '_analytics/audio-stats.json';
export const S3_STATS_FLUSH_INTERVAL_MS = 30_000;
export const STATS_READ_CACHE_TTL_MS = 5_000;
export const S3_CAS_MAX_RETRIES = 3;

const DAILY_RETENTION_DAYS = 90;
const RECENT_EVENTS_LIMIT = 50;

const PLAYS_KEY = 'ns:audio:plays';
const DOWNLOADS_KEY = 'ns:audio:downloads';
const LISTEN_SECONDS_KEY = 'ns:audio:listen_seconds';
const LAST_PLAYED_KEY = 'ns:audio:last_played';
const DAILY_PLAYS_KEY = 'ns:audio:daily_plays';
const RECENT_EVENTS_KEY = 'ns:audio:recent_events';
const LISTENERS_ZSET_KEY = 'ns:audio:listeners';
const LISTENER_TRACKS_KEY = 'ns:audio:listener_tracks';
const DJ_TOOLS_USAGE_KEY = 'ns:djtools:usage';
const DJ_TOOLS_DAILY_KEY = 'ns:djtools:daily';
const DJ_TOOLS_LAST_USED_KEY = 'ns:djtools:last_used';
const DJ_TOOLS_RECENT_EVENTS_KEY = 'ns:djtools:recent_events';
const VALID_ACTIONS = new Set(['play', 'heartbeat', 'leave', 'download']);
const VALID_DJ_TOOL_ACTIONS = {
  'dig-this': new Set(['search', 'dig']),
  'bpm-counter': new Set(['tap-session', 'log-bpm', 'copy-bpm']),
  'find-on-bandcamp': new Set(['import-playlist', 'batch-cart', 'export-crate']),
  'playlist-to-crate': new Set(['import-playlist', 'batch-cart', 'export-crate']),
};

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

export function validateDjToolEvent(toolId, action) {
  if (typeof toolId !== 'string' || typeof action !== 'string') return null;
  const cleanTool = toolId.trim();
  const cleanAction = action.trim();
  const allowed = VALID_DJ_TOOL_ACTIONS[cleanTool];
  if (!allowed || !allowed.has(cleanAction)) return null;
  return { toolId: cleanTool, action: cleanAction };
}

function formatDayKey(timestampMs = Date.now()) {
  return new Date(timestampMs).toISOString().slice(0, 10); // YYYY-MM-DD (UTC)
}

function createEmptyBase() {
  return {
    plays: {},
    downloads: {},
    listeningSeconds: {},
    lastPlayedAt: {},
    dailyPlays: {},
    recentEvents: [],
    activeSessions: {}, // sessionId -> { trackId: string | null, lastSeen: number }
    djToolsUsage: {},
    djToolsDaily: {},
    djToolsLastUsedAt: {},
    djToolsRecentEvents: [],
  };
}

function createEmptyPending() {
  return {
    plays: {},
    downloads: {},
    listeningSeconds: {},
    dailyPlays: {},
    lastPlayedAt: {},
    recentEvents: [],
    sessionUpserts: {}, // sessionId -> { trackId: string | null, lastSeen: number }
    sessionRemovals: {}, // sessionId -> removedAtMs
    djToolsUsage: {},
    djToolsDaily: {},
    djToolsLastUsedAt: {},
    djToolsRecentEvents: [],
  };
}

function hasPendingChanges(pending) {
  return (
    Object.keys(pending.plays).length > 0 ||
    Object.keys(pending.downloads).length > 0 ||
    Object.keys(pending.listeningSeconds).length > 0 ||
    Object.keys(pending.dailyPlays).length > 0 ||
    Object.keys(pending.lastPlayedAt).length > 0 ||
    pending.recentEvents.length > 0 ||
    Object.keys(pending.sessionUpserts).length > 0 ||
    Object.keys(pending.sessionRemovals).length > 0 ||
    Object.keys(pending.djToolsUsage).length > 0 ||
    Object.keys(pending.djToolsDaily).length > 0 ||
    Object.keys(pending.djToolsLastUsedAt).length > 0 ||
    pending.djToolsRecentEvents.length > 0
  );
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

function sanitizeActiveSessionsMap(obj) {
  const out = {};
  if (!obj || typeof obj !== 'object') return out;
  for (const [sid, entry] of Object.entries(obj)) {
    const cleanSid = sanitizeId(sid, 128);
    const lastSeen = Number(entry?.lastSeen);
    if (cleanSid && Number.isFinite(lastSeen) && lastSeen > 0) {
      const cleanTrack = entry?.trackId ? sanitizeId(entry.trackId) : null;
      out[cleanSid] = {
        trackId: cleanTrack,
        lastSeen: Math.floor(lastSeen),
      };
    }
  }
  return out;
}

function sanitizeRecentEvents(events) {
  if (!Array.isArray(events)) return [];
  const out = [];
  for (const ev of events) {
    if (!ev || typeof ev !== 'object') continue;
    const type = typeof ev.type === 'string' ? ev.type.trim() : '';
    const trackId = sanitizeId(ev.trackId);
    const timestamp = typeof ev.timestamp === 'string' && ev.timestamp.length <= 40 ? ev.timestamp : '';
    if (!type || !trackId || !timestamp) continue;
    const id = typeof ev.id === 'string' && ev.id.length <= 96 ? ev.id : `${type}:${trackId}:${timestamp}`;
    out.push({ id, type, trackId, timestamp });
    if (out.length >= RECENT_EVENTS_LIMIT) break;
  }
  return out;
}

function sanitizeDjToolsRecentEvents(events) {
  if (!Array.isArray(events)) return [];
  const out = [];
  for (const ev of events) {
    if (!ev || typeof ev !== 'object') continue;
    const valid = validateDjToolEvent(ev.toolId, ev.action);
    const timestamp = typeof ev.timestamp === 'string' && ev.timestamp.length <= 40 ? ev.timestamp : '';
    if (!valid || !timestamp) continue;
    const label = ev.label ? sanitizeId(ev.label, 120) : null;
    const id =
      typeof ev.id === 'string' && ev.id.length <= 128
        ? ev.id
        : `${valid.toolId}:${valid.action}:${timestamp}`;
    out.push({
      id,
      toolId: valid.toolId,
      action: valid.action,
      ...(label ? { label } : {}),
      timestamp,
    });
    if (out.length >= RECENT_EVENTS_LIMIT) break;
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

function parsePersistedState(parsed) {
  if (!parsed || typeof parsed !== 'object') {
    return createEmptyBase();
  }
  return {
    plays: sanitizeCounterMap(parsed.plays),
    downloads: sanitizeCounterMap(parsed.downloads),
    listeningSeconds: sanitizeCounterMap(parsed.listeningSeconds),
    lastPlayedAt: sanitizeTimestampMap(parsed.lastPlayedAt),
    dailyPlays: pruneDailyPlays(parsed.dailyPlays),
    recentEvents: sanitizeRecentEvents(parsed.recentEvents),
    activeSessions: sanitizeActiveSessionsMap(parsed.activeSessions),
    djToolsUsage: sanitizeCounterMap(parsed.djToolsUsage),
    djToolsDaily: pruneDailyPlays(parsed.djToolsDaily),
    djToolsLastUsedAt: sanitizeTimestampMap(parsed.djToolsLastUsedAt),
    djToolsRecentEvents: sanitizeDjToolsRecentEvents(parsed.djToolsRecentEvents),
  };
}

function mergeCounterMaps(baseMap, deltaMap) {
  const out = { ...baseMap };
  for (const [k, delta] of Object.entries(deltaMap)) {
    const add = Number(delta) || 0;
    if (add > 0) {
      out[k] = (out[k] || 0) + add;
    }
  }
  return out;
}

function mergeBaseAndPending(base, pending, now = Date.now()) {
  const cutoff = now - LISTENER_TTL_MS;

  const plays = mergeCounterMaps(base.plays, pending.plays);
  const downloads = mergeCounterMaps(base.downloads, pending.downloads);
  const listeningSeconds = mergeCounterMaps(base.listeningSeconds, pending.listeningSeconds);
  const dailyPlays = pruneDailyPlays(mergeCounterMaps(base.dailyPlays, pending.dailyPlays));

  const lastPlayedAt = { ...base.lastPlayedAt };
  for (const [trackId, ts] of Object.entries(pending.lastPlayedAt)) {
    if (!lastPlayedAt[trackId] || ts > lastPlayedAt[trackId]) {
      lastPlayedAt[trackId] = ts;
    }
  }

  const seenEventIds = new Set();
  const recentEvents = [];
  for (const ev of [...pending.recentEvents, ...base.recentEvents]) {
    if (!ev) continue;
    const key = ev.id || `${ev.type}:${ev.trackId}:${ev.timestamp}`;
    if (seenEventIds.has(key)) continue;
    seenEventIds.add(key);
    recentEvents.push(ev);
    if (recentEvents.length >= RECENT_EVENTS_LIMIT) break;
  }

  const activeSessions = {};
  for (const [sid, entry] of Object.entries(base.activeSessions || {})) {
    if (entry && entry.lastSeen >= cutoff) {
      activeSessions[sid] = { ...entry };
    }
  }
  for (const [sid, entry] of Object.entries(pending.sessionUpserts || {})) {
    if (!entry || entry.lastSeen < cutoff) continue;
    const prev = activeSessions[sid];
    if (!prev || entry.lastSeen >= prev.lastSeen) {
      activeSessions[sid] = { ...entry };
    }
  }
  for (const [sid, removedAt] of Object.entries(pending.sessionRemovals || {})) {
    const current = activeSessions[sid];
    if (current && removedAt >= current.lastSeen) {
      delete activeSessions[sid];
    }
  }

  return {
    plays,
    downloads,
    listeningSeconds,
    lastPlayedAt,
    dailyPlays,
    recentEvents,
    activeSessions,
    djToolsUsage: mergeCounterMaps(base.djToolsUsage, pending.djToolsUsage),
    djToolsDaily: pruneDailyPlays(mergeCounterMaps(base.djToolsDaily, pending.djToolsDaily)),
    djToolsLastUsedAt: (() => {
      const out = { ...base.djToolsLastUsedAt };
      for (const [toolId, ts] of Object.entries(pending.djToolsLastUsedAt)) {
        if (!out[toolId] || ts > out[toolId]) {
          out[toolId] = ts;
        }
      }
      return out;
    })(),
    djToolsRecentEvents: (() => {
      const seen = new Set();
      const out = [];
      for (const ev of [...pending.djToolsRecentEvents, ...base.djToolsRecentEvents]) {
        if (!ev) continue;
        const key = ev.id || `${ev.toolId}:${ev.action}:${ev.timestamp}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(ev);
        if (out.length >= RECENT_EVENTS_LIMIT) break;
      }
      return out;
    })(),
  };
}

function getGlobalState() {
  if (!globalThis.__nsAudioStats) {
    globalThis.__nsAudioStats = {
      base: createEmptyBase(),
      pending: createEmptyPending(),
      loadedFromDisk: false,
      diskMtimeMs: 0,
      loadedFromS3: false,
      lastS3ReadAt: 0,
      lastS3FlushAt: 0,
      s3Etag: null,
      s3ObjectExists: false,
      s3HasHeaders: false,
      lastS3Error: null,
      fileWritable: true,
      storageBackend: null,
      writeChain: Promise.resolve(),
    };
  }
  return globalThis.__nsAudioStats;
}

function withWriteLock(state, fn) {
  const next = state.writeChain.then(fn, fn);
  state.writeChain = next.catch(() => {});
  return next;
}

function syncFromDiskIfNeeded(state, { force = false } = {}) {
  const filePath = getStoreFilePath();
  try {
    if (!fs.existsSync(filePath)) {
      state.loadedFromDisk = true;
      return false;
    }
    const stat = fs.statSync(filePath);
    if (!force && state.loadedFromDisk && stat.mtimeMs === state.diskMtimeMs) {
      return false;
    }
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    state.base = parsePersistedState(parsed);
    state.loadedFromDisk = true;
    state.diskMtimeMs = stat.mtimeMs;
    return true;
  } catch {
    state.loadedFromDisk = true;
    return false;
  }
}

function serializePersistedPayload(mergedState, now = Date.now()) {
  return {
    plays: mergedState.plays,
    downloads: mergedState.downloads,
    listeningSeconds: mergedState.listeningSeconds,
    lastPlayedAt: mergedState.lastPlayedAt,
    dailyPlays: pruneDailyPlays(mergedState.dailyPlays),
    recentEvents: mergedState.recentEvents.slice(0, RECENT_EVENTS_LIMIT).map((ev) => ({
      id: ev.id,
      type: ev.type,
      trackId: ev.trackId,
      timestamp: ev.timestamp,
    })),
    activeSessions: mergedState.activeSessions,
    djToolsUsage: mergedState.djToolsUsage,
    djToolsDaily: pruneDailyPlays(mergedState.djToolsDaily),
    djToolsLastUsedAt: mergedState.djToolsLastUsedAt,
    djToolsRecentEvents: mergedState.djToolsRecentEvents.slice(0, RECENT_EVENTS_LIMIT),
    updatedAt: new Date(now).toISOString(),
  };
}

function persistSnapshotToDisk(state, mergedState, now = Date.now()) {
  if (!state.fileWritable) return false;
  const filePath = getStoreFilePath();
  try {
    const dir = path.dirname(filePath);
    fs.mkdirSync(dir, { recursive: true });
    const tmpPath = `${filePath}.${process.pid}.${now}.${Math.random().toString(36).slice(2, 7)}.tmp`;
    const payload = JSON.stringify(serializePersistedPayload(mergedState, now));
    fs.writeFileSync(tmpPath, payload, 'utf8');
    fs.renameSync(tmpPath, filePath);
    try {
      state.diskMtimeMs = fs.statSync(filePath).mtimeMs;
    } catch {
      state.diskMtimeMs = now;
    }
    state.loadedFromDisk = true;
    return true;
  } catch {
    state.fileWritable = false;
    return false;
  }
}

async function fetchS3BaseIntoState(state, now = Date.now()) {
  const s3Cfg = getS3Config();
  const meta = await getS3JsonWithMeta({
    bucket: s3Cfg.primaryBucket,
    key: S3_STATS_KEY,
  });

  if (meta.exists && meta.data) {
    state.base = parsePersistedState(meta.data);
  } else if (!meta.exists && !state.loadedFromS3) {
    // Bootstrap from local disk on first S3 initialization if S3 object does not exist yet
    syncFromDiskIfNeeded(state);
  }

  state.s3Etag = meta.etag;
  state.s3ObjectExists = meta.exists;
  state.s3HasHeaders = meta.hasHeaders;
  state.loadedFromS3 = true;
  state.lastS3ReadAt = now;
  state.lastS3Error = null;
  state.storageBackend = 's3';
  return true;
}

async function hydrateFromS3IfNeeded(state, { forceRefresh = false, now = Date.now() } = {}) {
  if (!isS3StatsEnabled()) return false;
  const cacheExpired =
    !state.loadedFromS3 ||
    state.lastS3ReadAt <= 0 ||
    now - state.lastS3ReadAt >= STATS_READ_CACHE_TTL_MS;

  if (!forceRefresh && !cacheExpired) {
    return true;
  }

  try {
    await fetchS3BaseIntoState(state, now);
    return true;
  } catch (err) {
    state.lastS3Error = err?.message || 'Unable to read S3 audio stats';
    if (!hasPendingChanges(state.pending)) {
      syncFromDiskIfNeeded(state);
    }
    return false;
  }
}

async function flushPendingToS3(state, { force = false, now = Date.now() } = {}) {
  if (!isS3StatsEnabled()) return false;
  if (!hasPendingChanges(state.pending)) return false;

  if (
    !force &&
    state.lastS3FlushAt > 0 &&
    now - state.lastS3FlushAt < S3_STATS_FLUSH_INTERVAL_MS
  ) {
    return false;
  }

  const s3Cfg = getS3Config();

  for (let attempt = 0; attempt <= S3_CAS_MAX_RETRIES; attempt += 1) {
    try {
      // Fetch S3 state on initial load, after CAS conflict, or if real HTTP headers were seen without a cached ETag
      if (!state.loadedFromS3 || attempt > 0 || (state.s3HasHeaders && state.s3ObjectExists && !state.s3Etag)) {
        await fetchS3BaseIntoState(state, now);
      }

      const merged = mergeBaseAndPending(state.base, state.pending, now);
      const payload = serializePersistedPayload(merged, now);

      const ifMatch = state.s3ObjectExists && state.s3Etag ? state.s3Etag : null;
      const ifNoneMatch =
        !state.s3ObjectExists && state.s3HasHeaders ? '*' : null;

      const putRes = await putS3JsonWithMeta({
        bucket: s3Cfg.primaryBucket,
        key: S3_STATS_KEY,
        data: payload,
        cacheControl: 'no-cache, no-store, must-revalidate',
        ifMatch,
        ifNoneMatch,
      });

      state.base = merged;
      state.pending = createEmptyPending();
      state.s3ObjectExists = true;
      state.lastS3FlushAt = now;
      state.lastS3ReadAt = now;
      state.lastS3Error = null;
      state.storageBackend = 's3';

      if (putRes.etag) {
        state.s3Etag = putRes.etag;
        state.s3HasHeaders = true;
      } else if (state.s3HasHeaders) {
        // Force a fresh ETag lookup before the next conditional write
        state.s3Etag = null;
        state.loadedFromS3 = false;
      }

      persistSnapshotToDisk(state, merged, now);
      return true;
    } catch (err) {
      if (err?.isPreconditionFailed && attempt < S3_CAS_MAX_RETRIES) {
        // Another serverless instance updated S3 concurrently — loop to re-fetch and re-apply deltas
        continue;
      }
      state.lastS3Error = err?.message || 'Unable to flush S3 audio stats';
      return false;
    }
  }

  return false;
}

function flushPendingToDiskOnly(state, now = Date.now()) {
  syncFromDiskIfNeeded(state);
  const merged = mergeBaseAndPending(state.base, state.pending, now);
  const wrote = persistSnapshotToDisk(state, merged, now);
  state.base = merged;
  state.pending = createEmptyPending();
  return wrote;
}

function createEventRecord(type, trackId, now = Date.now()) {
  const iso = new Date(now).toISOString();
  const nonce = Math.random().toString(36).slice(2, 8);
  return {
    id: `${type}:${trackId}:${now}:${nonce}`,
    type,
    trackId,
    timestamp: iso,
  };
}

function appendPendingEvent(state, type, trackId, now = Date.now()) {
  const record = createEventRecord(type, trackId, now);
  state.pending.recentEvents = [record, ...state.pending.recentEvents].slice(0, RECENT_EVENTS_LIMIT);
  return record;
}

function buildLocalSnapshot(state, now = Date.now()) {
  const merged = mergeBaseAndPending(state.base, state.pending, now);
  const activeEntries = Object.values(merged.activeSessions);
  const activeByTrack = {};
  for (const entry of activeEntries) {
    if (entry?.trackId) {
      activeByTrack[entry.trackId] = (activeByTrack[entry.trackId] || 0) + 1;
    }
  }

  const s3Configured = isS3StatsEnabled();
  const storage =
    state.storageBackend === 's3'
      ? 's3'
      : state.fileWritable
        ? 'file'
        : 'memory';

  return {
    activeListeners: activeEntries.length,
    plays: { ...merged.plays },
    downloads: { ...merged.downloads },
    listeningSeconds: { ...merged.listeningSeconds },
    lastPlayedAt: { ...merged.lastPlayedAt },
    dailyPlays: pruneDailyPlays(merged.dailyPlays),
    recentEvents: merged.recentEvents.map(({ type, trackId, timestamp }) => ({
      type,
      trackId,
      timestamp,
    })),
    activeByTrack,
    djTools: {
      usage: { ...merged.djToolsUsage },
      daily: pruneDailyPlays(merged.djToolsDaily),
      lastUsedAt: { ...merged.djToolsLastUsedAt },
      recentEvents: merged.djToolsRecentEvents.map(({ toolId, action, label, timestamp }) => ({
        toolId,
        action,
        ...(label ? { label } : {}),
        timestamp,
      })),
    },
    updatedAt: new Date(now).toISOString(),
    storage,
    s3Configured,
    ...(state.lastS3Error ? { storageError: state.lastS3Error } : {}),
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

function parseKvRecentEvents(raw) {
  if (!Array.isArray(raw)) return [];
  const parsed = [];
  for (const item of raw) {
    try {
      const obj = typeof item === 'string' ? JSON.parse(item) : item;
      if (obj && obj.type && obj.trackId && obj.timestamp) {
        parsed.push({
          type: String(obj.type),
          trackId: String(obj.trackId),
          timestamp: String(obj.timestamp),
        });
      }
    } catch {
      // Skip malformed event entry
    }
  }
  return parsed.slice(0, RECENT_EVENTS_LIMIT);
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
  let recentEvents = [];
  let djToolsUsage = {};
  let djToolsDaily = {};
  let djToolsLastUsedAt = {};
  let djToolsRecentEvents = [];
  try {
    const extResults = await runKvPipeline(kv, [
      ['HGETALL', DOWNLOADS_KEY],
      ['HGETALL', LISTEN_SECONDS_KEY],
      ['HGETALL', LAST_PLAYED_KEY],
      ['HGETALL', DAILY_PLAYS_KEY],
      ['LRANGE', RECENT_EVENTS_KEY, 0, RECENT_EVENTS_LIMIT - 1],
      ['HGETALL', DJ_TOOLS_USAGE_KEY],
      ['HGETALL', DJ_TOOLS_DAILY_KEY],
      ['HGETALL', DJ_TOOLS_LAST_USED_KEY],
      ['LRANGE', DJ_TOOLS_RECENT_EVENTS_KEY, 0, RECENT_EVENTS_LIMIT - 1],
    ]);
    downloads = parseKvNumericHash(extResults?.[0]?.result);
    listeningSeconds = parseKvNumericHash(extResults?.[1]?.result);
    lastPlayedAt = parseHashReply(extResults?.[2]?.result);
    dailyPlays = pruneDailyPlays(parseKvNumericHash(extResults?.[3]?.result));
    recentEvents = parseKvRecentEvents(extResults?.[4]?.result);
    djToolsUsage = parseKvNumericHash(extResults?.[5]?.result);
    djToolsDaily = pruneDailyPlays(parseKvNumericHash(extResults?.[6]?.result));
    djToolsLastUsedAt = parseHashReply(extResults?.[7]?.result);
    djToolsRecentEvents = sanitizeDjToolsRecentEvents(
      (Array.isArray(extResults?.[8]?.result) ? extResults[8].result : []).map((item) => {
        try {
          return typeof item === 'string' ? JSON.parse(item) : item;
        } catch {
          return null;
        }
      })
    );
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
    recentEvents,
    activeByTrack,
    djTools: {
      usage: djToolsUsage,
      daily: djToolsDaily,
      lastUsedAt: djToolsLastUsedAt,
      recentEvents: djToolsRecentEvents.map(({ toolId, action, label, timestamp }) => ({
        toolId,
        action,
        ...(label ? { label } : {}),
        timestamp,
      })),
    },
    updatedAt: new Date(now).toISOString(),
    storage: 'kv',
  };
}

export async function getStatsSnapshot(nowOrOptions = Date.now()) {
  const isOptions = nowOrOptions && typeof nowOrOptions === 'object';
  const now = isOptions && Number.isFinite(nowOrOptions.now) ? nowOrOptions.now : (typeof nowOrOptions === 'number' ? nowOrOptions : Date.now());
  const forceRefresh = Boolean(isOptions && nowOrOptions.forceRefresh);

  const kv = getKvConfig();
  if (kv) {
    try {
      return await getKvSnapshot(kv, now);
    } catch {
      // Fall back to S3/local store if KV is temporarily unreachable
    }
  }

  const state = getGlobalState();
  return withWriteLock(state, async () => {
    if (isS3StatsEnabled()) {
      const ok = await hydrateFromS3IfNeeded(state, { forceRefresh, now });
      if (!ok && !hasPendingChanges(state.pending)) {
        syncFromDiskIfNeeded(state, { force: forceRefresh });
      }
    } else {
      syncFromDiskIfNeeded(state, { force: forceRefresh });
    }
    return buildLocalSnapshot(state, now);
  });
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
      const eventJson = JSON.stringify({
        type: 'play',
        trackId: cleanTrackId,
        timestamp: isoNow,
      });
      const commands = [
        ['HINCRBY', PLAYS_KEY, cleanTrackId, 1],
        ['HINCRBY', DAILY_PLAYS_KEY, dayKey, 1],
        ['HSET', LAST_PLAYED_KEY, cleanTrackId, isoNow],
        ['LPUSH', RECENT_EVENTS_KEY, eventJson],
        ['LTRIM', RECENT_EVENTS_KEY, 0, RECENT_EVENTS_LIMIT - 1],
      ];
      if (cleanSessionId) {
        commands.push(['ZADD', LISTENERS_ZSET_KEY, now, cleanSessionId]);
        commands.push(['HSET', LISTENER_TRACKS_KEY, cleanSessionId, cleanTrackId]);
      }
      await runKvPipeline(kv, commands);
      return await getKvSnapshot(kv, now);
    } catch {
      // Fall back to S3/local store
    }
  }

  const state = getGlobalState();
  return withWriteLock(state, async () => {
    state.pending.plays[cleanTrackId] = (state.pending.plays[cleanTrackId] || 0) + 1;
    state.pending.dailyPlays[dayKey] = (state.pending.dailyPlays[dayKey] || 0) + 1;
    state.pending.lastPlayedAt[cleanTrackId] = isoNow;
    appendPendingEvent(state, 'play', cleanTrackId, now);

    if (cleanSessionId) {
      delete state.pending.sessionRemovals[cleanSessionId];
      state.pending.sessionUpserts[cleanSessionId] = {
        trackId: cleanTrackId,
        lastSeen: now,
      };
    }

    if (isS3StatsEnabled()) {
      const flushed = await flushPendingToS3(state, { force: true, now });
      if (!flushed) {
        const merged = mergeBaseAndPending(state.base, state.pending, now);
        persistSnapshotToDisk(state, merged, now);
      }
    } else {
      flushPendingToDiskOnly(state, now);
    }

    return buildLocalSnapshot(state, now);
  });
}

export async function recordDownload(trackId, now = Date.now()) {
  const cleanTrackId = sanitizeId(trackId);
  if (!cleanTrackId) {
    throw new Error('Invalid trackId');
  }
  const isoNow = new Date(now).toISOString();

  const kv = getKvConfig();
  if (kv) {
    try {
      const eventJson = JSON.stringify({
        type: 'download',
        trackId: cleanTrackId,
        timestamp: isoNow,
      });
      await runKvPipeline(kv, [
        ['HINCRBY', DOWNLOADS_KEY, cleanTrackId, 1],
        ['LPUSH', RECENT_EVENTS_KEY, eventJson],
        ['LTRIM', RECENT_EVENTS_KEY, 0, RECENT_EVENTS_LIMIT - 1],
      ]);
      return await getKvSnapshot(kv, now);
    } catch {
      // Fall back to S3/local store
    }
  }

  const state = getGlobalState();
  return withWriteLock(state, async () => {
    state.pending.downloads[cleanTrackId] = (state.pending.downloads[cleanTrackId] || 0) + 1;
    appendPendingEvent(state, 'download', cleanTrackId, now);

    if (isS3StatsEnabled()) {
      const flushed = await flushPendingToS3(state, { force: true, now });
      if (!flushed) {
        const merged = mergeBaseAndPending(state.base, state.pending, now);
        persistSnapshotToDisk(state, merged, now);
      }
    } else {
      flushPendingToDiskOnly(state, now);
    }

    return buildLocalSnapshot(state, now);
  });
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
      // Fall back to S3/local store
    }
  }

  const state = getGlobalState();
  return withWriteLock(state, async () => {
    if (isS3StatsEnabled()) {
      await hydrateFromS3IfNeeded(state, { now });
    } else {
      syncFromDiskIfNeeded(state);
    }

    const currentMerged = mergeBaseAndPending(state.base, state.pending, now);
    const prev = currentMerged.activeSessions[cleanSessionId];

    if (cleanTrackId) {
      const elapsedSec = prev
        ? Math.min(60, Math.max(1, Math.round((now - prev.lastSeen) / 1000)))
        : heartbeatSeconds;
      state.pending.listeningSeconds[cleanTrackId] =
        (state.pending.listeningSeconds[cleanTrackId] || 0) + elapsedSec;
    }

    delete state.pending.sessionRemovals[cleanSessionId];
    state.pending.sessionUpserts[cleanSessionId] = {
      trackId: cleanTrackId,
      lastSeen: now,
    };

    if (isS3StatsEnabled()) {
      // Batch-flush heartbeats every 30s to keep S3 PUT requests near $0.00/mo while preserving active presence
      const flushed = await flushPendingToS3(state, { force: false, now });
      if (!flushed) {
        const merged = mergeBaseAndPending(state.base, state.pending, now);
        persistSnapshotToDisk(state, merged, now);
      }
    } else {
      flushPendingToDiskOnly(state, now);
    }

    return buildLocalSnapshot(state, now);
  });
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
      // Fall back to S3/local store
    }
  }

  const state = getGlobalState();
  return withWriteLock(state, async () => {
    const hadSessionInBase = Boolean(state.base.activeSessions[cleanSessionId]);
    const hadSessionInPending = Boolean(state.pending.sessionUpserts[cleanSessionId]);
    const hadOtherPending = hasPendingChanges(state.pending);

    delete state.pending.sessionUpserts[cleanSessionId];

    if (isS3StatsEnabled()) {
      if (hadSessionInBase || hadSessionInPending || hadOtherPending || !state.loadedFromS3) {
        state.pending.sessionRemovals[cleanSessionId] = now;
        const flushed = await flushPendingToS3(state, { force: true, now });
        if (!flushed) {
          const merged = mergeBaseAndPending(state.base, state.pending, now);
          persistSnapshotToDisk(state, merged, now);
        }
      }
    } else {
      state.pending.sessionRemovals[cleanSessionId] = now;
      flushPendingToDiskOnly(state, now);
    }

    return buildLocalSnapshot(state, now);
  });
}

export async function recordDjToolUsage(toolId, action, label = null, now = Date.now()) {
  const valid = validateDjToolEvent(toolId, action);
  if (!valid) {
    throw new Error('Invalid DJ tool event');
  }
  const cleanLabel = label ? sanitizeId(label, 120) : null;
  const usageKey = `${valid.toolId}:${valid.action}`;
  const dayKey = formatDayKey(now);
  const isoNow = new Date(now).toISOString();
  const nonce = Math.random().toString(36).slice(2, 8);
  const eventRecord = {
    id: `${usageKey}:${now}:${nonce}`,
    toolId: valid.toolId,
    action: valid.action,
    ...(cleanLabel ? { label: cleanLabel } : {}),
    timestamp: isoNow,
  };

  const kv = getKvConfig();
  if (kv) {
    try {
      await runKvPipeline(kv, [
        ['HINCRBY', DJ_TOOLS_USAGE_KEY, usageKey, 1],
        ['HINCRBY', DJ_TOOLS_DAILY_KEY, dayKey, 1],
        ['HSET', DJ_TOOLS_LAST_USED_KEY, valid.toolId, isoNow],
        ['LPUSH', DJ_TOOLS_RECENT_EVENTS_KEY, JSON.stringify(eventRecord)],
        ['LTRIM', DJ_TOOLS_RECENT_EVENTS_KEY, 0, RECENT_EVENTS_LIMIT - 1],
      ]);
      return await getKvSnapshot(kv, now);
    } catch {
      // Fall back to S3/local store
    }
  }

  const state = getGlobalState();
  return withWriteLock(state, async () => {
    state.pending.djToolsUsage[usageKey] = (state.pending.djToolsUsage[usageKey] || 0) + 1;
    state.pending.djToolsDaily[dayKey] = (state.pending.djToolsDaily[dayKey] || 0) + 1;
    state.pending.djToolsLastUsedAt[valid.toolId] = isoNow;
    state.pending.djToolsRecentEvents = [eventRecord, ...state.pending.djToolsRecentEvents].slice(
      0,
      RECENT_EVENTS_LIMIT
    );

    if (isS3StatsEnabled()) {
      const flushed = await flushPendingToS3(state, { force: true, now });
      if (!flushed) {
        const merged = mergeBaseAndPending(state.base, state.pending, now);
        persistSnapshotToDisk(state, merged, now);
      }
    } else {
      flushPendingToDiskOnly(state, now);
    }

    return buildLocalSnapshot(state, now);
  });
}

export function resetStatsStore() {
  globalThis.__nsAudioStats = {
    base: createEmptyBase(),
    pending: createEmptyPending(),
    loadedFromDisk: false,
    diskMtimeMs: 0,
    loadedFromS3: false,
    lastS3ReadAt: 0,
    lastS3FlushAt: 0,
    s3Etag: null,
    s3ObjectExists: false,
    s3HasHeaders: false,
    lastS3Error: null,
    fileWritable: true,
    storageBackend: null,
    writeChain: Promise.resolve(),
  };
}
