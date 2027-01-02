import { describe, it, expect } from 'vitest';
import {
  MEDIA_BASE_URL,
  buildCanonicalMediaUrls,
  buildTrackUrls,
  encodeS3Path,
  sanitizeDownloadFilename,
  buildCleanDownloadFilename,
  buildEdgeDownloadUrl,
  getTrackDownloadProps,
} from '@/data/mediaConfig';
import { djServicesMixes } from '@/data/djServicesMixes';
import { naturalSelectionAlbums } from '@/data/albums';
import { claytonReleaseCollections, claytonArtistLinks } from '@/data/claytonReleases';
import {
  allCatalogTracks,
  allCatalogCollections,
  filterCatalogTracks,
  getCatalogGenres,
  SOURCE_CATEGORIES,
  mergeCatalogTracks,
  mergeCatalogCollections,
  buildSourceCategories,
} from '@/data/mediaCatalog';

describe('mediaCatalog and S3 data modules', () => {
  it('builds canonical S3 media URLs safely', () => {
    expect(MEDIA_BASE_URL).toContain('media.naturalselectionmusic.com');
    expect(encodeS3Path('/music/albums/the-soul-purpose/')).toBe('music/albums/the-soul-purpose');

    const mixUrls = buildCanonicalMediaUrls('dj-services/natural-selection-disco', {
      hasWaveform: true,
    });
    expect(mixUrls.mp3Url).toBe(`${MEDIA_BASE_URL}/dj-services/natural-selection-disco/audio.mp3`);
    expect(mixUrls.artworkUrl).toBe(`${MEDIA_BASE_URL}/dj-services/natural-selection-disco/artwork.jpg`);
    expect(mixUrls.waveformUrl).toBe(`${MEDIA_BASE_URL}/dj-services/natural-selection-disco/waveform.json`);
    expect(mixUrls.downloadUrl).toBe(`${mixUrls.mp3Url}?download=1&filename=audio.mp3`);

    const trackUrls = buildTrackUrls('music/albums/the-soul-purpose', '01-intro.mp3');
    expect(trackUrls.mp3Url).toBe(`${MEDIA_BASE_URL}/music/albums/the-soul-purpose/01-intro.mp3`);

    // Standardized clean download filenames & idempotent CloudFront URLs
    expect(sanitizeDownloadFilename('My Mix: Vol. 1 / Live?')).toBe('My Mix Vol. 1 Live.mp3');
    expect(sanitizeDownloadFilename('')).toBe('natural-selection-media.mp3');
    expect(
      buildCleanDownloadFilename({
        mixTitle: 'We Like It Hot',
        trackNumber: 1,
        mp3Url: `${MEDIA_BASE_URL}/music/01.mp3`,
      })
    ).toBe('01 - We Like It Hot.mp3');
    expect(
      buildCleanDownloadFilename({
        mixTitle: 'Live Session',
        mediaKind: 'video',
        videoUrl: `${MEDIA_BASE_URL}/videos/live.mp4`,
      })
    ).toBe('Live Session.mp4');

    const firstEdge = buildEdgeDownloadUrl(
      `${MEDIA_BASE_URL}/dj-services/natural-selection-disco/audio.mp3`,
      'Natural Selection Disco.mp3'
    );
    const secondEdge = buildEdgeDownloadUrl(firstEdge, 'Natural Selection Disco.mp3');
    expect(secondEdge).toBe(firstEdge);
    expect(secondEdge.match(/download=1/g)).toHaveLength(1);

    const dlProps = getTrackDownloadProps({
      mixTitle: 'Natural Selection Disco',
      downloadUrl: firstEdge,
      downloadFilename: 'Natural Selection Disco.mp3',
    });
    expect(dlProps).toEqual({
      available: true,
      href: firstEdge,
      download: 'Natural Selection Disco.mp3',
      filename: 'Natural Selection Disco.mp3',
    });
    expect(getTrackDownloadProps({ downloadable: false, mp3Url: firstEdge }).available).toBe(false);
  });

  it('defines all 4 DJ Services S3 mixes with free download support', () => {
    expect(djServicesMixes).toHaveLength(4);
    djServicesMixes.forEach((mix) => {
      expect(mix.downloadable).toBe(true);
      expect(mix.sourceSection).toBe('dj-services');
      expect(mix.mp3Url).toContain('dj-services/');
    });
  });

  it('defines The Soul Purpose and Songs From The Soul City with tracks and all 4 DSP links', () => {
    expect(naturalSelectionAlbums).toHaveLength(2);
    expect(naturalSelectionAlbums[0].tracks).toHaveLength(11);
    expect(naturalSelectionAlbums[1].tracks).toHaveLength(13);
    naturalSelectionAlbums.forEach((album) => {
      expect(album.externalLinks.soundcloud).toBeTruthy();
      expect(album.externalLinks.spotify).toContain('open.spotify.com');
      expect(album.externalLinks.appleMusic).toContain('music.apple.com');
      expect(album.externalLinks.amazonMusic).toContain('music.amazon.com');
    });
  });

  it('defines Clayton release collections with tracks and Amazon Music profile link', () => {
    expect(claytonArtistLinks.amazonMusic).toContain('music.amazon.com');
    expect(claytonReleaseCollections.map((r) => r.id)).toEqual(
      expect.arrayContaining(['introspectral-ep', 'any-means-ep'])
    );
    expect(claytonReleaseCollections[0].tracks).toHaveLength(4);
    expect(claytonReleaseCollections[1].tracks).toHaveLength(4);
  });

  it('aggregates and filters catalog tracks and collections', () => {
    expect(SOURCE_CATEGORIES.map((c) => c.label)).toEqual([
      'Clayton DJ Mixes',
      'Clayton & Fulcrum Mixes',
      'Clayton Releases',
      'DJ Services',
      'Natural Selection Albums',
      'Catalog',
    ]);
    expect(allCatalogTracks).toHaveLength(52);
    expect(allCatalogCollections.length).toBeGreaterThanOrEqual(11);

    const djServiceResults = filterCatalogTracks({ source: 'dj-services' });
    expect(djServiceResults).toHaveLength(4);

    const cfResults = filterCatalogTracks({ source: 'clayton-and-fulcrum-mixes' });
    expect(cfResults).toHaveLength(8);

    const searchResults = filterCatalogTracks({ query: 'Disco' });
    expect(searchResults.some((t) => t.id === 'natural-selection-disco')).toBe(true);

    const genres = getCatalogGenres('clayton-mixes');
    expect(genres).toEqual(expect.arrayContaining(['House', 'Drum & Bass', 'Funk & Soul']));

    const custom = [
      {
        id: 'custom-pub-1',
        mixTitle: 'Custom Licensing Track',
        artistName: 'Natural Selection',
        genre: 'Downtempo',
        sourceSection: 'publishing',
        sourceLabel: 'Music Publishing',
        mp3Url: 'https://example.com/pub.mp3',
        artworkUrl: 'https://example.com/pub.jpg',
      },
      {
        id: 'just-do-you',
        mixTitle: 'Just Do You (Remastered)',
        artistName: 'Clayton The Chemist',
        genre: 'House',
        sourceSection: 'clayton-mixes',
        sourceLabel: 'Clayton Mixes',
        mp3Url: 'https://example.com/jdy.mp3',
        artworkUrl: 'https://example.com/jdy.jpg',
      },
      {
        id: 'custom-dj-1',
        mixTitle: 'Custom Wedding Cocktail Mix',
        artistName: 'Dave Clayton',
        genre: 'Lounge',
        sourceSection: 'dj-services',
        sourceLabel: 'DJ Services',
        mp3Url: 'https://example.com/dj1.mp3',
        artworkUrl: 'https://example.com/dj1.jpg',
      },
      {
        id: 'custom-cf-1',
        mixTitle: 'Episode 1 Bonus',
        artistName: 'Clayton & Fulcrum',
        genre: 'Episode 1',
        sourceSection: 'clayton-and-fulcrum-mixes',
        sourceLabel: 'Clayton & Fulcrum Mixes',
        mp3Url: 'https://example.com/cf1.mp3',
        artworkUrl: 'https://example.com/cf1.jpg',
      },
      {
        id: 'custom-album-track',
        mixTitle: 'New Album Cut',
        artistName: 'Clayton and Fulcrum',
        collectionId: 'the-soul-purpose',
        genre: 'Jazz',
        sourceSection: 'music',
        sourceLabel: 'Natural Selection Music',
        mp3Url: 'https://example.com/alb.mp3',
        artworkUrl: 'https://example.com/alb.jpg',
      },
    ];
    expect(mergeCatalogTracks(allCatalogTracks, [])).toEqual(allCatalogTracks);
    expect(mergeCatalogCollections(allCatalogCollections, [])).toEqual(allCatalogCollections);

    const merged = mergeCatalogTracks(allCatalogTracks, custom);
    expect(merged).toHaveLength(56);
    expect(merged.find((t) => t.id === 'just-do-you').mixTitle).toBe('Just Do You (Remastered)');
    expect(buildSourceCategories(merged).some((c) => c.id === 'publishing')).toBe(true);
    const mergedCols = mergeCatalogCollections(allCatalogCollections, custom);
    expect(mergedCols.length).toBeGreaterThan(allCatalogCollections.length);
  });
});
