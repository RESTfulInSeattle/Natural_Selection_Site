import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import PublishingCatalog from '@/components/PublishingCatalog';
import { AudioProvider } from '@/context/AudioContext';
import { publishingTracks } from '@/data/publishingTracks';

describe('PublishingCatalog', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders all 10 publishing tracks with listen, download, and licensing email actions', () => {
    render(
      <AudioProvider>
        <PublishingCatalog />
      </AudioProvider>
    );

    expect(screen.getByText('Licensing Catalog')).toBeInTheDocument();
    expect(screen.getByText(/Showing 10 of 10 publishing tracks/i)).toBeInTheDocument();

    for (const track of publishingTracks) {
      expect(screen.getByText(track.title)).toBeInTheDocument();
      expect(screen.getByText(`ASCAP ID: ${track.ascapId}`)).toBeInTheDocument();
    }

    const listenButtons = screen.getAllByRole('button', { name: /^Listen to /i });
    expect(listenButtons).toHaveLength(10);

    const downloadLinks = screen.getAllByRole('link', { name: /^Download /i });
    expect(downloadLinks).toHaveLength(10);
    expect(downloadLinks[0].getAttribute('href')).toContain('download=1');

    const licenseLinks = screen.getAllByRole('link', {
      name: /Generate a licensing request email/i,
    });
    expect(licenseLinks).toHaveLength(10);
    expect(licenseLinks[0].getAttribute('href')).toContain(
      'mailto:clayton@naturalselectionmusic.com'
    );
    expect(licenseLinks[0].getAttribute('href')).toContain(
      encodeURIComponent('882026142')
    );
  });

  it('filters tracks by search query and mood pills and resets cleanly', () => {
    render(
      <AudioProvider>
        <PublishingCatalog />
      </AudioProvider>
    );

    const searchInput = screen.getByLabelText('Search publishing catalog');
    fireEvent.change(searchInput, { target: { value: 'Healing Dub' } });
    expect(screen.getByText('Showing 1 of 10 publishing tracks')).toBeInTheDocument();
    expect(screen.getByText('Healing Dub ft Moqita')).toBeInTheDocument();
    expect(screen.queryByText('Too Slow ft Moqita')).not.toBeInTheDocument();

    fireEvent.change(searchInput, { target: { value: 'nonexistent-track-xyz' } });
    expect(screen.getByText('No matching tracks found')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reset Filters' }));
    expect(screen.getByText('Showing 10 of 10 publishing tracks')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Cinematic & Dramatic' }));
    expect(screen.getByText('Beautiful World ft Moqita')).toBeInTheDocument();
    expect(screen.getByText('Resistance ft Moqita')).toBeInTheDocument();
  });

  it('starts playback when Listen is clicked and toggles SoundCloud player', () => {
    render(
      <AudioProvider>
        <PublishingCatalog />
      </AudioProvider>
    );

    const playSpy = vi
      .spyOn(window.HTMLMediaElement.prototype, 'play')
      .mockImplementation(() => Promise.resolve());

    const listenBtn = screen.getByRole('button', {
      name: 'Listen to No Reason Why ft Moqita',
    });
    fireEvent.click(listenBtn);
    expect(playSpy).toHaveBeenCalled();
    expect(
      screen.getByRole('slider', { name: 'Seek No Reason Why ft Moqita' })
    ).toBeInTheDocument();

    expect(
      screen.queryByTitle('Natural Selection Publishing Versions on SoundCloud')
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Show SoundCloud Player/i }));
    expect(
      screen.getByTitle('Natural Selection Publishing Versions on SoundCloud')
    ).toBeInTheDocument();

    // Play All, Queue All, and seek slider keyboard/click interaction
    fireEvent.click(screen.getByRole('button', { name: /Play All/i }));
    fireEvent.click(screen.getByRole('button', { name: /\+ Queue All/i }));
    const slider = screen.getByRole('slider', { name: 'Seek No Reason Why ft Moqita' });
    fireEvent.click(slider);
  });
});
