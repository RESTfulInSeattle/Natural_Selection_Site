import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  clearDigThisCache,
  parseSongQuery,
  slugifyBandcampTag,
  extractLabelFromCopyright,
  extractUrlRelations,
  buildCrateDigLinks,
  searchTracks,
  digTrack,
} from '@/lib/digThis';

describe('digThis library', () => {
  beforeEach(() => {
    clearDigThisCache();
  });

  describe('parseSongQuery', () => {
    it('handles empty query', () => {
      expect(parseSongQuery('', '')).toEqual({ title: '', artist: '', raw: '' });
    });

    it('uses explicit artist when provided', () => {
      expect(parseSongQuery('Good Life', 'Inner City')).toEqual({
        title: 'Good Life',
        artist: 'Inner City',
        raw: 'Inner City - Good Life',
      });
    });

    it('parses "Artist - Song Title" format', () => {
      expect(parseSongQuery('Aphex Twin - Windowlicker')).toEqual({
        artist: 'Aphex Twin',
        title: 'Windowlicker',
        raw: 'Aphex Twin - Windowlicker',
      });
    });

    it('parses "Song Title by Artist" format', () => {
      expect(parseSongQuery('"Brown Paper Bag" by Roni Size')).toEqual({
        title: 'Brown Paper Bag',
        artist: 'Roni Size',
        raw: '"Brown Paper Bag" by Roni Size',
      });
    });

    it('falls back to plain song title', () => {
      expect(parseSongQuery('Strings of Life')).toEqual({
        title: 'Strings of Life',
        artist: '',
        raw: 'Strings of Life',
      });
    });
  });

  describe('slugifyBandcampTag & extractLabelFromCopyright', () => {
    it('slugifies genre names for Bandcamp discover URLs', () => {
      expect(slugifyBandcampTag('Drum & Bass')).toBe('drum-and-bass');
      expect(slugifyBandcampTag('  Deep House / Garage ')).toBe('deep-house-garage');
    });

    it('extracts clean record label from DSP copyright strings', () => {
      expect(extractLabelFromCopyright('℗ 1999 Warp Records')).toBe('Warp Records');
      expect(
        extractLabelFromCopyright(
          '℗ 2021 Defected Records Limited under exclusive license to ADA'
        )
      ).toBe('Defected Records Limited');
      expect(extractLabelFromCopyright('')).toBeNull();
      expect(extractLabelFromCopyright('All rights reserved')).toBeNull();
    });
  });

  describe('extractUrlRelations', () => {
    it('categorizes MusicBrainz URL relations across DJ platforms', () => {
      const relations = [
        { type: 'bandcamp', url: { resource: 'https://aphextwin.bandcamp.com' } },
        { type: 'discogs', url: { resource: 'https://www.discogs.com/artist/45-Aphex-Twin' } },
        { type: 'soundcloud', url: { resource: 'https://soundcloud.com/richarddjames' } },
        { type: 'purchase', url: { resource: 'https://www.beatport.com/artist/aphex-twin/123' } },
        { type: 'purchase', url: { resource: 'https://www.traxsource.com/artist/123' } },
        { type: 'purchase', url: { resource: 'https://www.junodownload.com/artists/Aphex/' } },
        { type: 'streaming', url: { resource: 'https://open.spotify.com/artist/123' } },
        { type: 'streaming', url: { resource: 'https://music.apple.com/us/artist/123' } },
        { type: 'video', url: { resource: 'https://www.youtube.com/@aphextwin' } },
        { type: 'official homepage', url: { resource: 'https://aphextwin.warp.net' } },
        { type: 'broken', url: { resource: 'not-a-valid-url' } },
      ];

      const extracted = extractUrlRelations(relations);
      expect(extracted).toEqual({
        bandcamp: 'https://aphextwin.bandcamp.com',
        discogs: 'https://www.discogs.com/artist/45-Aphex-Twin',
        soundcloud: 'https://soundcloud.com/richarddjames',
        beatport: 'https://www.beatport.com/artist/aphex-twin/123',
        traxsource: 'https://www.traxsource.com/artist/123',
        juno: 'https://www.junodownload.com/artists/Aphex/',
        spotify: 'https://open.spotify.com/artist/123',
        appleMusic: 'https://music.apple.com/us/artist/123',
        youtube: 'https://www.youtube.com/@aphextwin',
        official: 'https://aphextwin.warp.net',
      });
    });
  });

  describe('buildCrateDigLinks', () => {
    it('includes verified Bandcamp links when direct URLs exist and tag links', () => {
      const links = buildCrateDigLinks({
        title: 'Windowlicker',
        artist: 'Aphex Twin',
        label: 'Warp Records',
        tags: ['IDM', 'Techno'],
        artistUrls: { bandcamp: 'https://aphextwin.bandcamp.com' },
        labelUrls: { bandcamp: 'https://warp.bandcamp.com' },
        releaseUrls: { bandcamp: 'https://aphextwin.bandcamp.com/album/windowlicker' },
      });

      expect(links.bandcamp.filter((b) => b.verified)).toHaveLength(3);
      expect(links.tags.map((t) => t.bandcampUrl)).toEqual([
        'https://bandcamp.com/discover/idm',
        'https://bandcamp.com/discover/techno',
      ]);
      expect(links.stores.some((s) => s.id === '1001tracklists')).toBe(true);
    });

    it('falls back to Bandcamp search links when direct URLs are absent', () => {
      const links = buildCrateDigLinks({
        title: 'Good Life',
        artist: 'Inner City',
        label: 'KMS',
      });

      expect(links.bandcamp.some((b) => b.id === 'bc-artist-search')).toBe(true);
      expect(links.bandcamp.some((b) => b.id === 'bc-label-search')).toBe(true);
    });
  });

  describe('searchTracks', () => {
    it('returns empty list for blank query', async () => {
      const res = await searchTracks({ query: '   ' });
      expect(res.tracks).toEqual([]);
    });

    it('merges MusicBrainz recordings with iTunes artwork/previews and appends unique iTunes tracks', async () => {
      const mockFetch = vi.fn(async (url) => {
        if (url.includes('musicbrainz.org')) {
          return {
            ok: true,
            json: async () => ({
              recordings: [
                {
                  id: 'rec-1',
                  title: 'Windowlicker',
                  length: 367000,
                  'artist-credit': [
                    { name: 'Aphex Twin', artist: { id: 'art-1', name: 'Aphex Twin' } },
                  ],
                  releases: [
                    {
                      id: 'rel-1',
                      title: 'Windowlicker EP',
                      status: 'Official',
                      date: '1999-03-22',
                      'release-group': { 'secondary-types': [] },
                    },
                  ],
                  tags: [{ name: 'electronic', count: 5 }],
                },
              ],
            }),
          };
        }

        return {
          ok: true,
          json: async () => ({
            results: [
              {
                trackId: 101,
                trackName: 'Windowlicker',
                artistName: 'Aphex Twin',
                artistId: 500,
                collectionId: 600,
                collectionName: 'Windowlicker - EP',
                artworkUrl100: 'https://is1-ssl.mzstatic.com/image/100x100bb.jpg',
                previewUrl: 'https://audio.itunes.apple.com/preview.m4a',
                trackViewUrl: 'https://music.apple.com/track/101',
                primaryGenreName: 'Electronic',
                releaseDate: '1999-03-22T00:00:00Z',
              },
              {
                trackId: 102,
                trackName: 'Windowlicker (Acid Edit)',
                artistName: 'Autechre',
                artistId: 501,
                collectionId: 601,
                collectionName: 'Warp 10',
                artworkUrl100: 'https://is1-ssl.mzstatic.com/image/100x100bb.jpg',
                previewUrl: 'https://audio.itunes.apple.com/preview2.m4a',
                primaryGenreName: 'IDM',
                releaseDate: '1999-10-01T00:00:00Z',
              },
            ],
          }),
        };
      });

      const result = await searchTracks({ query: 'Windowlicker', fetchImpl: mockFetch });
      expect(result.tracks).toHaveLength(2);
      expect(result.tracks[0]).toMatchObject({
        recordingId: 'rec-1',
        title: 'Windowlicker',
        artist: 'Aphex Twin',
        artistId: 'art-1',
        releaseId: 'rel-1',
        artworkUrl: 'https://is1-ssl.mzstatic.com/image/600x600bb.jpg',
        previewUrl: 'https://audio.itunes.apple.com/preview.m4a',
      });
      expect(result.tracks[1].source).toBe('itunes');
    });
  });

  describe('digTrack', () => {
    it('aggregates release labels, artist releases/tracks, label catalog, Bandcamp URLs, and similar artists', async () => {
      const mockFetch = vi.fn(async (url) => {
        if (url.includes('/ws/2/release/rel-1')) {
          return {
            ok: true,
            json: async () => ({
              id: 'rel-1',
              date: '1999-03-22',
              'label-info': [
                {
                  'catalog-number': 'WAP105',
                  label: { id: 'lbl-1', name: 'Warp Records', disambiguation: 'UK electronic imprint' },
                },
              ],
              relations: [
                { type: 'bandcamp', url: { resource: 'https://aphextwin.bandcamp.com/album/windowlicker' } },
              ],
            }),
          };
        }
        if (url.includes('/ws/2/artist/art-1')) {
          return {
            ok: true,
            json: async () => ({
              id: 'art-1',
              name: 'Aphex Twin',
              country: 'GB',
              relations: [
                { type: 'bandcamp', url: { resource: 'https://aphextwin.bandcamp.com' } },
              ],
              'release-groups': [
                { id: 'rg-1', title: 'Selected Ambient Works 85-92', 'primary-type': 'Album', 'first-release-date': '1992-11-09' },
              ],
              tags: [{ name: 'idm', count: 10 }],
            }),
          };
        }
        if (url.includes('/ws/2/label/lbl-1')) {
          return {
            ok: true,
            json: async () => ({
              id: 'lbl-1',
              name: 'Warp Records',
              country: 'GB',
              relations: [
                { type: 'bandcamp', url: { resource: 'https://warp.bandcamp.com' } },
              ],
              releases: [
                { id: 'lrel-1', title: 'Music Has the Right to Children', date: '1998-04-20', country: 'GB' },
              ],
              tags: [{ name: 'techno', count: 4 }],
            }),
          };
        }
        if (url.includes('itunes.apple.com/search')) {
          return {
            ok: true,
            json: async () => ({
              results: [
                {
                  trackId: 101,
                  trackName: 'Windowlicker',
                  artistName: 'Aphex Twin',
                  artistId: 500,
                  collectionId: 600,
                  collectionName: 'Windowlicker EP',
                  artworkUrl100: 'https://is1-ssl.mzstatic.com/image/100x100bb.jpg',
                  previewUrl: 'https://audio.itunes.apple.com/preview.m4a',
                  primaryGenreName: 'Electronic',
                  releaseDate: '1999-03-22T00:00:00Z',
                },
              ],
            }),
          };
        }
        if (url.includes('itunes.apple.com/lookup')) {
          return {
            ok: true,
            json: async () => ({
              results: [
                { wrapperType: 'artist', artistName: 'Aphex Twin' },
                {
                  wrapperType: 'track',
                  trackId: 202,
                  trackName: 'Alberto Balsalm',
                  artistName: 'Aphex Twin',
                  collectionName: '...I Care Because You Do',
                  releaseDate: '1995-04-24T00:00:00Z',
                  artworkUrl100: 'https://is1-ssl.mzstatic.com/image/100x100bb.jpg',
                  previewUrl: 'https://audio.itunes.apple.com/alberto.m4a',
                },
              ],
            }),
          };
        }
        if (url.includes('api.deezer.com/search')) {
          return {
            ok: true,
            json: async () => ({
              data: [{ id: 1, artist: { id: 99, name: 'Aphex Twin' } }],
            }),
          };
        }
        if (url.includes('api.deezer.com/artist/99/related')) {
          return {
            ok: true,
            json: async () => ({
              data: [
                { id: 77, name: 'Squarepusher', picture_medium: 'https://cdn-images.dzcdn.net/sq.jpg', nb_fan: 120000 },
              ],
            }),
          };
        }
        return { ok: false };
      });

      const dig = await digTrack({
        title: 'Windowlicker',
        artist: 'Aphex Twin',
        recordingId: 'rec-1',
        artistId: 'art-1',
        releaseId: 'rel-1',
        fetchImpl: mockFetch,
      });

      expect(dig.labels[0].name).toBe('Warp Records');
      expect(dig.labels[0].catalogNumber).toBe('WAP105');
      expect(dig.labels[0].urls.bandcamp).toBe('https://warp.bandcamp.com');
      expect(dig.labels[0].releases[0].title).toBe('Music Has the Right to Children');
      expect(dig.artist.urls.bandcamp).toBe('https://aphextwin.bandcamp.com');
      expect(dig.artist.topTracks[0].title).toBe('Alberto Balsalm');
      expect(dig.artist.releases[0].title).toBe('Selected Ambient Works 85-92');
      expect(dig.similarArtists[0].name).toBe('Squarepusher');
    });

    it('falls back to iTunes collection copyright for label detection when MusicBrainz IDs are missing', async () => {
      const mockFetch = vi.fn(async (url) => {
        if (url.includes('itunes.apple.com/lookup?id=600')) {
          return {
            ok: true,
            json: async () => ({
              results: [
                {
                  wrapperType: 'collection',
                  collectionId: 600,
                  copyright: '℗ 2020 Hospital Records',
                },
              ],
            }),
          };
        }
        return { ok: false };
      });

      const dig = await digTrack({
        title: 'Unknown Tune',
        artist: 'London Elektricity',
        itunesCollectionId: '600',
        fetchImpl: mockFetch,
      });

      expect(dig.labels).toHaveLength(1);
      expect(dig.labels[0].name).toBe('Hospital Records');
    });

    it('resolves recordingId fallback, hits cache on repeat call, and handles fetch rejections cleanly', async () => {
      let callCount = 0;
      const mockFetch = vi.fn(async (url) => {
        callCount += 1;
        if (url.includes('/ws/2/recording/rec-99')) {
          return {
            ok: true,
            json: async () => ({
              id: 'rec-99',
              'artist-credit': [{ artist: { id: 'art-99' } }],
              releases: [{ id: 'rel-99', title: 'Deep EP' }],
              tags: [{ name: 'deep house', count: 3 }],
            }),
          };
        }
        if (url.includes('api.deezer.com')) {
          throw new Error('timeout');
        }
        return { ok: false };
      });

      const first = await digTrack({
        title: 'Deep Tune',
        artist: 'Kerri Chandler',
        recordingId: 'rec-99',
        fetchImpl: mockFetch,
      });
      expect(first.track.album).toBe('Deep EP');
      expect(first.track.tags).toContain('deep house');

      // Second call for cached recording endpoint should reuse cache
      const beforeSecond = callCount;
      await digTrack({
        title: 'Deep Tune',
        artist: 'Kerri Chandler',
        recordingId: 'rec-99',
        fetchImpl: mockFetch,
      });
      // Recording URL was cached, so fewer or only uncached failing URLs are retried
      expect(callCount).toBeLessThan(beforeSecond * 2);
    });
  });
});
