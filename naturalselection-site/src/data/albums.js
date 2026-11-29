// Natural Selection Music label albums (/music)
// Hosted in AWS S3 bucket: natural-selection-media (us-west-2)
// External DSP streaming links: SoundCloud, Spotify, Apple Music, Amazon Music

import { MEDIA_BASE_URL, buildTrackUrls, encodeS3Path } from './mediaConfig';

function buildAlbumTrack(albumMeta, track) {
  const urls = buildTrackUrls(albumMeta.s3Prefix, track.file);
  return {
    id: `${albumMeta.id}-${track.trackNumber}`,
    mixTitle: track.title,
    artistName: track.artistName || albumMeta.artistName,
    albumTitle: albumMeta.title,
    collectionTitle: albumMeta.title,
    trackNumber: track.trackNumber,
    durationLabel: track.duration || null,
    genre: track.genre || albumMeta.genre,
    description: `${albumMeta.title} (${albumMeta.releaseYear}) — Track ${track.trackNumber}`,
    sourceSection: 'music',
    sourceLabel: 'Natural Selection Music',
    sourceRoute: `/music#${albumMeta.id}`,
    mediaType: 'album-track',
    downloadable: true,
    externalLinks: albumMeta.externalLinks,
    ...urls,
    artworkUrl: albumMeta.artworkUrl || urls.artworkUrl,
  };
}

export const naturalSelectionAlbums = [
  {
    id: 'the-soul-purpose',
    title: 'The Soul Purpose',
    artistName: 'Clayton and Fulcrum',
    releaseYear: 2004,
    genre: 'Soul / Funk / Hip-Hop',
    description: 'Debut studio album from Clayton and Fulcrum — warm analog soul, groove-heavy beats, and timeless musicality.',
    s3Prefix: 'music/albums/the-soul-purpose',
    artworkUrl: `${MEDIA_BASE_URL}/${encodeS3Path('music/albums/the-soul-purpose/artwork.jpg')}`,
    sourceSection: 'music',
    sourceRoute: '/music#the-soul-purpose',
    embedIds: {
      soundcloudPlaylistId: '296341',
      spotifyAlbumId: '35mVsGO3cS1LAL0PlwfIkg',
      appleMusicAlbumId: '49523137',
    },
    externalLinks: {
      soundcloud: 'https://soundcloud.com/naturalselection',
      spotify: 'https://open.spotify.com/album/35mVsGO3cS1LAL0PlwfIkg',
      appleMusic: 'https://music.apple.com/us/album/the-soul-purpose/49523137',
      amazonMusic: 'https://music.amazon.com/albums/B0013R29W6?ref=dm_sh_QaGYEcpTEV3lUcMxqaPygGGXG',
    },
    trackDefs: [
      { trackNumber: 1, title: 'We Like It Hot', file: '01 We Like It Hot.mp3' },
      { trackNumber: 2, title: 'For The People', file: '02 For The People.mp3' },
      { trackNumber: 3, title: 'Summer Joy', file: '03 Summer Joy.mp3' },
      { trackNumber: 4, title: '1981', file: '04 1981.mp3' },
      { trackNumber: 5, title: 'Soul Fan', file: '05 Soul Fan.mp3' },
      { trackNumber: 6, title: "What You're Feelin'", file: "06 What You're Feelin'.mp3" },
      { trackNumber: 7, title: 'Move On', file: '07 Move On.mp3' },
      { trackNumber: 8, title: 'The Truth', file: '08 The Truth.mp3' },
      { trackNumber: 9, title: 'All You Give', file: '09 All You Give.mp3' },
      { trackNumber: 10, title: 'Naudain Shuffle', file: '10 Naudain Shuffle.mp3' },
      { trackNumber: 11, title: 'Healing Dub', file: '11 Healing Dub.mp3' },
    ],
  },
  {
    id: 'songs-from-the-soul-city',
    title: 'Songs From The Soul City',
    artistName: 'Clayton and Fulcrum',
    releaseYear: 2007,
    genre: 'Soul / Funk / Downtempo',
    description: 'Follow-up full-length album by Clayton and Fulcrum blending soulful instrumentation, breaks, and Pacific Northwest grooves.',
    s3Prefix: 'music/albums/songs-from-the-soul-city',
    artworkUrl: `${MEDIA_BASE_URL}/${encodeS3Path('music/albums/songs-from-the-soul-city/artwork.jpg')}`,
    sourceSection: 'music',
    sourceRoute: '/music#songs-from-the-soul-city',
    embedIds: {
      soundcloudPlaylistId: '300979',
      spotifyAlbumId: '2HI8vZKInuaab67WDTtidl',
      appleMusicAlbumId: '256424222',
    },
    externalLinks: {
      soundcloud: 'https://soundcloud.com/naturalselection',
      spotify: 'https://open.spotify.com/album/2HI8vZKInuaab67WDTtidl',
      appleMusic: 'https://music.apple.com/us/album/songs-from-the-soul-city/256424222',
      amazonMusic: 'https://music.amazon.com/albums/B0012PCLZY?ref=dm_sh_W1ePCXXqivJeoj0Gky5bGEgBJ',
    },
    trackDefs: [
      { trackNumber: 1, title: 'Loving The Sunshine', file: '01 Loving The Sunshine.mp3' },
      { trackNumber: 2, title: 'No Reason Why', file: '02 No Reason Why.mp3' },
      { trackNumber: 3, title: 'The Heart Area', file: '03 The Heart Area.mp3' },
      { trackNumber: 4, title: 'Holler', file: '04 Holler.mp3' },
      { trackNumber: 5, title: 'Something Nice', file: '05 Something Nice.mp3' },
      { trackNumber: 6, title: 'Too Slow', file: '06 Too Slow.mp3' },
      { trackNumber: 7, title: 'Resistance', file: '07 Resistance.mp3' },
      { trackNumber: 8, title: 'Some Funk', file: '08 Some Funk.mp3' },
      { trackNumber: 9, title: 'Dub Of Reason', file: '09 Dub Of Reason.mp3' },
      { trackNumber: 10, title: 'Beautiful World', file: '10 Beautiful World.mp3' },
      { trackNumber: 11, title: 'Guaranteed Remix', file: '11 Guaranteed Remix.mp3' },
      { trackNumber: 12, title: 'Make With The Names', file: '12 Make With The Names.mp3' },
      { trackNumber: 13, title: 'It Comes To Me', file: '13 It Comes To Me.mp3' },
    ],
  },
].map((album) => ({
  ...album,
  tracks: album.trackDefs.map((track) => buildAlbumTrack(album, track)),
}));

export const allAlbumTracks = naturalSelectionAlbums.flatMap((album) => album.tracks);
