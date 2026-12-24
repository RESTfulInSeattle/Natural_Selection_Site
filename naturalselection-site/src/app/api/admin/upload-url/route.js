import { NextResponse } from 'next/server';
import { getAdminSessionFromRequest } from '@/lib/adminAuth';
import { createPresignedS3Url, getS3Config } from '@/lib/s3Client';
import { buildUploadStoragePlan } from '@/lib/dynamicCatalogStore';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
};

const ALLOWED_AUDIO_TYPES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/x-mpeg',
]);

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

function extractExtension(fileName, fallback) {
  const str = String(fileName || '').trim();
  const idx = str.lastIndexOf('.');
  if (idx < 0 || idx === str.length - 1) return fallback;
  return str.slice(idx + 1).toLowerCase();
}

export async function POST(request) {
  const session = getAdminSessionFromRequest(request);
  if (!session) {
    return NextResponse.json(
      { error: 'Unauthorized. Please sign in as admin.' },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const s3Cfg = getS3Config();
  if (!s3Cfg.configured) {
    return NextResponse.json(
      {
        error:
          'AWS S3 credentials are not configured. Set AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY in your environment.',
      },
      { status: 503, headers: NO_STORE_HEADERS }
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

  const title = String(body?.title || '').trim();
  if (!title) {
    return NextResponse.json(
      { error: 'Track / mix title is required to prepare S3 upload URLs.' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const mp3ContentType = String(body?.mp3ContentType || 'audio/mpeg').trim().toLowerCase();
  const artworkContentType = String(body?.artworkContentType || 'image/jpeg').trim().toLowerCase();

  if (!ALLOWED_AUDIO_TYPES.has(mp3ContentType)) {
    return NextResponse.json(
      { error: 'Audio file must be an MP3 (audio/mpeg).' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }
  if (!ALLOWED_IMAGE_TYPES.has(artworkContentType)) {
    return NextResponse.json(
      { error: 'Artwork file must be a JPG, PNG, or WebP image.' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const mp3Ext = extractExtension(body?.mp3FileName, 'mp3');
  const artworkExt = extractExtension(
    body?.artworkFileName,
    artworkContentType === 'image/png' ? 'png' : artworkContentType === 'image/webp' ? 'webp' : 'jpg'
  );

  try {
    const plan = buildUploadStoragePlan({
      title,
      sourceSection: body?.sourceSection || 'clayton-mixes',
      genre: body?.genre || '',
      collectionTitle: body?.collectionTitle || '',
      trackNumber: body?.trackNumber || null,
      bucketOverride: body?.bucket || null,
      mp3Extension: mp3Ext === 'mp3' ? 'mp3' : 'mp3',
      artworkExtension: artworkExt,
    });

    const cacheControl = 'public, max-age=31536000, immutable';

    const mp3Upload = createPresignedS3Url({
      method: 'PUT',
      bucket: plan.bucket,
      region: plan.region,
      key: plan.mp3Key,
      contentType: mp3ContentType,
      cacheControl,
      expiresIn: 1800, // 30 minutes for large 150MB DJ mix uploads
    });

    const artworkUpload = createPresignedS3Url({
      method: 'PUT',
      bucket: plan.bucket,
      region: plan.region,
      key: plan.artworkKey,
      contentType: artworkContentType,
      cacheControl,
      expiresIn: 900,
    });

    return NextResponse.json(
      {
        bucket: plan.bucket,
        region: plan.region,
        mp3: mp3Upload,
        artwork: artworkUpload,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || 'Unable to generate presigned S3 upload URLs.' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }
}
