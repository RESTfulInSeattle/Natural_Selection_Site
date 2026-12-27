export const AUDIO_STATS_ENDPOINT = '/api/audio-stats';
export const HEARTBEAT_INTERVAL_MS = 20_000;
export const STATS_POLL_INTERVAL_MS = 30_000;
// Temporarily hide play counts in the UI while persistent stats storage is being set up
export const SHOW_PLAY_COUNTS = false;

export function getTrackAnalyticsId(track) {
  if (!track) return null;
  const candidate = track.id || track.mp3Url;
  if (typeof candidate !== 'string') return null;
  const trimmed = candidate.trim();
  return trimmed || null;
}

export function formatCompactCount(count) {
  const safe = Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
  if (safe >= 1_000_000) {
    return `${(safe / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (safe >= 1_000) {
    return `${(safe / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  }
  return String(safe);
}

export function formatPlayCount(count) {
  const safe = Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
  return `${formatCompactCount(safe)} ${safe === 1 ? 'play' : 'plays'}`;
}

export function formatListenerLabel(count) {
  const safe = Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
  return `${formatCompactCount(safe)} listening`;
}

export function formatListenDuration(totalSeconds) {
  const safe = Number.isFinite(totalSeconds) && totalSeconds > 0 ? Math.floor(totalSeconds) : 0;
  if (safe < 60) return `${safe}s`;
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  if (hours > 0) {
    return `${hours}h ${mins}m`;
  }
  return `${mins}m`;
}

export function createListenerSessionId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `ns-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
