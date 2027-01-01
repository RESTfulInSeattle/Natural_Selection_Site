import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  parsePlaylistUrl,
  cleanTrackForStoreSearch,
  parseManualTracklist,
  formatDurationMs,
  buildStoreOptionsForTrack,
  extractSpotifyPlaylist,
  extractAppleMusicPlaylist,
  extractSoundCloudPlaylist,
  lookupTrackOnItunes,
  lookupTrackOnBeatport,
  resolvePlaylistToCrate,
  fetchBeatportCarts,
  batchAddTracksToBeatportCart,
  formatPlaylistCrateExport,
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
    });

    it('parses Apple Music playlist and album URLs', () => {
      expect(
        parsePlaylistUrl('https://music.apple.com/us/playlist/deep-house/pl.u-12345')
      ).toEqual({
        valid: true,
        platform: 'apple-music',
        kind: 'playlist',
        id: 'pl.u-12345',
        normalizedUrl: 'https://music.apple.com/us/playlist/deep-house/pl.u-12345',
      });

      expect(
        parsePlaylistUrl('https://music.apple.com/us/album/selected-ambient/123456')
      ).toMatchObject({
        valid: true,
        platform: 'apple-music',
        kind: 'album',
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
    it('strips SoundCloud/YouTube tags and splits Artist - Track', () => {
      const cleaned = cleanTrackForStoreSearch(
        'PREMIERE: Kerri Chandler - Rain [FREE DL] (feat. Vocalist)',
        'SomeLabelChannel'
      );
      expect(cleaned.artist).toBe('Kerri Chandler');
      expect(cleaned.title).toBe('Rain (feat. Vocalist)');
      expect(cleaned.searchTitle).toBe('Rain');
      expect(cleaned.searchArtist).toBe('Kerri Chandler');
      expect(cleaned.searchQuery).toBe('Kerri Chandler Rain');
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
        { searchQuery: 'Inner City Good Life' },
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
      expect(csv).toContain('Beatport URL,Bandcamp URL');
      expect(csv).toContain('Inner City,Good Life');

      const m3u = formatPlaylistCrateExport(crate.tracks, 'm3u', 'beatport');
      expect(m3u).toContain('#EXTM3U');
      expect(m3u).toContain('beatport.com/search');

      const txt = formatPlaylistCrateExport(crate.tracks, 'text', 'bandcamp');
      expect(txt).toContain('1. Inner City - Good Life [Bandcamp:');
    });
  });
});
