import { NextResponse } from 'next/server';
import {
  ADMIN_SECURITY_HEADERS,
  getAdminSessionFromRequest,
  isAllowedAdminRequestHost,
} from '@/lib/adminAuth';
import { getStatsSnapshot } from '@/lib/audioStatsStore';
import { getCustomTracks } from '@/lib/dynamicCatalogStore';
import { allCatalogTracks, mergeCatalogTracks } from '@/data/mediaCatalog';
import { getTrackAnalyticsId } from '@/lib/audioStats';

export const dynamic = 'force-dynamic';

function buildLastNDaysSeries(dailyMap = {}, days = 14, nowMs = Date.now(), valueKey = 'plays') {
  const series = [];
  const baseDate = new Date(nowMs);
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(Date.UTC(baseDate.getUTCFullYear(), baseDate.getUTCMonth(), baseDate.getUTCDate() - i));
    const dayKey = d.toISOString().slice(0, 10);
    series.push({
      date: dayKey,
      [valueKey]: Number(dailyMap[dayKey]) || 0,
    });
  }
  return series;
}

function buildDjToolsSummary(djTools = {}) {
  const usage = djTools?.usage || {};
  const lastUsedAt = djTools?.lastUsedAt || {};
  const dailySeries = buildLastNDaysSeries(djTools?.daily || {}, 14, Date.now(), 'count');
  const last7DaysInteractions = dailySeries.slice(-7).reduce((sum, d) => sum + d.count, 0);

  const digThisSearches = Number(usage['dig-this:search']) || 0;
  const digThisDigs = Number(usage['dig-this:dig']) || 0;
  const bpmTapSessions = Number(usage['bpm-counter:tap-session']) || 0;
  const bpmLogs = Number(usage['bpm-counter:log-bpm']) || 0;
  const bpmCopies = Number(usage['bpm-counter:copy-bpm']) || 0;

  const tools = [
    {
      id: 'dig-this',
      name: 'Dig This',
      description: 'Crate discovery, artist catalogs, labels & store links',
      href: '/dj-tools/dig-this',
      totalUses: digThisSearches + digThisDigs,
      lastUsedAt: lastUsedAt['dig-this'] || null,
      metrics: [
        { key: 'search', label: 'Crate Searches', count: digThisSearches },
        { key: 'dig', label: 'Deep Digs', count: digThisDigs },
      ],
    },
    {
      id: 'bpm-counter',
      name: 'BPM Counter',
      description: 'Tap tempo, pitch % calculator & crate scratchpad',
      href: '/dj-tools/bpm-counter',
      totalUses: bpmTapSessions + bpmLogs + bpmCopies,
      lastUsedAt: lastUsedAt['bpm-counter'] || null,
      metrics: [
        { key: 'tap-session', label: 'Tap Sessions', count: bpmTapSessions },
        { key: 'log-bpm', label: 'Crate Logs', count: bpmLogs },
        { key: 'copy-bpm', label: 'BPM Copies', count: bpmCopies },
      ],
    },
  ];

  const totalInteractions = tools.reduce((sum, t) => sum + t.totalUses, 0);

  return {
    totalInteractions,
    last7DaysInteractions,
    dailySeries,
    tools,
    recentEvents: Array.isArray(djTools?.recentEvents) ? djTools.recentEvents : [],
  };
}

export async function GET(request) {
  if (!isAllowedAdminRequestHost(request)) {
    return NextResponse.json({ error: 'Not Found' }, { status: 404, headers: ADMIN_SECURITY_HEADERS });
  }

  const session = getAdminSessionFromRequest(request);
  if (!session) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401, headers: ADMIN_SECURITY_HEADERS }
    );
  }

  try {
    const [stats, customCatalog] = await Promise.all([
      getStatsSnapshot({ forceRefresh: true }),
      getCustomTracks({ forceRefresh: true }),
    ]);

    const combinedTracks = [
      ...mergeCatalogTracks(allCatalogTracks, customCatalog.tracks),
      ...(customCatalog.tracks || []).filter(
        (t) => t && (t.mediaKind === 'video' || t.mediaType === 'video')
      ),
    ];
    const trackMap = new Map();
    for (const track of combinedTracks) {
      const analyticsId = getTrackAnalyticsId(track) || track.id || track.videoUrl;
      if (analyticsId) {
        trackMap.set(analyticsId, track);
      }
    }

    const allTrackIds = new Set([
      ...trackMap.keys(),
      ...Object.keys(stats.plays || {}),
      ...Object.keys(stats.downloads || {}),
      ...Object.keys(stats.listeningSeconds || {}),
      ...Object.keys(stats.activeByTrack || {}),
    ]);

    const trackRows = [];
    const bySection = {};
    let totalPlays = 0;
    let totalDownloads = 0;
    let totalListeningSeconds = 0;

    for (const id of allTrackIds) {
      const meta = trackMap.get(id);
      const plays = Number(stats.plays?.[id]) || 0;
      const downloads = Number(stats.downloads?.[id]) || 0;
      const listeningSeconds = Number(stats.listeningSeconds?.[id]) || 0;
      const activeNow = Number(stats.activeByTrack?.[id]) || 0;
      const lastPlayedAt = stats.lastPlayedAt?.[id] || null;
      const sourceSection = meta?.sourceSection || 'other';
      const sourceLabel = meta?.sourceLabel || 'Other';

      totalPlays += plays;
      totalDownloads += downloads;
      totalListeningSeconds += listeningSeconds;

      if (!bySection[sourceSection]) {
        bySection[sourceSection] = {
          section: sourceSection,
          label: sourceLabel,
          plays: 0,
          downloads: 0,
          listeningSeconds: 0,
          trackCount: 0,
        };
      }
      bySection[sourceSection].plays += plays;
      bySection[sourceSection].downloads += downloads;
      bySection[sourceSection].listeningSeconds += listeningSeconds;
      bySection[sourceSection].trackCount += 1;

      trackRows.push({
        id,
        title: meta?.mixTitle || id,
        artistName: meta?.artistName || 'Unknown Artist',
        genre: meta?.genre || '—',
        sourceSection,
        sourceLabel,
        artworkUrl: meta?.artworkUrl || null,
        isCustomUpload: Boolean(meta?.isCustomUpload),
        plays,
        downloads,
        listeningSeconds,
        activeNow,
        lastPlayedAt,
      });
    }

    trackRows.sort((a, b) => {
      if (b.activeNow !== a.activeNow) return b.activeNow - a.activeNow;
      if (b.plays !== a.plays) return b.plays - a.plays;
      if (b.listeningSeconds !== a.listeningSeconds) return b.listeningSeconds - a.listeningSeconds;
      return a.title.localeCompare(b.title);
    });

    const dailySeries = buildLastNDaysSeries(stats.dailyPlays || {}, 14);
    const playsLast7Days = dailySeries.slice(-7).reduce((sum, d) => sum + d.plays, 0);

    let storageWarning = null;
    if (stats.storageError) {
      storageWarning = `S3 analytics sync error (${stats.storageError}). Verify AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, and s3:GetObject/s3:PutObject permissions on _analytics/audio-stats.json.`;
    } else if (stats.storage === 'memory') {
      storageWarning =
        'Analytics are currently stored in ephemeral serverless memory because AWS S3 credentials are not configured and local disk is read-only. Configure AWS S3 environment variables so plays persist across serverless instances.';
    }

    return NextResponse.json(
      {
        summary: {
          activeListeners: stats.activeListeners || 0,
          totalPlays,
          playsLast7Days,
          totalDownloads,
          totalListeningSeconds,
          totalCatalogTracks: combinedTracks.length,
          customUploadedTracks: customCatalog.tracks.length,
          statsStorage: stats.storage,
          catalogStorage: customCatalog.storage,
          ...(storageWarning ? { storageWarning } : {}),
          updatedAt: stats.updatedAt,
        },
        dailySeries,
        sectionBreakdown: Object.values(bySection).sort((a, b) => b.plays - a.plays),
        tracks: trackRows,
        recentEvents: (stats.recentEvents || []).map((ev) => ({
          ...ev,
          trackTitle: trackMap.get(ev.trackId)?.mixTitle || ev.trackId,
        })),
        djTools: buildDjToolsSummary(stats.djTools),
      },
      { headers: ADMIN_SECURITY_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { error: 'Unable to compile admin analytics' },
      { status: 500, headers: ADMIN_SECURITY_HEADERS }
    );
  }
}
