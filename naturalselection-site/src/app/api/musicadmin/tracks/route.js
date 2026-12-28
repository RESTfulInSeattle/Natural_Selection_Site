import { NextResponse } from 'next/server';
import {
  ADMIN_SECURITY_HEADERS,
  getAdminSessionFromRequest,
  isAllowedAdminRequestHost,
  readSafeJsonBody,
  verifyAdminCsrf,
} from '@/lib/adminAuth';
import {
  getCustomTracks,
  upsertCustomTrack,
  removeCustomTrack,
} from '@/lib/dynamicCatalogStore';
import { deleteS3Object, getS3Config } from '@/lib/s3Client';

export const dynamic = 'force-dynamic';

function isSafeS3MediaKey(key) {
  if (typeof key !== 'string' || !key) return false;
  if (key.includes('..') || key.startsWith('/') || key.startsWith('_')) return false;
  return /^[a-z0-9][a-z0-9/_.-]{1,500}$/i.test(key);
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
    const result = await getCustomTracks({ forceRefresh: true });
    return NextResponse.json(result, { headers: ADMIN_SECURITY_HEADERS });
  } catch {
    return NextResponse.json(
      { error: 'Unable to load catalog tracks' },
      { status: 500, headers: ADMIN_SECURITY_HEADERS }
    );
  }
}

export async function POST(request) {
  if (!isAllowedAdminRequestHost(request)) {
    return NextResponse.json({ error: 'Not Found' }, { status: 404, headers: ADMIN_SECURITY_HEADERS });
  }

  const csrf = verifyAdminCsrf(request);
  if (!csrf.ok) {
    return NextResponse.json(
      { error: csrf.error },
      { status: 403, headers: ADMIN_SECURITY_HEADERS }
    );
  }

  const session = getAdminSessionFromRequest(request);
  if (!session) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401, headers: ADMIN_SECURITY_HEADERS }
    );
  }

  const parsedBody = await readSafeJsonBody(request);
  if (!parsedBody.ok) {
    return NextResponse.json(
      { error: parsedBody.error },
      { status: parsedBody.status, headers: ADMIN_SECURITY_HEADERS }
    );
  }

  try {
    const saved = await upsertCustomTrack(parsedBody.data);
    return NextResponse.json(saved, { status: 201, headers: ADMIN_SECURITY_HEADERS });
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || 'Unable to save track metadata' },
      { status: 400, headers: ADMIN_SECURITY_HEADERS }
    );
  }
}

export async function DELETE(request) {
  if (!isAllowedAdminRequestHost(request)) {
    return NextResponse.json({ error: 'Not Found' }, { status: 404, headers: ADMIN_SECURITY_HEADERS });
  }

  const csrf = verifyAdminCsrf(request);
  if (!csrf.ok) {
    return NextResponse.json(
      { error: csrf.error },
      { status: 403, headers: ADMIN_SECURITY_HEADERS }
    );
  }

  const session = getAdminSessionFromRequest(request);
  if (!session) {
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401, headers: ADMIN_SECURITY_HEADERS }
    );
  }

  const { searchParams } = new URL(request.url);
  const trackId = searchParams.get('id');
  const deleteFiles = searchParams.get('deleteFiles') === '1';

  if (!trackId || trackId.length > 200) {
    return NextResponse.json(
      { error: 'Valid track id query parameter is required' },
      { status: 400, headers: ADMIN_SECURITY_HEADERS }
    );
  }

  try {
    const result = await removeCustomTrack(trackId);
    const s3Cfg = getS3Config();
    if (deleteFiles && result.removed && s3Cfg.configured) {
      const targetBucket = result.removed.s3Bucket || s3Cfg.primaryBucket;
      if (s3Cfg.allowedBuckets.includes(targetBucket)) {
        if (isSafeS3MediaKey(result.removed.mp3Key)) {
          await deleteS3Object({ bucket: targetBucket, key: result.removed.mp3Key }).catch(() => {});
        }
        if (
          isSafeS3MediaKey(result.removed.videoKey) &&
          result.removed.videoKey !== result.removed.mp3Key
        ) {
          await deleteS3Object({ bucket: targetBucket, key: result.removed.videoKey }).catch(() => {});
        }
        if (isSafeS3MediaKey(result.removed.artworkKey)) {
          await deleteS3Object({ bucket: targetBucket, key: result.removed.artworkKey }).catch(() => {});
        }
      }
    }
    return NextResponse.json(result, { headers: ADMIN_SECURITY_HEADERS });
  } catch {
    return NextResponse.json(
      { error: 'Unable to remove track' },
      { status: 500, headers: ADMIN_SECURITY_HEADERS }
    );
  }
}
