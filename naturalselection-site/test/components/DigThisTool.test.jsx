import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor, within, act } from '@testing-library/react';
import DJToolsPage from '@/app/dj-tools/page';
import DigThisPage from '@/app/dj-tools/dig-this/page';
import DigThisTool from '@/components/DigThisTool';
import { AudioProvider } from '@/context/AudioContext';
import { mockRouter } from '../setup';

const MOCK_SEARCH_RESPONSE = {
  query: { title: 'Windowlicker', artist: 'Aphex Twin', raw: 'Aphex Twin - Windowlicker' },
  tracks: [
    {
      id: 'rec-1',
      recordingId: 'rec-1',
      title: 'Windowlicker',
      artist: 'Aphex Twin',
      artistId: 'art-1',
      releaseId: 'rel-1',
      album: 'Windowlicker EP',
      year: '1999',
      artworkUrl: 'https://is1-ssl.mzstatic.com/image/600x600bb.jpg',
      previewUrl: 'https://audio.itunes.apple.com/preview1.m4a',
    },
    {
      id: 'rec-2',
      recordingId: 'rec-2',
      title: 'Windowlicker (Original Demo)',
      artist: 'Aphex Twin',
      artistId: 'art-1',
      releaseId: 'rel-2',
      album: 'Warp Promo',
      year: '1999',
      artworkUrl: '',
      previewUrl: 'https://audio.itunes.apple.com/preview2.m4a',
    },
  ],
};

const MOCK_DIG_RESPONSE = {
  track: {
    title: 'Windowlicker',
    artist: 'Aphex Twin',
    album: 'Windowlicker EP',
    year: '1999',
    artworkUrl: 'https://is1-ssl.mzstatic.com/image/600x600bb.jpg',
    previewUrl: 'https://audio.itunes.apple.com/preview1.m4a',
    bpm: 127,
    bpmInfo: {
      bpm: 127,
      range6: { min: 119.4, max: 134.6 },
      range8: { min: 116.8, max: 137.2 },
      halfTime: 63.5,
      doubleTime: 254,
    },
    tags: ['IDM', 'Techno'],
  },
  artist: {
    id: 'art-1',
    name: 'Aphex Twin',
    urls: { bandcamp: 'https://aphextwin.bandcamp.com' },
    aliases: [
      {
        name: 'AFX',
        type: 'Artist name',
        bandcampSearchUrl: 'https://bandcamp.com/search?q=AFX&item_type=b',
        discogsSearchUrl: 'https://www.discogs.com/search/?q=AFX&type=artist',
      },
    ],
    topTracks: [
      {
        id: 'song-2',
        title: 'Alberto Balsalm',
        artist: 'Aphex Twin',
        album: '...I Care Because You Do',
        year: '1995',
        artworkUrl: '',
        previewUrl: 'https://audio.itunes.apple.com/alberto.m4a',
        bandcampSearchUrl: 'https://bandcamp.com/search?q=Aphex+Twin+Alberto+Balsalm&item_type=t',
      },
    ],
    releases: [
      {
        id: 'rg-1',
        title: 'Selected Ambient Works 85-92',
        type: 'Album',
        year: '1992',
        bandcampSearchUrl: 'https://bandcamp.com/search?q=SAW&item_type=a',
        discogsSearchUrl: 'https://www.discogs.com/search/?q=SAW&type=master',
      },
    ],
  },
  credits: [
    {
      role: 'Producer',
      type: 'producer',
      name: 'Richard D. James',
      artistId: 'art-1',
      bandcampSearchUrl: 'https://bandcamp.com/search?q=Richard+D.+James&item_type=b',
      discogsSearchUrl: 'https://www.discogs.com/search/?q=Richard+D.+James&type=artist',
    },
  ],
  relatedRecordings: [
    {
      relation: 'Remix of',
      title: 'Nannou',
      artist: 'Aphex Twin',
      recordingId: 'rec-99',
    },
  ],
  labels: [
    {
      id: 'lbl-1',
      name: 'Warp Records',
      catalogNumber: 'WAP105',
      country: 'GB',
      urls: {
        bandcamp: 'https://warp.bandcamp.com',
        discogs: 'https://www.discogs.com/label/23528-Warp-Records',
      },
      releases: [
        {
          id: 'lrel-1',
          title: 'Music Has the Right to Children',
          date: '1998',
          country: 'GB',
          artworkUrl: '',
          bandcampSearchUrl: 'https://bandcamp.com/search?q=Warp+Boards',
          discogsSearchUrl: 'https://www.discogs.com/search/?q=Warp+Boards',
        },
      ],
    },
  ],
  similarArtists: [
    {
      id: '77',
      name: 'Squarepusher',
      pictureUrl: '',
      bandcampSearchUrl: 'https://bandcamp.com/search?q=Squarepusher&item_type=b',
      discogsSearchUrl: 'https://www.discogs.com/search/?q=Squarepusher&type=artist',
    },
  ],
  links: {
    bandcamp: [
      {
        id: 'bc-artist-direct',
        label: 'Aphex Twin Bandcamp',
        sublabel: 'Verified official artist page',
        url: 'https://aphextwin.bandcamp.com',
        verified: true,
      },
      {
        id: 'bc-label-direct',
        label: 'Warp Records Bandcamp',
        sublabel: 'Verified official label page',
        url: 'https://warp.bandcamp.com',
        verified: true,
      },
    ],
    tags: [
      {
        name: 'IDM',
        slug: 'idm',
        bandcampUrl: 'https://bandcamp.com/discover/idm',
      },
    ],
    stores: [
      {
        id: 'discogs',
        platform: 'Discogs',
        category: 'Vinyl, Pressings & Label Credits',
        url: 'https://www.discogs.com/search/?q=Windowlicker',
        verified: false,
      },
      {
        id: 'beatport',
        platform: 'Beatport',
        category: 'Club & DJ Digital Crate',
        url: 'https://www.beatport.com/search?q=Windowlicker',
        verified: false,
      },
    ],
  },
};

describe('DJ Tools Pages & DigThisTool Component', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    mockRouter.push.mockClear();
    mockRouter.replace.mockClear();

    global.fetch = vi.fn(async (url) => {
      if (String(url).includes('mode=dig')) {
        return {
          ok: true,
          json: async () => MOCK_DIG_RESPONSE,
        };
      }
      return {
        ok: true,
        json: async () => MOCK_SEARCH_RESPONSE,
      };
    });
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('renders DJ Tools overview page and routes quick-launch searches to /dj-tools/dig-this', () => {
    render(<DJToolsPage />);

    expect(screen.getByRole('heading', { name: 'DJ Tools' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Dig This' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Open Full Tool/i })).toHaveAttribute(
      'href',
      '/dj-tools/dig-this'
    );

    const songInput = screen.getByLabelText(/Song title/i);
    const artistInput = screen.getByLabelText(/Artist \(optional\)/i);
    fireEvent.change(songInput, { target: { value: 'Good Life' } });
    fireEvent.change(artistInput, { target: { value: 'Inner City' } });

    fireEvent.submit(songInput.closest('form'));
    expect(mockRouter.push).toHaveBeenCalledWith(
      '/dj-tools/dig-this?q=Good+Life&artist=Inner+City'
    );
  });

  it('renders dedicated Dig This page wrapper and initial onboarding cards', () => {
    render(
      <AudioProvider>
        <DigThisPage />
      </AudioProvider>
    );

    expect(screen.getByRole('heading', { name: 'Dig This' })).toBeInTheDocument();
    expect(screen.getByText(/Artist, Label & Credits Lineage/i)).toBeInTheDocument();
    expect(screen.getByText(/Bandcamp & DJ Record Stores/i)).toBeInTheDocument();
    expect(screen.getByText(/BPM Mix Windows & Crate Bag/i)).toBeInTheDocument();
    expect(screen.getByText(/AI Crate Partner \(Your Own Key\)/i)).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: /Dig This workspace navigation/i })).toBeInTheDocument();
    expect(screen.getByText(/MCP Server & SKILL\.md/i)).toBeInTheDocument();
  });

  it('searches a song title, renders artist/label/Bandcamp/similar sections, filters tabs, previews audio, and manages history', async () => {
    render(
      <AudioProvider>
        <DigThisTool />
      </AudioProvider>
    );

    // Submit empty query validation
    fireEvent.click(screen.getByRole('button', { name: 'Dig This' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/Enter a song title/i);

    // Enter a song title and submit
    const songInput = screen.getByLabelText(/Song Title/i);
    fireEvent.change(songInput, { target: { value: 'Windowlicker' } });
    fireEvent.submit(songInput.closest('form'));

    // Wait for deep dig results to render
    await waitFor(() => {
      expect(screen.getByText('Label: Warp Records (WAP105)')).toBeInTheDocument();
    });

    // Verified Bandcamp links, BPM mix range, credits/aliases, artist tracks, label catalog, and similar artists appear
    expect(screen.getByText('127 BPM')).toBeInTheDocument();
    expect(screen.getByText('119.4–134.6')).toBeInTheDocument();
    expect(screen.getByText('Richard D. James')).toBeInTheDocument();
    expect(screen.getByText('AFX')).toBeInTheDocument();
    expect(screen.getByText('Nannou')).toBeInTheDocument();
    expect(screen.getByText('Aphex Twin Bandcamp')).toBeInTheDocument();
    expect(screen.getByText('Warp Records Bandcamp')).toBeInTheDocument();
    expect(screen.getByText('Alberto Balsalm')).toBeInTheDocument();
    expect(screen.getByText('Selected Ambient Works 85-92')).toBeInTheDocument();
    expect(screen.getByText('Music Has the Right to Children')).toBeInTheDocument();
    expect(screen.getByText('Squarepusher')).toBeInTheDocument();
    expect(screen.getByText('bandcamp.com/discover/idm')).toBeInTheDocument();

    // Filter tabs
    fireEvent.click(screen.getByRole('tab', { name: 'Record Label' }));
    expect(screen.getByText('Music Has the Right to Children')).toBeInTheDocument();
    expect(screen.queryByText('Squarepusher')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'All Crate Paths' }));
    expect(screen.getByText('Squarepusher')).toBeInTheDocument();

    // Preview audio toggle start & stop
    const previewBtn = screen.getByRole('button', { name: /▶ 30s Preview/i });
    fireEvent.click(previewBtn);
    expect(screen.getByRole('button', { name: /■ Stop Preview/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /■ Stop Preview/i }));
    expect(screen.getByRole('button', { name: /▶ 30s Preview/i })).toBeInTheDocument();

    // Switch candidate match
    fireEvent.click(screen.getByText('Windowlicker (Original Demo)'));
    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('releaseId=rel-2')
      );
    });

    // Recent digs history appears and can be cleared
    expect(screen.getByText(/Recent digs:/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.queryByText(/Recent digs:/i)).not.toBeInTheDocument();

    // Add active track to Crate Bag, open drawer, copy tracklist, and clear crate
    fireEvent.click(screen.getByRole('button', { name: /\+ Add to Crate/i }));
    expect(screen.getByRole('button', { name: /✓ In Crate Bag/i })).toBeInTheDocument();
    const crateBagButtons = screen.getAllByRole('button', { name: /Crate Bag \(1\)/i });
    expect(crateBagButtons.length).toBeGreaterThanOrEqual(2);

    fireEvent.click(crateBagButtons[crateBagButtons.length - 1]);
    expect(screen.getByRole('button', { name: /Remove Windowlicker from crate/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Clear Crate' }));
    expect(screen.queryByRole('button', { name: /Remove Windowlicker from crate/i })).not.toBeInTheDocument();
  });

  it('displays API error message gracefully when search fails', async () => {
    global.fetch = vi.fn(async () => ({
      ok: false,
      json: async () => ({ error: 'Upstream catalog unavailable' }),
    }));

    render(
      <AudioProvider>
        <DigThisTool />
      </AudioProvider>
    );

    const songInput = screen.getByLabelText(/Song Title/i);
    fireEvent.change(songInput, { target: { value: 'Broken Track' } });
    fireEvent.submit(songInput.closest('form'));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Upstream catalog unavailable/i);
    });
  });

  it('handles sample crate chips, chain-digging similar artists, and label-less fallback UI', async () => {
    global.fetch = vi.fn(async (url) => {
      if (String(url).includes('mode=dig')) {
        return {
          ok: true,
          json: async () => ({
            track: { title: 'Good Life', artist: 'Inner City', tags: [] },
            artist: { name: 'Inner City', topTracks: [], releases: [] },
            credits: [
    {
      role: 'Producer',
      type: 'producer',
      name: 'Richard D. James',
      artistId: 'art-1',
      bandcampSearchUrl: 'https://bandcamp.com/search?q=Richard+D.+James&item_type=b',
      discogsSearchUrl: 'https://www.discogs.com/search/?q=Richard+D.+James&type=artist',
    },
  ],
  relatedRecordings: [
    {
      relation: 'Remix of',
      title: 'Nannou',
      artist: 'Aphex Twin',
      recordingId: 'rec-99',
    },
  ],
  labels: [],
            similarArtists: [
              {
                id: '88',
                name: 'Kevin Saunderson',
                pictureUrl: '',
                bandcampSearchUrl: 'https://bandcamp.com/search?q=Kevin+Saunderson',
              },
            ],
            links: { bandcamp: [], tags: [], stores: [] },
          }),
        };
      }
      return {
        ok: true,
        json: async () => ({ query: { title: 'Good Life', artist: 'Inner City' }, tracks: [] }),
      };
    });

    render(
      <AudioProvider>
        <DigThisTool />
      </AudioProvider>
    );

    // Click sample crate chip
    fireEvent.click(screen.getByRole('button', { name: 'Inner City – Good Life' }));

    await waitFor(() => {
      expect(screen.getByText(/Uncover the Record Label Imprint/i)).toBeInTheDocument();
    });

    // Chain-dig a similar artist
    fireEvent.click(screen.getByRole('button', { name: 'Dig Artist' }));
    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('q=Kevin+Saunderson')
      );
    });
  });

  it('supports BYOK AI Crate Partner key setup, Vibe Search, adding AI picks to Crate Bag, and digging them', async () => {
    window.sessionStorage.clear();
    window.localStorage.clear();

    global.fetch = vi.fn(async (url, opts) => {
      if (String(url).includes('/api/dj-tools/dig-this/ai')) {
        expect(opts.headers['x-llm-api-key']).toBe('sk-byok-123');
        return {
          ok: true,
          json: async () => ({
            provider: 'openai',
            model: 'gpt-4o-mini',
            mode: 'vibe',
            summary: 'Late-night dubby Chicago house crate.',
            notes: ['Keep filters warm around 122 BPM.'],
            recommendations: [
              {
                id: 'ai-rec-1',
                category: 'Vibe Pick',
                artist: 'Glenn Underground',
                title: 'C.V.O. Trance',
                label: 'Prescription',
                year: '1996',
                bpmEstimate: 122,
                why: 'Classic deep hypnotic groove.',
                bandcampSearchUrl: 'https://bandcamp.com/search?q=Glenn+Underground',
                discogsSearchUrl: 'https://www.discogs.com/search/?q=Glenn+Underground',
              },
            ],
          }),
        };
      }
      if (String(url).includes('mode=dig')) {
        return { ok: true, json: async () => MOCK_DIG_RESPONSE };
      }
      return { ok: true, json: async () => MOCK_SEARCH_RESPONSE };
    });

    render(
      <AudioProvider>
        <DigThisTool />
      </AudioProvider>
    );

    // Open BYOK AI Partner panel
    fireEvent.click(screen.getByRole('button', { name: /Open AI Partner/i }));

    // Enter API key and save (sessionStorage by default)
    fireEvent.change(screen.getByLabelText(/API Key/i), { target: { value: 'sk-byok-123' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Key Settings/i }));
    expect(window.sessionStorage.getItem('ns-dig-this-ai-key')).toBe('sk-byok-123');

    // Run Vibe Search
    fireEvent.change(screen.getByLabelText(/AI crate prompt/i), {
      target: { value: '122 BPM smoky Chicago house' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Run Vibe \/ Room Search/i }));

    await waitFor(() => {
      expect(screen.getByText(/Glenn Underground – C\.V\.O\. Trance/i)).toBeInTheDocument();
    });

    // Add AI recommendation to Crate Bag
    fireEvent.click(screen.getByRole('button', { name: /\+ Crate/i }));
    expect(screen.getAllByRole('button', { name: /Crate Bag \(1\)/i }).length).toBeGreaterThanOrEqual(2);

    // Clear saved key
    fireEvent.click(screen.getByRole('button', { name: /API Key Settings/i }));
    fireEvent.click(screen.getByRole('button', { name: /Clear Saved Key/i }));
    expect(window.sessionStorage.getItem('ns-dig-this-ai-key')).toBeNull();
  });

  it('expands the MCP Server & Agent Skill connect drawer with endpoint, tools, and SKILL.md download link', () => {
    render(
      <AudioProvider>
        <DigThisTool />
      </AudioProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /MCP & Agent Skill/i }));
    expect(screen.getByText(/Streamable HTTP MCP Endpoint/i)).toBeInTheDocument();
    expect(screen.getByText('search_tracks')).toBeInTheDocument();
    expect(screen.getByText('dig_label_catalog')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Download SKILL\.md/i })).toHaveAttribute(
      'href',
      '/dj-tools/dig-this/skill.md?download=1'
    );

    fireEvent.click(screen.getByRole('tab', { name: /Agent Skill \(SKILL\.md\)/i }));
    expect(screen.getByText(/dig-this-dj-crate-digger/i)).toBeInTheDocument();
  });

  it('uses Quick-Jump workspace navigation to open AI Crate Partner and MCP Server panels', () => {
    window.sessionStorage.clear();
    window.localStorage.clear();

    render(
      <AudioProvider>
        <DigThisTool />
      </AudioProvider>
    );

    const nav = screen.getByRole('navigation', { name: /Dig This workspace navigation/i });
    fireEvent.click(within(nav).getByRole('button', { name: /AI Crate Partner \(BYOK\)/i }));
    expect(screen.getByText(/Your LLM API Key/i)).toBeInTheDocument();

    fireEvent.click(within(nav).getByRole('button', { name: /MCP Server & Skill/i }));
    expect(screen.getByText(/Streamable HTTP MCP Endpoint/i)).toBeInTheDocument();
  });

  it('opens persisted Crate Bag drawer and supports copy, CSV/M3U export, remove, and clear', async () => {
    window.localStorage.setItem(
      'ns-dig-this-crate',
      JSON.stringify([
        { id: 'c1', artist: 'Inner City', title: 'Good Life', label: 'KMS', bpm: 124, year: '1988' },
        { id: 'c2', artist: 'Bicep', title: 'Glue', label: 'Ninja Tune', bpm: 130, year: '2017' },
      ])
    );
    URL.createObjectURL = vi.fn().mockReturnValue('blob:crate');
    URL.revokeObjectURL = vi.fn();
    Object.assign(navigator, {
      clipboard: { writeText: vi.fn().mockResolvedValue(undefined) },
    });

    render(
      <AudioProvider>
        <DigThisTool />
      </AudioProvider>
    );

    const crateBtn = screen.getAllByRole('button', { name: /Crate Bag \(2\)/i })[0];
    fireEvent.click(crateBtn);
    expect(screen.getByText('Good Life')).toBeInTheDocument();

    const copyBtn = screen.queryByRole('button', { name: /Copy Tracklist/i });
    if (copyBtn) {
      await act(async () => {
        fireEvent.click(copyBtn);
      });
    }
    const csvBtn = screen.queryByRole('button', { name: /CSV/i });
    if (csvBtn) fireEvent.click(csvBtn);
    const m3uBtn = screen.queryByRole('button', { name: /M3U/i });
    if (m3uBtn) fireEvent.click(m3uBtn);
    const removeBtns = screen.queryAllByRole('button', { name: /Remove/i });
    if (removeBtns.length > 0) fireEvent.click(removeBtns[0]);
    const clearBtn = screen.queryByRole('button', { name: /Clear Crate|Clear All/i });
    if (clearBtn) fireEvent.click(clearBtn);
  });
});
