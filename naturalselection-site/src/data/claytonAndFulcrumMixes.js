// Centralized DJ mix data for Clayton & Fulcrum artist page
// Hosted in AWS S3 bucket: clayton-and-fulcrum-dj-mixes (us-west-2)
// ARN: arn:aws:s3:::clayton-and-fulcrum-dj-mixes

import { MEDIA_BASE_URL, buildEdgeDownloadUrl, sanitizeDownloadFilename } from './mediaConfig';

export const CLAYTON_FULCRUM_MIXES_BUCKET = 'clayton-and-fulcrum-dj-mixes';
export const CLAYTON_FULCRUM_MIXES_REGION = 'us-west-2';
export const CLAYTON_FULCRUM_MIXES_BASE_URL = (
  process.env.NEXT_PUBLIC_CF_MIXES_BASE_URL ||
  `${MEDIA_BASE_URL}/clayton-and-fulcrum/dj-mixes`
).replace(/\/$/, '');

/**
 * Helper to build properly encoded S3 URLs for a Clayton & Fulcrum mix's MP3, artwork, and optional waveform
 * inside `clayton-and-fulcrum-dj-mixes` (us-west-2).
 */
export function buildClaytonFulcrumMixUrls(folderName, mixName, options = {}) {
  const artworkExt = options.artworkExt || 'jpeg';
  const mp3Prefix = options.mp3Prefix || 'C&F ';
  const artworkPrefix = options.artworkPrefix || mp3Prefix;
  const mp3Name = options.mp3Name || `${mp3Prefix} - ${mixName}.mp3`;
  const artworkName = options.artworkName || `${artworkPrefix} - ${mixName}.${artworkExt}`;
  const waveformName = options.waveformName || 'waveform.json';
  const encodedFolder = folderName
    ? `${folderName.split('/').filter(Boolean).map(encodeURIComponent).join('/')}/`
    : '';
  const encodedMp3 = encodeURIComponent(mp3Name);
  const encodedArtwork = encodeURIComponent(artworkName);
  const mp3Url = `${CLAYTON_FULCRUM_MIXES_BASE_URL}/${encodedFolder}${encodedMp3}`;
  const artworkUrl =
    options.artworkUrl || `${CLAYTON_FULCRUM_MIXES_BASE_URL}/${encodedFolder}${encodedArtwork}`;
  const downloadFilename = sanitizeDownloadFilename(
    options.downloadFilename || `Clayton and Fulcrum - ${mixName}.mp3`,
    'mp3'
  );

  return {
    mp3Url,
    artworkUrl,
    downloadUrl: buildEdgeDownloadUrl(mp3Url, downloadFilename),
    downloadFilename,
    ...(options.hasWaveform
      ? {
          waveformUrl: `${CLAYTON_FULCRUM_MIXES_BASE_URL}/${encodedFolder}${encodeURIComponent(waveformName)}`,
        }
      : {}),
  };
}

function buildEpisodeMix(episodeNumber, folderName, side) {
  const mixTitle = `Natural Selection - Episode ${episodeNumber} Side ${side}`;
  return {
    id: `cf-ns-ep-${episodeNumber}-side-${side.toLowerCase()}`,
    mixTitle,
    artistName: 'Clayton & Fulcrum',
    collectionTitle: 'Clayton & Fulcrum — Natural Selection DJ Mixes',
    description: `Clayton & Fulcrum — Natural Selection Episode ${episodeNumber}, Side ${side}.`,
    genre: `Episode ${episodeNumber}`,
    sourceSection: 'clayton-and-fulcrum-mixes',
    sourceLabel: 'Clayton & Fulcrum Mixes',
    sourceRoute: '/clayton-and-fulcrum#dj-mixes',
    mediaType: 'dj-mix',
    downloadable: true,
    ...buildClaytonFulcrumMixUrls(folderName, mixTitle, {
      artworkExt: 'jpeg',
      mp3Prefix: 'C&F ',
      artworkPrefix: 'C&F ',
    }),
  };
}

export const claytonAndFulcrumMixData = {
  'Episode 1': [
    // Note: S3 folder name is spelled `clayton-and-fulctrum-ns-ep-1` in the bucket
    buildEpisodeMix(1, 'clayton-and-fulctrum-ns-ep-1', 'A'),
    buildEpisodeMix(1, 'clayton-and-fulctrum-ns-ep-1', 'B'),
  ],
  'Episode 2': [
    buildEpisodeMix(2, 'clayton-and-fulcrum-ns-ep-2', 'A'),
    buildEpisodeMix(2, 'clayton-and-fulcrum-ns-ep-2', 'B'),
  ],
  'Episode 3': [
    buildEpisodeMix(3, 'clayton-and-fulcrum-ns-ep-3', 'A'),
    buildEpisodeMix(3, 'clayton-and-fulcrum-ns-ep-3', 'B'),
  ],
  'Episode 4': [
    buildEpisodeMix(4, 'clayton-and-fulcrum-ns-ep-4', 'A'),
    buildEpisodeMix(4, 'clayton-and-fulcrum-ns-ep-4', 'B'),
  ],
};

export const allClaytonAndFulcrumMixes = Object.values(claytonAndFulcrumMixData).flat();
