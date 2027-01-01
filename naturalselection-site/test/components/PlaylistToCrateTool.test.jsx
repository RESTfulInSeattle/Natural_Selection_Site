import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import PlaylistToCrateTool from '@/components/PlaylistToCrateTool';
import PlaylistToCrateQuickLaunch from '@/components/PlaylistToCrateQuickLaunch';
import PlaylistToCratePage from '@/app/dj-tools/playlist-to-crate/page';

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
    render(<PlaylistToCratePage />);
    expect(screen.getByRole('heading', { name: 'Playlist to Crate' })).toBeInTheDocument();
    expect(screen.getByLabelText(/Spotify, Apple Music, or SoundCloud Playlist URL/i)).toBeInTheDocument();

    render(<PlaylistToCrateQuickLaunch />);
    expect(screen.getByPlaceholderText(/Paste a Spotify, Apple Music, or SoundCloud playlist link/i)).toBeInTheDocument();
  });

  it('imports a Spotify playlist, renders store buy options, supports batch tab open and Beatport API batch add', async () => {
    global.fetch = vi.fn().mockImplementation(async (url) => {
      if (String(url).includes('/api/dj-tools/playlist-to-crate/beatport-cart')) {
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
      if (String(url).includes('/api/dj-tools/playlist-to-crate')) {
        return {
          ok: true,
          json: async () => MOCK_CRATE,
        };
      }
      return { ok: true, json: async () => ({ ok: true }) };
    });

    window.open = vi.fn().mockReturnValue({});

    render(<PlaylistToCrateTool />);

    const urlInput = screen.getByLabelText(/Spotify, Apple Music, or SoundCloud Playlist URL/i);
    fireEvent.change(urlInput, {
      target: { value: 'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M' },
    });

    // Platform badge should appear
    expect(screen.getByText('Spotify')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Build Crate' }));

    await waitFor(() => {
      expect(screen.getByText('Seattle House Crate')).toBeInTheDocument();
    });

    expect(screen.getByText('Good Life')).toBeInTheDocument();
    expect(screen.getByText('Glue')).toBeInTheDocument();

    // Verified-only mode is ON by default: unverified search links are hidden until toggled
    expect(screen.queryByRole('link', { name: /Search Bandcamp/i })).not.toBeInTheDocument();

    // Switch store to Bandcamp and trigger batch open tabs (only 1 track is verified on Bandcamp)
    fireEvent.click(screen.getByRole('button', { name: /Bandcamp/i }));
    fireEvent.click(screen.getByRole('button', { name: /Batch Open 2 of 2 in Bandcamp/i }));
    expect(window.open).toHaveBeenCalledTimes(1);

    // Enabling "Show unverified search links" reveals manual search links
    fireEvent.click(screen.getByLabelText(/Show unverified search links/i));
    expect(screen.getByRole('link', { name: /Search Bandcamp/i })).toBeInTheDocument();

    // Switch back to Beatport, test 1-click Fast-Buy Queue, then test Advanced Partner API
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

  it('supports switching to Paste Tracklist mode and shows validation errors', async () => {
    render(<PlaylistToCrateTool />);

    fireEvent.click(screen.getAllByRole('button', { name: 'Paste Tracklist' })[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Find MP3 Buy Links' }));

    expect(screen.getByRole('alert')).toHaveTextContent(/Paste at least one/i);
  });
});
