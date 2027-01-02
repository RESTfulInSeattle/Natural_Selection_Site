import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, screen, act, waitFor } from '@testing-library/react';
import { AudioProvider, useAudio } from '@/context/AudioContext';

function TestAudioConsumer() {
  const {
    currentTrack,
    isPlaying,
    isLoading,
    currentTime,
    duration,
    volume,
    isMuted,
    playbackRate,
    audioError,
    playTrack,
    pauseTrack,
    togglePlayPause,
    seek,
    skip,
    setVolume,
    toggleMute,
    setPlaybackRate,
    closePlayer,
  } = useAudio();

  return (
    <div>
      <span data-testid="track-title">{currentTrack?.mixTitle || 'no-track'}</span>
      <span data-testid="is-playing">{isPlaying ? 'playing' : 'paused'}</span>
      <span data-testid="is-loading">{isLoading ? 'loading' : 'idle'}</span>
      <span data-testid="current-time">{currentTime}</span>
      <span data-testid="duration">{duration}</span>
      <span data-testid="volume">{volume}</span>
      <span data-testid="is-muted">{isMuted ? 'muted' : 'unmuted'}</span>
      <span data-testid="playback-rate">{playbackRate}</span>
      <span data-testid="audio-error">{audioError ? 'error' : 'ok'}</span>

      <button
        onClick={() =>
          playTrack({
            id: 'track-1',
            mixTitle: 'Mix One',
            mp3Url: 'https://test.com/1.mp3',
            artworkUrl: 'https://test.com/1.jpg',
          })
        }
      >
        Play Track 1
      </button>
      <button onClick={() => playTrack({ id: 'track-2', mixTitle: 'Mix Two', mp3Url: 'https://test.com/2.mp3' })}>
        Play Track 2
      </button>
      <button onClick={pauseTrack}>Pause</button>
      <button onClick={togglePlayPause}>Toggle Play/Pause</button>
      <button onClick={() => seek(45)}>Seek 45s</button>
      <button onClick={() => seek(-10)}>Seek Negative</button>
      <button onClick={() => seek(9999)}>Seek Overflow</button>
      <button onClick={() => skip(10)}>Skip +10s</button>
      <button onClick={() => skip(-10)}>Skip -10s</button>
      <button onClick={() => setVolume(0.5)}>Set Vol 0.5</button>
      <button onClick={() => setVolume(-1)}>Set Vol Underflow</button>
      <button onClick={() => setVolume(2)}>Set Vol Overflow</button>
      <button onClick={() => setVolume(0)}>Set Vol 0</button>
      <button onClick={toggleMute}>Toggle Mute</button>
      <button onClick={() => setPlaybackRate(1.5)}>Set Rate 1.5</button>
      <button onClick={closePlayer}>Close Player</button>
    </div>
  );
}

describe('AudioContext & AudioProvider', () => {
  it('throws an error if useAudio is used outside AudioProvider', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<TestAudioConsumer />)).toThrow(
      'useAudio must be used within an AudioProvider'
    );
    consoleError.mockRestore();
  });

  it('renders initial state with no active track', () => {
    render(
      <AudioProvider>
        <TestAudioConsumer />
      </AudioProvider>
    );

    expect(screen.getByTestId('track-title').textContent).toBe('no-track');
    expect(screen.getByTestId('is-playing').textContent).toBe('paused');
    expect(screen.getByTestId('volume').textContent).toBe('0.8');
    expect(screen.getByTestId('playback-rate').textContent).toBe('1');
    expect(screen.getByTestId('audio-error').textContent).toBe('ok');
  });

  it('plays a new track and updates audio element src', () => {
    const { container } = render(
      <AudioProvider>
        <TestAudioConsumer />
      </AudioProvider>
    );

    const audioElement = container.querySelector('audio');
    expect(audioElement).toBeInTheDocument();

    act(() => {
      screen.getByText('Play Track 1').click();
    });

    expect(screen.getByTestId('track-title').textContent).toBe('Mix One');
    expect(audioElement.src).toBe('https://test.com/1.mp3');

    // Playing same track resumes without error
    act(() => {
      screen.getByText('Play Track 1').click();
    });
  });

  it('handles pause and resume via togglePlayPause', () => {
    render(
      <AudioProvider>
        <TestAudioConsumer />
      </AudioProvider>
    );

    act(() => {
      screen.getByText('Play Track 1').click();
    });

    act(() => {
      screen.getByText('Pause').click();
    });

    act(() => {
      screen.getByText('Toggle Play/Pause').click();
    });
  });

  it('handles volume changes and muting logic with clamping', () => {
    const { container } = render(
      <AudioProvider>
        <TestAudioConsumer />
      </AudioProvider>
    );
    const audio = container.querySelector('audio');

    act(() => {
      screen.getByText('Set Vol 0.5').click();
    });
    expect(screen.getByTestId('volume').textContent).toBe('0.5');
    expect(audio.volume).toBe(0.5);

    // Clamping overflow
    act(() => {
      screen.getByText('Set Vol Overflow').click();
    });
    expect(audio.volume).toBe(1);

    // Clamping underflow
    act(() => {
      screen.getByText('Set Vol Underflow').click();
    });
    expect(audio.volume).toBe(0);

    // Setting volume to 0 should automatically mute
    act(() => {
      screen.getByText('Set Vol 0').click();
    });
    expect(screen.getByTestId('is-muted').textContent).toBe('muted');

    // Toggle mute back
    act(() => {
      screen.getByText('Toggle Mute').click();
    });
    expect(screen.getByTestId('is-muted').textContent).toBe('unmuted');
  });

  it('handles playback rate changes', () => {
    const { container } = render(
      <AudioProvider>
        <TestAudioConsumer />
      </AudioProvider>
    );
    const audio = container.querySelector('audio');

    act(() => {
      screen.getByText('Set Rate 1.5').click();
    });
    expect(screen.getByTestId('playback-rate').textContent).toBe('1.5');
    expect(audio.playbackRate).toBe(1.5);
  });

  it('handles seek and skip with boundary clamping', () => {
    const { container } = render(
      <AudioProvider>
        <TestAudioConsumer />
      </AudioProvider>
    );
    const audio = container.querySelector('audio');

    act(() => {
      screen.getByText('Play Track 1').click();
    });

    // Simulate loaded metadata with duration
    Object.defineProperty(audio, 'duration', { value: 100, configurable: true });
    act(() => {
      audio.dispatchEvent(new Event('loadedmetadata'));
    });
    expect(screen.getByTestId('duration').textContent).toBe('100');

    // Seek to 45
    act(() => {
      screen.getByText('Seek 45s').click();
    });
    expect(audio.currentTime).toBe(45);
    expect(screen.getByTestId('current-time').textContent).toBe('45');

    // Seek clamped to 0
    act(() => {
      screen.getByText('Seek Negative').click();
    });
    expect(audio.currentTime).toBe(0);

    // Seek clamped to duration 100
    act(() => {
      screen.getByText('Seek Overflow').click();
    });
    expect(audio.currentTime).toBe(100);

    // Skip +10s
    act(() => {
      screen.getByText('Skip -10s').click();
    });
    expect(audio.currentTime).toBe(90);
  });

  it('handles audio element lifecycle events (waiting, canplay, timeupdate, ended, error)', () => {
    const { container } = render(
      <AudioProvider>
        <TestAudioConsumer />
      </AudioProvider>
    );
    const audio = container.querySelector('audio');

    act(() => {
      screen.getByText('Play Track 1').click();
    });

    // waiting
    act(() => {
      audio.dispatchEvent(new Event('waiting'));
    });
    expect(screen.getByTestId('is-loading').textContent).toBe('loading');

    // canplay
    act(() => {
      audio.dispatchEvent(new Event('canplay'));
    });
    expect(screen.getByTestId('is-loading').textContent).toBe('idle');

    // timeupdate
    Object.defineProperty(audio, 'currentTime', { value: 24, configurable: true });
    act(() => {
      audio.dispatchEvent(new Event('timeupdate'));
    });
    expect(screen.getByTestId('current-time').textContent).toBe('24');

    // ended
    act(() => {
      audio.dispatchEvent(new Event('ended'));
    });
    expect(screen.getByTestId('is-playing').textContent).toBe('paused');
    expect(screen.getByTestId('current-time').textContent).toBe('0');

    // error
    act(() => {
      audio.dispatchEvent(new Event('error'));
    });
    expect(screen.getByTestId('audio-error').textContent).toBe('error');
    expect(screen.getByTestId('is-loading').textContent).toBe('idle');
  });

  it('triggers MediaSession action handlers', () => {
    const handlers = {};
    if (typeof navigator !== 'undefined' && navigator.mediaSession) {
      navigator.mediaSession.setActionHandler = vi.fn((action, handler) => {
        handlers[action] = handler;
      });
    }

    render(
      <AudioProvider>
        <TestAudioConsumer />
      </AudioProvider>
    );

    act(() => {
      screen.getByText('Play Track 1').click();
    });

    act(() => {
      if (handlers.play) handlers.play();
      if (handlers.pause) handlers.pause();
      if (handlers.seekbackward) handlers.seekbackward();
      if (handlers.seekforward) handlers.seekforward();
    });
  });

  it('closes player and resets state on closePlayer', () => {
    const { container } = render(
      <AudioProvider>
        <TestAudioConsumer />
      </AudioProvider>
    );
    const audio = container.querySelector('audio');

    act(() => {
      screen.getByText('Play Track 1').click();
    });
    expect(screen.getByTestId('track-title').textContent).toBe('Mix One');

    act(() => {
      screen.getByText('Close Player').click();
    });

    expect(screen.getByTestId('track-title').textContent).toBe('no-track');
    expect(screen.getByTestId('current-time').textContent).toBe('0');
    expect(screen.getByTestId('is-playing').textContent).toBe('paused');
    expect(audio.getAttribute('src')).toBeNull();
  });

  it('supports playCollection, queue management, nextTrack, prevTrack, shuffle, and repeat auto-advance', () => {
    function QueueTester() {
      const {
        currentTrack,
        queue,
        queueIndex,
        shuffle,
        repeatMode,
        playCollection,
        addToQueue,
        playNextInQueue,
        moveQueueItem,
        removeFromQueue,
        clearQueue,
        nextTrack,
        prevTrack,
        toggleShuffle,
        cycleRepeatMode,
      } = useAudio();

      const tracks = [
        { id: 'q1', mixTitle: 'Track A', mp3Url: 'https://test.com/a.mp3' },
        { id: 'q2', mixTitle: 'Track B', mp3Url: 'https://test.com/b.mp3' },
      ];
      const extra = { id: 'q3', mixTitle: 'Track C', mp3Url: 'https://test.com/c.mp3' };

      return (
        <div>
          <span data-testid="q-current">{currentTrack?.mixTitle || 'none'}</span>
          <span data-testid="q-len">{queue.length}</span>
          <span data-testid="q-idx">{queueIndex}</span>
          <span data-testid="q-shuffle">{String(shuffle)}</span>
          <span data-testid="q-repeat">{repeatMode}</span>
          <button onClick={() => playCollection(tracks, 0)}>Start Collection</button>
          <button onClick={() => addToQueue(extra)}>Add Extra</button>
          <button onClick={() => playNextInQueue(extra)}>Play Extra Next</button>
          <button onClick={() => moveQueueItem(1, 2)}>Move 1 to 2</button>
          <button onClick={() => removeFromQueue(2)}>Remove 2</button>
          <button onClick={() => nextTrack(false)}>Next</button>
          <button onClick={() => prevTrack()}>Prev</button>
          <button onClick={toggleShuffle}>Toggle Shuffle</button>
          <button onClick={cycleRepeatMode}>Cycle Repeat</button>
          <button onClick={clearQueue}>Clear Queue</button>
        </div>
      );
    }

    const { container } = render(
      <AudioProvider>
        <QueueTester />
      </AudioProvider>
    );
    const audio = container.querySelector('audio');

    act(() => {
      screen.getByText('Start Collection').click();
    });
    expect(screen.getByTestId('q-current').textContent).toBe('Track A');
    expect(screen.getByTestId('q-len').textContent).toBe('2');

    act(() => {
      screen.getByText('Next').click();
    });
    expect(screen.getByTestId('q-current').textContent).toBe('Track B');

    act(() => {
      screen.getByText('Prev').click();
    });
    expect(screen.getByTestId('q-current').textContent).toBe('Track A');

    // Auto-advance on ended
    act(() => {
      audio.dispatchEvent(new Event('ended'));
    });
    expect(screen.getByTestId('q-current').textContent).toBe('Track B');

    // Add extra, play next, move, remove
    act(() => {
      screen.getByText('Add Extra').click();
    });
    expect(screen.getByTestId('q-len').textContent).toBe('3');

    act(() => {
      screen.getByText('Play Extra Next').click();
      screen.getByText('Move 1 to 2').click();
      screen.getByText('Remove 2').click();
    });
    expect(screen.getByTestId('q-len').textContent).toBe('2');

    // Shuffle and Repeat cycling
    act(() => {
      screen.getByText('Toggle Shuffle').click();
      screen.getByText('Cycle Repeat').click();
    });
    expect(screen.getByTestId('q-shuffle').textContent).toBe('true');
    expect(screen.getByTestId('q-repeat').textContent).toBe('all');

    act(() => {
      screen.getByText('Cycle Repeat').click();
    });
    expect(screen.getByTestId('q-repeat').textContent).toBe('one');

    act(() => {
      audio.dispatchEvent(new Event('ended'));
      screen.getByText('Clear Queue').click();
    });
    expect(screen.getByTestId('q-len').textContent).toBe('1');
  });

  it('tracks active listeners and per-track play counts across play, pause, resume, and leave', async () => {
    const sentEvents = [];
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init = {}) => {
      if (init.method === 'POST') {
        const payload = JSON.parse(init.body);
        sentEvents.push(payload);
        return {
          ok: true,
          json: async () => ({
            activeListeners: payload.action === 'leave' ? 0 : 2,
            plays: { 'track-1': 5 },
            activeByTrack: payload.action === 'leave' ? {} : { 'track-1': 2 },
          }),
        };
      }
      return {
        ok: true,
        json: async () => ({
          activeListeners: 1,
          plays: { 'track-1': 4 },
          activeByTrack: { 'track-1': 1 },
        }),
      };
    });

    function StatsConsumer() {
      const { activeListeners, getPlayCount, playTrack, pauseTrack, closePlayer } = useAudio();
      return (
        <div>
          <span data-testid="listeners">{activeListeners}</span>
          <span data-testid="plays-1">{getPlayCount('track-1')}</span>
          <button
            onClick={() =>
              playTrack({
                id: 'track-1',
                mixTitle: 'Mix One',
                mp3Url: 'https://test.com/1.mp3',
              })
            }
          >
            Play Track
          </button>
          <button onClick={pauseTrack}>Pause Track</button>
          <button onClick={closePlayer}>Close Track</button>
        </div>
      );
    }

    render(
      <AudioProvider>
        <StatsConsumer />
      </AudioProvider>
    );

    await waitFor(() => {
      expect(screen.getByTestId('listeners').textContent).toBe('1');
      expect(screen.getByTestId('plays-1').textContent).toBe('4');
    });

    // First play sends "play"
    await act(async () => {
      screen.getByText('Play Track').click();
      await Promise.resolve();
    });
    expect(sentEvents.filter((e) => e.action === 'play')).toHaveLength(1);
    expect(screen.getByTestId('plays-1').textContent).toBe('5');
    expect(screen.getByTestId('listeners').textContent).toBe('2');

    // Pause sends "leave"
    await act(async () => {
      screen.getByText('Pause Track').click();
      await Promise.resolve();
    });
    expect(sentEvents.filter((e) => e.action === 'leave')).toHaveLength(1);

    // Resuming same track sends "heartbeat" instead of incrementing play again
    await act(async () => {
      screen.getByText('Play Track').click();
      await Promise.resolve();
    });
    expect(sentEvents.filter((e) => e.action === 'play')).toHaveLength(1);
    expect(sentEvents.filter((e) => e.action === 'heartbeat')).toHaveLength(1);

    // Close sends "leave"
    await act(async () => {
      screen.getByText('Close Track').click();
      await Promise.resolve();
    });
    expect(sentEvents.filter((e) => e.action === 'leave')).toHaveLength(2);

    fetchSpy.mockRestore();
  });

  it('handles shuffle navigation, repeat-all wraparound, prevTrack restart > 3s, play rejection, and queue edge cases', async () => {
    function EdgeTester() {
      const {
        currentTrack,
        queue,
        queueIndex,
        audioError,
        playCollection,
        nextTrack,
        prevTrack,
        toggleShuffle,
        cycleRepeatMode,
        moveQueueItem,
        removeFromQueue,
        playTrack,
      } = useAudio();
      const tracks = [
        { id: 'e1', mixTitle: 'One', mp3Url: 'https://test.com/e1.mp3' },
        { id: 'e2', mixTitle: 'Two', mp3Url: 'https://test.com/e2.mp3' },
        { id: 'e3', mixTitle: 'Three', mp3Url: 'https://test.com/e3.mp3' },
      ];
      return (
        <div>
          <span data-testid="e-title">{currentTrack?.mixTitle || 'none'}</span>
          <span data-testid="e-len">{queue.length}</span>
          <span data-testid="e-idx">{queueIndex}</span>
          <span data-testid="e-err">{audioError ? 'err' : 'ok'}</span>
          <button onClick={() => playCollection(tracks, 0)}>Load 3</button>
          <button onClick={() => playCollection([], 0)}>Load Empty</button>
          <button onClick={() => nextTrack(true)}>Auto Next</button>
          <button onClick={() => nextTrack(false)}>Manual Next</button>
          <button onClick={() => prevTrack()}>Prev</button>
          <button onClick={toggleShuffle}>Shuffle</button>
          <button onClick={cycleRepeatMode}>Repeat</button>
          <button onClick={() => moveQueueItem(-1, 5)}>Bad Move</button>
          <button onClick={() => moveQueueItem(0, 2)}>Move Current</button>
          <button onClick={() => removeFromQueue(0)}>Remove First</button>
          <button onClick={() => playTrack(tracks[0])}>Play Direct</button>
        </div>
      );
    }

    const { container } = render(
      <AudioProvider>
        <EdgeTester />
      </AudioProvider>
    );
    const audio = container.querySelector('audio');

    // Empty collection & next/prev on empty queue are safe no-ops
    act(() => {
      screen.getByText('Load Empty').click();
      screen.getByText('Manual Next').click();
      screen.getByText('Prev').click();
      screen.getByText('Bad Move').click();
    });
    expect(screen.getByTestId('e-len').textContent).toBe('0');

    // Load 3 tracks, test prevTrack when currentTime > 3 restarts track instead of moving back
    act(() => {
      screen.getByText('Load 3').click();
    });
    Object.defineProperty(audio, 'currentTime', { value: 12, writable: true, configurable: true });
    act(() => {
      screen.getByText('Prev').click();
    });
    expect(screen.getByTestId('e-title').textContent).toBe('One');
    expect(audio.currentTime).toBe(0);

    // Enable repeat-all and wrap backwards from index 0 -> index 2, then forwards to 0
    act(() => {
      screen.getByText('Repeat').click(); // all
    });
    act(() => {
      screen.getByText('Prev').click();
    });
    expect(screen.getByTestId('e-title').textContent).toBe('Three');

    act(() => {
      screen.getByText('Auto Next').click();
    });
    expect(screen.getByTestId('e-title').textContent).toBe('One');

    // Shuffle nextTrack picks another index
    act(() => {
      screen.getByText('Shuffle').click();
      screen.getByText('Manual Next').click();
    });
    expect(screen.getByTestId('e-len').textContent).toBe('3');

    // Move current item & remove item
    act(() => {
      screen.getByText('Move Current').click();
      screen.getByText('Remove First').click();
    });
    expect(screen.getByTestId('e-len').textContent).toBe('2');

    // Rejected play() sets audioError gracefully
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const playSpy = vi
      .spyOn(window.HTMLMediaElement.prototype, 'play')
      .mockRejectedValueOnce(new Error('NotAllowedError'));
    await act(async () => {
      screen.getByText('Play Direct').click();
      await Promise.resolve();
    });
    expect(screen.getByTestId('e-err').textContent).toBe('err');
    playSpy.mockRestore();
    errSpy.mockRestore();
  });
});
