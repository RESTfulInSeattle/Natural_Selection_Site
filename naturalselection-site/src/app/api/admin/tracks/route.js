import { NextResponse } from 'next/server';
import { getAdminSessionFromRequest } from '@/lib/adminAuth';
import {
  getCustomTracks,
  upsertCustomTrack,
  removeCustomTrack,
} from '@/lib/dynamicCatalogStore';
import { deleteS3Object, getS3Config } from '@/lib/s3Client';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
};

export async function GET(request) {
  const session = getAdminSessionFromRequest(request);
  if (!session) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const result = await getCustomTracks({ forceRefresh: true });
    return NextResponse.json(result, { headers: NO_STORE_HEADERS });
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || 'Unable to load catalog tracks' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}

export async function POST(request) {
  const session = getAdminSessionFromRequest(request);
  if (!session) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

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

  try {
    const saved = await upsertCustomTrack(body);
    return NextResponse.json(saved, { status: 201, headers: NO_STORE_HEADERS });
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || 'Unable to save track metadata' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }
}

export async function DELETE(request) {
  const session = getAdminSessionFromRequest(request);
  if (!session) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const { searchParams } = new URL(request.url);
  const trackId = searchParams.get('id');
  const deleteFiles = searchParams.get('deleteFiles') === '1';

  if (!trackId) {
    return NextResponse.json(
      { error: 'Track id query parameter is required' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const result = await removeCustomTrack(trackId);
    const s3Cfg = getS3Config();
    if (deleteFiles && result.removed && s3Cfg.configured) {
      const targetBucket = result.removed.s3Bucket || s3Cfg.primaryBucket;
      if (s3Cfg.allowedBuckets.includes(targetBucket)) {
        if (result.removed.mp3Key) {
          await deleteS3Object({ bucket: targetBucket, key: result.removed.mp3Key }).catch(() => {});
        }
        if (result.removed.videoKey && result.removed.videoKey !== result.removed.mp3Key) {
          await deleteS3Object({ bucket: targetBucket, key: result.removed.videoKey }).catch(() => {});
        }
        if (result.removed.artworkKey) {
          await deleteS3Object({ bucket: targetBucket, key: result.removed.artworkKey }).catch(() => {});
        }
      }
    }
    return NextResponse.json(result, { headers: NO_STORE_HEADERS });
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || 'Unable to remove track' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
