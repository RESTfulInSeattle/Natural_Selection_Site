import fs from 'fs';
import path from 'path';
import { getS3Config, getS3Json, putS3Json } from '@/lib/s3Client';

export const CATALOG_S3_KEY = '_catalog/custom-tracks.json';
export const CATALOG_CACHE_TTL_MS = 10_000;

const SECTION_META = {
  'clayton-mixes': {
    sourceLabel: 'Clayton Mixes',
    sourceRoute: '/clayton-the-chemist#dj-mixes',
    mediaType: 'dj-mix',
    defaultCollectionTitle: 'Clayton The Chemist DJ Mixes',
    defaultArtist: 'Clayton The Chemist',
    defaultPrefix: 'clayton-the-chemist/dj-mixes',
  },
  'clayton-and-fulcrum-mixes': {
    sourceLabel: 'Clayton & Fulcrum Mixes',
    sourceRoute: '/clayton-and-fulcrum#dj-mixes',
    mediaType: 'dj-mix',
    defaultCollectionTitle: 'Clayton & Fulcrum — Natural Selection DJ Mixes',
    defaultArtist: 'Clayton & Fulcrum',
    defaultPrefix: 'clayton-and-fulcrum/dj-mixes',
  },
  'clayton-releases': {
    sourceLabel: 'Clayton Releases',
    sourceRoute: '/clayton-the-chemist#releases',
    mediaType: 'ep-track',
    defaultCollectionTitle: 'Clayton The Chemist Releases',
    defaultArtist: 'Clayton The Chemist',
    defaultPrefix: 'clayton-the-chemist/releases',
  },
  'dj-services': {
    sourceLabel: 'DJ Services',
    sourceRoute: '/dj-services#sample-mixes',
    mediaType: 'event-mix',
    defaultCollectionTitle: 'DJ Services Sample Mixes',
    defaultArtist: 'Dave Clayton — Event Mix',
    defaultPrefix: 'dj-services/sample-mixes',
  },
  music: {
    sourceLabel: 'Natural Selection Music',
    sourceRoute: '/music',
    mediaType: 'album-track',
    defaultCollectionTitle: 'Natural Selection Music',
    defaultArtist: 'Clayton and Fulcrum',
    defaultPrefix: 'music/albums',
  },
  publishing: {
    sourceLabel: 'Music Publishing',
    sourceRoute: '/publishing',
    mediaType: 'licensing',
    defaultCollectionTitle: 'Natural Selection Publishing Catalog',
    defaultArtist: 'Natural Selection',
    defaultPrefix: 'publishing/musica-de-ns',
  },
  videos: {
    sourceLabel: 'HD Videos',
    sourceRoute: '/clayton-the-chemist#videos',
    mediaType: 'video',
    defaultCollectionTitle: 'Natural Selection Video Sessions',
    defaultArtist: 'Clayton The Chemist',
    defaultPrefix: 'videos',
    isVideoSection: true,
  },
};

export const UPLOAD_SECTIONS = Object.entries(SECTION_META).map(([id, meta]) => ({
  id,
  ...meta,
}));

export function slugifyMediaSegment(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/&/g, ' and ')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'untitled';
}

export function buildUploadStoragePlan({
  title,
  sourceSection = 'clayton-mixes',
  mediaKind = 'audio', // 'audio' | 'video'
  genre = '',
  collectionTitle = '',
  trackNumber = null,
  bucketOverride = null,
  mp3Extension = 'mp3',
  videoExtension = 'mp4',
  artworkExtension = 'jpg',
}) {
  const section = SECTION_META[sourceSection] || SECTION_META['clayton-mixes'];
  const isVideo = mediaKind === 'video' || Boolean(section.isVideoSection);
  const s3Cfg = getS3Config();
  const bucket = bucketOverride
    ? String(bucketOverride).trim()
    : section.useCfBucket
      ? s3Cfg.cfBucket
      : s3Cfg.primaryBucket;

  if (!s3Cfg.allowedBuckets.includes(bucket)) {
    throw new Error(`Bucket "${bucket}" is not in the allowed S3 buckets list.`);
  }

  const titleSlug = slugifyMediaSegment(title);
  const genreSlug = genre ? slugifyMediaSegment(genre) : '';
  const collectionSlug = collectionTitle ? slugifyMediaSegment(collectionTitle) : '';
  const safeMp3Ext = mp3Extension.toLowerCase().replace(/[^a-z0-9]/g, '') || 'mp3';
  const safeVideoExt = videoExtension.toLowerCase().replace(/[^a-z0-9]/g, '') || 'mp4';
  const safeArtExt = artworkExtension.toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';

  if (isVideo) {
    const folderParts = ['videos'];
    if (genreSlug) folderParts.push(genreSlug);
    folderParts.push(titleSlug);
    const baseFolder = folderParts.filter(Boolean).join('/');
    const videoKey = `${baseFolder}/video.${safeVideoExt}`;
    const posterKey = `${baseFolder}/poster.${safeArtExt}`;
    return {
      bucket,
      region: s3Cfg.region,
      mediaKind: 'video',
      mediaKey: videoKey,
      mp3Key: videoKey, // backward-compatible alias
      videoKey,
      artworkKey: posterKey,
    };
  }

  let folderParts = [];
  if (section.defaultPrefix) {
    folderParts.push(section.defaultPrefix);
  }

  const isMultiTrackRelease =
    sourceSection === 'music' || sourceSection === 'clayton-releases';

  if (isMultiTrackRelease) {
    folderParts.push(collectionSlug || titleSlug);
    const numPrefix =
      Number.isFinite(Number(trackNumber)) && Number(trackNumber) > 0
        ? `${String(Math.floor(Number(trackNumber))).padStart(2, '0')}-`
        : '';
    const baseFolder = folderParts.filter(Boolean).join('/');
    const audioKey = `${baseFolder}/${numPrefix}${titleSlug}.${safeMp3Ext}`;
    return {
      bucket,
      region: s3Cfg.region,
      mediaKind: 'audio',
      mediaKey: audioKey,
      mp3Key: audioKey,
      artworkKey: `${baseFolder}/artwork.${safeArtExt}`,
    };
  }

  if (sourceSection === 'clayton-mixes' && genreSlug) {
    folderParts.push(genreSlug);
  }
  folderParts.push(titleSlug);
  const baseFolder = folderParts.filter(Boolean).join('/');
  const audioKey = `${baseFolder}/audio.${safeMp3Ext}`;

  return {
    bucket,
    region: s3Cfg.region,
    mediaKind: 'audio',
    mediaKey: audioKey,
    mp3Key: audioKey,
    artworkKey: `${baseFolder}/artwork.${safeArtExt}`,
  };
}

function getLocalCatalogPath() {
  return process.env.MEDIA_CATALOG_FILE || path.join(process.cwd(), '.data', 'custom-tracks.json');
}

function getMemoryStore() {
  if (!globalThis.__nsCustomCatalog) {
    globalThis.__nsCustomCatalog = {
      tracks: [],
      updatedAt: null,
      loadedAt: 0,
      source: 'uninitialized',
    };
  }
  return globalThis.__nsCustomCatalog;
}

export function resetDynamicCatalogCache() {
  globalThis.__nsCustomCatalog = {
    tracks: [],
    updatedAt: null,
    loadedAt: 0,
    source: 'uninitialized',
  };
}

function sanitizeExternalLinks(links) {
  if (!links || typeof links !== 'object') return {};
  const allowed = ['soundcloud', 'spotify', 'appleMusic', 'amazonMusic', 'bandcamp'];
  const result = {};
  for (const key of allowed) {
    const val = typeof links[key] === 'string' ? links[key].trim() : '';
    if (val && /^https?:\/\//i.test(val)) {
      result[key] = val;
    }
  }
  return result;
}

export function normalizeCustomTrack(input) {
  if (!input || typeof input !== 'object') {
    throw new Error('Track metadata is required');
  }
  const mixTitle = String(input.mixTitle || input.title || '').trim();
  const isVideoInput =
    input.mediaKind === 'video' ||
    input.mediaType === 'video' ||
    input.sourceSection === 'videos' ||
    Boolean(input.videoUrl && !input.mp3Url);

  const mp3Url = String(input.mp3Url || '').trim();
  const videoUrl = String(input.videoUrl || (isVideoInput ? mp3Url : '')).trim();
  const artworkUrl = String(input.artworkUrl || '').trim();

  if (!mixTitle) throw new Error('Track title is required');
  if (isVideoInput) {
    if (!videoUrl || !/^https?:\/\//i.test(videoUrl)) {
      throw new Error('Valid Video URL is required');
    }
  } else if (!mp3Url || !/^https?:\/\//i.test(mp3Url)) {
    throw new Error('Valid MP3 URL is required');
  }
  if (!artworkUrl || !/^https?:\/\//i.test(artworkUrl)) {
    throw new Error('Valid JPG/Artwork URL is required');
  }

  const defaultSection = isVideoInput ? 'videos' : 'clayton-mixes';
  const sourceSection = SECTION_META[input.sourceSection]
    ? input.sourceSection
    : defaultSection;
  const meta = SECTION_META[sourceSection];

  const baseId = input.id
    ? String(input.id).trim().replace(/[\u0000-\u001f\u007f]/g, '')
    : `${sourceSection}-${slugifyMediaSegment(mixTitle)}`;

  const trackNumber =
    input.trackNumber !== undefined && input.trackNumber !== null && input.trackNumber !== ''
      ? Math.max(1, Math.floor(Number(input.trackNumber) || 1))
      : null;

  const releaseYear =
    input.releaseYear !== undefined && input.releaseYear !== null && input.releaseYear !== ''
      ? Math.floor(Number(input.releaseYear) || new Date().getFullYear())
      : null;

  const collectionTitle =
    String(input.collectionTitle || input.albumTitle || '').trim() ||
    meta.defaultCollectionTitle;

  const externalLinks = sanitizeExternalLinks(input.externalLinks);
  const primaryMediaUrl = isVideoInput ? videoUrl : mp3Url;

  return {
    id: baseId,
    mediaKind: isVideoInput ? 'video' : 'audio',
    mixTitle,
    artistName: String(input.artistName || meta.defaultArtist).trim(),
    albumTitle: String(input.albumTitle || collectionTitle).trim(),
    collectionTitle,
    collectionId: input.collectionId
      ? slugifyMediaSegment(input.collectionId)
      : slugifyMediaSegment(collectionTitle),
    ...(trackNumber ? { trackNumber } : {}),
    ...(releaseYear ? { releaseYear } : {}),
    genre: String(input.genre || (isVideoInput ? 'Live Video Set' : 'Electronic')).trim(),
    description: String(input.description || '').trim(),
    sourceSection,
    sourceLabel: meta.sourceLabel,
    sourceRoute: String(input.sourceRoute || meta.sourceRoute).trim(),
    mediaType: String(input.mediaType || (isVideoInput ? 'video' : meta.mediaType)).trim(),
    downloadable: input.downloadable !== false,
    ...(isVideoInput ? { videoUrl, mp3Url: mp3Url || '' } : { mp3Url }),
    artworkUrl,
    downloadUrl: String(input.downloadUrl || primaryMediaUrl).trim(),
    ...(input.downloadFilename ? { downloadFilename: String(input.downloadFilename).trim() } : {}),
    ...(input.waveformUrl && /^https?:\/\//i.test(String(input.waveformUrl).trim())
      ? { waveformUrl: String(input.waveformUrl).trim() }
      : {}),
    ...(Array.isArray(input.waveformPeaks) && input.waveformPeaks.length > 0
      ? { waveformPeaks: input.waveformPeaks }
      : {}),
    ...(Array.isArray(input.cuePoints) && input.cuePoints.length > 0
      ? { cuePoints: input.cuePoints }
      : {}),
    ...(input.tracklist ? { tracklist: input.tracklist } : {}),
    ...(input.s3Bucket ? { s3Bucket: String(input.s3Bucket).trim() } : {}),
    ...(input.mp3Key ? { mp3Key: String(input.mp3Key).trim() } : {}),
    ...(input.videoKey ? { videoKey: String(input.videoKey).trim() } : {}),
    ...(input.artworkKey ? { artworkKey: String(input.artworkKey).trim() } : {}),
    ...(Object.keys(externalLinks).length > 0 ? { externalLinks } : {}),
    isCustomUpload: true,
    createdAt: input.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

function readLocalManifest() {
  const filePath = getLocalCatalogPath();
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.tracks)) {
      return {
        tracks: parsed.tracks,
        updatedAt: parsed.updatedAt || null,
        source: 'file',
      };
    }
  } catch {
    // Ignore unreadable local manifest
  }
  return null;
}

function writeLocalManifest(manifest) {
  const filePath = getLocalCatalogPath();
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(manifest, null, 2), 'utf8');
    fs.renameSync(tmp, filePath);
    return true;
  } catch {
    return false;
  }
}

export async function getCustomTracks({ forceRefresh = false } = {}) {
  const mem = getMemoryStore();
  const now = Date.now();
  if (!forceRefresh && mem.loadedAt > 0 && now - mem.loadedAt < CATALOG_CACHE_TTL_MS) {
    return {
      tracks: mem.tracks,
      updatedAt: mem.updatedAt,
      storage: mem.source,
    };
  }

  const s3Cfg = getS3Config();
  if (s3Cfg.configured) {
    try {
      const s3Manifest = await getS3Json({
        bucket: s3Cfg.primaryBucket,
        key: CATALOG_S3_KEY,
      });
      const tracks = Array.isArray(s3Manifest?.tracks) ? s3Manifest.tracks : [];
      mem.tracks = tracks;
      mem.updatedAt = s3Manifest?.updatedAt || null;
      mem.loadedAt = now;
      mem.source = 's3';
      return { tracks, updatedAt: mem.updatedAt, storage: 's3' };
    } catch {
      // Fall back to local file or memory
    }
  }

  const local = readLocalManifest();
  if (local) {
    mem.tracks = local.tracks;
    mem.updatedAt = local.updatedAt;
    mem.loadedAt = now;
    mem.source = 'file';
    return { tracks: local.tracks, updatedAt: local.updatedAt, storage: 'file' };
  }

  mem.loadedAt = now;
  if (mem.source === 'uninitialized') mem.source = 'memory';
  return { tracks: mem.tracks, updatedAt: mem.updatedAt, storage: mem.source };
}

async function saveCustomTracksManifest(tracks) {
  const updatedAt = new Date().toISOString();
  const manifest = {
    version: 1,
    updatedAt,
    tracks,
  };

  const mem = getMemoryStore();
  mem.tracks = tracks;
  mem.updatedAt = updatedAt;
  mem.loadedAt = Date.now();

  const s3Cfg = getS3Config();
  if (s3Cfg.configured) {
    await putS3Json({
      bucket: s3Cfg.primaryBucket,
      key: CATALOG_S3_KEY,
      data: manifest,
      cacheControl: 'no-cache, no-store, must-revalidate',
    });
    mem.source = 's3';
    writeLocalManifest(manifest);
    return { tracks, updatedAt, storage: 's3' };
  }

  const wroteFile = writeLocalManifest(manifest);
  mem.source = wroteFile ? 'file' : 'memory';
  return { tracks, updatedAt, storage: mem.source };
}

export async function upsertCustomTrack(trackInput) {
  const normalized = normalizeCustomTrack(trackInput);
  const current = await getCustomTracks({ forceRefresh: true });
  const existingIdx = current.tracks.findIndex((t) => t.id === normalized.id);

  let nextTracks;
  if (existingIdx >= 0) {
    const existing = current.tracks[existingIdx];
    nextTracks = [...current.tracks];
    nextTracks[existingIdx] = {
      ...existing,
      ...normalized,
      createdAt: existing.createdAt || normalized.createdAt,
    };
  } else {
    nextTracks = [normalized, ...current.tracks];
  }

  const saved = await saveCustomTracksManifest(nextTracks);
  return {
    track: nextTracks.find((t) => t.id === normalized.id),
    ...saved,
  };
}

export async function removeCustomTrack(trackId) {
  const cleanId = String(trackId || '').trim();
  if (!cleanId) throw new Error('trackId is required');

  const current = await getCustomTracks({ forceRefresh: true });
  const target = current.tracks.find((t) => t.id === cleanId) || null;
  if (!target) {
    return { removed: null, ...current };
  }

  const nextTracks = current.tracks.filter((t) => t.id !== cleanId);
  const saved = await saveCustomTracksManifest(nextTracks);
  return {
    removed: target,
    ...saved,
  };
}
