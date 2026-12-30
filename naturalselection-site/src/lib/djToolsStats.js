export const DJ_TOOLS_STATS_ENDPOINT = '/api/dj-tools/stats';

/**
 * Fire-and-forget client helper to record a DJ tool interaction.
 * Failures are swallowed so analytics never disrupt tool usability.
 */
export function trackDjToolUsage(toolId, action, label = null) {
  if (typeof fetch !== 'function') return;
  try {
    fetch(DJ_TOOLS_STATS_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        toolId,
        action,
        ...(label ? { label } : {}),
      }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Ignore client tracking errors
  }
}
