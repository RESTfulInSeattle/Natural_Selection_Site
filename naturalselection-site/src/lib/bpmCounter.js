export const MIN_BPM = 20;
export const MAX_BPM = 300;
export const DEFAULT_RESET_TIMEOUT_MS = 3000;

function roundTo(value, decimals = 2) {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/**
 * Appends a tap timestamp (in ms) to the active sequence.
 * Automatically starts a fresh sequence if the pause since the previous tap exceeds resetTimeoutMs.
 */
export function recordTapTimestamp(
  timestamps = [],
  nowMs,
  resetTimeoutMs = DEFAULT_RESET_TIMEOUT_MS,
  maxTaps = 64
) {
  if (!Number.isFinite(nowMs)) {
    return Array.isArray(timestamps) ? timestamps : [];
  }

  const safeHistory = Array.isArray(timestamps) ? timestamps : [];
  if (safeHistory.length === 0) {
    return [nowMs];
  }

  const lastTap = safeHistory[safeHistory.length - 1];
  if (nowMs <= lastTap) {
    return safeHistory;
  }

  if (resetTimeoutMs > 0 && nowMs - lastTap > resetTimeoutMs) {
    return [nowMs];
  }

  const next = [...safeHistory, nowMs];
  return maxTaps > 1 && next.length > maxTaps ? next.slice(-maxTaps) : next;
}

/**
 * Computes BPM via Ordinary Least Squares (OLS) linear regression across tap timestamps,
 * plus average interval, tap stability score, and 4/4 beat-in-bar counters.
 */
export function calculateTapMetrics(timestamps = [], windowSize = 16) {
  const safeAll = Array.isArray(timestamps)
    ? timestamps.filter((t) => Number.isFinite(t))
    : [];
  const tapCount = safeAll.length;

  if (tapCount === 0) {
    return {
      tapCount: 0,
      bpm: null,
      roundedBpm: null,
      avgIntervalMs: null,
      stability: null,
      beatInBar: 0,
      barCount: 0,
      elapsedSeconds: 0,
    };
  }

  const beatInBar = ((tapCount - 1) % 4) + 1;
  const barCount = Math.floor((tapCount - 1) / 4) + 1;

  if (tapCount === 1) {
    return {
      tapCount: 1,
      bpm: null,
      roundedBpm: null,
      avgIntervalMs: null,
      stability: null,
      beatInBar,
      barCount,
      elapsedSeconds: 0,
    };
  }

  const slice =
    windowSize && windowSize > 1 ? safeAll.slice(-windowSize) : safeAll;
  const n = slice.length;

  // OLS slope across (beatIndex, timestampMs) for best-fit beat interval
  const meanX = (n - 1) / 2;
  const meanY = slice.reduce((sum, y) => sum + y, 0) / n;

  let numerator = 0;
  let denominator = 0;
  for (let i = 0; i < n; i += 1) {
    const dx = i - meanX;
    numerator += dx * (slice[i] - meanY);
    denominator += dx * dx;
  }

  const bestFitIntervalMs = denominator > 0 ? numerator / denominator : 0;
  const rawBpm = bestFitIntervalMs > 0 ? 60000 / bestFitIntervalMs : null;

  if (!rawBpm || rawBpm < MIN_BPM || rawBpm > MAX_BPM) {
    return {
      tapCount,
      bpm: null,
      roundedBpm: null,
      avgIntervalMs: bestFitIntervalMs > 0 ? roundTo(bestFitIntervalMs, 1) : null,
      stability: null,
      beatInBar,
      barCount,
      elapsedSeconds: roundTo((safeAll[tapCount - 1] - safeAll[0]) / 1000, 1),
    };
  }

  const intervals = [];
  for (let i = 1; i < n; i += 1) {
    intervals.push(slice[i] - slice[i - 1]);
  }

  const meanInterval =
    intervals.reduce((sum, val) => sum + val, 0) / intervals.length;

  let stability = null;
  if (intervals.length >= 2 && meanInterval > 0) {
    const variance =
      intervals.reduce((acc, val) => acc + (val - meanInterval) ** 2, 0) /
      intervals.length;
    const cv = Math.sqrt(variance) / meanInterval;
    stability = Math.max(0, Math.min(100, Math.round((1 - cv * 2.5) * 100)));
  }

  return {
    tapCount,
    bpm: roundTo(rawBpm, 2),
    roundedBpm: Math.round(rawBpm),
    avgIntervalMs: roundTo(bestFitIntervalMs, 1),
    stability,
    beatInBar,
    barCount,
    elapsedSeconds: roundTo((safeAll[tapCount - 1] - safeAll[0]) / 1000, 1),
  };
}

/**
 * Calculates required DJ pitch fader percentage, BPM delta, vinyl key shift (semitones),
 * and smallest standard turntable/CDJ pitch range to match targetBpm from sourceBpm.
 */
export function calculatePitchAdjustment(sourceBpm, targetBpm) {
  const source = Number(sourceBpm);
  const target = Number(targetBpm);

  if (
    !Number.isFinite(source) ||
    !Number.isFinite(target) ||
    source <= 0 ||
    target <= 0
  ) {
    return null;
  }

  const bpmDelta = target - source;
  const percent = (bpmDelta / source) * 100;
  const absPercent = Math.abs(percent);
  const semitones = 12 * Math.log2(target / source);

  let recommendedRange = 'Out of standard pitch range';
  if (absPercent <= 6) {
    recommendedRange = '±6%';
  } else if (absPercent <= 8) {
    recommendedRange = '±8% (Technics SL-1200)';
  } else if (absPercent <= 10) {
    recommendedRange = '±10%';
  } else if (absPercent <= 16) {
    recommendedRange = '±16%';
  } else if (absPercent <= 50) {
    recommendedRange = '±50% (Wide)';
  }

  return {
    sourceBpm: roundTo(source, 2),
    targetBpm: roundTo(target, 2),
    bpmDelta: roundTo(bpmDelta, 2),
    percent: roundTo(percent, 2),
    formattedPercent: `${percent >= 0 ? '+' : ''}${percent.toFixed(2)}%`,
    semitones: roundTo(semitones, 2),
    formattedSemitones: `${semitones >= 0 ? '+' : ''}${semitones.toFixed(2)} st`,
    recommendedRange,
  };
}

/**
 * Applies a DJ pitch fader percentage (e.g. +4.0 or -2.5) to a source BPM.
 */
export function applyPitchPercent(sourceBpm, pitchPercent = 0) {
  const source = Number(sourceBpm);
  const pct = Number(pitchPercent);

  if (!Number.isFinite(source) || source <= 0 || !Number.isFinite(pct)) {
    return null;
  }

  const factor = 1 + pct / 100;
  if (factor <= 0) return null;

  const pitchedBpm = source * factor;
  const semitones = 12 * Math.log2(factor);

  return {
    pitchedBpm: roundTo(pitchedBpm, 2),
    semitones: roundTo(semitones, 2),
  };
}

/**
 * Returns Half-Time, 3/4, Original, 4/3, and Double-Time tempo equivalents for cross-genre mixing.
 */
export function getTempoMultipliers(bpm) {
  const numericBpm = Number(bpm);
  if (!Number.isFinite(numericBpm) || numericBpm <= 0) {
    return [];
  }

  return [
    { id: 'half', label: 'Half-Time', ratio: '0.5×', bpm: roundTo(numericBpm * 0.5, 2) },
    { id: 'three-quarter', label: '3/4 Poly', ratio: '0.75×', bpm: roundTo(numericBpm * 0.75, 2) },
    { id: 'original', label: 'Original', ratio: '1×', bpm: roundTo(numericBpm, 2) },
    { id: 'four-thirds', label: '4/3 Poly', ratio: '1.33×', bpm: roundTo(numericBpm * (4 / 3), 2) },
    { id: 'double', label: 'Double-Time', ratio: '2×', bpm: roundTo(numericBpm * 2, 2) },
  ];
}

/**
 * Computes straight, dotted, and triplet delay / loop durations in milliseconds (plus LFO Hz)
 * for setting DJ Beat FX, echo units, and studio processors.
 */
export function getDelayTimings(bpm) {
  const numericBpm = Number(bpm);
  if (!Number.isFinite(numericBpm) || numericBpm <= 0) {
    return [];
  }

  const quarterMs = 60000 / numericBpm;
  const divisions = [
    { id: '1-bar', label: '1 Bar (4 Beats)', beats: 4 },
    { id: '1-2', label: '1/2 Note', beats: 2 },
    { id: '1-4', label: '1/4 Note (1 Beat)', beats: 1 },
    { id: '1-8', label: '1/8 Note', beats: 0.5 },
    { id: '1-16', label: '1/16 Note', beats: 0.25 },
    { id: '1-32', label: '1/32 Note', beats: 0.125 },
  ];

  return divisions.map((div) => {
    const straightMs = quarterMs * div.beats;
    return {
      id: div.id,
      label: div.label,
      straightMs: roundTo(straightMs, 1),
      dottedMs: roundTo(straightMs * 1.5, 1),
      tripletMs: roundTo(straightMs * (2 / 3), 1),
      hz: roundTo(1000 / straightMs, 2),
    };
  });
}

/**
 * Maps a BPM value to common DJ & electronic music genre pockets.
 */
export function classifyGenrePocket(bpm) {
  const numericBpm = Number(bpm);
  if (!Number.isFinite(numericBpm) || numericBpm <= 0) {
    return null;
  }

  if (numericBpm < 70) return 'Ambient / Dub / Experimental';
  if (numericBpm < 94) return 'Hip-Hop / Boom Bap / Halftime';
  if (numericBpm < 112) return 'Nu Funk / Midtempo / Downtempo';
  if (numericBpm < 120) return 'Disco / Nu Disco / Slow House';
  if (numericBpm < 128) return 'House / Deep House / Tech House';
  if (numericBpm < 136) return 'Techno / Electro / Breaks';
  if (numericBpm < 146) return 'UK Garage / Dubstep / Bass Music';
  if (numericBpm < 162) return 'Footwork / Hard Techno / Jungle';
  if (numericBpm <= 185) return 'Drum & Bass / Liquid / Neurofunk';
  return 'Fast Core / Double-Time';
}
