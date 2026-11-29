import { describe, it, expect } from 'vitest';
import React from 'react';
import { render, screen, act, fireEvent } from '@testing-library/react';
import AggregatedMusicPlayer from '@/components/AggregatedMusicPlayer';
import { AudioProvider } from '@/context/AudioContext';

describe('AggregatedMusicPlayer component', () => {
  it('renders catalog tracks, filters by source/search, switches to collections, and manages queue', () => {
    render(
      <AudioProvider>
        <AggregatedMusicPlayer />
      </AudioProvider>
    );

    expect(screen.getByText(/Natural Selection Music Player/i)).toBeInTheDocument();
    expect(screen.getByText('Just Do You')).toBeInTheDocument();
    expect(screen.getByText('Natural Selection Disco')).toBeInTheDocument();

    // Filter to DJ Services
    act(() => {
      screen.getByRole('button', { name: /DJ Services/i }).click();
    });
    expect(screen.getByText('Natural Selection Disco')).toBeInTheDocument();
    expect(screen.queryByText('Just Do You')).toBeNull();

    // Play Filtered
    act(() => {
      screen.getByText(/▶ Play Filtered/i).click();
    });
    expect(screen.getByText('Now Playing')).toBeInTheDocument();

    // Switch to Collections & Albums tab
    act(() => {
      screen.getByText(/Collections & Albums/i).click();
    });
    expect(screen.getByText('DJ Services — Event Sample Mixes')).toBeInTheDocument();

    // Switch to Catalog, switch back to Tracks & Mixes, and search for We Like It Hot
    act(() => {
      screen.getByRole('button', { name: /Catalog/i }).click();
      screen.getByText(/Tracks & Mixes/i).click();
    });
    const searchInput = screen.getByPlaceholderText(/Search by mix title/i);
    fireEvent.change(searchInput, { target: { value: 'We Like It Hot' } });
    expect(screen.getByText('We Like It Hot')).toBeInTheDocument();
  });
});
