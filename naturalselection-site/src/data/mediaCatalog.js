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
  { id: 'clayton-mixes', label: 'Clayton DJ Mixes' },
  ...(allClaytonAndFulcrumMixes.length > 0
    ? [{ id: 'clayton-and-fulcrum-mixes', label: 'Clayton & Fulcrum Mixes' }]
    : []),
  { id: 'clayton-releases', label: 'Clayton Releases' },
  { id: 'dj-services', label: 'DJ Services' },
  { id: 'music', label: 'Natural Selection Albums' },
  { id: 'all', label: 'Catalog' },
];

export function buildSourceCategories(tracks = allCatalogTracks) {
  const hasPublishing = tracks.some((t) => t.sourceSection === 'publishing');
  const hasCf =
    allClaytonAndFulcrumMixes.length > 0 ||
    tracks.some((t) => t.sourceSection === 'clayton-and-fulcrum-mixes');

  return [
    { id: 'clayton-mixes', label: 'Clayton DJ Mixes' },
    ...(hasCf ? [{ id: 'clayton-and-fulcrum-mixes', label: 'Clayton & Fulcrum Mixes' }] : []),
    { id: 'clayton-releases', label: 'Clayton Releases' },
    { id: 'dj-services', label: 'DJ Services' },
    { id: 'music', label: 'Natural Selection Albums' },
    ...(hasPublishing ? [{ id: 'publishing', label: 'Music Publishing' }] : []),
    { id: 'all', label: 'Catalog' },
  ];
}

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
 * Merge static catalog tracks with dynamically uploaded S3 tracks.
 * Dynamic uploads override matching static IDs or prepend at the top of the catalog.
 */
export function mergeCatalogTracks(baseTracks = allCatalogTracks, customTracks = []) {
  if (!Array.isArray(customTracks) || customTracks.length === 0) {
    return baseTracks;
  }
  const audioCustom = customTracks.filter(
    (item) => item && item.mediaKind !== 'video' && item.mediaType !== 'video' && Boolean(item.mp3Url)
  );
  if (audioCustom.length === 0) {
    return baseTracks;
  }
  const customById = new Map();
  for (const item of audioCustom) {
    if (item && item.id) {
      customById.set(item.id, item);
    }
  }
  const replacedIds = new Set();
  const updatedBase = baseTracks.map((track) => {
    if (customById.has(track.id)) {
      replacedIds.add(track.id);
      return { ...track, ...customById.get(track.id) };
    }
    return track;
  });

  const brandNew = audioCustom.filter((item) => item && item.id && !replacedIds.has(item.id));
  return [...brandNew, ...updatedBase];
}

/**
 * Merge static collections with dynamically uploaded tracks so albums, EPs, and mix series
 * automatically include newly uploaded items.
 */
export function mergeCatalogCollections(
  baseCollections = allCatalogCollections,
  customTracks = []
) {
  if (!Array.isArray(customTracks) || customTracks.length === 0) {
    return baseCollections;
  }

  const collections = baseCollections.map((col) => ({
    ...col,
    tracks: [...(col.tracks || [])],
  }));

  for (const track of customTracks) {
    if (!track || !track.mp3Url || track.mediaKind === 'video' || track.mediaType === 'video') continue;

    // Remove stale duplicate if a built-in track was moved to a different genre/collection
    for (const col of collections) {
      const idx = col.tracks.findIndex((t) => t.id === track.id);
      if (idx >= 0) {
        const sameSection = col.sourceSection === track.sourceSection;
        const sameMixGenre =
          !col.genre ||
          col.collectionType !== 'Mix Series' ||
          col.id === 'dj-services-sample-mixes' ||
          col.genre === track.genre;
        const sameAlbum =
          (col.collectionType !== 'Album' && col.collectionType !== 'EP') ||
          !track.collectionTitle ||
          col.title.toLowerCase() === track.collectionTitle.toLowerCase();
        if (!sameSection || !sameMixGenre || !sameAlbum) {
          col.tracks.splice(idx, 1);
        }
      }
    }

    let matched = collections.find(
      (c) =>
        (track.collectionId && c.id === track.collectionId) ||
        (track.collectionTitle &&
          c.title.toLowerCase() === track.collectionTitle.toLowerCase() &&
          c.sourceSection === track.sourceSection)
    );

    if (!matched && track.sourceSection === 'dj-services') {
      matched = collections.find((c) => c.id === 'dj-services-sample-mixes');
    }

    if (!matched && track.sourceSection === 'clayton-mixes') {
      const genreSlug = String(track.genre || 'house')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-');
      matched = collections.find((c) => c.id === `clayton-mixes-${genreSlug}`);
    }

    if (!matched && track.sourceSection === 'clayton-and-fulcrum-mixes') {
      const genreSlug = String(track.genre || 'episode-1')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-');
      matched = collections.find((c) => c.id === `clayton-and-fulcrum-mixes-${genreSlug}`);
    }

    if (matched) {
      const existingIdx = matched.tracks.findIndex((t) => t.id === track.id);
      if (existingIdx >= 0) {
        matched.tracks[existingIdx] = track;
      } else {
        matched.tracks = [track, ...matched.tracks];
      }
      if (!matched.artworkUrl && track.artworkUrl) {
        matched.artworkUrl = track.artworkUrl;
      }
    } else {
      const colId =
        track.collectionId ||
        `${track.sourceSection}-${String(track.collectionTitle || track.mixTitle)
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')}`;

      collections.unshift({
        id: colId,
        title: track.collectionTitle || track.mixTitle,
        artistName: track.artistName,
        releaseYear: track.releaseYear || null,
        genre: track.genre,
        description: track.description || `Uploaded to ${track.sourceLabel}`,
        artworkUrl: track.artworkUrl,
        sourceSection: track.sourceSection,
        sourceLabel: track.sourceLabel,
        sourceRoute: track.sourceRoute || '/music-player',
        collectionType:
          track.sourceSection === 'music'
            ? 'Album'
            : track.sourceSection === 'clayton-releases'
              ? 'Release'
              : 'Mix Series',
        tracks: [track],
        externalLinks: track.externalLinks || {},
      });
    }
  }

  return collections;
}

/**
 * Filter aggregated catalog tracks by source category, genre, and search query.
 */
export function filterCatalogTracks(
  { source = 'all', genre = 'all', query = '' } = {},
  tracksList = allCatalogTracks
) {
  const normalizedQuery = query.trim().toLowerCase();

  return tracksList.filter((track) => {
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

export function getCatalogGenres(source = 'all', tracksList = allCatalogTracks) {
  const tracks =
    source === 'all'
      ? tracksList
      : tracksList.filter((t) => t.sourceSection === source);
  return Array.from(new Set(tracks.map((t) => t.genre).filter(Boolean)));
}
