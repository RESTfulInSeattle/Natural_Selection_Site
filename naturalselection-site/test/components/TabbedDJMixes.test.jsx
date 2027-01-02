import { describe, it, expect, vi, afterEach } from 'vitest';
import React from 'react';
import { render, screen, act, waitFor } from '@testing-library/react';
import TabbedDJMixes, { DJMixGrid } from '@/components/TabbedDJMixes';
import { AudioProvider } from '@/context/AudioContext';
import { djMixData } from '@/data/djMixes';

describe('TabbedDJMixes & DJMixGrid components', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('merges dynamically uploaded clayton-mixes from /api/media-catalog', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      if (String(url).includes('/api/media-catalog')) {
        return {
          ok: true,
          json: async () => ({
            tracks: [
              {
                id: 'winter-soulstice',
                mixTitle: 'Winter Soulstice (Remastered)',
                artistName: 'Clayton The Chemist',
                genre: 'Drum & Bass',
                sourceSection: 'clayton-mixes',
                mp3Url: 'https://test.com/ws.mp3',
                artworkUrl: 'https://test.com/ws.jpg',
              },
              {
                id: 'uploaded-dnb-1',
                mixTitle: 'Uploaded Liquid DnB Set',
                artistName: 'Clayton The Chemist',
                genre: 'Drum & Bass',
                sourceSection: 'clayton-mixes',
                mp3Url: 'https://test.com/dnb.mp3',
                artworkUrl: 'https://test.com/dnb.jpg',
              },
              {
                id: 'uploaded-breaks-1',
                mixTitle: 'Uploaded Nu-Breaks Set',
                artistName: 'Clayton The Chemist',
                genre: 'Breaks',
                sourceSection: 'clayton-mixes',
                mp3Url: 'https://test.com/breaks.mp3',
                artworkUrl: 'https://test.com/breaks.jpg',
              },
            ],
          }),
        };
      }
      return { ok: true, json: async () => ({ activeListeners: 0, plays: {} }) };
    });

    render(
      <AudioProvider>
        <TabbedDJMixes />
      </AudioProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Uploaded Liquid DnB Set')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Breaks/i })).toBeInTheDocument();
    });

    await act(async () => {
      screen.getByRole('button', { name: /Play Drum & Bass Sets/i }).click();
      screen.getByRole('button', { name: /\+ Queue Drum & Bass/i }).click();
    });
  });
  it('renders tab buttons for all genres with correct mix counts', () => {
    render(
      <AudioProvider>
        <TabbedDJMixes />
      </AudioProvider>
    );

    Object.keys(djMixData).forEach((genre) => {
      const count = djMixData[genre].length.toString();
      expect(screen.getByRole('button', { name: new RegExp(`^${genre}\\s*${count}$`) })).toBeInTheDocument();
    });
  });

  it('switches active tab and displays matching mixes on click', () => {
    render(
      <AudioProvider>
        <TabbedDJMixes />
      </AudioProvider>
    );

    // Initial default tab is Drum & Bass with Winter Soulstice at the top
    const firstDnbMix = djMixData['Drum & Bass'][0].mixTitle;
    expect(firstDnbMix).toBe('Winter Soulstice');
    expect(screen.getAllByRole('heading', { level: 4 })[0]).toHaveTextContent('Winter Soulstice');

    // Click House tab
    const houseTab = screen.getByRole('button', { name: /^House\s*\d+$/ });
    act(() => {
      houseTab.click();
    });

    const firstHouseMix = djMixData['House'][0].mixTitle;
    expect(screen.getByText(firstHouseMix)).toBeInTheDocument();
  });

  it('DJMixGrid renders standalone mix cards', () => {
    const testMixes = [
      {
        id: 'grid-1',
        mixTitle: 'Grid Track 1',
        artistName: 'Artist 1',
        mp3Url: 'https://test.com/1.mp3',
        artworkUrl: 'https://test.com/1.jpg',
        genre: 'House',
      },
      {
        id: 'grid-2',
        mixTitle: 'Grid Track 2',
        artistName: 'Artist 2',
        mp3Url: 'https://test.com/2.mp3',
        artworkUrl: 'https://test.com/2.jpg',
        genre: 'DnB',
      },
    ];

    render(
      <AudioProvider>
        <DJMixGrid mixes={testMixes} />
      </AudioProvider>
    );

    expect(screen.getByText('Grid Track 1')).toBeInTheDocument();
    expect(screen.getByText('Grid Track 2')).toBeInTheDocument();
  });
});
