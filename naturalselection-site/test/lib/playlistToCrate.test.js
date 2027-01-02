import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  parsePlaylistUrl,
  cleanTrackForStoreSearch,
  parseManualTracklist,
  parseImportedTracklistFile,
  formatDurationMs,
  isTrackMatch,
  buildStoreOptionsForTrack,
  extractSpotifyPlaylist,
  extractAppleMusicPlaylist,
  extractSoundCloudPlaylist,
  extractYouTubePlaylist,
  extractDiscogsRelease,
  enrichTracksDeepBatch,
  lookupTrackOnItunes,
  lookupTrackOnBandcamp,
  lookupReleaseOnBandcamp,
  lookupTrackOnTraxsource,
  lookupTrackOnQobuz,
  lookupTrackOnBleep,
  lookupTrackOn7digital,
  lookupTrackOnOdesli,
  lookupTrackStoreLinksOnMusicBrainz,
  lookupTrackOnAmazonPaApi,
  lookupTrackOnBeatport,
  resolvePlaylistToCrate,
  fetchBeatportCarts,
  batchAddTracksToBeatportCart,
  formatPlaylistCrateExport,
  getBandcampFridayInfo,
  groupTracksByRelease,
  groupTracksByCreator,
  estimateDirectSupportImpact,
  buildMusicBrainzSubmitUrl,
  clearPlaylistToCrateCache,
} from '@/lib/playlistToCrate';

describe('playlistToCrate library', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    clearPlaylistToCrateCache();
    delete process.env.SPOTIFY_CLIENT_ID;
    delete process.env.SPOTIFY_CLIENT_SECRET;
  });

  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  describe('parsePlaylistUrl', () => {
    it('parses Spotify playlist URLs, embed URLs, and URIs', () => {
      expect(
        parsePlaylistUrl('https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M?si=abc')
      ).toEqual({
        valid: true,
        platform: 'spotify',
        kind: 'playlist',
        id: '37i9dQZF1DXcBWIGoYBM5M',
        normalizedUrl: 'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M',
      });

      expect(parsePlaylistUrl('spotify:playlist:37i9dQZF1DXcBWIGoYBM5M')).toEqual({
        valid: true,
        platform: 'spotify',
        kind: 'playlist',
        id: '37i9dQZF1DXcBWIGoYBM5M',
        normalizedUrl: 'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M',
      });

      expect(
        parsePlaylistUrl('https://open.spotify.com/embed/album/4aawyAB9vmqN3uQ7FjRGTy')
      ).toMatchObject({
        valid: true,
        platform: 'spotify',
        kind: 'album',
      });

      expect(
        parsePlaylistUrl('https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT?si=xyz')
      ).toEqual({
        valid: true,
        platform: 'spotify',
        kind: 'track',
        id: '4cOdK2wGLETKBW3PvgPWqT',
        normalizedUrl: 'https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT',
      });

      expect(parsePlaylistUrl('spotify:track:4cOdK2wGLETKBW3PvgPWqT')).toEqual({
        valid: true,
        platform: 'spotify',
        kind: 'track',
        id: '4cOdK2wGLETKBW3PvgPWqT',
        normalizedUrl: 'https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT',
      });
    });

    it('parses Apple Music playlist, album, and song URLs', () => {
      expect(
        parsePlaylistUrl('https://music.apple.com/us/playlist/deep-house/pl.u-12345')
      ).toEqual({
        valid: true,
        platform: 'apple-music',
        kind: 'playlist',
        id: 'pl.u-12345',
        songId: null,
        normalizedUrl: 'https://music.apple.com/us/playlist/deep-house/pl.u-12345',
      });

      expect(
        parsePlaylistUrl('https://music.apple.com/us/album/selected-ambient/123456')
      ).toMatchObject({
        valid: true,
        platform: 'apple-music',
        kind: 'album',
        songId: null,
      });

      expect(
        parsePlaylistUrl('https://music.apple.com/us/song/glue/1440933849')
      ).toMatchObject({
        valid: true,
        platform: 'apple-music',
        kind: 'song',
        songId: '1440933849',
      });

      expect(
        parsePlaylistUrl('https://music.apple.com/us/album/bicep/123456?i=987654')
      ).toMatchObject({
        valid: true,
        platform: 'apple-music',
        kind: 'song',
        songId: '987654',
      });
    });

    it('parses SoundCloud sets, tracks, and shortlinks', () => {
      expect(
        parsePlaylistUrl('https://soundcloud.com/djclayton/sets/house-crate')
      ).toMatchObject({
        valid: true,
        platform: 'soundcloud',
        kind: 'playlist',
      });

      expect(parsePlaylistUrl('https://on.soundcloud.com/AbCdEf123')).toMatchObject({
        valid: true,
        platform: 'soundcloud',
        kind: 'shortlink',
      });
    });

    it('rejects empty, invalid, and non-allowlisted hosts', () => {
      expect(parsePlaylistUrl('').valid).toBe(false);
      expect(parsePlaylistUrl('https://evil.example.com/playlist/123').valid).toBe(false);
      expect(parsePlaylistUrl('ftp://open.spotify.com/playlist/1234567890').valid).toBe(false);
      expect(parsePlaylistUrl('https://open.spotify.com/user/test').valid).toBe(false);
      expect(parsePlaylistUrl('https://music.apple.com/us/browse').valid).toBe(false);
      expect(parsePlaylistUrl('https://soundcloud.com/').valid).toBe(false);
    });
  });

  describe('cleanTrackForStoreSearch & parseManualTracklist', () => {
    it('strips SoundCloud/YouTube tags and splits Artist - Track only when allowed, preserving Spotify dash titles', () => {
      const cleanedSc = cleanTrackForStoreSearch(
        'PREMIERE: Kerri Chandler - Rain [FREE DL] (feat. Vocalist)',
        'SomeLabelChannel',
        { allowDashArtistOverride: true }
      );
      expect(cleanedSc.artist).toBe('Kerri Chandler');
      expect(cleanedSc.title).toBe('Rain (feat. Vocalist)');
      expect(cleanedSc.searchTitle).toBe('Rain');
      expect(cleanedSc.searchArtist).toBe('Kerri Chandler');
      expect(cleanedSc.searchQuery).toBe('Kerri Chandler Rain');

      const cleanedSpotifyRemix = cleanTrackForStoreSearch(
        'Cassa de X - Martin Brodin Dish Deep Re-Rub',
        'Martin Brodin'
      );
      expect(cleanedSpotifyRemix.artist).toBe('Martin Brodin');
      expect(cleanedSpotifyRemix.title).toBe('Cassa de X - Martin Brodin Dish Deep Re-Rub');

      const cleanedOriginalMix = cleanTrackForStoreSearch(
        'Needed You - Original Mix',
        'Some Artist'
      );
      expect(cleanedOriginalMix.artist).toBe('Some Artist');
      expect(cleanedOriginalMix.title).toBe('Needed You - Original Mix');
      expect(cleanedOriginalMix.searchTitle).toBe('Needed You');
    });

    it('parses numbered manual tracklists', () => {
      const tracks = parseManualTracklist(
        '1. Inner City - Good Life\n02) Bicep - Glue\n\nDisclosure - Latch'
      );
      expect(tracks).toHaveLength(3);
      expect(tracks[0]).toMatchObject({ artist: 'Inner City', title: 'Good Life' });
      expect(tracks[1]).toMatchObject({ artist: 'Bicep', title: 'Glue' });
      expect(tracks[2]).toMatchObject({ artist: 'Disclosure', title: 'Latch' });
    });

    it('formats durations cleanly', () => {
      expect(formatDurationMs(245000)).toBe('4:05');
      expect(formatDurationMs(0)).toBeNull();
      expect(formatDurationMs(null)).toBeNull();
    });

    it('strictly verifies artist and title matches via isTrackMatch', () => {
      expect(isTrackMatch('Good Life', 'Inner City', 'Good Life (Original Mix)', 'Inner City')).toBe(true);
      expect(isTrackMatch('Good Life', 'Inner City', 'Good Life', 'Kanye West')).toBe(false);
      expect(isTrackMatch('Glue', 'Bicep', 'Completely Different Track', 'Bicep')).toBe(false);
    });
  });

  describe('Live store verifiers (Bandcamp, Traxsource, Beatport SSR)', () => {
    it('verifies Bandcamp track listing and rejects unrelated results', async () => {
      const bcHtml = `
        <ul>
          <li class="searchresult data-search">
            <div class="heading"><a href="https://wrongartist.bandcamp.com/track/other?from=search">Other Track</a></div>
            <div class="subhead">by Someone Else</div>
          </li>
          <li class="searchresult data-search">
            <div class="heading"><a href="https://bicep.bandcamp.com/track/glue?from=search_results">Glue</a></div>
            <div class="subhead">from Bicep by Bicep</div>
          </li>
        </ul>
      `;
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        text: async () => bcHtml,
      });

      const match = await lookupTrackOnBandcamp({
        title: 'Glue',
        artist: 'Bicep',
        searchTitle: 'Glue',
        searchArtist: 'Bicep',
        searchQuery: 'Bicep Glue',
      });
      expect(match).toEqual({
        url: 'https://bicep.bandcamp.com/track/glue',
        title: 'Glue',
        artist: 'Bicep',
        itemType: 'track',
        releaseTitle: 'Bicep',
      });
    });

    it('verifies Traxsource track listing with price', async () => {
      const tsHtml = `
        <div class="trk-row">
          <div class="title"><a href="/track/98765/rain-original-mix">Rain (Original Mix)</a></div>
          <div class="artists"><a href="/artist/12/kerri-chandler">Kerri Chandler</a></div>
          <div class="price">$1.49</div>
        </div>
      `;
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        text: async () => tsHtml,
      });

      const match = await lookupTrackOnTraxsource({
        title: 'Rain',
        artist: 'Kerri Chandler',
        searchTitle: 'Rain',
        searchArtist: 'Kerri Chandler',
        searchQuery: 'Kerri Chandler Rain',
      });
      expect(match).toEqual({
        url: 'https://www.traxsource.com/track/98765/rain-original-mix',
        title: 'Rain (Original Mix)',
        artist: 'Kerri Chandler',
        price: 1.49,
        currency: 'USD',
      });
    });

    it('verifies Beatport track listing from SSR __NEXT_DATA__ without token', async () => {
      const nextData = {
        props: {
          pageProps: {
            dehydratedState: {
              queries: [
                {
                  state: {
                    data: {
                      tracks: {
                        data: [
                          {
                            track_id: 554433,
                            slug: 'good-life',
                            track_name: 'Good Life',
                            mix_name: 'Original Mix',
                            bpm: 124,
                            artists: [{ artist_name: 'Inner City' }],
                            price: { value: 1.49, code: 'USD' },
                          },
                        ],
                      },
                    },
                  },
                },
              ],
            },
          },
        },
      };
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        text: async () =>
          `<html><script id="__NEXT_DATA__" type="application/json">${JSON.stringify(nextData)}</script></html>`,
      });

      const match = await lookupTrackOnBeatport({
        title: 'Good Life',
        artist: 'Inner City',
        searchTitle: 'Good Life',
        searchArtist: 'Inner City',
        searchQuery: 'Inner City Good Life',
      });
      expect(match).toMatchObject({
        trackId: 554433,
        url: 'https://www.beatport.com/track/good-life/554433',
        price: 1.49,
      });
    });

    it('verifies Bleep, 7digital, MusicBrainz URL relations, and optional Amazon PA-API', async () => {
      // Bleep
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        text: async () =>
          '<a href="/release/12345-bicep-glue">Bicep - Glue</a>',
      });
      const bleepMatch = await lookupTrackOnBleep({
        title: 'Glue',
        artist: 'Bicep',
        searchTitle: 'Glue',
        searchArtist: 'Bicep',
        searchQuery: 'Bicep Glue',
      });
      expect(bleepMatch?.url).toBe('https://bleep.com/release/12345-bicep-glue');

      // 7digital
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        text: async () =>
          '<a href="/artist/inner-city/release/good-life-123">Good Life</a>',
      });
      const sevenMatch = await lookupTrackOn7digital({
        title: 'Good Life',
        artist: 'Inner City',
        searchTitle: 'Good Life',
        searchArtist: 'Inner City',
        searchQuery: 'Inner City Good Life',
      });
      expect(sevenMatch?.url).toBe('https://us.7digital.com/artist/inner-city/release/good-life-123');

      // MusicBrainz url-rels
      global.fetch = vi.fn().mockImplementation(async (url) => {
        if (String(url).includes('/ws/2/recording')) {
          return {
            ok: true,
            json: async () => ({
              recordings: [
                {
                  title: 'Glue',
                  'artist-credit': [{ name: 'Bicep' }],
                  releases: [{ id: 'rel-1' }],
                },
              ],
            }),
          };
        }
        return {
          ok: true,
          json: async () => ({
            relations: [
              { url: { resource: 'https://www.amazon.com/dp/B074M9XYZ1' } },
              { url: { resource: 'https://www.discogs.com/release/10801234' } },
            ],
          }),
        };
      });
      const mbUrls = await lookupTrackStoreLinksOnMusicBrainz({
        title: 'Glue',
        artist: 'Bicep',
        searchTitle: 'Glue',
        searchArtist: 'Bicep',
      });
      expect(mbUrls).toEqual({
        amazon: 'https://www.amazon.com/dp/B074M9XYZ1',
        discogs: 'https://www.discogs.com/release/10801234',
      });

      // Amazon PA-API returns null cleanly when unconfigured
      delete process.env.AMAZON_PAAPI_ACCESS_KEY;
      delete process.env.AMAZON_PAAPI_SECRET_KEY;
      delete process.env.AMAZON_PAAPI_PARTNER_TAG;
      expect(await lookupTrackOnAmazonPaApi({ title: 'Glue', artist: 'Bicep' })).toBeNull();
    });
  });

  describe('buildStoreOptionsForTrack', () => {
    it('builds all 9 store links and marks verified direct matches', () => {
      const track = {
        title: 'Good Life',
        artist: 'Inner City',
        searchQuery: 'Inner City Good Life',
        directPurchaseUrl: 'https://innercity.bandcamp.com/track/good-life',
      };
      const stores = buildStoreOptionsForTrack(track, {
        itunes: {
          trackViewUrl: 'https://music.apple.com/us/album/good-life/123',
          trackPrice: 1.29,
          currency: 'USD',
        },
        beatport: {
          trackId: 998877,
          url: 'https://www.beatport.com/track/good-life/998877',
          price: 1.49,
          currency: 'USD',
        },
      });

      expect(stores).toHaveLength(9);
      const bp = stores.find((s) => s.storeId === 'beatport');
      const bc = stores.find((s) => s.storeId === 'bandcamp');
      const it = stores.find((s) => s.storeId === 'itunes');

      expect(bp.verified).toBe(true);
      expect(bp.beatportTrackId).toBe(998877);
      expect(bp.price).toBe(1.49);
      expect(bc.verified).toBe(true);
      expect(bc.url).toBe('https://innercity.bandcamp.com/track/good-life');
      expect(it.verified).toBe(true);
      expect(it.price).toBe(1.29);
    });
  });

  describe('Platform extractors', () => {
    it('extracts Spotify playlist from embed __NEXT_DATA__', async () => {
      const payload = {
        props: {
          pageProps: {
            state: {
              data: {
                entity: {
                  name: 'Detroit House Classics',
                  subtitle: 'Dave Clayton',
                  coverArt: { sources: [{ url: 'https://i.scdn.co/image/cover.jpg' }] },
                  trackList: [
                    {
                      uri: 'spotify:track:abc123',
                      title: 'Good Life',
                      subtitle: 'Inner City',
                      duration: 245000,
                      audioPreview: { url: 'https://p.scdn.co/preview.mp3' },
                    },
                  ],
                },
              },
            },
          },
        },
      };

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        text: async () =>
          `<html><script id="__NEXT_DATA__" type="application/json">${JSON.stringify(payload)}</script></html>`,
      });

      const parsed = parsePlaylistUrl(
        'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M'
      );
      const result = await extractSpotifyPlaylist(parsed);
      expect(result.title).toBe('Detroit House Classics');
      expect(result.tracks).toHaveLength(1);
      expect(result.tracks[0]).toMatchObject({
        title: 'Good Life',
        artist: 'Inner City',
        durationMs: 245000,
        previewUrl: 'https://p.scdn.co/preview.mp3',
      });
    });

    it('extracts Apple Music playlist from JSON-LD', async () => {
      const ldJson = {
        '@type': 'MusicPlaylist',
        name: 'Late Night Deep',
        author: { name: 'Apple Music' },
        image: 'https://is1-ssl.mzstatic.com/art.jpg',
        track: [
          {
            name: 'Rain',
            byArtist: { name: 'Kerri Chandler' },
            duration: 'PT6M12S',
            url: 'https://music.apple.com/us/song/rain/111',
          },
        ],
      };

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        text: async () =>
          `<html><script type="application/ld+json">${JSON.stringify(ldJson)}</script></html>`,
      });

      const parsed = parsePlaylistUrl(
        'https://music.apple.com/us/playlist/late-night-deep/pl.u-123'
      );
      const result = await extractAppleMusicPlaylist(parsed);
      expect(result.title).toBe('Late Night Deep');
      expect(result.tracks).toHaveLength(1);
      expect(result.tracks[0]).toMatchObject({
        title: 'Rain',
        artist: 'Kerri Chandler',
        durationMs: 372000,
      });
    });

    it('extracts SoundCloud playlist from window.__sc_hydration with purchase_url', async () => {
      const hydration = [
        {
          hydratable: 'playlist',
          data: {
            title: 'Club Weapon Crate',
            user: { username: 'ClaytonTheChemist' },
            artwork_url: 'https://i1.sndcdn.com/art.jpg',
            tracks: [
              {
                id: 555,
                title: 'Bicep - Glue [Out Now]',
                user: { username: 'NinjaTune' },
                duration: 269000,
                permalink_url: 'https://soundcloud.com/ninjatune/bicep-glue',
                purchase_url: 'https://bicep.bandcamp.com/track/glue',
              },
            ],
          },
        },
      ];

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        url: 'https://soundcloud.com/clayton/sets/club-weapon-crate',
        text: async () =>
          `<html><script>window.__sc_hydration = ${JSON.stringify(hydration)};</script></html>`,
      });

      const parsed = parsePlaylistUrl(
        'https://soundcloud.com/clayton/sets/club-weapon-crate'
      );
      const result = await extractSoundCloudPlaylist(parsed);
      expect(result.title).toBe('Club Weapon Crate');
      expect(result.tracks).toHaveLength(1);
      expect(result.tracks[0]).toMatchObject({
        artist: 'Bicep',
        title: 'Glue',
        directPurchaseUrl: 'https://bicep.bandcamp.com/track/glue',
      });
    });
  });

  describe('iTunes & Beatport lookups and batch cart', () => {
    it('resolves iTunes match and caches it', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          results: [
            {
              trackId: 101,
              trackName: 'Good Life',
              artistName: 'Inner City',
              collectionName: 'Paradise',
              trackViewUrl: 'https://music.apple.com/us/album/good-life/101',
              previewUrl: 'https://audio-ssl.itunes.apple.com/preview.m4a',
              artworkUrl100: 'https://is1-ssl.mzstatic.com/100x100.jpg',
              trackPrice: 1.29,
              currency: 'USD',
              releaseDate: '1988-10-01T00:00:00Z',
              primaryGenreName: 'Dance',
            },
          ],
        }),
      });

      const match = await lookupTrackOnItunes({
        title: 'Good Life',
        artist: 'Inner City',
        searchTitle: 'Good Life',
        searchArtist: 'Inner City',
        searchQuery: 'Inner City Good Life',
      });
      expect(match.trackPrice).toBe(1.29);
      expect(match.releaseYear).toBe('1988');

      // Second call hits cache
      const cached = await lookupTrackOnItunes({
        title: 'Good Life',
        artist: 'Inner City',
        searchQuery: 'Inner City Good Life',
      });
      expect(cached.trackId).toBe(101);
      expect(global.fetch).toHaveBeenCalledTimes(1);
    });

    it('resolves Beatport catalog track and lists/batch-adds to Beatport cart', async () => {
      global.fetch = vi.fn().mockImplementation(async (url, opts) => {
        if (String(url).includes('/v4/my/carts/') && (!opts?.method || opts.method === 'GET')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              results: [{ id: 42, name: 'Weekend Gig', is_default: true, item_count: 3 }],
            }),
          };
        }
        if (String(url).includes('/v4/catalog/search')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              tracks: [
                {
                  id: 777111,
                  slug: 'good-life',
                  name: 'Good Life',
                  mix_name: 'Original Mix',
                  artists: [{ name: 'Inner City' }],
                  bpm: 124,
                  key: { name: 'A Minor' },
                  release: { label: { name: 'KMS Records' } },
                  price: { value: 1.49, code: 'USD' },
                },
              ],
            }),
          };
        }
        if (String(url).includes('/items/') && opts?.method === 'POST') {
          return { ok: true, status: 201, json: async () => ({ id: 99 }) };
        }
        return { ok: false, status: 404, json: async () => ({}) };
      });

      const carts = await fetchBeatportCarts('fake-token');
      expect(carts).toEqual([
        { id: '42', name: 'Weekend Gig', isDefault: true, itemCount: 3 },
      ]);

      const bpTrack = await lookupTrackOnBeatport(
        {
          title: 'Good Life',
          artist: 'Inner City',
          searchTitle: 'Good Life',
          searchArtist: 'Inner City',
          searchQuery: 'Inner City Good Life',
        },
        'fake-token'
      );
      expect(bpTrack.trackId).toBe(777111);
      expect(bpTrack.bpm).toBe(124);

      const batch = await batchAddTracksToBeatportCart({
        beatportToken: 'fake-token',
        cartId: '42',
        tracks: [
          {
            id: 't1',
            title: 'Good Life',
            artist: 'Inner City',
            searchQuery: 'Inner City Good Life',
          },
        ],
      });
      expect(batch.summary).toEqual({ total: 1, added: 1, notFound: 0, errors: 0 });
      expect(batch.results[0].status).toBe('added');
    });

    it('resolves manual tracklist end-to-end and exports CSV/M3U/TXT', async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ results: [] }),
      });

      const crate = await resolvePlaylistToCrate({
        tracklistText: 'Inner City - Good Life\nBicep - Glue',
        enrich: true,
      });
      expect(crate.trackCount).toBe(2);
      expect(crate.tracks[0].stores).toHaveLength(9);

      const csv = formatPlaylistCrateExport(crate.tracks, 'csv');
      expect(csv).toContain('Bandcamp URL,Beatport URL');
      expect(csv).toContain('Inner City,Good Life');

      const m3u = formatPlaylistCrateExport(crate.tracks, 'm3u', 'beatport');
      expect(m3u).toContain('#EXTM3U');
      expect(m3u).toContain('beatport.com/search');

      const txt = formatPlaylistCrateExport(crate.tracks, 'text', 'bandcamp');
      expect(txt).toContain('1. Inner City - Good Life [Bandcamp:');
    });

    it('finds Bandcamp releases/albums via lookupReleaseOnBandcamp and extracts single Spotify tracks', async () => {
      global.fetch = vi.fn().mockImplementation(async (url) => {
        if (String(url).includes('bandcamp.com/search') && String(url).includes('item_type=a')) {
          return {
            ok: true,
            text: async () => `
              <ul>
                <li class="searchresult data-search">
                  <div class="heading"><a href="https://bicep.bandcamp.com/album/bicep?from=search">Bicep</a></div>
                  <div class="subhead">by Bicep</div>
                </li>
              </ul>
            `,
          };
        }
        if (String(url).includes('open.spotify.com/embed/track/')) {
          const nextData = {
            props: {
              pageProps: {
                state: {
                  data: {
                    entity: {
                      name: 'Glue',
                      artists: [{ name: 'Bicep' }],
                      duration: 269000,
                      coverArt: { sources: [{ url: 'https://i.scdn.co/image/test' }] },
                    },
                  },
                },
              },
            },
          };
          return {
            ok: true,
            text: async () =>
              `<html><script id="__NEXT_DATA__">${JSON.stringify(nextData)}</script></html>`,
          };
        }
        return { ok: false, status: 404, text: async () => '' };
      });

      const release = await lookupReleaseOnBandcamp({ title: 'Bicep', artist: 'Bicep' });
      expect(release).toEqual({
        url: 'https://bicep.bandcamp.com/album/bicep',
        title: 'Bicep',
        artist: 'Bicep',
        itemType: 'album',
      });

      const parsedTrack = parsePlaylistUrl('https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT');
      const extracted = await extractSpotifyPlaylist(parsedTrack);
      expect(extracted.kind).toBe('track');
      expect(extracted.tracks).toHaveLength(1);
      expect(extracted.tracks[0].title).toBe('Glue');
      expect(extracted.tracks[0].artist).toBe('Bicep');
    });

    it('covers Spotify API path, Apple Music serialized/song extraction, SoundCloud single track & fallback, and WAF short-circuiting', async () => {
      // 1. Spotify Web API path (track & album)
      process.env.SPOTIFY_CLIENT_ID = 'cid';
      process.env.SPOTIFY_CLIENT_SECRET = 'csec';
      global.fetch = vi.fn().mockImplementation(async (url) => {
        if (String(url).includes('accounts.spotify.com/api/token')) {
          return { ok: true, json: async () => ({ access_token: 'sp-tok' }) };
        }
        if (String(url).includes('/v1/tracks/')) {
          return {
            ok: true,
            json: async () => ({
              id: 'tr1',
              name: 'Glue',
              duration_ms: 269000,
              artists: [{ name: 'Bicep' }],
              album: { name: 'Bicep', images: [{ url: 'https://img/1.jpg' }] },
              external_urls: { spotify: 'https://open.spotify.com/track/tr1' },
            }),
          };
        }
        if (String(url).includes('/v1/albums/')) {
          return {
            ok: true,
            json: async () => ({
              name: 'Bicep',
              artists: [{ name: 'Bicep' }],
              images: [{ url: 'https://img/a.jpg' }],
              tracks: {
                items: [{ id: 'tr1', name: 'Glue', duration_ms: 269000, artists: [{ name: 'Bicep' }] }],
              },
            }),
          };
        }
        return { ok: false, status: 404 };
      });

      const spTrack = await extractSpotifyPlaylist(
        parsePlaylistUrl('https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT')
      );
      expect(spTrack.extractionMethod).toBe('spotify-api');
      expect(spTrack.tracks[0].title).toBe('Glue');

      const spAlbum = await extractSpotifyPlaylist(
        parsePlaylistUrl('https://open.spotify.com/album/4aawyAB9vmqN3uQ7FjRGTy')
      );
      expect(spAlbum.extractionMethod).toBe('spotify-api');
      expect(spAlbum.tracks[0].album).toBe('Bicep');
      delete process.env.SPOTIFY_CLIENT_ID;
      delete process.env.SPOTIFY_CLIENT_SECRET;

      // 2. Apple Music serialized-server-data + ?i= single song filter
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        text: async () => `
          <html>
            <meta property="og:title" content="Bicep on Apple Music" />
            <meta property="og:image" content="https://img/am.jpg" />
            <script id="serialized-server-data">${JSON.stringify({
              items: [
                {
                  id: '111',
                  title: 'Orca',
                  artistName: 'Bicep',
                  duration: 240000,
                  contentDescriptor: { kind: 'song', url: 'https://music.apple.com/us/album/bicep/1?i=111' },
                },
                {
                  id: '987654',
                  title: 'Glue',
                  artistName: 'Bicep',
                  duration: 269000,
                  contentDescriptor: { kind: 'song', url: 'https://music.apple.com/us/album/bicep/1?i=987654' },
                },
              ],
            })}</script>
          </html>
        `,
      });
      const amSong = await extractAppleMusicPlaylist(
        parsePlaylistUrl('https://music.apple.com/us/album/bicep/123456?i=987654')
      );
      expect(amSong.tracks).toHaveLength(1);
      expect(amSong.tracks[0].title).toBe('Glue');

      // 3. SoundCloud noscript HTML fallback & single sound hydration
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        url: 'https://soundcloud.com/bicep/glue',
        text: async () => `
          <html>
            <article itemprop="track"><a itemprop="url" href="/bicep/glue">Bicep - Glue</a></article>
          </html>
        `,
      });
      const scHtml = await extractSoundCloudPlaylist(
        parsePlaylistUrl('https://soundcloud.com/bicep/glue')
      );
      expect(scHtml.tracks[0].artist).toBe('Bicep');
      expect(scHtml.tracks[0].title).toBe('Glue');

      // 4. Qobuz match + WAF short-circuit across Bandcamp, Traxsource, Qobuz, Beatport, Bleep, 7digital
      const state = { bandcampChallenged: false };
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        text: async () => '<html><title>Client Challenge</title></html>',
      });
      expect(
        await lookupTrackOnBandcamp({ title: 'Glue', artist: 'Bicep', searchQuery: 'Bicep Glue' }, state)
      ).toBeNull();
      expect(state.bandcampChallenged).toBe(true);
      expect(await lookupReleaseOnBandcamp({ title: 'Bicep', artist: 'Bicep' }, state)).toBeNull();

      global.fetch = vi.fn().mockResolvedValue({ ok: false, status: 403, text: async () => '' });
      await lookupTrackOnTraxsource({ title: 'Glue', artist: 'Bicep', searchQuery: 'Bicep Glue' }, state);
      await lookupTrackOnQobuz({ title: 'Glue', artist: 'Bicep', searchQuery: 'Bicep Glue' }, state);
      await lookupTrackOnBeatport({ title: 'Glue', artist: 'Bicep', searchQuery: 'Bicep Glue' }, null, state);
      await lookupTrackOnBleep({ title: 'Glue', artist: 'Bicep', searchQuery: 'Bicep Glue' }, state);
      await lookupTrackOn7digital({ title: 'Glue', artist: 'Bicep', searchQuery: 'Bicep Glue' }, state);
      expect(state.traxsourceBlocked).toBe(true);
      expect(state.qobuzBlocked).toBe(true);
      expect(state.beatportBlocked).toBe(true);
      expect(state.bleepBlocked).toBe(true);
      expect(state.sevenDigitalBlocked).toBe(true);

      // 5. Qobuz verified match + MusicBrainz artist Bandcamp storefront fallback + multi-artist iTunes fallback
      clearPlaylistToCrateCache();
      global.fetch = vi.fn().mockImplementation(async (url) => {
        const u = String(url);
        if (u.includes('qobuz.com')) {
          return {
            ok: true,
            status: 200,
            text: async () => `
              <ul>
                <li class="ReleaseCard">
                  <a href="/us-en/album/bicep/12345">Glue</a>
                  <span>Bicep</span>
                </li>
              </ul>
            `,
          };
        }
        if (u.includes('musicbrainz.org/ws/2/recording')) {
          return {
            ok: true,
            json: async () => ({
              recordings: [
                {
                  id: 'rec-mb',
                  title: 'Dreaming of Better Days',
                  'artist-credit': [{ name: 'Larry Heard', artist: { id: 'art-lh', name: 'Larry Heard' } }],
                  releases: [{ id: 'rel-lh' }],
                },
              ],
            }),
          };
        }
        if (u.includes('musicbrainz.org/ws/2/release/rel-lh')) {
          return { ok: true, json: async () => ({ relations: [] }) };
        }
        if (u.includes('musicbrainz.org/ws/2/artist/art-lh')) {
          return {
            ok: true,
            json: async () => ({
              relations: [{ url: { resource: 'https://larryheard.bandcamp.com' } }],
            }),
          };
        }
        if (u.includes('itunes.apple.com/search')) {
          if (u.includes('Loosefingers')) {
            return {
              ok: true,
              json: async () => ({
                results: [
                  {
                    trackId: 555,
                    trackName: 'Dreaming of Better Days',
                    artistName: 'Loosefingers',
                    trackViewUrl: 'https://music.apple.com/us/album/dreaming/555',
                    trackPrice: 1.29,
                    currency: 'USD',
                  },
                ],
              }),
            };
          }
          return { ok: true, json: async () => ({ results: [] }) };
        }
        return { ok: false, status: 404, text: async () => '' };
      });

      const qobuzMatch = await lookupTrackOnQobuz({
        title: 'Glue',
        artist: 'Bicep',
        searchTitle: 'Glue',
        searchArtist: 'Bicep',
        searchQuery: 'Bicep Glue',
      });
      expect(qobuzMatch?.url).toBe('https://www.qobuz.com/us-en/album/bicep/12345');

      const mbArtistLinks = await lookupTrackStoreLinksOnMusicBrainz({
        title: 'Dreaming of Better Days',
        artist: 'Larry Heard, Loosefingers',
        searchTitle: 'Dreaming of Better Days',
        searchArtist: 'Larry Heard',
      });
      expect(mbArtistLinks.bandcampArtist).toBe('https://larryheard.bandcamp.com');

      const multiArtistItunes = await lookupTrackOnItunes({
        title: 'Dreaming of Better Days',
        artist: 'Larry Heard, Loosefingers',
        searchTitle: 'Dreaming of Better Days',
        searchArtist: 'Larry Heard',
        searchQuery: 'Larry Heard Dreaming of Better Days',
      });
      expect(multiArtistItunes?.trackId).toBe(555);
    });

    it('covers directPurchaseUrl across all stores, extractor error branches, Beatport cart edge cases, and resolvePlaylistToCrate platforms', async () => {
      // directPurchaseUrl matching for every store domain
      const directUrls = [
        ['bandcamp', 'https://artist.bandcamp.com/track/song'],
        ['beatport', 'https://www.beatport.com/track/song/1'],
        ['traxsource', 'https://www.traxsource.com/track/1/song'],
        ['itunes', 'https://music.apple.com/us/album/song/1'],
        ['qobuz', 'https://www.qobuz.com/us-en/album/song/1'],
        ['7digital', 'https://us.7digital.com/artist/a/release/r'],
        ['amazon', 'https://www.amazon.com/dp/B001'],
        ['bleep', 'https://bleep.com/release/1-song'],
        ['discogs', 'https://www.discogs.com/release/1'],
        [null, 'not-a-valid-url'],
      ];
      for (const [expectedId, directPurchaseUrl] of directUrls) {
        const opts = buildStoreOptionsForTrack({
          title: 'Song',
          artist: 'Artist',
          searchQuery: 'Artist Song',
          directPurchaseUrl,
        });
        if (expectedId) {
          expect(opts.find((s) => s.storeId === expectedId)?.verified).toBe(true);
        } else {
          expect(opts.every((s) => !s.verified)).toBe(true);
        }
      }

      // MusicBrainz URL relations covering all remaining store hosts
      clearPlaylistToCrateCache();
      global.fetch = vi.fn().mockImplementation(async (url) => {
        const u = String(url);
        if (u.includes('musicbrainz.org/ws/2/recording')) {
          return {
            ok: true,
            json: async () => ({
              recordings: [
                {
                  id: 'r1',
                  title: 'Track',
                  'artist-credit': [{ name: 'Artist', artist: { id: 'a1' } }],
                  releases: [{ id: 'rel1' }],
                },
              ],
            }),
          };
        }
        if (u.includes('musicbrainz.org/ws/2/release/rel1')) {
          return {
            ok: true,
            json: async () => ({
              relations: [
                { url: { resource: 'invalid-url' } },
                { url: { resource: 'https://www.beatport.com/track/t/1' } },
                { url: { resource: 'https://www.traxsource.com/track/1/t' } },
                { url: { resource: 'https://music.apple.com/us/album/t/1' } },
                { url: { resource: 'https://www.qobuz.com/us-en/album/t/1' } },
                { url: { resource: 'https://us.7digital.com/release/1' } },
                { url: { resource: 'https://www.amazon.com/dp/B001' } },
                { url: { resource: 'https://bleep.com/release/1' } },
                { url: { resource: 'https://www.discogs.com/release/1' } },
                { url: { resource: 'https://artist.bandcamp.com/track/t' } },
              ],
            }),
          };
        }
        return { ok: false, status: 404, json: async () => ({}), text: async () => '' };
      });
      const allMb = await lookupTrackStoreLinksOnMusicBrainz({
        title: 'Track',
        artist: 'Artist',
        searchTitle: 'Track',
        searchArtist: 'Artist',
      });
      expect(allMb.bandcamp).toContain('bandcamp.com');
      expect(allMb.beatport).toContain('beatport.com');
      expect(allMb.traxsource).toContain('traxsource.com');
      expect(allMb.itunes).toContain('music.apple.com');
      expect(allMb.qobuz).toContain('qobuz.com');
      expect(allMb['7digital']).toContain('7digital.com');
      expect(allMb.amazon).toContain('amazon.com');
      expect(allMb.bleep).toContain('bleep.com');
      expect(allMb.discogs).toContain('discogs.com');

      // Extractor error paths
      global.fetch = vi.fn().mockResolvedValue({ ok: false, status: 404, text: async () => '' });
      await expect(
        extractSpotifyPlaylist(parsePlaylistUrl('https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M'))
      ).rejects.toThrow(/HTTP 404/);
      await expect(
        extractAppleMusicPlaylist(parsePlaylistUrl('https://music.apple.com/us/playlist/p/pl.u-1'))
      ).rejects.toThrow(/HTTP 404/);
      await expect(
        extractSoundCloudPlaylist(parsePlaylistUrl('https://soundcloud.com/a/sets/b'))
      ).rejects.toThrow(/HTTP 404/);

      // Spotify missing __NEXT_DATA__, invalid JSON, and empty trackList
      global.fetch = vi.fn().mockResolvedValue({ ok: true, text: async () => '<html>no data</html>' });
      await expect(
        extractSpotifyPlaylist(parsePlaylistUrl('https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M'))
      ).rejects.toThrow(/Unable to read tracklist/);

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        text: async () => '<script id="__NEXT_DATA__">{bad json</script>',
      });
      await expect(
        extractSpotifyPlaylist(parsePlaylistUrl('https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M'))
      ).rejects.toThrow(/Failed to parse/);

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        text: async () => '<script id="__NEXT_DATA__">{"props":{"pageProps":{"entity":{"trackList":[]}}}}</script>',
      });
      await expect(
        extractSpotifyPlaylist(parsePlaylistUrl('https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M'))
      ).rejects.toThrow(/No tracks were found/);

      // SoundCloud unexpected redirect host & single track hydration
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        url: 'https://evil.example.com/phish',
        text: async () => '',
      });
      await expect(
        extractSoundCloudPlaylist(parsePlaylistUrl('https://soundcloud.com/a/b'))
      ).rejects.toThrow(/unexpected host/);

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        url: 'https://soundcloud.com/artist/track',
        text: async () =>
          `<script>window.__sc_hydration = ${JSON.stringify([
            {
              hydratable: 'sound',
              data: {
                id: 99,
                title: 'Real Artist - Deep Cut',
                duration: 210000,
                artwork_url: 'https://img/sc.jpg',
                permalink_url: 'https://soundcloud.com/artist/track',
                purchase_url: 'https://artist.bandcamp.com/track/deep-cut',
                user: { username: 'LabelChannel' },
              },
            },
          ])};</script>`,
      });
      const scSingle = await extractSoundCloudPlaylist(
        parsePlaylistUrl('https://soundcloud.com/artist/track')
      );
      expect(scSingle.tracks).toHaveLength(1);
      expect(scSingle.tracks[0].artist).toBe('Real Artist');

      // Beatport cart error & not-found / error paths
      await expect(fetchBeatportCarts('')).rejects.toThrow(/required/);
      global.fetch = vi.fn().mockResolvedValue({ ok: false, status: 401, json: async () => ({}) });
      await expect(fetchBeatportCarts('bad-tok')).rejects.toThrow(/rejected|401/i);

      await expect(batchAddTracksToBeatportCart({ beatportToken: '', tracks: [] })).rejects.toThrow(/required/);
      global.fetch = vi.fn().mockImplementation(async (url) => {
        if (String(url).includes('/catalog/search')) {
          return { ok: true, json: async () => ({ tracks: [] }) };
        }
        return { ok: false, status: 500, json: async () => ({ detail: 'Server err' }) };
      });
      const bpErrors = await batchAddTracksToBeatportCart({
        beatportToken: 'tok',
        cartId: 'default',
        tracks: [
          { id: 't1', title: 'Missing', artist: 'Nobody' },
          { id: 't2', title: 'FailAdd', artist: 'Someone', beatportTrackId: 777 },
        ],
      });
      expect(bpErrors.summary.notFound).toBe(1);
      expect(bpErrors.summary.errors).toBe(1);

      // resolvePlaylistToCrate error paths & Spotify album with Bandcamp release + cache hit
      await expect(resolvePlaylistToCrate({ tracklistText: '   ' })).rejects.toThrow();
      await expect(resolvePlaylistToCrate({ url: 'https://example.com/bad' })).rejects.toThrow(/Unsupported/);

      clearPlaylistToCrateCache();
      global.fetch = vi.fn().mockImplementation(async (url) => {
        const u = String(url);
        if (u.includes('open.spotify.com/embed/album/')) {
          return {
            ok: true,
            text: async () =>
              `<script id="__NEXT_DATA__">${JSON.stringify({
                props: {
                  pageProps: {
                    state: {
                      data: {
                        entity: {
                          name: 'Bicep',
                          subtitle: 'Bicep',
                          trackList: [{ title: 'Glue', subtitle: 'Bicep', duration: 269000, uri: 'spotify:track:abc' }],
                        },
                      },
                    },
                  },
                },
              })}</script>`,
          };
        }
        if (u.includes('bandcamp.com/search') && u.includes('item_type=a')) {
          return {
            ok: true,
            text: async () =>
              '<li class="searchresult"><div class="heading"><a href="https://bicep.bandcamp.com/album/bicep">Bicep</a></div><div class="subhead">by Bicep</div></li>',
          };
        }
        return { ok: false, status: 404, text: async () => '', json: async () => ({}) };
      });
      const resolvedAlbum = await resolvePlaylistToCrate({
        url: 'https://open.spotify.com/album/4aawyAB9vmqN3uQ7FjRGTy',
        enrich: true,
      });
      expect(resolvedAlbum.bandcampRelease?.url).toBe('https://bicep.bandcamp.com/album/bicep');
      // Cache hit returns identical payload
      const cachedAlbum = await resolvePlaylistToCrate({
        url: 'https://open.spotify.com/album/4aawyAB9vmqN3uQ7FjRGTy',
        enrich: true,
      });
      expect(cachedAlbum.title).toBe('Bicep');
    });

    it('covers edge-case branches across matchers, extractors, store verifiers, and exports', async () => {
      // parsePlaylistUrl variants
      expect(parsePlaylistUrl('open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT').valid).toBe(true);
      expect(parsePlaylistUrl('https://play.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M').valid).toBe(true);
      expect(parsePlaylistUrl('https://embed.music.apple.com/us/song/glue/1240586502').kind).toBe('song');
      expect(parsePlaylistUrl('https://m.soundcloud.com/bicep/glue').kind).toBe('track');
      expect(parsePlaylistUrl('http://[invalid').valid).toBe(false);

      // isTrackMatch & cleanTrackForStoreSearch edge cases
      expect(isTrackMatch('', 'Artist', 'Title', 'Artist')).toBe(false);
      expect(isTrackMatch('Good Life', 'Unknown Artist', 'Good Life', '')).toBe(true);
      expect(isTrackMatch('Good Life', 'Inner City', 'Good Life', '')).toBe(false);
      expect(isTrackMatch('Good Life', 'Inner City', 'Totally Different', 'Inner City')).toBe(false);
      expect(
        cleanTrackForStoreSearch('Good Life (Extended Mix) [Official Audio]', 'Inner City').searchTitle
      ).toBe('Good Life');
      expect(formatDurationMs(0)).toBeNull();
      expect(formatDurationMs('bad')).toBeNull();
      expect(parseManualTracklist('a\n01. Bicep - Glue\nSoloTitle')).toHaveLength(2);

      // Bandcamp track miss -> album fallback hit, plus fetch error branches
      clearPlaylistToCrateCache();
      global.fetch = vi.fn().mockImplementation(async (url) => {
        const u = String(url);
        if (u.includes('item_type=t')) {
          return { ok: true, status: 200, text: async () => '<ul></ul>' };
        }
        if (u.includes('item_type=a')) {
          return {
            ok: true,
            status: 200,
            text: async () =>
              '<li class="searchresult"><div class="heading"><a href="https://bicep.bandcamp.com/album/bicep">Bicep</a></div><div class="subhead">by Bicep</div></li>',
          };
        }
        return { ok: false, status: 500, text: async () => '' };
      });
      const bcFallback = await lookupTrackOnBandcamp({
        title: 'Glue',
        artist: 'Bicep',
        album: 'Bicep',
        searchTitle: 'Glue',
        searchArtist: 'Bicep',
        searchQuery: 'Bicep Glue',
      });
      expect(bcFallback?.itemType).toBe('album');
      expect(bcFallback?.url).toBe('https://bicep.bandcamp.com/album/bicep');

      // Cache hits & miss/catch branches on store verifiers
      expect(await lookupTrackOnBandcamp({ title: '', artist: '' })).toBeNull();
      expect(await lookupReleaseOnBandcamp({ title: '', artist: '' })).toBeNull();
      expect(await lookupTrackOnItunes({ title: '', artist: '' })).toBeNull();
      expect(await lookupTrackOnTraxsource({ title: '', artist: '' })).toBeNull();
      expect(await lookupTrackOnQobuz({ title: '', artist: '' })).toBeNull();
      expect(await lookupTrackOnBeatport({ title: '', artist: '' })).toBeNull();
      expect(await lookupTrackOnBleep({ title: '', artist: '' })).toBeNull();
      expect(await lookupTrackOn7digital({ title: '', artist: '' })).toBeNull();
      expect(await lookupTrackStoreLinksOnMusicBrainz({ title: '', artist: '' })).toEqual({});

      global.fetch = vi.fn().mockRejectedValue(new Error('network down'));
      const dummy = { title: 'X', artist: 'Y', searchTitle: 'X', searchArtist: 'Y', searchQuery: 'Y X' };
      expect(await lookupTrackOnItunes(dummy)).toBeNull();
      expect(await lookupTrackOnBandcamp(dummy)).toBeNull();
      expect(await lookupReleaseOnBandcamp(dummy)).toBeNull();
      expect(await lookupTrackOnTraxsource(dummy)).toBeNull();
      expect(await lookupTrackOnQobuz(dummy)).toBeNull();
      expect(await lookupTrackOnBeatport(dummy, 'tok')).toBeNull();
      expect(await lookupTrackOnBeatport(dummy, null)).toBeNull();
      expect(await lookupTrackOnBleep(dummy)).toBeNull();
      expect(await lookupTrackOn7digital(dummy)).toBeNull();
      expect(await lookupTrackStoreLinksOnMusicBrainz(dummy)).toEqual({});

      // Apple Music MusicRecording JSON-LD + empty tracks error
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        text: async () => `
          <script type="application/ld+json">{bad json</script>
          <script type="application/ld+json">${JSON.stringify({
            '@type': 'MusicRecording',
            name: 'Glue',
            byArtist: [{ name: 'Bicep' }],
            image: 'https://img/glue.jpg',
            duration: 'PT4M29S',
            url: 'https://music.apple.com/us/song/glue/1240586502',
          })}</script>
        `,
      });
      const amRec = await extractAppleMusicPlaylist(
        parsePlaylistUrl('https://music.apple.com/us/song/glue/1240586502')
      );
      expect(amRec.tracks[0].title).toBe('Glue');
      expect(amRec.tracks[0].durationMs).toBe(269000);

      global.fetch = vi.fn().mockResolvedValue({ ok: true, text: async () => '<html></html>' });
      await expect(
        extractAppleMusicPlaylist(parsePlaylistUrl('https://music.apple.com/us/album/empty/1'))
      ).rejects.toThrow(/No tracks could be extracted/);
      await expect(
        extractSoundCloudPlaylist(parsePlaylistUrl('https://soundcloud.com/a/empty'))
      ).rejects.toThrow(/No tracks could be extracted/);

      // resolvePlaylistToCrate single manual track, Apple Music, and SoundCloud
      const singleManual = await resolvePlaylistToCrate({ tracklistText: 'Bicep - Glue', enrich: false });
      expect(singleManual.kind).toBe('track');
      expect(singleManual.platformLabel).toBe('Single Song');

      // Export edge cases
      expect(formatPlaylistCrateExport([{ artist: '', title: '', stores: [] }], 'm3u')).toContain('#EXTINF:-1');
      expect(formatPlaylistCrateExport([{ artist: '', title: '', stores: [] }], 'text')).toContain('Unknown - Untitled');
      expect(formatPlaylistCrateExport([{ artist: 'A, "B"', title: 'C', stores: [] }], 'csv')).toContain('"A, ""B"""');

      // Additional branch coverage: Amazon PA-API miss/error, Beatport SSR shapes, Apple Music & SoundCloud resolve
      clearPlaylistToCrateCache();
      process.env.AMAZON_PAAPI_ACCESS_KEY = 'ak';
      process.env.AMAZON_PAAPI_SECRET_KEY = 'sk';
      process.env.AMAZON_PAAPI_PARTNER_TAG = 'tag-20';
      global.fetch = vi.fn().mockResolvedValueOnce({ ok: false, status: 500 });
      expect(await lookupTrackOnAmazonPaApi(dummy)).toBeNull();
      global.fetch = vi.fn().mockResolvedValueOnce({ ok: true, json: async () => ({ SearchResult: { Items: [] } }) });
      expect(await lookupTrackOnAmazonPaApi(dummy)).toBeNull();
      delete process.env.AMAZON_PAAPI_ACCESS_KEY;
      delete process.env.AMAZON_PAAPI_SECRET_KEY;
      delete process.env.AMAZON_PAAPI_PARTNER_TAG;

      // Beatport SSR with data.data shape + miss + missing __NEXT_DATA__
      clearPlaylistToCrateCache();
      global.fetch = vi.fn().mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () =>
          `<script id="__NEXT_DATA__">${JSON.stringify({
            props: {
              pageProps: {
                dehydratedState: {
                  queries: [
                    {
                      state: {
                        data: {
                          data: [
                            {
                              id: 42,
                              name: 'Glue',
                              artists: [{ name: 'Bicep' }],
                              price: { value: 1.99, code: 'USD' },
                            },
                          ],
                        },
                      },
                    },
                  ],
                },
              },
            },
          })}</script>`,
      });
      const bpAlt = await lookupTrackOnBeatport({
        title: 'Glue',
        artist: 'Bicep',
        searchTitle: 'Glue',
        searchArtist: 'Bicep',
        searchQuery: 'Bicep Glue',
      });
      expect(bpAlt?.trackId).toBe(42);

      // Cache hits for Traxsource, Qobuz, Bleep, 7digital, Bandcamp
      clearPlaylistToCrateCache();
      global.fetch = vi.fn().mockResolvedValue({ ok: true, status: 200, text: async () => '<html><body>empty</body></html>' });
      const missTrack = { title: 'Nope', artist: 'Nobody', searchTitle: 'Nope', searchArtist: 'Nobody', searchQuery: 'Nobody Nope' };
      expect(await lookupTrackOnTraxsource(missTrack)).toBeNull();
      expect(await lookupTrackOnTraxsource(missTrack)).toBeNull(); // cache hit
      expect(await lookupTrackOnQobuz(missTrack)).toBeNull();
      expect(await lookupTrackOnQobuz(missTrack)).toBeNull(); // cache hit
      expect(await lookupTrackOnBleep(missTrack)).toBeNull();
      expect(await lookupTrackOnBleep(missTrack)).toBeNull(); // cache hit
      expect(await lookupTrackOn7digital(missTrack)).toBeNull();
      expect(await lookupTrackOn7digital(missTrack)).toBeNull(); // cache hit
      expect(await lookupTrackOnBeatport(missTrack, null)).toBeNull();
      expect(await lookupTrackOnBeatport(missTrack, null)).toBeNull(); // cache hit

      // resolvePlaylistToCrate for Apple Music & SoundCloud
      clearPlaylistToCrateCache();
      global.fetch = vi.fn().mockImplementation(async (url) => {
        const u = String(url);
        if (u.includes('music.apple.com')) {
          return {
            ok: true,
            text: async () =>
              `<script type="application/ld+json">${JSON.stringify({
                '@type': 'MusicAlbum',
                name: 'Paradise',
                author: { name: 'Inner City' },
                tracks: [{ name: 'Good Life', byArtist: { name: 'Inner City' }, inAlbum: { name: 'Paradise' }, duration: 'PT4M5S' }],
              })}</script>`,
          };
        }
        if (u.includes('soundcloud.com')) {
          return {
            ok: true,
            url: 'https://soundcloud.com/dj/sets/mix',
            text: async () =>
              `<script>window.__sc_hydration = ${JSON.stringify([
                {
                  hydratable: 'playlist',
                  data: {
                    title: 'SC Set',
                    user: { username: 'DJ' },
                    tracks: [{ id: 1, title: 'Bicep - Glue', duration: 200000, user: { username: 'Uploader' } }],
                  },
                },
              ])};</script>`,
          };
        }
        return { ok: false, status: 404, text: async () => '', json: async () => ({}) };
      });

      const amResolved = await resolvePlaylistToCrate({
        url: 'https://music.apple.com/us/album/paradise/12345',
        enrich: false,
      });
      expect(amResolved.platform).toBe('apple-music');
      expect(amResolved.tracks[0].title).toBe('Good Life');

      const scResolved = await resolvePlaylistToCrate({
        url: 'https://soundcloud.com/dj/sets/mix',
        enrich: false,
      });
      expect(scResolved.platform).toBe('soundcloud');
      expect(scResolved.tracks[0].title).toBe('Glue');

      // Minimal/fallback field branches across Spotify embed, Bandcamp, iTunes, and Beatport API
      clearPlaylistToCrateCache();
      global.fetch = vi.fn().mockImplementation(async (url) => {
        const u = String(url);
        if (u.includes('open.spotify.com/embed/playlist/')) {
          return {
            ok: true,
            text: async () =>
              `<script id="__NEXT_DATA__">${JSON.stringify({
                props: {
                  pageProps: {
                    entity: {
                      title: 'Fallback Embed',
                      visualIdentity: { image: [{ url: 'https://img/v.jpg' }] },
                      trackList: [{ name: 'Untitled Track', artist: '', uri: '' }],
                    },
                  },
                },
              })}</script>`,
          };
        }
        if (u.includes('bandcamp.com/search') && u.includes('item_type=t')) {
          return {
            ok: true,
            status: 200,
            text: async () =>
              '<li class="searchresult"><div class="heading"><a href="https://a.bandcamp.com/track/song">Song</a></div><div class="subhead">by Artist</div></li>',
          };
        }
        if (u.includes('itunes.apple.com/search')) {
          return {
            ok: true,
            json: async () => ({
              results: [{ trackName: 'Song', artistName: 'Artist', trackPrice: -1 }],
            }),
          };
        }
        if (u.includes('api.beatport.com/v4/catalog/search')) {
          return {
            ok: true,
            json: async () => ({
              tracks: [{ id: 88, name: 'Song', artists: [{ name: 'Artist' }] }],
            }),
          };
        }
        return { ok: false, status: 404, text: async () => '', json: async () => ({}) };
      });

      const spMin = await extractSpotifyPlaylist(
        parsePlaylistUrl('https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M')
      );
      expect(spMin.title).toBe('Fallback Embed');
      expect(spMin.tracks[0].artist).toBe('Unknown Artist');

      const bcSub = await lookupTrackOnBandcamp({ title: 'Song', artist: 'Artist' });
      expect(bcSub?.releaseTitle).toBeNull();

      const itMin = await lookupTrackOnItunes({ title: 'Song', artist: 'Artist' });
      expect(itMin?.trackPrice).toBeNull();

      const bpMin = await lookupTrackOnBeatport({ title: 'Song', artist: 'Artist' }, 'tok');
      expect(bpMin?.trackId).toBe(88);

      // Token overlap matching & Beatport API v4 non-ok / empty fallback
      expect(isTrackMatch('Brown Paper Bag Full', 'Roni Size Reprazent', 'Brown Paper Bag Radio', 'Roni Size')).toBe(true);
      global.fetch = vi.fn().mockResolvedValueOnce({ ok: false, status: 500 });
      expect(await lookupTrackOnBeatport({ title: 'Fail', artist: 'Art' }, 'tok')).toBeNull();
      global.fetch = vi.fn().mockResolvedValueOnce({ ok: true, json: async () => ({ results: [] }) });
      expect(await lookupTrackOnBeatport({ title: 'Empty', artist: 'Art' }, 'tok')).toBeNull();

      // resolvePlaylistToCrate with beatportToken skips cache write cleanly
      clearPlaylistToCrateCache();
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        text: async () =>
          `<script id="__NEXT_DATA__">${JSON.stringify({
            props: {
              pageProps: {
                entity: {
                  name: 'Token Test',
                  trackList: [{ title: 'Glue', subtitle: 'Bicep', duration: 200000 }],
                },
              },
            },
          })}</script>`,
      });
      const bpResolved = await resolvePlaylistToCrate({
        url: 'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M',
        enrich: false,
        beatportToken: 'bp-tok',
      });
      expect(bpResolved.title).toBe('Token Test');

      // Additional cleanTrackForStoreSearch, parsePlaylistUrl, and export branches
      expect(cleanTrackForStoreSearch('Song - 2024 Remastered Version', 'Artist').searchTitle).toBe('Song');
      expect(cleanTrackForStoreSearch('Song (Radio Edit)', 'Artist').searchTitle).toBe('Song');
      expect(cleanTrackForStoreSearch('Song ft. Guest', 'Artist & Partner').searchArtist).toBe('Artist');
      expect(cleanTrackForStoreSearch('[Premiere] Artist - Cut [Out Now]', '', { allowDashArtistOverride: true }).title).toBe('Cut');
      expect(formatPlaylistCrateExport([], 'csv')).toContain('Bandcamp URL');
      expect(formatPlaylistCrateExport(null, 'm3u')).toBe('#EXTM3U');
      expect(formatPlaylistCrateExport(null, 'text')).toBe('');
      expect(parsePlaylistUrl('https://open.spotify.com/playlist/short').valid).toBe(false);
      expect(parsePlaylistUrl('https://soundcloud.com/artist/sets/my-set?si=1').kind).toBe('playlist');
      expect(parseManualTracklist('')).toEqual([]);
      expect(buildStoreOptionsForTrack({ title: 'T', artist: 'A' }, { musicbrainz: { bandcampArtist: 'https://a.bandcamp.com' } })[0].matchType).toBe('artist');

      // Early-return blocked runtimeState branches & Beatport non-401 error
      const blocked = {
        bandcampChallenged: true,
        traxsourceBlocked: true,
        qobuzBlocked: true,
        beatportBlocked: true,
        bleepBlocked: true,
        sevenDigitalBlocked: true,
      };
      const tDummy = { title: 'A', artist: 'B', searchTitle: 'A', searchArtist: 'B', searchQuery: 'B A' };
      expect(await lookupTrackOnBandcamp(tDummy, blocked)).toBeNull();
      expect(await lookupReleaseOnBandcamp(tDummy, blocked)).toBeNull();
      expect(await lookupTrackOnTraxsource(tDummy, blocked)).toBeNull();
      expect(await lookupTrackOnQobuz(tDummy, blocked)).toBeNull();
      expect(await lookupTrackOnBeatport(tDummy, null, blocked)).toBeNull();
      expect(await lookupTrackOnBleep(tDummy, blocked)).toBeNull();
      expect(await lookupTrackOn7digital(tDummy, blocked)).toBeNull();

      global.fetch = vi.fn().mockResolvedValueOnce({ ok: false, status: 500, json: async () => ({}) });
      await expect(fetchBeatportCarts('tok')).rejects.toThrow(/500|failed/i);

      // Apple Music byArtist string/object & SoundCloud playlist track without user
      global.fetch = vi.fn().mockResolvedValueOnce({
        ok: true,
        text: async () =>
          `<script type="application/ld+json">${JSON.stringify({
            '@type': 'MusicAlbum',
            name: 'Solo Album',
            byArtist: { name: 'Solo Artist' },
            track: [{ name: 'Cut 1' }, { name: '' }],
          })}</script>`,
      });
      const amMinimal = await extractAppleMusicPlaylist(parsePlaylistUrl('https://music.apple.com/us/album/solo/1'));
      expect(amMinimal.tracks).toHaveLength(1);
      expect(amMinimal.tracks[0].artist).toBe('Solo Artist');
    });
  });

  describe('Phase 1: Odesli resolution, MusicBrainz label storefronts & buyer/artist helpers', () => {
    it('resolves direct Bandcamp, iTunes, and Amazon URLs via Odesli and short-circuits on 429', async () => {
      global.fetch = vi.fn().mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          linksByPlatform: {
            bandcamp: { url: 'https://ninjatune.bandcamp.com/track/glue' },
            itunes: { url: 'https://music.apple.com/us/album/glue/123' },
            amazonStore: { url: 'https://www.amazon.com/dp/B07TEST123' },
          },
        }),
      });

      const match = await lookupTrackOnOdesli({
        sourceUrl: 'https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT',
      });
      expect(match).toEqual({
        bandcampUrl: 'https://ninjatune.bandcamp.com/track/glue',
        bandcampItemType: 'track',
        itunesUrl: 'https://music.apple.com/us/album/glue/123',
        amazonUrl: 'https://www.amazon.com/dp/B07TEST123',
      });

      // Unsupported host returns null without fetching
      expect(await lookupTrackOnOdesli({ sourceUrl: 'https://example.com/song' })).toBeNull();

      // 429 sets runtimeState.odesliBlocked and skips subsequent calls
      const runtimeState = { odesliBlocked: false };
      global.fetch = vi.fn().mockResolvedValueOnce({ ok: false, status: 429 });
      expect(
        await lookupTrackOnOdesli(
          { sourceUrl: 'https://open.spotify.com/track/another1234567' },
          runtimeState
        )
      ).toBeNull();
      expect(runtimeState.odesliBlocked).toBe(true);
      expect(
        await lookupTrackOnOdesli(
          { sourceUrl: 'https://open.spotify.com/track/third123456789' },
          runtimeState
        )
      ).toBeNull();
    });

    it('discovers record label Bandcamp storefronts and custom Bandcamp domains in MusicBrainz', async () => {
      global.fetch = vi.fn().mockImplementation(async (url) => {
        const s = String(url);
        if (s.includes('/ws/2/recording')) {
          return {
            ok: true,
            json: async () => ({
              recordings: [
                {
                  title: 'Glue',
                  'artist-credit': [{ name: 'Bicep', artist: { id: 'artist-1' } }],
                  releases: [{ id: 'rel-label-test' }],
                },
              ],
            }),
          };
        }
        if (s.includes('/ws/2/release/rel-label-test')) {
          return {
            ok: true,
            json: async () => ({
              'label-info': [{ label: { id: 'lbl-1', name: 'Ninja Tune' } }],
              relations: [],
            }),
          };
        }
        if (s.includes('/ws/2/label/lbl-1')) {
          return {
            ok: true,
            json: async () => ({
              relations: [
                { type: 'bandcamp', url: { resource: 'https://shop.ninjatune.net' } },
              ],
            }),
          };
        }
        if (s.includes('/ws/2/artist/artist-1')) {
          return {
            ok: true,
            json: async () => ({
              relations: [
                { url: { resource: 'https://bicep.bandcamp.com' } },
              ],
            }),
          };
        }
        return { ok: false };
      });

      const mbUrls = await lookupTrackStoreLinksOnMusicBrainz({
        title: 'Glue',
        artist: 'Bicep',
        searchTitle: 'Glue',
        searchArtist: 'Bicep',
      });
      expect(mbUrls).toEqual({
        labelName: 'Ninja Tune',
        bandcampLabel: 'https://shop.ninjatune.net',
        bandcampArtist: 'https://bicep.bandcamp.com',
      });

      const stores = buildStoreOptionsForTrack(
        { title: 'Glue', artist: 'Bicep', searchQuery: 'Bicep Glue' },
        { musicbrainz: mbUrls }
      );
      expect(stores[0]).toMatchObject({
        storeId: 'bandcamp',
        verified: true,
        url: 'https://shop.ninjatune.net',
        matchType: 'label',
        labelStorefrontUrl: 'https://shop.ninjatune.net',
        artistStorefrontUrl: 'https://bicep.bandcamp.com',
      });
    });

    it('computes Bandcamp Friday info, multi-track release groups, creator groups, support impact, and MusicBrainz submit links', () => {
      // Jan 1, 2027 is a Friday (First Friday of Jan 2027)
      const friday = getBandcampFridayInfo(new Date(2027, 0, 1));
      expect(friday.isToday).toBe(true);
      expect(friday.daysUntil).toBe(0);

      // Dec 29, 2026 is 3 days before Jan 1, 2027
      const soon = getBandcampFridayInfo(new Date(2026, 11, 29));
      expect(soon.isToday).toBe(false);
      expect(soon.isSoon).toBe(true);
      expect(soon.daysUntil).toBe(3);

      const tracks = [
        {
          id: 't1',
          title: 'Glue',
          artist: 'Bicep',
          searchArtist: 'Bicep',
          album: 'Bicep',
          label: 'Ninja Tune',
          bandcampLabelUrl: 'https://ninjatune.bandcamp.com',
          stores: [
            {
              storeId: 'bandcamp',
              verified: true,
              url: 'https://bicep.bandcamp.com/album/bicep',
              matchType: 'album',
              releaseTitle: 'Bicep',
              releaseUrl: 'https://bicep.bandcamp.com/album/bicep',
              price: 2.0,
            },
          ],
        },
        {
          id: 't2',
          title: 'Aura',
          artist: 'Bicep',
          searchArtist: 'Bicep',
          album: 'Bicep',
          label: 'Ninja Tune',
          bandcampLabelUrl: 'https://ninjatune.bandcamp.com',
          stores: [
            {
              storeId: 'bandcamp',
              verified: true,
              url: 'https://bicep.bandcamp.com/album/bicep',
              matchType: 'album',
              releaseTitle: 'Bicep',
              releaseUrl: 'https://bicep.bandcamp.com/album/bicep',
              price: null,
            },
          ],
        },
      ];

      const releases = groupTracksByRelease(tracks);
      expect(releases).toHaveLength(1);
      expect(releases[0]).toMatchObject({
        title: 'Bicep',
        artist: 'Bicep',
        verified: true,
      });
      expect(releases[0].trackIds).toEqual(['t1', 't2']);

      const creators = groupTracksByCreator(tracks);
      expect(creators.labels).toHaveLength(1);
      expect(creators.labels[0]).toMatchObject({
        name: 'Ninja Tune',
        bandcampCount: 2,
        storefrontUrl: 'https://ninjatune.bandcamp.com',
      });
      expect(creators.artists).toHaveLength(1);
      expect(creators.artists[0].name).toBe('Bicep');

      const impact = estimateDirectSupportImpact(tracks, { isBandcampFriday: true });
      expect(impact.bandcampCount).toBe(2);
      expect(impact.estimatedSpend).toBe(3.5);
      expect(impact.sharePercent).toBe('93%');
      expect(impact.equivalentStreams).toBeGreaterThan(500);

      expect(buildMusicBrainzSubmitUrl({ artist: 'Bicep', title: 'Glue' })).toContain(
        'musicbrainz.org/search?query=Bicep%20Glue'
      );
    });
  });

  describe('Phase 2: YouTube, Discogs, File Imports (.m3u/.csv/.tsv) & Deep Batch Enrichment', () => {
    it('parses YouTube, YouTube Music, and Discogs URLs', () => {
      expect(
        parsePlaylistUrl('https://www.youtube.com/playlist?list=PL1234567890abcdef')
      ).toMatchObject({
        valid: true,
        platform: 'youtube',
        kind: 'playlist',
        id: 'PL1234567890abcdef',
      });

      expect(
        parsePlaylistUrl('https://music.youtube.com/watch?v=dQw4w9WgXcQ')
      ).toMatchObject({
        valid: true,
        platform: 'youtube',
        kind: 'track',
        id: 'dQw4w9WgXcQ',
      });

      expect(parsePlaylistUrl('https://youtu.be/dQw4w9WgXcQ')).toMatchObject({
        valid: true,
        platform: 'youtube',
        kind: 'track',
        id: 'dQw4w9WgXcQ',
      });

      expect(
        parsePlaylistUrl('https://www.discogs.com/release/10801234-Bicep-Bicep')
      ).toEqual({
        valid: true,
        platform: 'discogs',
        kind: 'album',
        resourceType: 'release',
        id: '10801234',
        normalizedUrl: 'https://www.discogs.com/release/10801234',
      });

      expect(
        parsePlaylistUrl('https://www.discogs.com/master/1234567')
      ).toMatchObject({
        valid: true,
        platform: 'discogs',
        resourceType: 'master',
        id: '1234567',
      });
    });

    it('extracts YouTube single video (oEmbed), YouTube playlist (ytInitialData), and Discogs release', async () => {
      // YouTube single video
      global.fetch = vi.fn().mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          title: 'Bicep - Glue (Official Video)',
          author_name: 'Bicep - Topic',
          thumbnail_url: 'https://i.ytimg.com/vi/abc/hqdefault.jpg',
        }),
      });
      const ytTrack = await extractYouTubePlaylist(
        parsePlaylistUrl('https://www.youtube.com/watch?v=abc12345678')
      );
      expect(ytTrack.platform).toBe('youtube');
      expect(ytTrack.tracks[0]).toMatchObject({
        artist: 'Bicep',
        title: 'Glue',
      });

      // YouTube playlist
      const ytInitialData = {
        metadata: { playlistMetadataRenderer: { title: 'Deep House Crate' } },
        contents: {
          items: [
            {
              playlistVideoRenderer: {
                videoId: 'vid11111111',
                title: { runs: [{ text: 'Kerri Chandler - Rain' }] },
                shortBylineText: { runs: [{ text: 'Kerri Chandler - Topic' }] },
                lengthSeconds: '365',
              },
            },
            {
              playlistVideoRenderer: {
                videoId: 'vid22222222',
                title: { simpleText: '[Deleted video]' },
              },
            },
          ],
        },
      };
      global.fetch = vi.fn().mockResolvedValueOnce({
        ok: true,
        text: async () => `<html><script>var ytInitialData = ${JSON.stringify(ytInitialData)};</script></html>`,
      });
      const ytList = await extractYouTubePlaylist(
        parsePlaylistUrl('https://www.youtube.com/playlist?list=PLabcdef123456')
      );
      expect(ytList.title).toBe('Deep House Crate');
      expect(ytList.tracks).toHaveLength(1);
      expect(ytList.tracks[0]).toMatchObject({
        artist: 'Kerri Chandler',
        title: 'Rain',
        durationMs: 365000,
      });

      // Discogs release
      global.fetch = vi.fn().mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          title: 'Bicep',
          year: 2017,
          artists: [{ name: 'Bicep (2)' }],
          labels: [{ name: 'Ninja Tune (3)' }],
          thumb: 'https://i.discogs.com/thumb.jpg',
          tracklist: [
            { type_: 'heading', title: 'Side A' },
            { type_: 'track', title: 'Orca', duration: '4:31' },
            { type_: 'track', title: 'Glue', duration: '4:29' },
          ],
        }),
      });
      const dg = await extractDiscogsRelease(
        parsePlaylistUrl('https://www.discogs.com/release/10801234')
      );
      expect(dg).toMatchObject({
        platform: 'discogs',
        title: 'Bicep',
        creator: 'Bicep',
      });
      expect(dg.tracks).toHaveLength(2);
      expect(dg.tracks[1]).toMatchObject({
        artist: 'Bicep',
        title: 'Glue',
        label: 'Ninja Tune',
        durationMs: 269000,
      });
    });

    it('parses M3U, Shazam CSV, Rekordbox TSV, and plain text files via parseImportedTracklistFile', () => {
      const m3u = '#EXTM3U\n#EXTINF:245,Inner City - Good Life\n/music/good-life.mp3\n#EXTINF:300,Bicep - Glue\n/music/glue.flac';
      expect(parseImportedTracklistFile(m3u, 'friday.m3u')).toEqual([
        'Inner City - Good Life',
        'Bicep - Glue',
      ]);

      const shazamCsv = 'Shazam Library\nIndex,TagTime,Title,Artist,URL\n1,2026-01-01,"Rain","Kerri Chandler",https://shazam.com/1\n2,2026-01-02,"Glue","Bicep",https://shazam.com/2';
      expect(parseImportedTracklistFile(shazamCsv, 'shazamlibrary.csv')).toEqual([
        'Kerri Chandler - Rain',
        'Bicep - Glue',
      ]);

      const rekordboxTsv = '#\tTrack Title\tArtist\tBPM\n1\tGood Life\tInner City\t124';
      expect(parseImportedTracklistFile(rekordboxTsv, 'history.txt')).toEqual([
        'Inner City - Good Life',
      ]);
    });

    it('runs enrichTracksDeepBatch for progressive background enrichment', async () => {
      global.fetch = vi.fn().mockImplementation(async (url) => {
        if (String(url).includes('api.song.link')) {
          return {
            ok: true,
            status: 200,
            json: async () => ({
              linksByPlatform: {
                bandcamp: { url: 'https://bicep.bandcamp.com/track/glue' },
              },
            }),
          };
        }
        return { ok: false, status: 404, text: async () => '', json: async () => ({}) };
      });

      const res = await enrichTracksDeepBatch([
        {
          id: 't13',
          index: 13,
          title: 'Glue',
          artist: 'Bicep',
          searchTitle: 'Glue',
          searchArtist: 'Bicep',
          searchQuery: 'Bicep Glue',
          sourceUrl: 'https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT',
        },
      ]);
      expect(res.tracks).toHaveLength(1);
      expect(res.tracks[0].stores[0]).toMatchObject({
        storeId: 'bandcamp',
        verified: true,
        url: 'https://bicep.bandcamp.com/track/glue',
      });
    });

    it('covers YouTube/Discogs error branches, Bandcamp Friday dates, file import fallbacks, and resolvePlaylistToCrate for YouTube/Discogs', async () => {
      // Bandcamp Friday date calculations: on Friday itself, before Friday, and December rollover
      const onFriday = getBandcampFridayInfo(new Date('2026-05-01T12:00:00Z')); // May 1, 2026 is Friday
      expect(onFriday.isToday).toBe(true);
      expect(onFriday.daysUntil).toBe(0);

      const decAfter = getBandcampFridayInfo(new Date('2026-12-10T12:00:00Z'));
      expect(decAfter.isToday).toBe(false);
      expect(decAfter.daysUntil).toBeGreaterThan(0);

      // Direct support impact: regular day & empty tracks
      const regularImpact = estimateDirectSupportImpact([], { isBandcampFriday: false });
      expect(regularImpact.bandcampCount).toBe(0);
      expect(regularImpact.sharePercent).toBe('82–85%');

      // File import edge cases: empty, plain text, M3U filename fallback
      expect(parseImportedTracklistFile('', 'empty.txt')).toEqual([]);
      expect(parseImportedTracklistFile('Bicep - Glue\nKerri Chandler - Rain', 'notes.txt')).toEqual([
        'Bicep - Glue',
        'Kerri Chandler - Rain',
      ]);
      expect(parseImportedTracklistFile('#EXTM3U\n/Users/dj/Bicep - Glue.flac', 'bare.m3u')).toEqual([
        'Bicep - Glue',
      ]);

      // YouTube error paths
      global.fetch = vi.fn().mockResolvedValueOnce({ ok: false, status: 404 });
      await expect(
        extractYouTubePlaylist(parsePlaylistUrl('https://www.youtube.com/watch?v=abc12345678'))
      ).rejects.toThrow();

      global.fetch = vi.fn().mockResolvedValueOnce({ ok: false, status: 404, text: async () => '' });
      await expect(
        extractYouTubePlaylist(parsePlaylistUrl('https://www.youtube.com/playlist?list=PLabcdef123456'))
      ).rejects.toThrow();

      global.fetch = vi.fn().mockResolvedValueOnce({ ok: true, text: async () => '<html>no data</html>' });
      await expect(
        extractYouTubePlaylist(parsePlaylistUrl('https://www.youtube.com/playlist?list=PLabcdef123456'))
      ).rejects.toThrow();

      // Discogs master endpoint, per-track artists, and 404 / empty tracklist errors
      global.fetch = vi.fn().mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          title: 'Various Comp',
          year: 1995,
          artists: [{ name: 'Various' }],
          images: [{ uri150: 'https://i.discogs.com/150.jpg' }],
          tracklist: [
            {
              type_: 'track',
              title: 'Inner Groove',
              artists: [{ name: 'Larry Heard' }],
              duration: '5:10',
            },
          ],
        }),
      });
      const dgMaster = await extractDiscogsRelease(
        parsePlaylistUrl('https://www.discogs.com/master/99999')
      );
      expect(dgMaster.tracks[0]).toMatchObject({
        artist: 'Larry Heard',
        title: 'Inner Groove',
        durationMs: 310000,
      });

      global.fetch = vi.fn().mockResolvedValueOnce({ ok: false, status: 404, json: async () => ({}) });
      await expect(
        extractDiscogsRelease(parsePlaylistUrl('https://www.discogs.com/release/999'))
      ).rejects.toThrow();

      global.fetch = vi.fn().mockResolvedValueOnce({
        ok: true,
        json: async () => ({ title: 'Empty', tracklist: [] }),
      });
      await expect(
        extractDiscogsRelease(parsePlaylistUrl('https://www.discogs.com/release/999'))
      ).rejects.toThrow();

      // resolvePlaylistToCrate for YouTube & Discogs
      clearPlaylistToCrateCache();
      global.fetch = vi.fn().mockImplementation(async (url) => {
        if (String(url).includes('youtube.com/oembed')) {
          return {
            ok: true,
            json: async () => ({ title: 'Bicep - Glue', author_name: 'Bicep' }),
          };
        }
        if (String(url).includes('api.discogs.com/releases/')) {
          return {
            ok: true,
            json: async () => ({
              title: 'Bicep',
              artists: [{ name: 'Bicep' }],
              labels: [{ name: 'Ninja Tune' }],
              tracklist: [{ type_: 'track', title: 'Glue', duration: '4:29' }],
            }),
          };
        }
        return { ok: false, status: 404, text: async () => '', json: async () => ({}) };
      });

      const ytResolved = await resolvePlaylistToCrate({
        url: 'https://youtu.be/abc12345678',
        enrich: false,
      });
      expect(ytResolved.platform).toBe('youtube');

      const dgResolved = await resolvePlaylistToCrate({
        url: 'https://www.discogs.com/release/10801234',
        enrich: false,
      });
      expect(dgResolved.platform).toBe('discogs');
    });
  });
});
