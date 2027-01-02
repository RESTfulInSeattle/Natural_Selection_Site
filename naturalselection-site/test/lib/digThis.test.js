import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  clearDigThisCache,
  parseSongQuery,
  slugifyBandcampTag,
  extractLabelFromCopyright,
  extractUrlRelations,
  computeBpmMixInfo,
  extractRecordingCredits,
  extractArtistAliases,
  formatCrateExport,
  buildCrateDigLinks,
  searchTracks,
  digTrack,
  digLabelCatalog,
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
      expect(links.stores.some((s) => s.id === 'whosampled')).toBe(true);
      expect(links.stores.some((s) => s.id === 'nts')).toBe(true);
      expect(links.stores.some((s) => s.id === 'mixesdb')).toBe(true);
      expect(links.stores.some((s) => s.id === 'rateyourmusic')).toBe(true);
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

  describe('Phase 1 DJ helpers (BPM, credits, aliases, crate export)', () => {
    it('computes ±6% and ±8% BPM mix windows and half/double-time bridges', () => {
      expect(computeBpmMixInfo(0)).toBeNull();
      expect(computeBpmMixInfo('invalid')).toBeNull();
      expect(computeBpmMixInfo(125)).toEqual({
        bpm: 125,
        range6: { min: 117.5, max: 132.5 },
        range8: { min: 115, max: 135 },
        halfTime: 62.5,
        doubleTime: 250,
      });
    });

    it('extracts recording credits and related recordings from MusicBrainz relations', () => {
      const { credits, relatedRecordings } = extractRecordingCredits([
        { type: 'remixer', artist: { id: 'a1', name: 'Kerri Chandler' } },
        { type: 'producer', artist: { id: 'a2', name: 'Kevin Saunderson' }, attributes: ['co-producer'] },
        {
          type: 'samples material',
          direction: 'forward',
          recording: {
            id: 'r2',
            title: 'Amen, Brother',
            'artist-credit': [{ name: 'The Winstons' }],
          },
        },
      ]);

      expect(credits).toHaveLength(2);
      expect(credits[0]).toMatchObject({ role: 'Remixer', name: 'Kerri Chandler' });
      expect(credits[1]).toMatchObject({ role: 'Producer (co-producer)', name: 'Kevin Saunderson' });
      expect(relatedRecordings).toEqual([
        {
          relation: 'Samples',
          title: 'Amen, Brother',
          artist: 'The Winstons',
          recordingId: 'r2',
        },
      ]);
    });

    it('extracts distinct artist aliases excluding the primary artist name', () => {
      const aliases = extractArtistAliases(
        [
          { name: 'Aphex Twin', type: 'Artist name' },
          { name: 'AFX', type: 'Artist name' },
          { name: 'Polygon Window', type: 'Artist name' },
          { name: 'afx', type: 'Duplicate' },
        ],
        'Aphex Twin'
      );
      expect(aliases.map((a) => a.name)).toEqual(['AFX', 'Polygon Window']);
    });

    it('formats Crate Bag items into text, CSV, and M3U exports', () => {
      const items = [
        {
          artist: 'Inner City',
          title: 'Good Life, Vol. 1',
          album: 'Paradise',
          label: 'KMS',
          year: '1988',
          bpm: 124,
          tags: ['House', 'Detroit'],
          bandcampUrl: 'https://bandcamp.com/search?q=Inner+City',
          discogsUrl: 'https://www.discogs.com/search/?q=Inner+City',
        },
      ];

      expect(formatCrateExport(items, 'text')).toContain('1. Inner City – Good Life, Vol. 1 [KMS] (1988) 124 BPM');
      const csv = formatCrateExport(items, 'csv');
      expect(csv).toContain('Artist,Title,Album,Label,Year,BPM,Tags,Bandcamp URL,Discogs URL');
      expect(csv).toContain('"Good Life, Vol. 1"');
      const m3u = formatCrateExport(items, 'm3u');
      expect(m3u).toContain('#EXTM3U');
      expect(m3u).toContain('#EXTINF:-1,Inner City - Good Life, Vol. 1 [KMS | 124 BPM]');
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
        if (url.includes('/ws/2/recording/rec-1')) {
          return {
            ok: true,
            json: async () => ({
              id: 'rec-1',
              length: 367000,
              relations: [
                { type: 'producer', artist: { id: 'art-1', name: 'Richard D. James' } },
              ],
            }),
          };
        }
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
              aliases: [{ name: 'AFX', type: 'Artist name' }],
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
        if (url.includes('api.deezer.com/track/1')) {
          return {
            ok: true,
            json: async () => ({
              id: 1,
              bpm: 127,
              duration: 367,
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
      expect(dig.artist.aliases[0].name).toBe('AFX');
      expect(dig.credits[0]).toMatchObject({ role: 'Producer', name: 'Richard D. James' });
      expect(dig.track.bpm).toBe(127);
      expect(dig.track.bpmInfo.range6).toEqual({ min: 119.4, max: 134.6 });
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

  describe('digLabelCatalog', () => {
    it('resolves a record label by name and returns official URLs and catalog releases', async () => {
      const mockFetch = vi.fn(async (url) => {
        if (url.includes('/ws/2/label/?query=')) {
          return {
            ok: true,
            json: async () => ({
              labels: [{ id: 'lbl-warp', name: 'Warp Records' }],
            }),
          };
        }
        if (url.includes('/ws/2/label/lbl-warp')) {
          return {
            ok: true,
            json: async () => ({
              id: 'lbl-warp',
              name: 'Warp Records',
              country: 'GB',
              relations: [{ type: 'bandcamp', url: { resource: 'https://warp.bandcamp.com' } }],
              tags: [{ name: 'electronic', count: 12 }],
              releases: [{ id: 'r-1', title: 'Selected Ambient Works', date: '1992-11-09', country: 'GB' }],
            }),
          };
        }
        return { ok: false };
      });

      const res = await digLabelCatalog({ label: 'Warp Records', fetchImpl: mockFetch });
      expect(res.label.name).toBe('Warp Records');
      expect(res.links.bandcamp).toBe('https://warp.bandcamp.com');
      expect(res.releases[0].title).toBe('Selected Ambient Works');

      // Direct labelId lookup + missing label error + empty search
      const byId = await digLabelCatalog({ labelId: 'lbl-warp', fetchImpl: mockFetch });
      expect(byId.label.id).toBe('lbl-warp');

      const emptyFetch = vi.fn(async () => ({ ok: true, json: async () => ({ labels: [], recordings: [], results: [] }) }));
      const notFound = await digLabelCatalog({ label: 'Nonexistent Imprint', fetchImpl: emptyFetch });
      expect(notFound.releases).toEqual([]);

      expect(await digLabelCatalog({ fetchImpl: emptyFetch })).toEqual({
        label: null,
        releases: [],
        links: {},
      });

      // searchTracks with artist filter & empty query
      const emptySearch = await searchTracks({ query: '', fetchImpl: emptyFetch });
      expect(emptySearch.tracks).toEqual([]);
      const artistSearch = await searchTracks({ query: 'Good Life', artist: 'Inner City', fetchImpl: emptyFetch });
      expect(artistSearch.tracks).toEqual([]);

      // digTrack with minimal args and failing upstream
      const failFetch = vi.fn(async () => ({ ok: false, status: 500, json: async () => ({}) }));
      const minimalDig = await digTrack({ title: 'Good Life', artist: 'Inner City', fetchImpl: failFetch });
      expect(minimalDig.track.title).toBe('Good Life');
      expect(minimalDig.links.stores.length).toBeGreaterThan(0);

      // Additional helper edge-case branches
      expect(computeBpmMixInfo(null)).toBeNull();
      expect(computeBpmMixInfo(0)).toBeNull();
      expect(computeBpmMixInfo(-10)).toBeNull();
      expect(extractRecordingCredits(null)).toEqual({ credits: [], relatedRecordings: [] });
      expect(
        extractRecordingCredits([
          { type: 'remixer', artist: { id: 'a1', name: 'Eric Kupper' } },
          { type: 'producer', artist: { id: 'a2', name: 'Kerri Chandler' } },
          { type: 'mix', artist: { id: 'a3', name: 'Dave Darlington' } },
          { type: 'vocal', artist: { id: 'a4', name: 'Lisa Shaw' } },
          { type: 'instrument', artist: { id: 'a5', name: 'Miles' }, attributes: ['piano'] },
          { type: 'remix', recording: { id: 'r1', title: 'Original', 'artist-credit': [{ name: 'Inner City' }] } },
          { type: 'samples material', recording: { id: 'r2', title: 'Sampled Cut' } },
        ]).credits.length
      ).toBeGreaterThanOrEqual(4);
      expect(extractArtistAliases(null, 'Aphex Twin')).toEqual([]);
      expect(
        extractArtistAliases(
          [
            { name: 'Aphex Twin' },
            { name: 'AFX' },
            { name: 'afx' },
            { name: 'Polygon Window' },
            { name: '' },
          ],
          'Aphex Twin'
        ).map((a) => a.name)
      ).toEqual(['AFX', 'Polygon Window']);
      expect(slugifyBandcampTag('')).toBe('');
      expect(formatCrateExport([], 'text')).toBe('');
      expect(formatCrateExport([{ title: 'OnlyTitle' }], 'csv')).toContain('OnlyTitle');
      expect(formatCrateExport([{ title: 'OnlyTitle' }], 'm3u')).toContain('#EXTM3U');
      expect(formatCrateExport([{ artist: 'A', title: 'B', bpm: 124, label: 'L' }], 'text')).toContain('124 BPM');

      const allVerifiedLinks = buildCrateDigLinks({
        title: 'Windowlicker',
        artist: 'Aphex Twin',
        label: 'Warp Records',
        tags: ['IDM'],
        artistUrls: {
          bandcamp: 'https://aphextwin.bandcamp.com',
          discogs: 'https://www.discogs.com/artist/45',
          beatport: 'https://www.beatport.com/artist/aphex/1',
          traxsource: 'https://www.traxsource.com/artist/1',
          juno: 'https://www.junodownload.com/artists/Aphex/',
          soundcloud: 'https://soundcloud.com/richarddjames',
          spotify: 'https://open.spotify.com/artist/1',
          appleMusic: 'https://music.apple.com/us/artist/1',
          youtube: 'https://www.youtube.com/@aphextwin',
          official: 'https://aphextwin.warp.net',
        },
        labelUrls: {
          bandcamp: 'https://warp.bandcamp.com',
          discogs: 'https://www.discogs.com/label/1',
          beatport: 'https://www.beatport.com/label/warp/1',
          traxsource: 'https://www.traxsource.com/label/1',
          juno: 'https://www.junodownload.com/labels/Warp/',
        },
        releaseUrls: {
          bandcamp: 'https://aphextwin.bandcamp.com/album/windowlicker',
          discogs: 'https://www.discogs.com/release/1',
        },
      });
      expect(allVerifiedLinks.stores.some((s) => s.verified)).toBe(true);
    });

    it('resolves digTrack by title+artist lookup without MBIDs, deduplicates labels, and falls back to Deezer media', async () => {
      clearDigThisCache();
      const mockFetch = vi.fn(async (url) => {
        if (url.includes('/ws/2/recording/?query=')) {
          return {
            ok: true,
            json: async () => ({
              recordings: [
                {
                  id: 'rec-lookup-1',
                  'artist-credit': [{ artist: { id: 'art-lookup-1' } }],
                  releases: [{ id: 'rel-lookup-1', title: 'Looked Up EP' }],
                  tags: [{ name: 'uk garage', count: 5 }],
                },
              ],
            }),
          };
        }
        if (url.includes('/ws/2/release/rel-lookup-1')) {
          return {
            ok: true,
            json: async () => ({
              id: 'rel-lookup-1',
              date: '2020-05-01',
              'label-info': [
                { label: { id: 'no-lbl', name: '[no label]' } },
                { 'catalog-number': 'CAT01', label: { id: 'lbl-lookup-1', name: 'Hessle Audio' } },
                { 'catalog-number': 'CAT01-DUP', label: { id: 'lbl-lookup-1', name: 'Hessle Audio' } },
              ],
              relations: [],
            }),
          };
        }
        if (url.includes('/ws/2/artist/art-lookup-1')) {
          return {
            ok: true,
            json: async () => ({
              id: 'art-lookup-1',
              name: 'Pearson Sound',
              tags: [{ name: 'bass', count: 8 }, { name: 'techno', count: 4 }],
              'release-groups': [
                { id: 'rg-1', title: 'Wad', 'primary-type': 'Single', 'first-release-date': '2009' },
              ],
              aliases: [],
              relations: [],
            }),
          };
        }
        if (url.includes('/ws/2/label/lbl-lookup-1')) {
          return {
            ok: true,
            json: async () => ({
              id: 'lbl-lookup-1',
              name: 'Hessle Audio',
              country: 'GB',
              type: 'Original Production',
              tags: [{ name: 'uk bass', count: 6 }],
              releases: [
                { id: 'r1', title: 'HES001', date: '2007-01-01', country: 'GB' },
                { id: 'r2', title: 'HES001', date: '2007-01-01', country: 'GB' },
                { id: '', title: '' },
              ],
              relations: [],
            }),
          };
        }
        if (url.includes('api.deezer.com/search')) {
          return {
            ok: true,
            json: async () => ({
              data: [
                {
                  id: 500,
                  preview: 'https://cdn-preview.dzcdn.net/500.mp3',
                  album: { cover_big: 'https://cdn-images.dzcdn.net/500.jpg' },
                  artist: { id: 88, name: 'Pearson Sound' },
                },
              ],
            }),
          };
        }
        if (url.includes('api.deezer.com/track/500')) {
          return { ok: true, json: async () => ({ id: 500, bpm: 132 }) };
        }
        if (url.includes('api.deezer.com/artist/88/related')) {
          return { ok: true, json: async () => ({ data: [{ id: 89, name: 'Pangaea' }] }) };
        }
        return { ok: false, status: 404, json: async () => ({}) };
      });

      const res = await digTrack({ title: 'Wad', artist: 'Pearson Sound', fetchImpl: mockFetch });
      expect(res.labels).toHaveLength(1);
      expect(res.labels[0].name).toBe('Hessle Audio');
      expect(res.labels[0].releases).toHaveLength(1);
      expect(res.track.artworkUrl).toBe('https://cdn-images.dzcdn.net/500.jpg');
      expect(res.track.previewUrl).toBe('https://cdn-preview.dzcdn.net/500.mp3');
      expect(res.track.bpm).toBe(132);

      // Title-only digTrack (no artist) exercises title-only MusicBrainz query branch
      const titleOnly = await digTrack({ title: 'Wad', fetchImpl: mockFetch });
      expect(titleOnly.track.title).toBe('Wad');
    });
  });
});
