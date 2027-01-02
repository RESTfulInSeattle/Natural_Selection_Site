import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import PlaylistToCrateTool from '@/components/PlaylistToCrateTool';
import PlaylistToCrateQuickLaunch from '@/components/PlaylistToCrateQuickLaunch';
import FindOnBandcampPage from '@/app/dj-tools/find-on-bandcamp/page';

const MOCK_CRATE = {
  platform: 'spotify',
  platformLabel: 'Spotify',
  title: 'Seattle House Crate',
  creator: 'Dave Clayton',
  artworkUrl: null,
  sourceUrl: 'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M',
  trackCount: 2,
  tracks: [
    {
      index: 1,
      id: 't1',
      title: 'Good Life',
      artist: 'Inner City',
      searchTitle: 'Good Life',
      searchArtist: 'Inner City',
      searchQuery: 'Inner City Good Life',
      album: 'Paradise',
      durationMs: 245000,
      artworkUrl: null,
      previewUrl: 'https://example.com/preview1.mp3',
      bpm: 124,
      musicalKey: 'A Minor',
      label: 'KMS Records',
      beatportTrackId: 999,
      stores: [
        {
          storeId: 'beatport',
          name: 'Beatport',
          formats: 'MP3 / AIFF / WAV',
          url: 'https://www.beatport.com/track/good-life/999',
          verified: true,
          price: 1.49,
          currency: 'USD',
          beatportTrackId: 999,
          supportsApiCart: true,
        },
        {
          storeId: 'bandcamp',
          name: 'Bandcamp',
          formats: 'MP3 / FLAC / WAV',
          url: 'https://bandcamp.com/search?q=Inner%20City%20Good%20Life&item_type=t',
          verified: false,
          price: null,
          currency: null,
          supportsApiCart: false,
        },
        {
          storeId: 'itunes',
          name: 'iTunes / Apple',
          formats: 'AAC 256kbps',
          url: 'https://music.apple.com/us/album/good-life/101',
          verified: true,
          price: 1.29,
          currency: 'USD',
          supportsApiCart: false,
        },
      ],
    },
    {
      index: 2,
      id: 't2',
      title: 'Glue',
      artist: 'Bicep',
      searchTitle: 'Glue',
      searchArtist: 'Bicep',
      searchQuery: 'Bicep Glue',
      album: 'Bicep',
      durationMs: 269000,
      artworkUrl: null,
      previewUrl: null,
      beatportTrackId: null,
      stores: [
        {
          storeId: 'beatport',
          name: 'Beatport',
          formats: 'MP3 / AIFF / WAV',
          url: 'https://www.beatport.com/search?q=Bicep%20Glue',
          verified: false,
          price: null,
          currency: null,
          supportsApiCart: true,
        },
        {
          storeId: 'bandcamp',
          name: 'Bandcamp',
          formats: 'MP3 / FLAC / WAV',
          url: 'https://bicep.bandcamp.com/track/glue',
          verified: true,
          price: null,
          currency: null,
          supportsApiCart: false,
        },
      ],
    },
  ],
};

describe('PlaylistToCrateTool & Page', () => {
  const originalFetch = global.fetch;
  const originalOpen = window.open;

  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    window.open = originalOpen;
    vi.restoreAllMocks();
  });

  it('renders the full page and quick launch component', () => {
    render(<FindOnBandcampPage />);
    expect(screen.getByRole('heading', { name: 'Find on Bandcamp' })).toBeInTheDocument();
    expect(
      screen.getByLabelText(/Spotify, Apple Music, or SoundCloud Playlist, Album, or Song URL/i)
    ).toBeInTheDocument();

    render(<PlaylistToCrateQuickLaunch />);
    expect(
      screen.getByPlaceholderText(/Paste a Spotify, Apple Music, or SoundCloud playlist, album, or song link/i)
    ).toBeInTheDocument();
  });

  it('imports a Spotify playlist, highlights Bandcamp matches & fallback stores, supports batch tab open and Beatport API batch add', async () => {
    global.fetch = vi.fn().mockImplementation(async (url) => {
      if (String(url).includes('/api/dj-tools/find-on-bandcamp/beatport-cart')) {
        return {
          ok: true,
          json: async () => ({
            cartId: 'default',
            summary: { total: 2, added: 1, notFound: 1, errors: 0 },
            results: [
              { trackId: 't1', status: 'added', message: 'Added to Beatport cart' },
              { trackId: 't2', status: 'not_found', message: 'No exact match found' },
            ],
          }),
        };
      }
      if (String(url).includes('/api/dj-tools/find-on-bandcamp')) {
        return {
          ok: true,
          json: async () => MOCK_CRATE,
        };
      }
      return { ok: true, json: async () => ({ ok: true }) };
    });

    window.open = vi.fn().mockReturnValue({});

    render(<PlaylistToCrateTool />);

    const urlInput = screen.getByLabelText(
      /Spotify, Apple Music, or SoundCloud Playlist, Album, or Song URL/i
    );
    fireEvent.change(urlInput, {
      target: { value: 'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M' },
    });

    // Platform badge should appear
    expect(screen.getByText('Spotify')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Find on Bandcamp' }));

    await waitFor(() => {
      expect(screen.getByText('Seattle House Crate')).toBeInTheDocument();
    });

    expect(screen.getByText('Good Life')).toBeInTheDocument();
    expect(screen.getByText('Glue')).toBeInTheDocument();
    expect(screen.getByText('1/2 on Bandcamp')).toBeInTheDocument();
    expect(screen.getByText('1 on other stores')).toBeInTheDocument();
    expect(screen.getByText(/Not on Bandcamp · Found on Beatport/i)).toBeInTheDocument();

    // Bandcamp is selected by default: batch open opens only the 1 verified Bandcamp track
    fireEvent.click(screen.getByRole('button', { name: /Batch Open 2 of 2 in Bandcamp/i }));
    expect(window.open).toHaveBeenCalledTimes(1);

    // Filter to Bandcamp-only tracks hides Good Life (only on Beatport/iTunes)
    fireEvent.click(screen.getByRole('button', { name: /On Bandcamp \(1\)/i }));
    expect(screen.queryByText('Good Life')).not.toBeInTheDocument();
    expect(screen.getByText('Glue')).toBeInTheDocument();

    // Switch back to All tracks
    fireEvent.click(screen.getByRole('button', { name: /All \(2\)/i }));
    expect(screen.getByText('Good Life')).toBeInTheDocument();

    // Enabling "Show unverified search links" reveals manual search links
    fireEvent.click(screen.getByLabelText(/Show unverified search links/i));
    expect(screen.getByRole('link', { name: /Search Beatport/i })).toBeInTheDocument();

    // Switch to Beatport, test 1-click Fast-Buy Queue, then test Advanced Partner API
    fireEvent.click(screen.getByRole('button', { name: /Beatport/i }));
    fireEvent.click(screen.getByRole('button', { name: /Start Fast-Buy Queue/i }));
    expect(screen.getByText(/Fast-Buy Queue · Track 1 of 2 on Beatport/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Open on Beatport & Next/i }));
    expect(screen.getByText('1/2 bought')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));

    fireEvent.click(screen.getByRole('button', { name: /Advanced: Partner API/i }));
    expect(screen.getByRole('link', { name: /API v4 Docs/i })).toHaveAttribute(
      'href',
      'https://api.beatport.com/v4/docs/'
    );
    const tokenInput = screen.getByLabelText(/Beatport API v4 Bearer Token/i);
    fireEvent.change(tokenInput, { target: { value: 'my-bp-bearer-token' } });

    fireEvent.click(screen.getByRole('button', { name: /API Batch Add/i }));

    await waitFor(() => {
      expect(screen.getByText(/Beatport Cart Sync complete: 1 added/i)).toBeInTheDocument();
    });
    expect(screen.getByText('In Beatport Cart ✓')).toBeInTheDocument();
    expect(screen.getByText('Not on Beatport')).toBeInTheDocument();

    // Mark second track as bought too
    const boughtButtons = screen.getAllByRole('button', { name: 'Mark Bought' });
    fireEvent.click(boughtButtons[0]);
    expect(screen.getByText('2/2 bought')).toBeInTheDocument();
  });

  it('supports switching to Enter Songs / Tracklist mode and shows validation errors', async () => {
    render(<PlaylistToCrateTool />);

    // Empty URL validation
    fireEvent.click(screen.getByRole('button', { name: 'Find on Bandcamp' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/Paste a Spotify/i);

    // Apple Music & SoundCloud badge detection
    const urlInput = screen.getByLabelText(/Spotify, Apple Music, or SoundCloud Playlist, Album, or Song URL/i);
    fireEvent.change(urlInput, { target: { value: 'https://music.apple.com/us/album/test/123' } });
    expect(screen.getByText('Apple Music')).toBeInTheDocument();
    fireEvent.change(urlInput, { target: { value: 'https://soundcloud.com/artist/track' } });
    expect(screen.getByText('SoundCloud')).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: 'Enter Songs / Tracklist' })[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Find on Bandcamp' }));

    expect(screen.getByRole('alert')).toHaveTextContent(/Enter at least one/i);
  });

  it('exercises QuickLaunch, filters, previews, exports, Beatport cart list, and Bandcamp release/restricted states', async () => {
    const richCrate = {
      ...MOCK_CRATE,
      bandcampSearchRestricted: true,
      bandcampRelease: {
        url: 'https://bicep.bandcamp.com/album/bicep',
        title: 'Bicep',
        artist: 'Bicep',
      },
      tracks: [
        ...MOCK_CRATE.tracks,
        {
          index: 3,
          id: 't3',
          title: 'Unknown Cut',
          artist: 'Mystery Artist',
          searchTitle: 'Unknown Cut',
          searchArtist: 'Mystery Artist',
          searchQuery: 'Mystery Artist Unknown Cut',
          album: null,
          durationMs: null,
          artworkUrl: null,
          previewUrl: null,
          stores: [
            {
              storeId: 'bandcamp',
              name: 'Bandcamp',
              formats: 'MP3 / FLAC / WAV',
              url: 'https://bandcamp.com/search?q=Mystery%20Artist%20Unknown%20Cut',
              verified: false,
            },
            {
              storeId: 'beatport',
              name: 'Beatport',
              formats: 'MP3 / AIFF / WAV',
              url: 'https://www.beatport.com/search?q=Mystery%20Artist%20Unknown%20Cut',
              verified: false,
            },
          ],
        },
      ],
      trackCount: 3,
    };

    global.fetch = vi.fn().mockImplementation(async (url, opts) => {
      if (String(url).includes('/beatport-cart')) {
        const body = JSON.parse(opts.body);
        if (body.action === 'list-carts') {
          return {
            ok: true,
            json: async () => ({
              carts: [{ id: 'c1', name: 'Friday Gig', isDefault: true, itemCount: 4 }],
            }),
          };
        }
        return { ok: false, json: async () => ({ error: 'Token rejected' }) };
      }
      return { ok: true, json: async () => richCrate };
    });

    const playMock = vi.fn().mockResolvedValue(undefined);
    const pauseMock = vi.fn();
    global.Audio = vi.fn().mockImplementation(function MockAudio() {
      this.play = playMock;
      this.pause = pauseMock;
    });
    URL.createObjectURL = vi.fn().mockReturnValue('blob:test');
    URL.revokeObjectURL = vi.fn();
    Object.assign(navigator, {
      clipboard: { writeText: vi.fn().mockResolvedValue(undefined) },
    });

    // Test QuickLaunch form submission (empty and populated)
    const { unmount } = render(<PlaylistToCrateQuickLaunch />);
    const qlInput = screen.getByLabelText(/Spotify, Apple Music, or SoundCloud playlist, album, or song URL/i);
    fireEvent.submit(qlInput.closest('form'));
    fireEvent.change(qlInput, { target: { value: 'https://open.spotify.com/track/abc1234567' } });
    fireEvent.submit(qlInput.closest('form'));
    unmount();

    render(<PlaylistToCrateTool />);

    // Load sample list
    fireEvent.click(screen.getByRole('button', { name: /Try Sample 6-Track List/i }));
    await waitFor(() => {
      expect(screen.getByText('Full Release Found on Bandcamp')).toBeInTheDocument();
    });
    expect(screen.getByText(/Bandcamp restricts automated server-side search/i)).toBeInTheDocument();
    expect(screen.getByText(/Check Bandcamp · Found on Beatport/i)).toBeInTheDocument();

    // Audio preview play & stop
    const playBtn = screen.getByRole('button', { name: /Play 30-second preview for Good Life/i });
    fireEvent.click(playBtn);
    expect(playMock).toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Stop preview for Good Life/i }));
    expect(pauseMock).toHaveBeenCalled();

    // Exports & clipboard
    fireEvent.click(screen.getByRole('button', { name: 'Export CSV' }));
    fireEvent.click(screen.getByRole('button', { name: 'Export M3U' }));
    fireEvent.click(screen.getByRole('button', { name: 'Copy Buy List' }));
    await waitFor(() => {
      expect(screen.getByText('Copied!')).toBeInTheDocument();
    });

    // Availability filters & text filter
    fireEvent.click(screen.getByRole('button', { name: /Other Stores Only/i }));
    expect(screen.getByText('Good Life')).toBeInTheDocument();
    expect(screen.queryByText('Glue')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Not Found/i }));
    expect(screen.getByText('Unknown Cut')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /All \(3\)/i }));
    const filterInput = screen.getByLabelText(/Filter tracks in crate/i);
    fireEvent.change(filterInput, { target: { value: 'nomatchxyz' } });
    expect(screen.getByText(/No tracks match your current filter/i)).toBeInTheDocument();
    fireEvent.change(filterInput, { target: { value: '' } });

    // Selection buttons & hide bought
    fireEvent.click(screen.getByRole('button', { name: 'Clear Selection' }));
    fireEvent.click(screen.getByRole('button', { name: 'Select All' }));
    fireEvent.click(screen.getByRole('button', { name: 'Unpurchased Only' }));
    fireEvent.click(screen.getByLabelText(/Hide bought/i));

    // Per-track manual search toggle
    const manualButtons = screen.getAllByRole('button', { name: /Search \d+ other store/i });
    fireEvent.click(manualButtons[0]);
    fireEvent.click(screen.getByRole('button', { name: /Hide manual search links/i }));

    // Fast-Buy Queue skip
    fireEvent.click(screen.getByRole('button', { name: /Start Fast-Buy Queue/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Skip' }));
    expect(screen.getByText(/Reached the end of the Bandcamp queue/i)).toBeInTheDocument();

    // Beatport Load My Carts & error path
    fireEvent.click(screen.getByRole('button', { name: /Beatport/i }));
    fireEvent.click(screen.getByRole('button', { name: /Advanced: Partner API/i }));
    fireEvent.change(screen.getByLabelText(/Beatport API v4 Bearer Token/i), {
      target: { value: 'tok-123' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Load My Carts' }));
    await waitFor(() => {
      expect(screen.getByText(/Loaded 1 Beatport cart/i)).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /API Batch Add/i }));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Token rejected');
    });
  });

  it('handles popup-blocked batch open, multi-batch pagination, Artist/Release Bandcamp labels, EUR/GBP prices, and API/network errors', async () => {
    window.localStorage.setItem(
      'ns_playlist_to_crate_purchased_v1',
      JSON.stringify(['artist 1::track 1'])
    );

    const sixTracks = Array.from({ length: 6 }, (_, i) => ({
      index: i + 1,
      id: `tr-${i + 1}`,
      title: `Track ${i + 1}`,
      artist: `Artist ${i + 1}`,
      searchTitle: `Track ${i + 1}`,
      searchArtist: `Artist ${i + 1}`,
      searchQuery: `Artist ${i + 1} Track ${i + 1}`,
      album: null,
      durationMs: 200000,
      artworkUrl: i === 0 ? 'https://img/t1.jpg' : null,
      previewUrl: null,
      stores: [
        {
          storeId: 'bandcamp',
          name: 'Bandcamp',
          formats: 'MP3 / FLAC',
          url: `https://a${i}.bandcamp.com/track/t${i}`,
          verified: true,
          matchType: i === 0 ? 'album' : i === 1 ? 'artist' : 'track',
          releaseTitle: i === 0 ? 'Debut EP' : null,
          price: i === 0 ? 2 : i === 1 ? 1.5 : null,
          currency: i === 0 ? 'EUR' : i === 1 ? 'GBP' : 'USD',
        },
        {
          storeId: 'beatport',
          name: 'Beatport',
          formats: 'MP3',
          url: `https://www.beatport.com/search?q=t${i}`,
          verified: false,
        },
      ],
    }));

    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        platform: 'manual',
        platformLabel: 'Entered Tracklist',
        title: '6 Track List',
        artworkUrl: 'https://img/cover.jpg',
        trackCount: 6,
        tracks: sixTracks,
      }),
    });

    // Simulate popup blocker returning null
    window.open = vi.fn().mockReturnValue(null);

    render(<PlaylistToCrateTool />);
    fireEvent.click(screen.getByRole('button', { name: /Try Sample 6-Track List/i }));

    await waitFor(() => {
      expect(screen.getByText('6 Track List')).toBeInTheDocument();
    });

    expect(screen.getByText(/Release on Bandcamp \(€2\.00\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Artist on Bandcamp \(£1\.50\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Bandcamp release: Debut EP/i)).toBeInTheDocument();

    // Batch open 5 of 6 with popup blocked
    fireEvent.click(screen.getByRole('button', { name: /Batch Open 5 of 6 in Bandcamp/i }));
    expect(screen.getByText(/popup/i)).toBeInTheDocument();

    // Second batch opens remaining 1 of 6 cleanly
    window.open = vi.fn().mockReturnValue({});
    fireEvent.click(screen.getByRole('button', { name: /Open Next 1 in Bandcamp/i }));
    expect(screen.getByText(/Opened the final 1 Bandcamp tabs/i)).toBeInTheDocument();

    // Switch to Beatport (0 verified) and verify empty queue notices
    fireEvent.click(screen.getByRole('button', { name: /Beatport/i }));
    fireEvent.click(screen.getByRole('button', { name: /Start Fast-Buy Queue \(0\)/i }));
    expect(screen.getByText(/No verified direct listings found on Beatport/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Batch Open 5 of 6 in Beatport/i }));
    expect(screen.getByText(/None of the selected tracks have a verified direct listing/i)).toBeInTheDocument();

    // Network failure on import
    global.fetch = vi.fn().mockRejectedValueOnce(new Error('offline'));
    fireEvent.click(screen.getByRole('button', { name: /Try Sample 6-Track List/i }));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Network error/i);
    });

    // API error response on import
    global.fetch = vi.fn().mockResolvedValueOnce({
      ok: false,
      json: async () => ({ error: 'Playlist is private' }),
    });
    fireEvent.click(screen.getByRole('button', { name: /Try Sample 6-Track List/i }));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Playlist is private');
    });
  });

  it('covers track checkbox toggling, Fast-Buy completion, clipboard failure, and Beatport token validation', async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        ...MOCK_CRATE,
        tracks: [MOCK_CRATE.tracks[1]],
        trackCount: 1,
      }),
    });
    window.open = vi.fn().mockReturnValue({});
    Object.assign(navigator, {
      clipboard: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
    });

    render(<PlaylistToCrateTool />);
    fireEvent.click(screen.getByRole('button', { name: /Try Sample 6-Track List/i }));
    await waitFor(() => {
      expect(screen.getByText('Glue')).toBeInTheDocument();
    });

    // Toggle track selection checkbox off and back on
    const checkbox = screen.getByLabelText(/Select Bicep - Glue/i);
    fireEvent.click(checkbox);
    expect(screen.getByText(/0 of 1 tracks selected/i)).toBeInTheDocument();
    fireEvent.click(checkbox);
    expect(screen.getByText(/1 of 1 tracks selected/i)).toBeInTheDocument();

    // Fast-Buy Queue completes cleanly on the last track
    fireEvent.click(screen.getByRole('button', { name: /Start Fast-Buy Queue \(1\)/i }));
    fireEvent.click(screen.getByRole('button', { name: /Open on Bandcamp & Next/i }));
    expect(screen.getByText(/Finished stepping through all 1 track/i)).toBeInTheDocument();

    // Clipboard failure feedback
    fireEvent.click(screen.getByRole('button', { name: 'Copy Buy List' }));
    await waitFor(() => {
      expect(screen.getByText('Copy failed')).toBeInTheDocument();
    });

    // Beatport Load My Carts empty carts & network error + cart select change
    fireEvent.click(screen.getByRole('button', { name: /Beatport/i }));
    fireEvent.click(screen.getByRole('button', { name: /Advanced: Partner API/i }));
    fireEvent.change(screen.getByLabelText(/Beatport API v4 Bearer Token/i), {
      target: { value: 'tok-empty' },
    });
    global.fetch = vi.fn().mockResolvedValueOnce({ ok: true, json: async () => ({ carts: [] }) });
    fireEvent.click(screen.getByRole('button', { name: 'Load My Carts' }));
    await waitFor(() => {
      expect(screen.getByText(/Using default cart/i)).toBeInTheDocument();
    });
    global.fetch = vi.fn().mockRejectedValueOnce(new Error('net'));
    fireEvent.click(screen.getByRole('button', { name: 'Load My Carts' }));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Network error contacting Beatport/i);
    });
    global.fetch = vi.fn().mockRejectedValueOnce(new Error('net'));
    fireEvent.click(screen.getByRole('button', { name: /API Batch Add/i }));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Network error during Beatport/i);
    });
  });

  it('renders Phase 1 Direct Artist Support impact, Multi-Track Releases, Share Buy List, By Artist & Label view, and MusicBrainz links', async () => {
    const phase1Crate = {
      ...MOCK_CRATE,
      trackCount: 3,
      tracks: [
        {
          ...MOCK_CRATE.tracks[0],
          bandcampLabelUrl: 'https://kmsrecords.bandcamp.com',
        },
        {
          ...MOCK_CRATE.tracks[1],
          label: 'Ninja Tune',
          bandcampArtistUrl: 'https://bicep.bandcamp.com',
          bandcampLabelUrl: 'https://ninjatune.bandcamp.com',
        },
        {
          index: 3,
          id: 't3',
          title: 'Aura',
          artist: 'Bicep',
          searchTitle: 'Aura',
          searchArtist: 'Bicep',
          searchQuery: 'Bicep Aura',
          album: 'Bicep',
          label: 'Ninja Tune',
          durationMs: 316000,
          artworkUrl: null,
          previewUrl: null,
          bandcampArtistUrl: 'https://bicep.bandcamp.com',
          bandcampLabelUrl: 'https://ninjatune.bandcamp.com',
          stores: [
            {
              storeId: 'bandcamp',
              name: 'Bandcamp',
              formats: 'MP3 / FLAC / WAV',
              url: 'https://bicep.bandcamp.com/album/bicep',
              verified: true,
              matchType: 'album',
              releaseTitle: 'Bicep',
              releaseUrl: 'https://bicep.bandcamp.com/album/bicep',
              price: null,
              currency: null,
              supportsApiCart: false,
            },
          ],
        },
      ],
    };

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => phase1Crate,
    });
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });

    render(<PlaylistToCrateTool />);
    fireEvent.click(screen.getByRole('button', { name: /Try Sample 6-Track List/i }));

    await waitFor(() => {
      expect(screen.getByText(/directly to artists & labels/i)).toBeInTheDocument();
    });

    // Multi-track release callout detected for the 2 tracks from "Bicep"
    expect(screen.getByText(/Buy Full Releases & Save/i)).toBeInTheDocument();
    expect(screen.getByText(/2 tracks/i)).toBeInTheDocument();

    // Share Buy List button copies direct Find on Bandcamp URL
    fireEvent.click(screen.getByRole('button', { name: 'Share Buy List' }));
    await waitFor(() => {
      expect(screen.getByText('Link Copied!')).toBeInTheDocument();
    });
    expect(writeText).toHaveBeenCalledWith(
      expect.stringContaining('/dj-tools/find-on-bandcamp?url=')
    );

    // Fallback track has Support Label on Bandcamp pill & Add link on MusicBrainz
    expect(screen.getByRole('link', { name: /Support Label on Bandcamp/i })).toHaveAttribute(
      'href',
      'https://kmsrecords.bandcamp.com'
    );
    expect(screen.getByRole('link', { name: /Add link on MusicBrainz/i })).toBeInTheDocument();

    // Switch to By Artist & Label view
    fireEvent.click(screen.getByRole('button', { name: /By Artist & Label/i }));
    expect(screen.getByText(/Record Labels \(2\)/i)).toBeInTheDocument();
    expect(screen.getByText('Ninja Tune')).toBeInTheDocument();
    expect(screen.getByText('KMS Records')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Artist Bandcamp ✓/i })).toHaveAttribute(
      'href',
      'https://bicep.bandcamp.com'
    );

    // Switch back to Tracklist view
    fireEvent.click(screen.getByRole('button', { name: 'Tracklist' }));
    expect(screen.getByText('Good Life')).toBeInTheDocument();
  });

  it('supports Phase 2 YouTube/Discogs badges, M3U file import, Saved Crates, Match/Lossless badges, and progressive deep enrichment', async () => {
    const thirteenTracks = Array.from({ length: 13 }, (_, i) => ({
      index: i + 1,
      id: `t-${i + 1}`,
      title: `Track ${i + 1}`,
      artist: `Artist ${i + 1}`,
      searchTitle: `Track ${i + 1}`,
      searchArtist: `Artist ${i + 1}`,
      searchQuery: `Artist ${i + 1} Track ${i + 1}`,
      album: null,
      durationMs: 240000,
      artworkUrl: null,
      previewUrl: null,
      stores: [
        {
          storeId: 'bandcamp',
          name: 'Bandcamp',
          formats: 'MP3 / FLAC / WAV',
          url: i === 0 ? 'https://artist1.bandcamp.com/track/track-1' : `https://bandcamp.com/search?q=Track%20${i + 1}`,
          verified: i === 0,
          matchType: i === 0 ? 'track' : null,
          supportsApiCart: false,
        },
      ],
    }));

    global.fetch = vi.fn().mockImplementation(async (url) => {
      if (String(url).includes('/api/dj-tools/find-on-bandcamp/enrich')) {
        return {
          ok: true,
          json: async () => ({
            tracks: [
              {
                ...thirteenTracks[12],
                stores: [
                  {
                    storeId: 'bandcamp',
                    name: 'Bandcamp',
                    formats: 'MP3 / FLAC / WAV',
                    url: 'https://artist13.bandcamp.com/track/track-13',
                    verified: true,
                    matchType: 'track',
                    supportsApiCart: false,
                  },
                ],
              },
            ],
          }),
        };
      }
      return {
        ok: true,
        json: async () => ({
          platform: 'youtube',
          platformLabel: 'YouTube',
          title: 'Long Dig Playlist',
          creator: 'Crate Digger',
          artworkUrl: null,
          sourceUrl: 'https://www.youtube.com/playlist?list=PL1234567890',
          deepEnrichedCount: 12,
          trackCount: 13,
          tracks: thirteenTracks,
        }),
      };
    });

    render(<PlaylistToCrateTool />);

    // YouTube & Discogs platform badge detection
    const urlInput = screen.getByLabelText(/Spotify, Apple Music, or SoundCloud/i);
    fireEvent.change(urlInput, { target: { value: 'https://www.discogs.com/release/10801234' } });
    expect(screen.getByText('Discogs')).toBeInTheDocument();
    fireEvent.change(urlInput, { target: { value: 'https://www.youtube.com/playlist?list=PL1234567890' } });
    expect(screen.getByText('YouTube')).toBeInTheDocument();

    // Submit playlist -> triggers progressive enrichment for track 13
    fireEvent.click(screen.getByRole('button', { name: 'Find on Bandcamp' }));

    await waitFor(() => {
      expect(screen.getByText('2/13 on Bandcamp')).toBeInTheDocument();
    });

    // Match Precision & Lossless format badges visible on Bandcamp-verified tracks
    expect(screen.getAllByText('Exact Track').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('FLAC / WAV / AIFF included').length).toBeGreaterThanOrEqual(2);

    // Save Crate & verify Saved Crates drawer load + delete
    const saveBtn = screen.getByRole('button', { name: /Save/i });
    fireEvent.click(saveBtn);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Saved Crates \(1\)/i })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /Saved Crates \(1\)/i }));
    expect(screen.getByText(/Saved Crates & Wishlists/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Load' }));
    expect(screen.getByText('Long Dig Playlist')).toBeInTheDocument();

    // Delete saved crate
    fireEvent.click(screen.getByRole('button', { name: /Saved Crates \(1\)/i }));
    fireEvent.click(screen.getByRole('button', { name: /Delete saved crate/i }));
    expect(screen.queryByRole('button', { name: /Saved Crates/i })).not.toBeInTheDocument();

    // File import (.m3u)
    fireEvent.click(screen.getAllByRole('button', { name: 'Enter Songs / Tracklist' })[0]);
    const fileInput = screen.getByLabelText('Import tracklist file');
    const mockFile = new File(
      ['#EXTM3U\n#EXTINF:245,Inner City - Good Life\n/good-life.mp3'],
      'friday.m3u',
      { type: 'audio/x-mpegurl' }
    );
    mockFile.text = async () => '#EXTM3U\n#EXTINF:245,Inner City - Good Life\n/good-life.mp3';
    fireEvent.change(fileInput, { target: { files: [mockFile] } });
    await waitFor(() => {
      expect(screen.getByText(/Imported 1 track from friday\.m3u/i)).toBeInTheDocument();
    });
  });

  it('supports Phase 3 Embed Badge generator, Bandcamp Directory submission, and MCP/Skill drawer', async () => {
    global.fetch = vi.fn().mockImplementation(async (url) => {
      if (String(url).includes('/api/dj-tools/find-on-bandcamp/directory')) {
        return {
          ok: true,
          status: 201,
          json: async () => ({
            ok: true,
            entry: {
              kind: 'artist',
              name: 'Inner City',
              bandcampUrl: 'https://innercity.bandcamp.com',
            },
            message: 'Added Inner City (https://innercity.bandcamp.com) to the Find on Bandcamp directory.',
          }),
        };
      }
      return {
        ok: true,
        json: async () => MOCK_CRATE,
      };
    });

    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });

    render(<PlaylistToCrateTool />);

    // Load crate first
    fireEvent.click(screen.getByRole('button', { name: /Try Sample 6-Track List/i }));
    await waitFor(() => {
      expect(screen.getByText('Seattle House Crate')).toBeInTheDocument();
    });

    // Open Embed Badge panel and copy HTML + Markdown snippets
    fireEvent.click(screen.getByRole('button', { name: 'Embed Badge' }));
    expect(screen.getByText(/Embeddable Bandcamp Buy-List Badge/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Copy HTML Badge' }));
    await waitFor(() => {
      expect(screen.getByText('Copied HTML!')).toBeInTheDocument();
    });
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('Find on Bandcamp: Seattle House Crate'));

    // Open Submit Artist / Label Bandcamp form and submit Inner City -> updates crate to 2/2 on Bandcamp
    fireEvent.click(screen.getByRole('button', { name: /Submit Artist \/ Label Bandcamp/i }));
    fireEvent.change(screen.getByLabelText(/Artist Name/i), { target: { value: 'Inner City' } });
    fireEvent.change(screen.getByLabelText(/Bandcamp URL/i), {
      target: { value: 'https://innercity.bandcamp.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add Bandcamp Link' }));

    await waitFor(() => {
      expect(screen.getByText(/Added Inner City/i)).toBeInTheDocument();
    });
    expect(screen.getByText('2/2 on Bandcamp')).toBeInTheDocument();

    // Open MCP API & Agent Skill drawer
    fireEvent.click(screen.getByRole('button', { name: /MCP API & Agent Skill/i }));
    expect(screen.getByRole('link', { name: /Download SKILL\.md/i })).toHaveAttribute(
      'href',
      '/dj-tools/find-on-bandcamp/skill.md?download=1'
    );
    fireEvent.click(screen.getByRole('button', { name: 'Copy MCP Endpoint' }));
    await waitFor(() => {
      expect(screen.getByText('Copied MCP URL!')).toBeInTheDocument();
    });
  });
});
