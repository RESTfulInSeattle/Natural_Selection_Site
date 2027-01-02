// Utilities for interactive cue points, timestamped tracklists, and waveform.json loading

const waveformCache = new Map();
const waveformInFlight = new Map();

/**
 * Format seconds into M:SS or H:MM:SS.
 * @param {number} timeInSeconds
 * @returns {string}
 */
export function formatMixTime(timeInSeconds) {
  if (
    typeof timeInSeconds !== 'number' ||
    !Number.isFinite(timeInSeconds) ||
    timeInSeconds < 0
  ) {
    return '0:00';
  }
  const totalSeconds = Math.floor(timeInSeconds);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

/**
 * Parse a numeric seconds value or timestamp string ("0:00", "14:22", "1:05:10", "[14:22]")
 * into non-negative seconds. Returns null if invalid.
 * @param {number|string} value
 * @returns {number|null}
 */
export function parseTimestampToSeconds(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value >= 0 ? value : null;
  }
  if (typeof value !== 'string') return null;

  const trimmed = value.trim().replace(/^[\[(]+|[\])]+$/g, '').trim();
  if (!trimmed) return null;

  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    const num = Number(trimmed);
    return Number.isFinite(num) && num >= 0 ? num : null;
  }

  const parts = trimmed.split(':').map((p) => p.trim());
  if (parts.length < 2 || parts.length > 3) return null;
  if (parts.some((p) => !/^\d+(?:\.\d+)?$/.test(p))) return null;

  const nums = parts.map(Number);
  if (nums.some((n) => !Number.isFinite(n) || n < 0)) return null;

  if (nums.length === 2) {
    const [mins, secs] = nums;
    if (secs >= 60) return null;
    return mins * 60 + secs;
  }

  const [hours, mins, secs] = nums;
  if (mins >= 60 || secs >= 60) return null;
  return hours * 3600 + mins * 60 + secs;
}

/**
 * Parse a single plain-text tracklist line such as:
 *   "00:00 Artist Name - Track Title [Record Label]"
 *   "[14:22] Track Title"
 * @param {string} line
 * @returns {object|null}
 */
export function parseTracklistLine(line) {
  if (typeof line !== 'string') return null;
  const trimmed = line.trim();
  if (!trimmed) return null;

  const match = trimmed.match(
    /^[\[(]?(\d{1,2}:\d{2}(?::\d{2})?)[\])]?(?:\s*[-–—|]\s*|\s+)(.+)$/
  );
  if (!match) return null;

  const time = parseTimestampToSeconds(match[1]);
  if (time === null) return null;

  let rest = match[2].trim();
  let label = '';
  const labelMatch = rest.match(/\s*\[([^\]]+)\]\s*$/);
  if (labelMatch) {
    label = labelMatch[1].trim();
    rest = rest.slice(0, labelMatch.index).trim();
  }

  let artist = '';
  let title = rest;
  const dashSplit = rest.split(/\s+[-–—]\s+/);
  if (dashSplit.length >= 2) {
    artist = dashSplit[0].trim();
    title = dashSplit.slice(1).join(' - ').trim();
  }

  if (!title) return null;
  return { time, title, artist, label };
}

/**
 * Normalize cue points / timestamped tracklist entries from either an array of objects
 * or a multi-line string into a sorted array of canonical cue point objects.
 * @param {Array|string|null|undefined} input
 * @returns {Array<{id: string, index: number, time: number, timestamp: string, title: string, artist: string, label: string, note: string}>}
 */
export function normalizeCuePoints(input) {
  if (!input) return [];

  let rawItems = [];
  if (typeof input === 'string') {
    rawItems = input
      .split(/\r?\n/)
      .map((line) => parseTracklistLine(line))
      .filter(Boolean);
  } else if (Array.isArray(input)) {
    rawItems = input;
  } else {
    return [];
  }

  const normalized = [];
  for (let i = 0; i < rawItems.length; i += 1) {
    const item = rawItems[i];
    if (!item || typeof item !== 'object') continue;

    const rawTime =
      item.time !== undefined
        ? item.time
        : item.startTime !== undefined
          ? item.startTime
          : item.timestamp;
    const time = parseTimestampToSeconds(rawTime);
    if (time === null) continue;

    const title = String(item.title || item.name || item.label || '').trim();
    if (!title) continue;

    const artist = String(item.artist || item.artistName || '').trim();
    const label = String(item.recordLabel || (item.title ? item.label || '' : '')).trim();
    const note = String(item.note || '').trim();

    normalized.push({
      id: item.id ? String(item.id) : `cue-${Math.round(time * 1000)}-${i}`,
      time,
      timestamp: formatMixTime(time),
      title,
      artist,
      label,
      note,
    });
  }

  normalized.sort((a, b) => a.time - b.time);
  return normalized.map((cue, index) => ({ ...cue, index }));
}

/**
 * Find the index of the currently active cue point for a given playback time.
 * @param {Array<{time: number}>} cuePoints
 * @param {number} currentTime
 * @returns {number}
 */
export function getActiveCueIndex(cuePoints, currentTime) {
  if (!Array.isArray(cuePoints) || cuePoints.length === 0) return -1;
  if (typeof currentTime !== 'number' || !Number.isFinite(currentTime) || currentTime < 0) {
    return -1;
  }

  let activeIdx = -1;
  for (let i = 0; i < cuePoints.length; i += 1) {
    if (cuePoints[i].time <= currentTime + 0.25) {
      activeIdx = i;
    } else {
      break;
    }
  }
  return activeIdx;
}

/**
 * Calculate percentage (0..100) for a cue point on a timeline of total duration.
 * @param {number} cueTime
 * @param {number} duration
 * @returns {number|null}
 */
export function getCueProgressPercent(cueTime, duration) {
  if (
    typeof cueTime !== 'number' ||
    typeof duration !== 'number' ||
    !Number.isFinite(cueTime) ||
    !Number.isFinite(duration) ||
    duration <= 0 ||
    cueTime < 0 ||
    cueTime > duration
  ) {
    return null;
  }
  return Math.max(0, Math.min(100, (cueTime / duration) * 100));
}

/**
 * Normalize and optionally resample raw waveform peaks into floats in [0.06, 1].
 * Supports:
 * - { version: 1, duration, bins, peaks: [...] }
 * - { data: [...] }
 * - [0.1, 0.4, ...]
 * @param {object|Array} payload
 * @param {number} [targetBins=96]
 * @returns {{ peaks: number[], duration: number|null } | null}
 */
export function normalizeWaveformData(payload, targetBins = 96) {
  if (!payload) return null;

  const rawPeaks = Array.isArray(payload)
    ? payload
    : Array.isArray(payload.peaks)
      ? payload.peaks
      : Array.isArray(payload.data)
        ? payload.data
        : null;

  if (!rawPeaks || rawPeaks.length === 0) return null;

  const numericPeaks = rawPeaks
    .map((v) => Math.abs(Number(v)))
    .filter((v) => Number.isFinite(v));

  if (numericPeaks.length === 0) return null;

  const maxPeak = Math.max(...numericPeaks, 0);
  const scaled =
    maxPeak > 1
      ? numericPeaks.map((v) => v / maxPeak)
      : maxPeak > 0
        ? numericPeaks.map((v) => Math.min(1, v))
        : numericPeaks.map(() => 0.1);

  const safeTarget = Math.max(16, Math.min(240, Math.floor(targetBins || 96)));
  let resampled;

  if (scaled.length <= safeTarget) {
    resampled = scaled;
  } else {
    resampled = [];
    const step = scaled.length / safeTarget;
    for (let i = 0; i < safeTarget; i += 1) {
      const start = Math.floor(i * step);
      const end = Math.max(start + 1, Math.floor((i + 1) * step));
      let bucketMax = 0;
      for (let j = start; j < end && j < scaled.length; j += 1) {
        if (scaled[j] > bucketMax) bucketMax = scaled[j];
      }
      resampled.push(bucketMax);
    }
  }

  const clamped = resampled.map((v) =>
    Number(Math.max(0.06, Math.min(1, v)).toFixed(4))
  );

  const duration =
    !Array.isArray(payload) &&
    typeof payload.duration === 'number' &&
    Number.isFinite(payload.duration) &&
    payload.duration > 0
      ? payload.duration
      : null;

  return { peaks: clamped, duration };
}

/**
 * Fetch and cache pre-computed waveform.json peaks.
 * Returns null gracefully on 404, invalid JSON, or network error.
 * @param {string} waveformUrl
 * @param {object} [options]
 * @returns {Promise<{ peaks: number[], duration: number|null } | null>}
 */
export async function fetchWaveformPeaks(waveformUrl, { targetBins = 96 } = {}) {
  if (!waveformUrl || typeof waveformUrl !== 'string') return null;

  const cacheKey = `${waveformUrl}::${targetBins}`;
  if (waveformCache.has(cacheKey)) {
    return waveformCache.get(cacheKey);
  }
  if (waveformInFlight.has(cacheKey)) {
    return waveformInFlight.get(cacheKey);
  }
  if (typeof fetch !== 'function') return null;

  const promise = (async () => {
    try {
      const response = await fetch(waveformUrl, {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
      if (!response?.ok) {
        waveformCache.set(cacheKey, null);
        return null;
      }
      const json = await response.json();
      const normalized = normalizeWaveformData(json, targetBins);
      waveformCache.set(cacheKey, normalized);
      return normalized;
    } catch {
      waveformCache.set(cacheKey, null);
      return null;
    } finally {
      waveformInFlight.delete(cacheKey);
    }
  })();

  waveformInFlight.set(cacheKey, promise);
  return promise;
}

/**
 * Generate a deterministic, musically shaped preview waveform array from a track seed
 * when pre-computed `waveform.json` peaks are not yet uploaded to S3.
 * @param {string} seed
 * @param {number} [bins=96]
 * @returns {number[]}
 */
export function generatePreviewWaveformPeaks(seed, bins = 96) {
  const safeSeed = String(seed || '').trim();
  if (!safeSeed) return [];

  const count = Math.max(16, Math.min(240, Math.floor(bins || 96)));
  // FNV-1a 32-bit hash for deterministic PRNG seeding
  let h = 2166136261;
  for (let i = 0; i < safeSeed.length; i += 1) {
    h ^= safeSeed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let state = (h >>> 0) || 1;
  const nextRand = () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };

  const phase1 = nextRand() * Math.PI * 2;
  const phase2 = nextRand() * Math.PI * 2;
  const phase3 = nextRand() * Math.PI * 2;
  const peaks = [];

  for (let i = 0; i < count; i += 1) {
    const t = i / Math.max(1, count - 1);
    // Natural intro ramp and outro taper
    const edgeEnvelope = Math.min(1, t * 7 + 0.32) * Math.min(1, (1 - t) * 7 + 0.32);
    // Multi-phrase musical dynamics (grooves + breakdown dips)
    const macroWave =
      0.52 +
      0.2 * Math.sin(t * Math.PI * 3.5 + phase1) +
      0.14 * Math.cos(t * Math.PI * 9 + phase2) +
      0.1 * Math.sin(t * Math.PI * 19 + phase3);
    const transient = (nextRand() - 0.5) * 0.28;
    const raw = (macroWave + transient) * (0.45 + 0.55 * edgeEnvelope);
    peaks.push(Number(Math.max(0.12, Math.min(0.98, raw)).toFixed(4)));
  }

  return peaks;
}

/**
 * Clear in-memory waveform cache (primarily for unit tests).
 */
export function clearWaveformCache() {
  waveformCache.clear();
  waveformInFlight.clear();
}
