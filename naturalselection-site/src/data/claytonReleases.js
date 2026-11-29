// Clayton The Chemist releases & streaming profiles (/clayton-the-chemist#releases)
// Hosted in AWS S3 bucket: natural-selection-media (us-west-2)

import { MEDIA_BASE_URL, buildTrackUrls, encodeS3Path } from './mediaConfig';

export const claytonArtistLinks = {
  spotify: 'https://open.spotify.com/artist/5JakVmGiAB3D9RRqkXn2PZ',
  spotifyArtistId: '5JakVmGiAB3D9RRqkXn2PZ',
  appleMusic: 'https://music.apple.com/us/artist/clayton-the-chemist/942054999',
  appleMusicArtistId: '942054999',
  soundcloud: 'https://soundcloud.com/claytonthechemist',
  bandcamp: 'https://claytonthechemist.bandcamp.com/',
  amazonMusic: 'https://music.amazon.com/tracks/B0CRL5CMTR/?ref=dm_sh_PQBRElt3Rm8uHW2cY3XQ9is35',
};

function buildReleaseTrack(releaseMeta, track) {
  return {
    id: `${releaseMeta.id}-${track.trackNumber}`,
    mixTitle: track.title,
    artistName: track.artistName || releaseMeta.artistName,
    albumTitle: releaseMeta.title,
    collectionTitle: releaseMeta.title,
    trackNumber: track.trackNumber,
    durationLabel: track.duration || null,
    genre: track.genre || releaseMeta.genre,
    description: releaseMeta.description,
    sourceSection: 'clayton-releases',
    sourceLabel: 'Clayton Releases',
    sourceRoute: '/clayton-the-chemist#releases',
    mediaType: 'ep-track',
    downloadable: true,
    externalLinks: releaseMeta.externalLinks,
    ...buildTrackUrls(releaseMeta.s3Prefix, track.file),
  };
}

export const claytonReleaseCollections = [
  {
    id: 'introspectral-ep',
    title: 'Introspectral EP',
    artistName: 'Clayton The Chemist',
    releaseYear: 2023,
    genre: 'Electronic / Bass / Soulful House',
    badge: 'Featured EP',
    description: "Clayton The Chemist's full-length 2023 EP release.",
    s3Prefix: 'clayton-the-chemist/releases/introspectral-ep',
    artworkUrl: `${MEDIA_BASE_URL}/${encodeS3Path('clayton-the-chemist/releases/introspectral-ep/artwork.jpg')}`,
    sourceSection: 'clayton-releases',
    sourceRoute: '/clayton-the-chemist#releases',
    embedIds: {
      soundcloudPlaylistUrn: 'soundcloud%253Aplaylists%253A1614946756',
    },
    externalLinks: {
      soundcloud: 'https://soundcloud.com/claytonthechemist',
      spotify: claytonArtistLinks.spotify,
      appleMusic: claytonArtistLinks.appleMusic,
      amazonMusic: claytonArtistLinks.amazonMusic,
    },
    trackDefs: [
      {
        trackNumber: 1,
        title: 'Introspectral (Original Mix)',
        file: 'Clayton the Chemist - Introspectral - 01 Introspectral (Original Mix).mp3',
      },
      {
        trackNumber: 2,
        title: "Introspectral (Alex Hernandez Freestylin' Remix)",
        file: "Clayton the Chemist - Introspectral - 02 Introspectral (Alex Hernandez Freestylin' Remix).mp3",
      },
      {
        trackNumber: 3,
        title: 'Introspectral (Scottie Soul Remix)',
        file: 'Clayton the Chemist - Introspectral - 03 Introspectral (Scottie Soul Remix).mp3',
      },
      {
        trackNumber: 4,
        title: 'Introspectral (Dj Dennis & Scottie Soul Remix)',
        file: 'Clayton the Chemist - Introspectral - 04 Introspectral (Dj Dennis & Scottie Soul Remix).mp3',
      },
    ],
  },
  {
    id: 'any-means-ep',
    title: 'Any Means EP',
    artistName: 'Clayton The Chemist',
    releaseYear: null,
    genre: 'Electronic / Bass / Funk',
    badge: 'EP Release',
    description: 'EP release by Clayton The Chemist available for S3 streaming, download, and major DSPs.',
    s3Prefix: 'clayton-the-chemist/releases/any-means-ep',
    artworkUrl: `${MEDIA_BASE_URL}/${encodeS3Path('clayton-the-chemist/releases/any-means-ep/artwork.jpg')}`,
    sourceSection: 'clayton-releases',
    sourceRoute: '/clayton-the-chemist#releases',
    embedIds: {},
    externalLinks: {
      soundcloud: 'https://soundcloud.com/claytonthechemist',
      spotify: claytonArtistLinks.spotify,
      appleMusic: claytonArtistLinks.appleMusic,
      amazonMusic: claytonArtistLinks.amazonMusic,
    },
    trackDefs: [
      {
        trackNumber: 1,
        title: 'Any Means',
        file: 'Clayton_The_Chemist_-_Any_Means_320.mp3',
      },
      {
        trackNumber: 2,
        title: "Philly's Guardian Angel",
        file: 'Clayton_The_Chemist_-_Phillys_Guardian_Angel_320.mp3',
      },
      {
        trackNumber: 3,
        title: 'Any Means (All Good Funk Alliance Remix)',
        file: 'Clayton_The_Chemist_-_Any_Means_(All_Good_Funk_Alliance_remix)_320.mp3',
      },
      {
        trackNumber: 4,
        title: 'Any Means (Willyum & Jesse Merlin Remix)',
        file: 'Clayton_The_Chemist_-_Any_Means_(Willyum___Jesse_Merlin_remix)_320.mp3',
      },
    ],
  },
].map((release) => ({
  ...release,
  tracks: release.trackDefs.map((track) => buildReleaseTrack(release, track)),
}));

export const allReleaseTracks = claytonReleaseCollections.flatMap((release) => release.tracks);
