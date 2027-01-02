import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import ClaytonAndFulcrumTabs from '@/components/ClaytonAndFulcrumTabs';
import {
  CLAYTON_FULCRUM_MIXES_BASE_URL,
  allClaytonAndFulcrumMixes,
  buildClaytonFulcrumMixUrls,
} from '@/data/claytonAndFulcrumMixes';
import { AudioProvider } from '@/context/AudioContext';

describe('Clayton & Fulcrum data and components', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/clayton-and-fulcrum');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('merges dynamically uploaded Clayton & Fulcrum mixes into tabs', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
      if (String(url).includes('/api/media-catalog')) {
        return {
          ok: true,
          json: async () => ({
            tracks: [
              {
                id: 'cf-ns-ep-1-side-a',
                mixTitle: 'Natural Selection - Episode 1 Side A (Remaster)',
                artistName: 'Clayton & Fulcrum',
                genre: 'Episode 1',
                sourceSection: 'clayton-and-fulcrum-mixes',
                mp3Url: 'https://test.com/cf-ep1a.mp3',
                artworkUrl: 'https://test.com/cf-ep1a.jpg',
              },
              {
                id: 'cf-uploaded-ep1',
                mixTitle: 'Natural Selection - Episode 1 Bonus',
                artistName: 'Clayton & Fulcrum',
                genre: 'Episode 1',
                sourceSection: 'clayton-and-fulcrum-mixes',
                mp3Url: 'https://test.com/cf-bonus.mp3',
                artworkUrl: 'https://test.com/cf-bonus.jpg',
              },
            ],
          }),
        };
      }
      return { ok: true, json: async () => ({ activeListeners: 0, plays: {} }) };
    });

    render(
      <AudioProvider>
        <ClaytonAndFulcrumTabs />
      </AudioProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Natural Selection - Episode 1 Bonus')).toBeInTheDocument();
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /Play Episode 1 Sets/i }));
      fireEvent.click(screen.getByRole('button', { name: /\+ Queue Episode 1/i }));
    });
  });

  it('builds properly encoded S3 URLs matching exact clayton-and-fulcrum-dj-mixes keys', () => {
    expect(CLAYTON_FULCRUM_MIXES_BASE_URL).toBe(
      'https://media.naturalselectionmusic.com/clayton-and-fulcrum/dj-mixes'
    );
    expect(allClaytonAndFulcrumMixes).toHaveLength(8);

    const ep1a = allClaytonAndFulcrumMixes[0];
    expect(ep1a.mp3Url).toBe(
      `${CLAYTON_FULCRUM_MIXES_BASE_URL}/clayton-and-fulctrum-ns-ep-1/C%26F%20%20-%20Natural%20Selection%20-%20Episode%201%20Side%20A.mp3`
    );
    expect(ep1a.artworkUrl).toBe(
      `${CLAYTON_FULCRUM_MIXES_BASE_URL}/clayton-and-fulctrum-ns-ep-1/C%26F%20%20-%20Natural%20Selection%20-%20Episode%201%20Side%20A.jpeg`
    );
    expect(ep1a.downloadFilename).toBe(
      'Clayton and Fulcrum - Natural Selection - Episode 1 Side A.mp3'
    );
    expect(ep1a.downloadUrl).toBe(
      `${ep1a.mp3Url}?download=1&filename=${encodeURIComponent(ep1a.downloadFilename)}`
    );

    const customUrls = buildClaytonFulcrumMixUrls('custom-folder', 'Live Set', {
      mp3Prefix: 'Clayton & Fulcrum',
      artworkExt: 'jpg',
    });
    expect(customUrls.mp3Url).toBe(
      `${CLAYTON_FULCRUM_MIXES_BASE_URL}/custom-folder/Clayton%20%26%20Fulcrum%20-%20Live%20Set.mp3`
    );
    expect(customUrls.artworkUrl).toBe(
      `${CLAYTON_FULCRUM_MIXES_BASE_URL}/custom-folder/Clayton%20%26%20Fulcrum%20-%20Live%20Set.jpg`
    );
  });

  it('switches across all 4 tabs and renders mixes, albums, photos, and profile/press', () => {
    render(
      <AudioProvider>
        <ClaytonAndFulcrumTabs />
      </AudioProvider>
    );

    // Default tab: DJ Mixes with Episode 1–4 controls
    expect(screen.getByText('Natural Selection - Episode 1 Side A')).toBeInTheDocument();
    expect(screen.getByText('Natural Selection - Episode 1 Side B')).toBeInTheDocument();

    // Switch to Episode 4 mixes
    fireEvent.click(screen.getByRole('button', { name: /Episode 4/i }));
    expect(screen.getByText('Natural Selection - Episode 4 Side A')).toBeInTheDocument();
    expect(screen.getByText('Natural Selection - Episode 4 Side B')).toBeInTheDocument();

    // Switch to Releases tab
    fireEvent.click(screen.getByRole('tab', { name: 'Releases' }));
    expect(screen.getByText('The Soul Purpose')).toBeInTheDocument();
    expect(screen.getByText('Songs From The Soul City')).toBeInTheDocument();
    expect(screen.getByText('Remixes & Free Downloads')).toBeInTheDocument();
    expect(screen.getByText('The Free EP')).toBeInTheDocument();

    // Switch to Photos tab
    fireEvent.click(screen.getByRole('tab', { name: 'Photos' }));
    expect(screen.getByText('Clayton & Fulcrum Photo Gallery')).toBeInTheDocument();
    expect(screen.queryByText('Google Drive')).not.toBeInTheDocument();

    // Switch to Profile & Press tab
    fireEvent.click(screen.getByRole('tab', { name: 'Profile & Press' }));
    expect(screen.getByText('Fulcrum (Patrick McCunney)')).toBeInTheDocument();
    expect(screen.getByText('Clayton the Chemist (Dave Clayton)')).toBeInTheDocument();
    expect(screen.getByText(/The Philadelphia Inquirer/i)).toBeInTheDocument();
    expect(screen.getByText(/The City Paper/i)).toBeInTheDocument();
  });
});
