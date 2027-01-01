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

    fireEvent.click(screen.getAllByRole('button', { name: 'Enter Songs / Tracklist' })[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Find on Bandcamp' }));

    expect(screen.getByRole('alert')).toHaveTextContent(/Enter at least one/i);
  });
});
