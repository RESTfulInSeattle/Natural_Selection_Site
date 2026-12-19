// Centralized DJ mix data for Clayton & Fulcrum artist page
// Hosted in AWS S3 bucket: clayton-and-fulcrum-dj-mixes (us-west-2)
// ARN: arn:aws:s3:::clayton-and-fulcrum-dj-mixes

export const CLAYTON_FULCRUM_MIXES_BUCKET = 'clayton-and-fulcrum-dj-mixes';
export const CLAYTON_FULCRUM_MIXES_REGION = 'us-west-2';
export const CLAYTON_FULCRUM_MIXES_BASE_URL = (
  process.env.NEXT_PUBLIC_CF_MIXES_BASE_URL ||
  `https://${CLAYTON_FULCRUM_MIXES_BUCKET}.s3.${CLAYTON_FULCRUM_MIXES_REGION}.amazonaws.com`
).replace(/\/$/, '');

/**
 * Helper to build properly encoded S3 URLs for a Clayton & Fulcrum mix's MP3 and artwork
 * inside `clayton-and-fulcrum-dj-mixes` (us-west-2).
 */
export function buildClaytonFulcrumMixUrls(folderName, mixName, options = {}) {
  const artworkExt = options.artworkExt || 'jpg';
  const mp3Prefix = options.mp3Prefix || 'Clayton & Fulcrum';
  const artworkPrefix = options.artworkPrefix || mp3Prefix;
  const mp3Name = options.mp3Name || `${mp3Prefix} - ${mixName}.mp3`;
  const artworkName = options.artworkName || `${artworkPrefix} - ${mixName}.${artworkExt}`;
  const encodedFolder = folderName
    ? `${folderName.split('/').filter(Boolean).map(encodeURIComponent).join('/')}/`
    : '';
  const encodedMp3 = encodeURIComponent(mp3Name);
  const encodedArtwork = encodeURIComponent(artworkName);
  const mp3Url = `${CLAYTON_FULCRUM_MIXES_BASE_URL}/${encodedFolder}${encodedMp3}`;
  const artworkUrl = options.artworkUrl || `${CLAYTON_FULCRUM_MIXES_BASE_URL}/${encodedFolder}${encodedArtwork}`;

  return {
    mp3Url,
    artworkUrl,
    downloadUrl: mp3Url,
  };
}

/**
 * Populate with mix objects grouped by genre/category once the exact object keys
 * in `s3://clayton-and-fulcrum-dj-mixes` are confirmed.
 *
 * Example:
 * export const claytonAndFulcrumMixData = {
 *   'Nu Funk & Breaks': [
 *     {
 *       id: 'cf-example-mix',
 *       mixTitle: 'Example Mix Title',
 *       artistName: 'Clayton & Fulcrum',
 *       collectionTitle: 'Clayton & Fulcrum DJ Mixes',
 *       description: 'Live or studio mix description.',
 *       genre: 'Nu Funk & Breaks',
 *       sourceSection: 'clayton-and-fulcrum-mixes',
 *       sourceLabel: 'Clayton & Fulcrum Mixes',
 *       sourceRoute: '/clayton-and-fulcrum#dj-mixes',
 *       mediaType: 'dj-mix',
 *       downloadable: true,
 *       ...buildClaytonFulcrumMixUrls('Example Folder', 'Example Mix Title'),
 *     },
 *   ],
 * };
 */
export const claytonAndFulcrumMixData = {};

export const allClaytonAndFulcrumMixes = Object.values(claytonAndFulcrumMixData).flat();
