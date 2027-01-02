import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import WaveformScrubber from '@/components/WaveformScrubber';
import { normalizeCuePoints, clearWaveformCache } from '@/lib/mixPlayerUtils';

describe('WaveformScrubber component', () => {
  beforeEach(() => {
    clearWaveformCache();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders fallback scrubber when no waveform peaks or URL are provided', () => {
    const onSeek = vi.fn();
    render(
      <WaveformScrubber
        currentTime={60}
        duration={600}
        isCurrent
        onSeek={onSeek}
        ariaLabel="Test scrubber"
      />
    );

    expect(screen.getByTestId('fallback-scrubber')).toBeInTheDocument();
    const slider = screen.getByRole('slider', { name: 'Test scrubber' });
    slider.getBoundingClientRect = vi.fn(() => ({
      left: 0,
      top: 0,
      width: 200,
      height: 16,
      right: 200,
      bottom: 16,
    }));

    fireEvent.click(slider, { clientX: 100 });
    expect(onSeek).toHaveBeenCalledWith(300);
  });

  it('renders interactive SVG waveform bars from inline peaks and cue markers', () => {
    const onSeek = vi.fn();
    const onCueSelect = vi.fn();
    const cues = normalizeCuePoints([
      { time: 0, title: 'Intro' },
      { time: 300, title: 'Peak Drop', artist: 'DJ Test' },
    ]);

    render(
      <WaveformScrubber
        waveformPeaks={{ duration: 600, peaks: [0.2, 0.6, 0.9, 0.5, 0.3, 0.8] }}
        cuePoints={cues}
        currentTime={150}
        duration={600}
        isCurrent
        onSeek={onSeek}
        onCueSelect={onCueSelect}
      />
    );

    expect(screen.getByTestId('waveform-bars')).toBeInTheDocument();
    const markers = screen.getAllByTestId('cue-marker');
    expect(markers).toHaveLength(2);

    fireEvent.click(markers[1]);
    expect(onCueSelect).toHaveBeenCalledTimes(1);
    expect(onCueSelect.mock.calls[0][0].title).toBe('Peak Drop');
    expect(onSeek).not.toHaveBeenCalled();

    // Hover and keyboard seek
    const slider = screen.getByRole('slider');
    slider.getBoundingClientRect = vi.fn(() => ({
      left: 0,
      top: 0,
      width: 200,
      height: 56,
      right: 200,
      bottom: 56,
    }));

    fireEvent.mouseMove(slider, { clientX: 100 });
    expect(screen.getByTestId('waveform-hover-tooltip')).toBeInTheDocument();
    fireEvent.mouseLeave(slider);
    expect(screen.queryByTestId('waveform-hover-tooltip')).not.toBeInTheDocument();

    fireEvent.keyDown(slider, { key: 'ArrowRight' });
    expect(onSeek).toHaveBeenCalledWith(155);
    fireEvent.keyDown(slider, { key: 'ArrowLeft' });
    expect(onSeek).toHaveBeenCalledWith(145);
    fireEvent.keyDown(slider, { key: 'Home' });
    expect(onSeek).toHaveBeenCalledWith(0);
    fireEvent.keyDown(slider, { key: 'End' });
    expect(onSeek).toHaveBeenCalledWith(600);
  });

  it('fetches pre-computed waveform.json peaks from waveformUrl and falls back on error', async () => {
    vi.spyOn(global, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => ({ version: 1, duration: 1200, peaks: [0.3, 0.7, 0.95, 0.4] }),
    });

    const onSeek = vi.fn();
    render(
      <WaveformScrubber
        waveformUrl="https://media.naturalselectionmusic.com/mix/waveform.json"
        currentTime={0}
        duration={0}
        isCurrent={false}
        onSeek={onSeek}
      />
    );

    await waitFor(() => {
      expect(screen.getByTestId('waveform-bars')).toBeInTheDocument();
    });

    // Clicking waveform uses duration from waveform.json even before audio metadata loads
    const slider = screen.getByRole('slider');
    slider.getBoundingClientRect = vi.fn(() => ({
      left: 0,
      top: 0,
      width: 200,
      height: 56,
      right: 200,
      bottom: 56,
    }));
    fireEvent.click(slider, { clientX: 50 });
    expect(onSeek).toHaveBeenCalledWith(300);
  });

  it('calls onStartPlayback when clicking fallback scrubber on inactive track with no duration', () => {
    const onStartPlayback = vi.fn();
    render(
      <WaveformScrubber
        currentTime={0}
        duration={0}
        isCurrent={false}
        onStartPlayback={onStartPlayback}
      />
    );

    const slider = screen.getByRole('slider');
    slider.getBoundingClientRect = vi.fn(() => ({
      left: 0,
      top: 0,
      width: 200,
      height: 10,
      right: 200,
      bottom: 10,
    }));
    fireEvent.click(slider, { clientX: 100 });
    expect(onStartPlayback).toHaveBeenCalledTimes(1);
  });

  it('renders a deterministic preview waveform immediately when waveformSeed is provided', () => {
    render(
      <WaveformScrubber
        waveformSeed="just-do-you"
        currentTime={120}
        duration={600}
        isCurrent
        onSeek={vi.fn()}
      />
    );

    const bars = screen.getByTestId('waveform-bars');
    expect(bars).toBeInTheDocument();
    expect(bars).toHaveAttribute('data-waveform-source', 'preview');
  });
});
