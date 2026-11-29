// Centralized AWS S3 / CloudFront media configuration
// Canonical bucket: natural-selection-media (us-west-2)
// Optional CloudFront custom domain can be configured via NEXT_PUBLIC_MEDIA_BASE_URL

export const MEDIA_BASE_URL = (
  process.env.NEXT_PUBLIC_MEDIA_BASE_URL ||
  'https://natural-selection-media.s3.us-west-2.amazonaws.com'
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
    downloadUrl: mp3Url,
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
    downloadUrl: mp3Url,
  };
}
