// Unified media catalog aggregating all S3-hosted tracks, mixes, and collections

import { djMixData, allMixes } from './djMixes';
import {
  claytonAndFulcrumMixData,
  allClaytonAndFulcrumMixes,
} from './claytonAndFulcrumMixes';
import { djServicesMixes } from './djServicesMixes';
import { naturalSelectionAlbums, allAlbumTracks } from './albums';
import { claytonReleaseCollections, allReleaseTracks } from './claytonReleases';

export const SOURCE_CATEGORIES = [
  { id: 'clayton-mixes', label: 'Clayton DJ Mixes'},
  ...(allClaytonAndFulcrumMixes.length > 0
    ? [{ id: 'clayton-and-fulcrum-mixes', label: 'Clayton & Fulcrum Mixes' }]
    : []),
  { id: 'clayton-releases', label: 'Clayton Releases' },
  { id: 'dj-services', label: 'DJ Services'},
  { id: 'music', label: 'Natural Selection Albums' },
  { id: 'all', label: 'Catalog'},
];

export const allCatalogTracks = [
  ...allMixes,
  ...allClaytonAndFulcrumMixes,
  ...djServicesMixes,
  ...allAlbumTracks,
  ...allReleaseTracks,
];

export const allCatalogCollections = [
  ...naturalSelectionAlbums.map((album) => ({
    ...album,
    collectionType: 'Album',
    sourceLabel: 'Natural Selection Music',
  })),
  ...claytonReleaseCollections.map((release) => ({
    ...release,
    collectionType: 'EP',
    sourceLabel: 'Clayton Releases',
  })),
  {
    id: 'dj-services-sample-mixes',
    title: 'DJ Services — Event Sample Mixes',
    artistName: 'Dave Clayton',
    releaseYear: null,
    genre: 'Disco • 80s • 90s • Top 40',
    description: 'Curated open-format event sets showcasing Natural Selection Deejaying.',
    artworkUrl: djServicesMixes[0]?.artworkUrl,
    sourceSection: 'dj-services',
    sourceLabel: 'DJ Services',
    sourceRoute: '/dj-services#sample-mixes',
    collectionType: 'Mix Series',
    tracks: djServicesMixes,
    externalLinks: {},
  },
  ...Object.entries(djMixData).map(([genre, mixes]) => ({
    id: `clayton-mixes-${genre.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    title: `Clayton DJ Mixes — ${genre}`,
    artistName: 'Clayton The Chemist',
    releaseYear: null,
    genre,
    description: `${genre} sets recorded live and in the studio by Clayton The Chemist.`,
    artworkUrl: mixes[0]?.artworkUrl,
    sourceSection: 'clayton-mixes',
    sourceLabel: 'Clayton Mixes',
    sourceRoute: '/clayton-the-chemist#dj-mixes',
    collectionType: 'Mix Series',
    tracks: mixes,
    externalLinks: {
      soundcloud: 'https://soundcloud.com/claytonthechemist',
    },
  })),
  ...Object.entries(claytonAndFulcrumMixData).map(([genre, mixes]) => ({
    id: `clayton-and-fulcrum-mixes-${genre.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    title: `Clayton & Fulcrum DJ Mixes — ${genre}`,
    artistName: 'Clayton & Fulcrum',
    releaseYear: null,
    genre,
    description: `${genre} sets recorded live and in the studio by Clayton & Fulcrum.`,
    artworkUrl: mixes[0]?.artworkUrl,
    sourceSection: 'clayton-and-fulcrum-mixes',
    sourceLabel: 'Clayton & Fulcrum Mixes',
    sourceRoute: '/clayton-and-fulcrum#dj-mixes',
    collectionType: 'Mix Series',
    tracks: mixes,
    externalLinks: {
      soundcloud: 'https://soundcloud.com/claytonandfulcrum',
    },
  })),
];

/**
 * Filter aggregated catalog tracks by source category, genre, and search query.
 */
export function filterCatalogTracks({ source = 'all', genre = 'all', query = '' } = {}) {
  const normalizedQuery = query.trim().toLowerCase();

  return allCatalogTracks.filter((track) => {
    if (source !== 'all' && track.sourceSection !== source) return false;
    if (genre !== 'all' && track.genre !== genre) return false;
    if (!normalizedQuery) return true;

    const haystack = [
      track.mixTitle,
      track.artistName,
      track.albumTitle,
      track.collectionTitle,
      track.genre,
      track.description,
      track.sourceLabel,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    return haystack.includes(normalizedQuery);
  });
}

export function getCatalogGenres(source = 'all') {
  const tracks = source === 'all'
    ? allCatalogTracks
    : allCatalogTracks.filter((t) => t.sourceSection === source);
  return Array.from(new Set(tracks.map((t) => t.genre).filter(Boolean)));
}
