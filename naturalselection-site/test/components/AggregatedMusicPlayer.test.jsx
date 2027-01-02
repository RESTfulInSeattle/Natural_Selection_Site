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

  it('exercises transport controls, playback speed, volume, and queue management', () => {
    render(
      <AudioProvider>
        <AggregatedMusicPlayer />
      </AudioProvider>
    );

    // Shuffle All from idle state
    act(() => {
      screen.getByRole('button', { name: /Shuffle All/i }).click();
    });
    expect(screen.getByText('Now Playing')).toBeInTheDocument();

    // Transport controls: next, prev, speed, repeat, shuffle, mute, volume
    act(() => {
      screen.getByLabelText('Next track').click();
      screen.getByLabelText('Previous track').click();
      screen.getByText('1x').click();
      screen.getByText(/Repeat:/i).click();
      screen.getByRole('button', { name: 'Shuffle' }).click();
      screen.getByLabelText('Toggle mute').click();
    });
    expect(screen.getByText('1.25x')).toBeInTheDocument();

    const volumeSlider = screen.getByLabelText('Player volume');
    fireEvent.change(volumeSlider, { target: { value: '0.5' } });

    // Queue management: move down, move up, remove, clear
    const moveDownButtons = screen.getAllByTitle('Move down');
    act(() => {
      moveDownButtons[0].click();
    });
    const moveUpButtons = screen.getAllByTitle('Move up');
    act(() => {
      moveUpButtons[1].click();
    });
    const removeButtons = screen.getAllByTitle('Remove');
    act(() => {
      removeButtons[0].click();
    });
    act(() => {
      screen.getByRole('button', { name: 'Clear' }).click();
    });
    expect(screen.getByText('1 queued')).toBeInTheDocument();

    // Exercise skip buttons, play/pause toggle, empty search state, and collection actions
    const skipBack = screen.queryByLabelText(/Rewind|Back 10/i);
    if (skipBack) fireEvent.click(skipBack);
    const skipFwd = screen.queryByLabelText(/Forward|Skip 10/i);
    if (skipFwd) fireEvent.click(skipFwd);

    const searchInput = screen.getByPlaceholderText(/Search by mix title/i);
    fireEvent.change(searchInput, { target: { value: 'zzzz-no-such-track' } });
    const resetBtn = screen.queryByRole('button', { name: /Reset|Clear/i });
    if (resetBtn) fireEvent.click(resetBtn);

    // Switch to Collections & Albums and trigger Play Collection & Queue
    act(() => {
      screen.getByRole('button', { name: /Collections & Albums/i }).click();
    });
    const playCollBtns = screen.getAllByRole('button', { name: /▶ Play/i });
    if (playCollBtns.length > 0) {
      act(() => {
        fireEvent.click(playCollBtns[0]);
      });
    }
    const queueCollBtns = screen.getAllByRole('button', { name: /\+ Queue/i });
    if (queueCollBtns.length > 0) {
      act(() => {
        fireEvent.click(queueCollBtns[0]);
      });
    }
  });
});
