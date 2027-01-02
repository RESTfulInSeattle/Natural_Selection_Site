// Centralized DJ mix data for Clayton The Chemist artist page
// Hosted in AWS S3 bucket: natural-selection-media (us-west-2)

import { MEDIA_BASE_URL, buildEdgeDownloadUrl, sanitizeDownloadFilename } from './mediaConfig';

export const CLAYTON_MIXES_BASE_URL =
  'https://clayton-the-chemist-dj-mixes.s3.us-west-2.amazonaws.com';

/**
 * Helper to build properly encoded S3 URLs for a mix's MP3, artwork, and optional waveform
 * under `clayton-the-chemist/dj-mixes/<folder>/` (or a custom bucket/prefix).
 */
export function buildMixUrls(folderName, mixName, options = {}) {
  const artworkExt = options.artworkExt || 'jpg';
  const mp3Prefix = options.mp3Prefix || 'Clayton the Chemist';
  const artworkPrefix = options.artworkPrefix || 'Clayton the Chemist';
  const mp3Name = options.mp3Name || `${mp3Prefix} - ${mixName}.mp3`;
  const artworkName = options.artworkName || `${artworkPrefix} - ${mixName}.${artworkExt}`;
  const waveformName = options.waveformName || 'waveform.json';
  const baseUrl = (options.baseUrl || MEDIA_BASE_URL).replace(/\/$/, '');
  const basePrefix = options.basePrefix !== undefined ? options.basePrefix : 'clayton-the-chemist/dj-mixes';
  const encodedPrefix = basePrefix
    ? `${basePrefix.split('/').filter(Boolean).map(encodeURIComponent).join('/')}/`
    : '';
  const encodedFolder = encodeURIComponent(folderName);
  const encodedMp3 = encodeURIComponent(mp3Name);
  const encodedArtwork = encodeURIComponent(artworkName);
  const mp3Url = `${baseUrl}/${encodedPrefix}${encodedFolder}/${encodedMp3}`;
  const downloadFilename = sanitizeDownloadFilename(
    options.downloadFilename || `Clayton The Chemist - ${mixName}.mp3`,
    'mp3'
  );
  return {
    mp3Url,
    artworkUrl: `${baseUrl}/${encodedPrefix}${encodedFolder}/${encodedArtwork}`,
    downloadUrl: buildEdgeDownloadUrl(mp3Url, downloadFilename),
    downloadFilename,
    ...(options.hasWaveform
      ? { waveformUrl: `${baseUrl}/${encodedPrefix}${encodedFolder}/${encodeURIComponent(waveformName)}` }
      : {}),
  };
}

export const djMixData = {
  'House': [
    {
      id: 'just-do-you',
      mixTitle: 'Just Do You',
      artistName: 'Deep and Funky House',
      collectionTitle: 'Clayton The Chemist DJ Mixes',
      description: 'Nice deep, soulful, and funky flavors of house.',
      genre: 'House',
      sourceSection: 'clayton-mixes',
      sourceLabel: 'Clayton Mixes',
      sourceRoute: '/clayton-the-chemist#dj-mixes',
      mediaType: 'dj-mix',
      downloadable: true,
      ...buildMixUrls('Just Do You', 'Just Do You'),
    },
    {
      id: 'purr-neitherworld-2024',
      mixTitle: 'PURR Neitherworld 2024',
      artistName: 'Deep and Funky House',
      collectionTitle: 'Clayton The Chemist DJ Mixes',
      description: "Replay of Clayton's set for PURR's Neitherworld event in 2024.",
      genre: 'House',
      sourceSection: 'clayton-mixes',
      sourceLabel: 'Clayton Mixes',
      sourceRoute: '/clayton-the-chemist#dj-mixes',
      mediaType: 'dj-mix',
      downloadable: true,
      ...buildMixUrls('PURR Neitherworld 2024', 'PURR Neitherworld 2024', {
        artworkExt: 'JPG',
        mp3Prefix: 'Clayton The Chemist',
        artworkPrefix: 'Clayton the Chemist',
      }),
    },
    {
      id: 'moments-of-gratitude',
      mixTitle: 'Moments of Gratitude',
      artistName: 'Deep and Soulful House',
      collectionTitle: 'Clayton The Chemist DJ Mixes',
      description: 'Deep and Soulful romp through house music.',
      genre: 'House',
      sourceSection: 'clayton-mixes',
      sourceLabel: 'Clayton Mixes',
      sourceRoute: '/clayton-the-chemist#dj-mixes',
      mediaType: 'dj-mix',
      downloadable: true,
      ...buildMixUrls('Moments of Gratitude', 'Moments of Gratitude'),
    },
  ],
  'Drum & Bass': [
    {
      id: 'winter-soulstice',
      mixTitle: 'Winter Soulstice',
      artistName: 'Drum & Bass',
      collectionTitle: 'Clayton The Chemist DJ Mixes',
      description: 'Soulful drum and bass mix by Clayton The Chemist.',
      genre: 'Drum & Bass',
      sourceSection: 'clayton-mixes',
      sourceLabel: 'Clayton Mixes',
      sourceRoute: '/clayton-the-chemist#dj-mixes',
      mediaType: 'dj-mix',
      downloadable: true,
      // Consolidated into natural-selection-media/clayton-the-chemist/dj-mixes/Winter Soulstice/
      ...buildMixUrls('Winter Soulstice', 'Winter Soulstice', {
        mp3Prefix: 'Clayton The Chemist',
        artworkPrefix: 'Clayton The Chemist',
      }),
    },
    {
      id: 'in-the-lab-podcast-003',
      mixTitle: 'In The Lab Podcast 003',
      artistName: 'Drum & Bass',
      collectionTitle: 'Clayton The Chemist DJ Mixes',
      description: 'Soulful, deep, with rollers, reggae and dub influenced DnB.',
      genre: 'Drum & Bass',
      sourceSection: 'clayton-mixes',
      sourceLabel: 'Clayton Mixes',
      sourceRoute: '/clayton-the-chemist#dj-mixes',
      mediaType: 'dj-mix',
      downloadable: true,
      ...buildMixUrls('In The Lab Podcast 003', 'In The Lab Podcast 003'),
    },
    {
      id: 'sci-clone-tribute-mix',
      mixTitle: 'Sci-Clone Tribute Mix',
      artistName: 'Drum & Bass',
      collectionTitle: 'Clayton The Chemist DJ Mixes',
      description: "Sci Clone's catalog of Jazzy and Soulful DnB.",
      genre: 'Drum & Bass',
      sourceSection: 'clayton-mixes',
      sourceLabel: 'Clayton Mixes',
      sourceRoute: '/clayton-the-chemist#dj-mixes',
      mediaType: 'dj-mix',
      downloadable: true,
      ...buildMixUrls('Sci Clone Tribute Mix', 'Sci-Clone Tribute Mix', {
        mp3Name: 'Clayton The Chemist - Sci-Clone Mix.mp3',
        artworkName: 'Clayton the Chemist - Sci-Clone Mix.jpg',
      }),
    },
  ],
  'Funk & Soul': [
    {
      id: 'sister-soul',
      mixTitle: 'Sister Soul',
      artistName: 'Soul, Funk, RnB',
      collectionTitle: 'Clayton The Chemist DJ Mixes',
      description: "Recorded for International Women's Day, a mix of classic soul and modern RnB.",
      genre: 'Funk & Soul',
      sourceSection: 'clayton-mixes',
      sourceLabel: 'Clayton Mixes',
      sourceRoute: '/clayton-the-chemist#dj-mixes',
      mediaType: 'dj-mix',
      downloadable: true,
      ...buildMixUrls('Sister Soul', 'Sister Soul'),
    },
    {
      id: 'winchester-goose-set',
      mixTitle: 'Winchester Goose Set',
      artistName: 'Funk & Soul',
      collectionTitle: 'Clayton The Chemist DJ Mixes',
      description: "Clayton's set recorded at The Winchester Goose.",
      genre: 'Funk & Soul',
      sourceSection: 'clayton-mixes',
      sourceLabel: 'Clayton Mixes',
      sourceRoute: '/clayton-the-chemist#dj-mixes',
      mediaType: 'dj-mix',
      downloadable: true,
      ...buildMixUrls('Winchester Goose Set', 'Winchester Goose Set'),
    },
  ],
};

export const allMixes = Object.values(djMixData).flat();
