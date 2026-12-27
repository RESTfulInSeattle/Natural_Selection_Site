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

/**
 * Build a clean cross-origin download URL that works seamlessly when routed
 * through CloudFront (`media.naturalselectionmusic.com`) using an edge
 * CloudFront Function that sets `Content-Disposition: attachment` on `?download=1`.
 * When served directly from S3 prior to CloudFront cutover, the extra query param
 * on public objects is harmless or can be omitted.
 * @param {string} rawUrl
 * @param {string} [filename]
 */
export function buildEdgeDownloadUrl(rawUrl, filename = '') {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const isCloudFront =
    rawUrl.includes('media.naturalselectionmusic.com') ||
    rawUrl.includes('.cloudfront.net');
  if (!isCloudFront) return rawUrl;

  const separator = rawUrl.includes('?') ? '&' : '?';
  const cleanName = String(filename || '')
    .replace(/["\\\r\n]/g, '')
    .trim();
  const fnParam = cleanName ? `&filename=${encodeURIComponent(cleanName)}` : '';
  return `${rawUrl}${separator}download=1${fnParam}`;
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
