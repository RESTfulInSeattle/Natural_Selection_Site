import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { POST as playlistPost } from '@/app/api/dj-tools/find-on-bandcamp/route';
import { POST as enrichPost } from '@/app/api/dj-tools/find-on-bandcamp/enrich/route';
import { POST as legacyPlaylistPost } from '@/app/api/dj-tools/playlist-to-crate/route';
import { POST as beatportCartPost } from '@/app/api/dj-tools/find-on-bandcamp/beatport-cart/route';
import { clearPlaylistToCrateCache } from '@/lib/playlistToCrate';
import PlaylistToCrateRedirectPage from '@/app/dj-tools/playlist-to-crate/page';
import { redirect } from 'next/navigation';

vi.mock('next/navigation', () => ({
  redirect: vi.fn(),
}));

describe('/api/dj-tools/playlist-to-crate routes', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    clearPlaylistToCrateCache();
    delete process.env.BEATPORT_ACCESS_TOKEN;
  });

  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('returns 400 for invalid JSON or missing input on playlist route', async () => {
    const badJson = await playlistPost(
      new Request('http://localhost:3000/api/dj-tools/playlist-to-crate', {
        method: 'POST',
        body: '{oops',
      })
    );
    expect(badJson.status).toBe(400);

    const emptyBody = await playlistPost(
      new Request('http://localhost:3000/api/dj-tools/playlist-to-crate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      })
    );
    expect(emptyBody.status).toBe(400);
  });

  it('returns 400 for unsupported playlist URL', async () => {
    const res = await playlistPost(
      new Request('http://localhost:3000/api/dj-tools/playlist-to-crate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: 'https://example.com/not-a-playlist' }),
      })
    );
    expect(res.status).toBe(400);
    const data = await res.json();
    expect(data.error).toMatch(/Unsupported link/i);
  });

  it('imports a manual tracklist and returns enriched store options', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ results: [] }),
    });

    const res = await playlistPost(
      new Request('http://localhost:3000/api/dj-tools/playlist-to-crate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tracklistText: 'Kerri Chandler - Rain\nBicep - Glue',
          enrich: false,
        }),
      })
    );
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.trackCount).toBe(2);
    expect(data.tracks[0].stores[0].storeId).toBe('bandcamp');
    expect(data.tracks[0].stores.some((s) => s.storeId === 'beatport')).toBe(true);

    // Legacy alias endpoint continues to work identically
    const legacyRes = await legacyPlaylistPost(
      new Request('http://localhost:3000/api/dj-tools/playlist-to-crate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tracklistText: 'Bicep - Glue',
          enrich: false,
        }),
      })
    );
    expect(legacyRes.status).toBe(200);
  });

  it('validates Beatport cart route requests and proxies list-carts & batch-add', async () => {
    const noToken = await beatportCartPost(
      new Request('http://localhost:3000/api/dj-tools/playlist-to-crate/beatport-cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'list-carts' }),
      })
    );
    expect(noToken.status).toBe(400);

    const badAction = await beatportCartPost(
      new Request('http://localhost:3000/api/dj-tools/playlist-to-crate/beatport-cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'nope', token: 'tok' }),
      })
    );
    expect(badAction.status).toBe(400);

    global.fetch = vi.fn().mockImplementation(async (url, opts) => {
      if (String(url).includes('/v4/my/carts/') && (!opts?.method || opts.method === 'GET')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            results: [{ id: 10, name: 'Main Cart', is_default: true, item_count: 1 }],
          }),
        };
      }
      if (String(url).includes('/items/') && opts?.method === 'POST') {
        return { ok: true, status: 201, json: async () => ({ id: 1 }) };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });

    const listRes = await beatportCartPost(
      new Request('http://localhost:3000/api/dj-tools/playlist-to-crate/beatport-cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'list-carts', token: 'bp-token' }),
      })
    );
    expect(listRes.status).toBe(200);
    const listData = await listRes.json();
    expect(listData.carts[0].name).toBe('Main Cart');

    const batchRes = await beatportCartPost(
      new Request('http://localhost:3000/api/dj-tools/playlist-to-crate/beatport-cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'batch-add',
          token: 'bp-token',
          cartId: '10',
          tracks: [{ id: 't1', title: 'Rain', artist: 'Kerri Chandler', beatportTrackId: 12345 }],
        }),
      })
    );
    expect(batchRes.status).toBe(200);
    const batchData = await batchRes.json();
    expect(batchData.summary.added).toBe(1);

    // Invalid JSON, empty tracks, and 401/502 error propagation on Beatport cart route
    const badJsonCart = await beatportCartPost(
      new Request('http://localhost:3000/api/dj-tools/playlist-to-crate/beatport-cart', {
        method: 'POST',
        body: '{invalid',
      })
    );
    expect(badJsonCart.status).toBe(400);

    const emptyTracksCart = await beatportCartPost(
      new Request('http://localhost:3000/api/dj-tools/playlist-to-crate/beatport-cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'batch-add', token: 'bp-token', tracks: [] }),
      })
    );
    expect(emptyTracksCart.status).toBe(400);

    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: false,
      status: 401,
      json: async () => ({ detail: 'Unauthorized' }),
    });
    const unauthCart = await beatportCartPost(
      new Request('http://localhost:3000/api/dj-tools/playlist-to-crate/beatport-cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'list-carts', token: 'expired-token' }),
      })
    );
    expect(unauthCart.status).toBe(401);

    global.fetch = vi.fn().mockRejectedValueOnce(new Error('network timeout'));
    const errCart = await beatportCartPost(
      new Request('http://localhost:3000/api/dj-tools/playlist-to-crate/beatport-cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'list-carts', token: 'bp-token' }),
      })
    );
    expect(errCart.status).toBe(502);
  });

  it('redirects legacy /dj-tools/playlist-to-crate page to /dj-tools/find-on-bandcamp preserving url param', async () => {
    await PlaylistToCrateRedirectPage({ searchParams: Promise.resolve({}) });
    expect(redirect).toHaveBeenCalledWith('/dj-tools/find-on-bandcamp');

    await PlaylistToCrateRedirectPage({
      searchParams: Promise.resolve({ url: 'https://open.spotify.com/track/1234567890' }),
    });
    expect(redirect).toHaveBeenCalledWith(
      '/dj-tools/find-on-bandcamp?url=https%3A%2F%2Fopen.spotify.com%2Ftrack%2F1234567890'
    );
  });

  it('validates and executes POST /api/dj-tools/find-on-bandcamp/enrich for progressive batches', async () => {
    const emptyRes = await enrichPost(
      new Request('http://localhost:3000/api/dj-tools/find-on-bandcamp/enrich', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tracks: [] }),
      })
    );
    expect(emptyRes.status).toBe(400);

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

    const okRes = await enrichPost(
      new Request('http://localhost:3000/api/dj-tools/find-on-bandcamp/enrich', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tracks: [
            {
              id: 't13',
              title: 'Glue',
              artist: 'Bicep',
              sourceUrl: 'https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT',
            },
          ],
        }),
      })
    );
    expect(okRes.status).toBe(200);
    const data = await okRes.json();
    expect(data.tracks[0].stores[0].verified).toBe(true);
    expect(data.tracks[0].stores[0].url).toBe('https://bicep.bandcamp.com/track/glue');
  });
});
