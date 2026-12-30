// Natural Selection Music Publishing Catalog (/publishing)
// Publisher: Musica De NS (ASCAP ID 88537)
// Hosted in AWS S3 bucket: natural-selection-media (us-west-2) under publishing/musica-de-ns/

import { buildTrackUrls } from './mediaConfig';

export const PUBLISHER_INFO = {
  name: 'Musica De NS',
  ascapId: '88537',
  contactName: 'Dave Clayton',
  email: 'clayton@naturalselectionmusic.com',
  phone: '215-920-3151',
  soundcloudPlaylistId: '1538598',
  soundcloudUrl: 'https://soundcloud.com/naturalselection/sets/publishing-versions',
};

const PUBLISHING_TRACK_DEFS = [
  {
    id: 'pub-no-reason-why',
    title: 'No Reason Why ft Moqita',
    ascapId: '882026142',
    mood: 'Uplifting, Inspirational',
    file: 'no-reason-why-ft-moqita.mp3',
  },
  {
    id: 'pub-loving-the-sunshine',
    title: 'Loving the Sunshine ft Moqita',
    ascapId: '882025133',
    mood: 'Warm, Positive',
    file: 'loving-the-sunshine-ft-moqita.mp3',
  },
  {
    id: 'pub-beautiful-world',
    title: 'Beautiful World ft Moqita',
    ascapId: '882024415',
    mood: 'Cinematic, Hopeful',
    file: 'beautiful-world-ft-moqita.mp3',
  },
  {
    id: 'pub-healing-dub',
    title: 'Healing Dub ft Moqita',
    ascapId: '381004313',
    mood: 'Ambient, Meditative',
    file: 'healing-dub-ft-moqita.mp3',
  },
  {
    id: 'pub-making-with',
    title: 'Making With',
    ascapId: '882044503',
    mood: 'Creative, Energetic',
    file: 'making-with.mp3',
  },
  {
    id: 'pub-what-youre-feeling',
    title: "What You're Feeling ft Moqita",
    ascapId: '882025297',
    mood: 'Emotional, Introspective',
    file: 'what-youre-feeling-ft-moqita.mp3',
  },
  {
    id: 'pub-holler',
    title: 'Holler ft Moqita',
    ascapId: '882026278',
    mood: 'Urban, Dynamic',
    file: 'holler-ft-moqita.mp3',
  },
  {
    id: 'pub-resistance',
    title: 'Resistance ft Moqita',
    ascapId: '882025892',
    mood: 'Powerful, Dramatic',
    file: 'resistance-ft-moqita.mp3',
  },
  {
    id: 'pub-the-heart-area',
    title: 'The Heart Area ft Moqita',
    ascapId: '882026143',
    mood: 'Soulful, Deep',
    file: 'the-heart-area-ft-moqita.mp3',
  },
  {
    id: 'pub-too-slow',
    title: 'Too Slow ft Moqita',
    ascapId: '882026410',
    mood: 'Laid-back, Groove',
    file: 'too-slow-ft-moqita.mp3',
  },
];

export function buildLicensingMailto(song) {
  const title = song.title || song.mixTitle || 'Natural Selection Track';
  const ascapLine = song.ascapId ? ` (ASCAP Work ID ${song.ascapId})` : '';
  const subject = `Licensing Request for ${title}`;
  const body = [
    `${title}${ascapLine}`,
    `Published by ${PUBLISHER_INFO.name} (ASCAP ID ${PUBLISHER_INFO.ascapId})`,
    '',
    'Company Requesting:',
    '',
    'Contact for Company:',
    '',
    'Project / Desired Use:',
    '',
    'Territory & Term:',
  ].join('\n');

  return `mailto:${PUBLISHER_INFO.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export const publishingTracks = PUBLISHING_TRACK_DEFS.map((track, idx) => {
  const urls = buildTrackUrls('publishing/musica-de-ns', track.file);
  return {
    id: track.id,
    ascapId: track.ascapId,
    title: track.title,
    mixTitle: track.title,
    artistName: 'Natural Selection',
    collectionTitle: 'Natural Selection Publishing Catalog',
    trackNumber: idx + 1,
    mood: track.mood,
    genre: track.mood,
    description: `Publishing version — ${track.mood} (ASCAP Work ID ${track.ascapId})`,
    sourceSection: 'publishing',
    sourceLabel: 'Music Publishing',
    sourceRoute: '/publishing#catalog',
    mediaType: 'licensing',
    downloadable: true,
    ...urls,
  };
});
