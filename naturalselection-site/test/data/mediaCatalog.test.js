import { describe, it, expect } from 'vitest';
import { MEDIA_BASE_URL, buildCanonicalMediaUrls, buildTrackUrls, encodeS3Path } from '@/data/mediaConfig';
import { djServicesMixes } from '@/data/djServicesMixes';
import { naturalSelectionAlbums } from '@/data/albums';
import { claytonReleaseCollections, claytonArtistLinks } from '@/data/claytonReleases';
import {
  allCatalogTracks,
  allCatalogCollections,
  filterCatalogTracks,
  getCatalogGenres,
  SOURCE_CATEGORIES,
} from '@/data/mediaCatalog';

describe('mediaCatalog and S3 data modules', () => {
  it('builds canonical S3 media URLs safely', () => {
    expect(MEDIA_BASE_URL).toContain('natural-selection-media');
    expect(encodeS3Path('/music/albums/the-soul-purpose/')).toBe('music/albums/the-soul-purpose');

    const mixUrls = buildCanonicalMediaUrls('dj-services/natural-selection-disco', {
      hasWaveform: true,
    });
    expect(mixUrls.mp3Url).toBe(`${MEDIA_BASE_URL}/dj-services/natural-selection-disco/audio.mp3`);
    expect(mixUrls.artworkUrl).toBe(`${MEDIA_BASE_URL}/dj-services/natural-selection-disco/artwork.jpg`);
    expect(mixUrls.waveformUrl).toBe(`${MEDIA_BASE_URL}/dj-services/natural-selection-disco/waveform.json`);
    expect(mixUrls.downloadUrl).toBe(mixUrls.mp3Url);

    const trackUrls = buildTrackUrls('music/albums/the-soul-purpose', '01-intro.mp3');
    expect(trackUrls.mp3Url).toBe(`${MEDIA_BASE_URL}/music/albums/the-soul-purpose/01-intro.mp3`);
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
  });
});
