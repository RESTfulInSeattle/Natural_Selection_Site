import { NextResponse } from 'next/server';
import {
  ADMIN_SECURITY_HEADERS,
  getAdminSessionFromRequest,
  isAllowedAdminRequestHost,
  readSafeJsonBody,
  verifyAdminCsrf,
} from '@/lib/adminAuth';
import { createPresignedS3Url, getS3Config } from '@/lib/s3Client';
import { buildUploadStoragePlan } from '@/lib/dynamicCatalogStore';

export const dynamic = 'force-dynamic';

const ALLOWED_AUDIO_TYPES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/x-mpeg',
]);

const ALLOWED_VIDEO_TYPES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime', // .mov
]);

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

const ALLOWED_IMAGE_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp']);

function extractExtension(fileName, fallback) {
  const str = String(fileName || '').trim();
  const idx = str.lastIndexOf('.');
  if (idx < 0 || idx === str.length - 1) return fallback;
  return str.slice(idx + 1).toLowerCase().replace(/[^a-z0-9]/g, '') || fallback;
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
      { error: 'Unauthorized. Please sign in as admin.' },
      { status: 401, headers: ADMIN_SECURITY_HEADERS }
    );
  }

  const s3Cfg = getS3Config();
  if (!s3Cfg.configured) {
    return NextResponse.json(
      {
        error:
          'AWS S3 credentials are not configured. Set AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY in your environment.',
      },
      { status: 503, headers: ADMIN_SECURITY_HEADERS }
    );
  }

  const parsedBody = await readSafeJsonBody(request);
  if (!parsedBody.ok) {
    return NextResponse.json(
      { error: parsedBody.error },
      { status: parsedBody.status, headers: ADMIN_SECURITY_HEADERS }
    );
  }

  const body = parsedBody.data;
  const title = String(body?.title || '').trim();
  if (!title || title.length > 200) {
    return NextResponse.json(
      { error: 'Track / video title (1–200 characters) is required to prepare S3 upload URLs.' },
      { status: 400, headers: ADMIN_SECURITY_HEADERS }
    );
  }

  const mediaKind =
    body?.mediaKind === 'video' || body?.sourceSection === 'videos' ? 'video' : 'audio';

  const hasMediaRequest = body?.includeMedia !== false;
  const hasArtworkRequest = body?.includeArtwork !== false;

  if (!hasMediaRequest && !hasArtworkRequest) {
    return NextResponse.json(
      { error: 'At least one media or artwork file must be selected for S3 upload.' },
      { status: 400, headers: ADMIN_SECURITY_HEADERS }
    );
  }

  const mediaContentType = String(
    body?.mediaContentType || body?.mp3ContentType || (mediaKind === 'video' ? 'video/mp4' : 'audio/mpeg')
  )
    .trim()
    .toLowerCase();
  const artworkContentType = String(body?.artworkContentType || 'image/jpeg').trim().toLowerCase();

  if (hasMediaRequest) {
    if (mediaKind === 'video') {
      if (!ALLOWED_VIDEO_TYPES.has(mediaContentType)) {
        return NextResponse.json(
          { error: 'Video file must be MP4, WebM, or QuickTime MOV.' },
          { status: 400, headers: ADMIN_SECURITY_HEADERS }
        );
      }
    } else if (!ALLOWED_AUDIO_TYPES.has(mediaContentType)) {
      return NextResponse.json(
        { error: 'Audio file must be an MP3 (audio/mpeg).' },
        { status: 400, headers: ADMIN_SECURITY_HEADERS }
      );
    }
  }

  if (hasArtworkRequest && !ALLOWED_IMAGE_TYPES.has(artworkContentType)) {
    return NextResponse.json(
      { error: 'Artwork / poster file must be a JPG, PNG, or WebP image.' },
      { status: 400, headers: ADMIN_SECURITY_HEADERS }
    );
  }

  const rawFileName = body?.mediaFileName || body?.mp3FileName || '';
  const videoDefaultExt =
    mediaContentType === 'video/webm'
      ? 'webm'
      : mediaContentType === 'video/quicktime'
        ? 'mov'
        : 'mp4';
  const mediaExt = extractExtension(rawFileName, mediaKind === 'video' ? videoDefaultExt : 'mp3');
  const artworkDefaultExt =
    artworkContentType === 'image/png' ? 'png' : artworkContentType === 'image/webp' ? 'webp' : 'jpg';
  const extractedArtworkExt = extractExtension(body?.artworkFileName, artworkDefaultExt);
  const artworkExt = ALLOWED_IMAGE_EXTENSIONS.has(extractedArtworkExt)
    ? extractedArtworkExt === 'jpeg'
      ? 'jpg'
      : extractedArtworkExt
    : artworkDefaultExt;

  try {
    const plan = buildUploadStoragePlan({
      title,
      sourceSection: body?.sourceSection || (mediaKind === 'video' ? 'videos' : 'clayton-mixes'),
      mediaKind,
      genre: body?.genre || '',
      collectionTitle: body?.collectionTitle || '',
      trackNumber: body?.trackNumber || null,
      bucketOverride: body?.bucket || null,
      mp3Extension: 'mp3',
      videoExtension: ['mp4', 'webm', 'mov'].includes(mediaExt) ? mediaExt : videoDefaultExt,
      artworkExtension: artworkExt,
    });

    const cacheControl = 'public, max-age=31536000, immutable';

    const mediaUpload = hasMediaRequest
      ? createPresignedS3Url({
          method: 'PUT',
          bucket: plan.bucket,
          region: plan.region,
          key: plan.mediaKey,
          contentType: mediaContentType,
          cacheControl,
          expiresIn: mediaKind === 'video' ? 3600 : 1800,
        })
      : null;

    const artworkUpload = hasArtworkRequest
      ? createPresignedS3Url({
          method: 'PUT',
          bucket: plan.bucket,
          region: plan.region,
          key: plan.artworkKey,
          contentType: artworkContentType,
          cacheControl,
          expiresIn: 900,
        })
      : null;

    return NextResponse.json(
      {
        bucket: plan.bucket,
        region: plan.region,
        mediaKind,
        media: mediaUpload,
        mp3: mediaUpload, // backward-compatible alias for audio callers
        artwork: artworkUpload,
      },
      { headers: ADMIN_SECURITY_HEADERS }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err?.message || 'Unable to generate presigned S3 upload URLs.' },
      { status: 400, headers: ADMIN_SECURITY_HEADERS }
    );
  }
}
