// Centralized AWS S3 / CloudFront media configuration
// Canonical bucket: natural-selection-media (us-west-2)
// Production CloudFront CDN: https://media.naturalselectionmusic.com

export const MEDIA_BASE_URL = (
  process.env.NEXT_PUBLIC_MEDIA_BASE_URL ||
  'https://media.naturalselectionmusic.com'
).replace(/\/$/, '');

/**
 * Encode a slash-delimited S3 key path segment-by-segment.
 * @param {string} keyPath
 * @returns {string}
 */
export function encodeS3Path(keyPath) {
  return String(keyPath || '')
    .replace(/^\/+/, '')
    .split('/')
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join('/');
}

const KNOWN_MEDIA_EXTENSIONS = new Set([
  'mp3',
  'wav',
  'flac',
  'm4a',
  'aac',
  'ogg',
  'mp4',
  'mov',
  'webm',
]);

/**
 * Infer a lowercase media file extension from a URL or filename.
 * @param {string} urlOrPath
 * @param {string} [fallback='mp3']
 * @returns {string}
 */
export function inferMediaExtension(urlOrPath, fallback = 'mp3') {
  if (!urlOrPath || typeof urlOrPath !== 'string') return fallback;
  const withoutQuery = urlOrPath.split('?')[0].split('#')[0];
  const lastSegment = withoutQuery.split('/').pop() || '';
  const dotIdx = lastSegment.lastIndexOf('.');
  if (dotIdx <= 0 || dotIdx === lastSegment.length - 1) return fallback;
  const ext = lastSegment.slice(dotIdx + 1).toLowerCase();
  return KNOWN_MEDIA_EXTENSIONS.has(ext) ? ext : fallback;
}

/**
 * Sanitize a download filename so it is safe across filesystems and
 * HTTP Content-Disposition headers.
 * @param {string} rawName
 * @param {string} [fallbackExtension='mp3']
 * @returns {string}
 */
export function sanitizeDownloadFilename(rawName, fallbackExtension = 'mp3') {
  const safeExt =
    String(fallbackExtension || 'mp3')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '') || 'mp3';

  let cleaned = String(rawName || '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[/\\:*?"<>|;]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+|\.+$/g, '')
    .trim();

  if (!cleaned) {
    return `natural-selection-media.${safeExt}`;
  }

  const extMatch = cleaned.match(/\.([a-z0-9]{2,5})$/i);
  if (extMatch && KNOWN_MEDIA_EXTENSIONS.has(extMatch[1].toLowerCase())) {
    const stem = cleaned.slice(0, -extMatch[0].length).trim().replace(/\.+$/g, '');
    const ext = extMatch[1].toLowerCase();
    return `${stem || 'natural-selection-media'}.${ext}`;
  }

  return `${cleaned}.${safeExt}`;
}

/**
 * Build a clean, standardized download filename for any S3-hosted audio or video item.
 * @param {object|string} trackOrTitle
 * @param {object} [options]
 * @returns {string}
 */
export function buildCleanDownloadFilename(trackOrTitle, options = {}) {
  if (typeof trackOrTitle === 'string') {
    return sanitizeDownloadFilename(trackOrTitle, options.extension || 'mp3');
  }
  if (!trackOrTitle || typeof trackOrTitle !== 'object') {
    return sanitizeDownloadFilename('', options.extension || 'mp3');
  }

  const isVideo =
    trackOrTitle.mediaKind === 'video' ||
    trackOrTitle.mediaType === 'video' ||
    Boolean(trackOrTitle.videoUrl && !trackOrTitle.mp3Url);

  const sourceUrl = isVideo
    ? trackOrTitle.videoUrl || trackOrTitle.downloadUrl
    : trackOrTitle.mp3Url || trackOrTitle.downloadUrl;

  const ext =
    options.extension || inferMediaExtension(sourceUrl, isVideo ? 'mp4' : 'mp3');

  if (trackOrTitle.downloadFilename) {
    return sanitizeDownloadFilename(trackOrTitle.downloadFilename, ext);
  }

  const rawTitle = String(
    trackOrTitle.mixTitle || trackOrTitle.title || 'Natural Selection Media'
  ).trim();

  const trackNum = Number(trackOrTitle.trackNumber);
  const includeTrackNumber = options.includeTrackNumber !== false;
  let baseName = rawTitle;

  if (
    includeTrackNumber &&
    Number.isFinite(trackNum) &&
    trackNum > 0 &&
    !new RegExp(`^0?${Math.floor(trackNum)}(?:\\s*[-.\\s])`).test(rawTitle)
  ) {
    baseName = `${String(Math.floor(trackNum)).padStart(2, '0')} - ${rawTitle}`;
  }

  if (options.prefix) {
    const cleanPrefix = String(options.prefix).trim();
    if (cleanPrefix && !baseName.toLowerCase().startsWith(cleanPrefix.toLowerCase())) {
      baseName = `${cleanPrefix} - ${baseName}`;
    }
  }

  return sanitizeDownloadFilename(baseName, ext);
}

/**
 * Build a clean cross-origin download URL that works seamlessly when routed
 * through CloudFront (`media.naturalselectionmusic.com`) using an edge
 * CloudFront Function that sets `Content-Disposition: attachment` on `?download=1`.
 * Idempotent: avoids duplicating `download=1` or `filename=` query parameters.
 * @param {string} rawUrl
 * @param {string} [filename]
 */
export function buildEdgeDownloadUrl(rawUrl, filename = '') {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const isCloudFront =
    rawUrl.includes('media.naturalselectionmusic.com') ||
    rawUrl.includes('.cloudfront.net');
  if (!isCloudFront) return rawUrl;

  const cleanName = filename
    ? sanitizeDownloadFilename(filename, inferMediaExtension(rawUrl, 'mp3'))
    : '';

  const qIdx = rawUrl.indexOf('?');
  const basePart = qIdx >= 0 ? rawUrl.slice(0, qIdx) : rawUrl;
  const existingQuery = qIdx >= 0 ? rawUrl.slice(qIdx + 1) : '';
  const retainedParams = [];

  if (existingQuery) {
    for (const pair of existingQuery.split('&')) {
      if (!pair) continue;
      const key = pair.split('=')[0];
      if (key === 'download' || key === 'filename') continue;
      retainedParams.push(pair);
    }
  }

  retainedParams.push('download=1');
  if (cleanName) {
    retainedParams.push(`filename=${encodeURIComponent(cleanName)}`);
  }

  return `${basePart}?${retainedParams.join('&')}`;
}

/**
 * Build standardized anchor props (`href`, `download`, `filename`, `available`)
 * for direct downloads across all S3-hosted audio and video items.
 * @param {object} track
 * @param {object} [options]
 * @returns {{ available: boolean, href: string, download: string, filename: string }}
 */
export function getTrackDownloadProps(track, options = {}) {
  if (!track || typeof track !== 'object' || track.downloadable === false) {
    return { available: false, href: '', download: '', filename: '' };
  }

  const isVideo =
    track.mediaKind === 'video' ||
    track.mediaType === 'video' ||
    Boolean(track.videoUrl && !track.mp3Url);

  const rawUrl = track.downloadUrl || (isVideo ? track.videoUrl : track.mp3Url);
  if (!rawUrl || typeof rawUrl !== 'string') {
    return { available: false, href: '', download: '', filename: '' };
  }

  const filename = buildCleanDownloadFilename(track, options);
  const href = buildEdgeDownloadUrl(rawUrl, filename);
  return {
    available: Boolean(href),
    href,
    download: filename,
    filename,
  };
}

/**
 * Build canonical media URLs for a single-audio item folder (e.g. a DJ mix).
 * Defaults to `<prefix>/audio.mp3` and `<prefix>/artwork.jpg`.
 * @param {string} folderPrefix
 * @param {object} [options]
 */
export function buildCanonicalMediaUrls(folderPrefix, options = {}) {
  const audioFile = options.audioFile || 'audio.mp3';
  const artworkFile = options.artworkFile || 'artwork.jpg';
  const waveformFile = options.waveformFile || 'waveform.json';
  const encodedFolder = encodeS3Path(folderPrefix);
  const mp3Url = `${MEDIA_BASE_URL}/${encodedFolder}/${encodeURIComponent(audioFile)}`;
  const artworkUrl = `${MEDIA_BASE_URL}/${encodedFolder}/${encodeURIComponent(artworkFile)}`;

  return {
    mp3Url,
    artworkUrl,
    downloadUrl: buildEdgeDownloadUrl(mp3Url, options.downloadFilename || audioFile),
    ...(options.downloadFilename
      ? {
          downloadFilename: sanitizeDownloadFilename(
            options.downloadFilename,
            inferMediaExtension(audioFile, 'mp3')
          ),
        }
      : {}),
    ...(options.hasWaveform
      ? { waveformUrl: `${MEDIA_BASE_URL}/${encodedFolder}/${encodeURIComponent(waveformFile)}` }
      : {}),
  };
}

/**
 * Build URLs for an individual track inside an album or EP folder.
 * @param {string} folderPrefix
 * @param {string} audioFile
 * @param {string} [artworkFile]
 */
export function buildTrackUrls(folderPrefix, audioFile, artworkFile = 'artwork.jpg') {
  const encodedFolder = encodeS3Path(folderPrefix);
  const mp3Url = `${MEDIA_BASE_URL}/${encodedFolder}/${encodeURIComponent(audioFile)}`;
  const artworkUrl = `${MEDIA_BASE_URL}/${encodedFolder}/${encodeURIComponent(artworkFile)}`;

  return {
    mp3Url,
    artworkUrl,
    downloadUrl: buildEdgeDownloadUrl(mp3Url, audioFile),
  };
}
