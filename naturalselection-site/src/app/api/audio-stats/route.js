import { NextResponse } from 'next/server';
import {
  getStatsSnapshot,
  recordPlay,
  recordDownload,
  recordHeartbeat,
  recordLeave,
  sanitizeId,
  validateAction,
} from '@/lib/audioStatsStore';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
};

function toPublicSnapshot(snapshot) {
  if (!snapshot || typeof snapshot !== 'object') return snapshot;
  const { storageError: _storageError, s3Configured: _s3Configured, ...publicFields } = snapshot;
  return publicFields;
}

export async function GET() {
  try {
    const snapshot = await getStatsSnapshot();
    return NextResponse.json(toPublicSnapshot(snapshot), { headers: NO_STORE_HEADERS });
  } catch {
    return NextResponse.json(
      { error: 'Unable to load audio statistics' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function POST(request) {
  let body;
  try {
    const text = await request.text();
    body = text ? JSON.parse(text) : null;
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON payload' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const action = validateAction(body?.action);
  if (!action) {
    return NextResponse.json(
      { error: 'Invalid action. Expected "play", "download", "heartbeat", or "leave".' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const trackId = body?.trackId ? sanitizeId(body.trackId) : null;
  const sessionId = body?.sessionId ? sanitizeId(body.sessionId, 128) : null;

  try {
    let snapshot;
    if (action === 'play') {
      if (!trackId) {
        return NextResponse.json(
          { error: 'trackId is required for play events' },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      snapshot = await recordPlay(trackId, sessionId);
    } else if (action === 'download') {
      if (!trackId) {
        return NextResponse.json(
          { error: 'trackId is required for download events' },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      snapshot = await recordDownload(trackId);
    } else if (action === 'heartbeat') {
      if (!sessionId) {
        return NextResponse.json(
          { error: 'sessionId is required for heartbeat events' },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      snapshot = await recordHeartbeat(sessionId, trackId);
    } else {
      if (!sessionId) {
        return NextResponse.json(
          { error: 'sessionId is required for leave events' },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      snapshot = await recordLeave(sessionId);
    }

    return NextResponse.json(toPublicSnapshot(snapshot), { headers: NO_STORE_HEADERS });
  } catch {
    return NextResponse.json(
      { error: 'Unable to record audio event' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
