import { describe, it, expect, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import ClaytonAndFulcrumTabs from '@/components/ClaytonAndFulcrumTabs';
import {
  CLAYTON_FULCRUM_MIXES_BASE_URL,
  buildClaytonFulcrumMixUrls,
} from '@/data/claytonAndFulcrumMixes';
import { AudioProvider } from '@/context/AudioContext';

describe('Clayton & Fulcrum data and components', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/clayton-and-fulcrum');
  });

  it('builds properly encoded S3 URLs targeting clayton-and-fulcrum-dj-mixes', () => {
    const urls = buildClaytonFulcrumMixUrls('Summer Mix', 'Live at Fluid');
    expect(CLAYTON_FULCRUM_MIXES_BASE_URL).toBe(
      'https://clayton-and-fulcrum-dj-mixes.s3.us-west-2.amazonaws.com'
    );
    expect(urls.mp3Url).toBe(
      `${CLAYTON_FULCRUM_MIXES_BASE_URL}/Summer%20Mix/Clayton%20%26%20Fulcrum%20-%20Live%20at%20Fluid.mp3`
    );
    expect(urls.artworkUrl).toBe(
      `${CLAYTON_FULCRUM_MIXES_BASE_URL}/Summer%20Mix/Clayton%20%26%20Fulcrum%20-%20Live%20at%20Fluid.jpg`
    );
    expect(urls.downloadUrl).toBe(urls.mp3Url);
  });

  it('switches across all 4 tabs and renders albums, photos, and profile/press', () => {
    render(
      <AudioProvider>
        <ClaytonAndFulcrumTabs />
      </AudioProvider>
    );

    // Default tab: DJ Mixes empty state referencing the S3 bucket
    expect(screen.getByText(/clayton-and-fulcrum-dj-mixes/i)).toBeInTheDocument();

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
