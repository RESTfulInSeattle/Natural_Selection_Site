import { describe, it, expect, vi, beforeEach } from 'vitest';
import { GET } from '@/app/api/dj-tools/dig-this/route';
import * as digThisLib from '@/lib/digThis';
import * as audioStatsStore from '@/lib/audioStatsStore';

describe('/api/dj-tools/dig-this route', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('returns 400 when search query q is missing', async () => {
    const req = new Request('http://localhost:3000/api/dj-tools/dig-this?mode=search');
    const res = await GET(req);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/enter a song title/i);
  });

  it('returns track search results in search mode', async () => {
    vi.spyOn(digThisLib, 'searchTracks').mockResolvedValue({
      query: { title: 'Good Life', artist: 'Inner City', raw: 'Inner City - Good Life' },
      tracks: [{ id: '1', title: 'Good Life', artist: 'Inner City' }],
    });
    const recordSpy = vi.spyOn(audioStatsStore, 'recordDjToolUsage').mockResolvedValue({});

    const req = new Request(
      'http://localhost:3000/api/dj-tools/dig-this?q=Good+Life&artist=Inner+City'
    );
    const res = await GET(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.tracks).toHaveLength(1);
    expect(body.tracks[0].title).toBe('Good Life');
    expect(recordSpy).toHaveBeenCalledWith('dig-this', 'search', 'Inner City – Good Life');
  });

  it('returns 400 in dig mode when both title and artist are empty', async () => {
    const req = new Request('http://localhost:3000/api/dj-tools/dig-this?mode=dig');
    const res = await GET(req);
    expect(res.status).toBe(400);
  });

  it('returns deep dig data in dig mode', async () => {
    vi.spyOn(digThisLib, 'digTrack').mockResolvedValue({
      track: { title: 'Windowlicker', artist: 'Aphex Twin' },
      artist: { name: 'Aphex Twin', topTracks: [], releases: [] },
      labels: [{ id: 'lbl-1', name: 'Warp Records' }],
      similarArtists: [],
      links: { bandcamp: [], tags: [], stores: [] },
    });
    const recordSpy = vi.spyOn(audioStatsStore, 'recordDjToolUsage').mockResolvedValue({});

    const req = new Request(
      'http://localhost:3000/api/dj-tools/dig-this?mode=dig&title=Windowlicker&artist=Aphex+Twin&releaseId=rel-1'
    );
    const res = await GET(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.labels[0].name).toBe('Warp Records');
    expect(recordSpy).toHaveBeenCalledWith('dig-this', 'dig', 'Aphex Twin – Windowlicker');
  });

  it('returns 500 when an unexpected error is thrown', async () => {
    vi.spyOn(digThisLib, 'searchTracks').mockRejectedValue(new Error('network crash'));

    const req = new Request('http://localhost:3000/api/dj-tools/dig-this?q=Good+Life');
    const res = await GET(req);
    expect(res.status).toBe(500);
  });
});
