import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import DJToolsPage from '@/app/dj-tools/page';
import BPMCounterPage from '@/app/dj-tools/bpm-counter/page';
import BPMCounterTool from '@/components/BPMCounterTool';

describe('BPM Counter Pages & BPMCounterTool Component', () => {
  let nowSpy;
  let fakeNow = 10000;
  const originalAudioContext = window.AudioContext;

  beforeEach(() => {
    fakeNow = 10000;
    nowSpy = vi.spyOn(performance, 'now').mockImplementation(() => fakeNow);

    // Mock Web Audio API for metronome audition tests
    window.AudioContext = class MockAudioContext {
      constructor() {
        this.state = 'running';
        this.currentTime = 0;
        this.destination = {};
      }
      resume() {
        return Promise.resolve();
      }
      close() {
        return Promise.resolve();
      }
      createOscillator() {
        return {
          type: 'triangle',
          frequency: { value: 800 },
          connect: vi.fn(),
          start: vi.fn(),
          stop: vi.fn(),
        };
      }
      createGain() {
        return {
          gain: {
            setValueAtTime: vi.fn(),
            exponentialRampToValueAtTime: vi.fn(),
          },
          connect: vi.fn(),
        };
      }
    };
  });

  afterEach(() => {
    nowSpy.mockRestore();
    window.AudioContext = originalAudioContext;
  });

  it('renders Tool 02 BPM Counter and quick-tap widget on the DJ Tools hub page', () => {
    render(<DJToolsPage />);

    expect(screen.getByRole('heading', { name: 'BPM Counter' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Open BPM Counter/i })).toHaveAttribute(
      'href',
      '/dj-tools/bpm-counter'
    );

    // Quick-tap widget measures 120 BPM from two taps 500ms apart
    const quickTapBtn = screen.getByRole('button', { name: /TAP BEAT/i });
    fireEvent.click(quickTapBtn);
    fakeNow += 500;
    fireEvent.click(quickTapBtn);

    expect(screen.getByText('120.0 BPM')).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /Calculate Pitch % & Delay ms for 120 BPM/i })
    ).toHaveAttribute('href', '/dj-tools/bpm-counter?bpm=120');

    // Reset clears quick tap measurement
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(screen.getByText('---.- BPM')).toBeInTheDocument();
  });

  it('renders dedicated BPM Counter page wrapper and workspace', () => {
    render(<BPMCounterPage />);

    expect(
      screen.getByAltText(/Seattle skyline and Puget Sound backdrop for Natural Selection BPM Counter/i)
    ).toBeInTheDocument();
    expect(screen.getByTestId('active-bpm-display')).toHaveTextContent('120.00');
  });

  it('measures tapped BPM via mouse and keyboard shortcuts, switches windows, and resets', () => {
    render(<BPMCounterTool />);

    const tapPad = screen.getByLabelText('Tap tempo pad');
    expect(tapPad).toHaveFocus();

    // Tapping Space immediately on the focused tap pad starts counting
    fireEvent.keyDown(tapPad, { key: ' ', code: 'Space' });
    expect(screen.getByText(/Tap at least one more beat/i)).toBeInTheDocument();

    fakeNow += 480;
    fireEvent.keyDown(tapPad, { key: ' ', code: 'Space' });
    expect(screen.getByTestId('active-bpm-display')).toHaveTextContent('125.00');

    // Trigger 3rd and 4th beats via mouse click and T shortcut
    fakeNow += 480;
    fireEvent.click(tapPad);
    fakeNow += 480;
    fireEvent.keyDown(window, { key: 't', code: 'KeyT' });

    expect(screen.getByTestId('active-bpm-display')).toHaveTextContent('125.00');
    expect(screen.getByText('100%')).toBeInTheDocument();

    // Switch averaging window options & auto-reset checkbox
    const rolling8Btn = screen.getByRole('button', { name: 'Rolling 8' });
    fireEvent.click(rolling8Btn);
    fireEvent.click(screen.getByRole('button', { name: 'All Taps' }));
    fireEvent.click(screen.getByLabelText(/Auto-reset after 3s pause/i));

    // Typing inside an input, pressing modifier shortcuts, or pressing Space on another button does not trigger tap pad
    const refInput = screen.getByLabelText(/Direct Reference BPM/i);
    fireEvent.keyDown(refInput, { key: 't', code: 'KeyT' });
    fireEvent.keyDown(window, { key: 't', code: 'KeyT', metaKey: true });
    fireEvent.keyDown(rolling8Btn, { key: ' ', code: 'Space' });

    // Typing a reference BPM while taps are active clears tap mode cleanly
    fireEvent.change(refInput, { target: { value: '126' } });
    expect(screen.getByTestId('active-bpm-display')).toHaveTextContent('126.00');

    // Tap again and reset via the Reset button; focus returns to the tap pad
    fakeNow += 500;
    fireEvent.click(tapPad);
    const resetBtn = screen.getByRole('button', { name: 'Reset' });
    resetBtn.focus();
    expect(resetBtn).toHaveFocus();
    fireEvent.click(resetBtn);
    expect(screen.getByTestId('active-bpm-display')).toHaveTextContent('126.00');
    expect(tapPad).toHaveFocus();
  });

  it('supports presets, direct reference BPM input, pitch calculator, virtual fader, metronome, copy, and crate scratchpad', async () => {
    vi.useFakeTimers();
    window.localStorage.setItem(
      'ns-bpm-counter-log',
      JSON.stringify([
        {
          id: 'saved-1',
          label: 'Preloaded Dubplate',
          bpm: 140,
          roundedBpm: 140,
          genre: 'UK Garage / Dubstep / Bass Music',
        },
      ])
    );

    Object.assign(navigator, {
      clipboard: { writeText: vi.fn().mockResolvedValue(undefined) },
    });

    const { unmount } = render(<BPMCounterTool />);
    expect(screen.getByText('Preloaded Dubplate')).toBeInTheDocument();

    // Select 174 Drum & Bass preset
    fireEvent.click(screen.getByRole('button', { name: /174 · Drum & Bass/i }));
    expect(screen.getByTestId('active-bpm-display')).toHaveTextContent('174.00');

    // Click Half-Time multiplier card (87 BPM) to send to Target BPM, then Use Counter
    fireEvent.click(screen.getByRole('button', { name: /Half-Time/i }));
    expect(screen.getByLabelText(/Master Deck \(Target BPM\)/i)).toHaveValue(87);
    expect(screen.getByTestId('required-pitch-percent')).toHaveTextContent('-50.00%');
    fireEvent.click(screen.getByRole('button', { name: 'Use Counter' }));
    expect(screen.getByLabelText(/Master Deck \(Target BPM\)/i)).toHaveValue(174);

    // Enter direct reference BPM 125 and Target BPM 128 -> +2.40%
    fireEvent.change(screen.getByLabelText(/Direct Reference BPM/i), {
      target: { value: '125' },
    });
    fireEvent.change(screen.getByLabelText(/Master Deck \(Target BPM\)/i), {
      target: { value: '128' },
    });
    expect(screen.getByTestId('required-pitch-percent')).toHaveTextContent('+2.40%');

    // Override Source BPM manually and re-sync with counter
    fireEvent.change(screen.getByLabelText(/Incoming Record \(Source BPM\)/i), {
      target: { value: '120' },
    });
    expect(screen.getByTestId('required-pitch-percent')).toHaveTextContent('+6.67%');
    fireEvent.click(screen.getByRole('button', { name: 'Sync Counter' }));
    expect(screen.getByTestId('required-pitch-percent')).toHaveTextContent('+2.40%');

    // Virtual pitch fader range & slider & quartz lock
    fireEvent.click(screen.getByRole('button', { name: '±16%' }));
    const slider = screen.getByLabelText('Virtual pitch fader percentage');
    fireEvent.change(slider, { target: { value: '4' } });
    expect(screen.getByText('130.00 BPM')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '0% Quartz Lock' }));
    expect(screen.getByText('125.00 BPM')).toBeInTheDocument();

    // Audition Click toggle on, advance Web Audio metronome ticks, and stop
    const clickBtn = screen.getByRole('button', { name: /▶ Audition Click/i });
    fireEvent.click(clickBtn);
    expect(screen.getByRole('button', { name: /■ Stop Click/i })).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    fireEvent.click(screen.getByRole('button', { name: /■ Stop Click/i }));

    // Copy BPM button & timer expiry
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Copy BPM' }));
    });
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('125');
    expect(screen.getByRole('button', { name: 'Copied BPM!' })).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(1700);
    });
    expect(screen.getByRole('button', { name: 'Copy BPM' })).toBeInTheDocument();

    // Log two tracks to Crate BPM Scratchpad, route to Source/Target, remove & clear
    const noteInput = screen.getByLabelText(/Track or record label note/i);
    fireEvent.change(noteInput, { target: { value: 'White Label A1' } });
    fireEvent.submit(noteInput.closest('form'));
    expect(screen.getByText('White Label A1')).toBeInTheDocument();

    // Log another unnamed entry
    fireEvent.change(screen.getByLabelText(/Direct Reference BPM/i), {
      target: { value: '130' },
    });
    fireEvent.submit(noteInput.closest('form'));
    expect(screen.getByText('Crate Check #3')).toBeInTheDocument();

    // Route White Label A1 (125 BPM) to Source and Crate Check #3 (130 BPM) to Target
    const sourceButtons = screen.getAllByRole('button', { name: '→ Source' });
    const targetButtons = screen.getAllByRole('button', { name: '→ Target' });
    fireEvent.click(sourceButtons[1]); // White Label A1
    fireEvent.click(targetButtons[0]); // Crate Check #3
    expect(screen.getByTestId('required-pitch-percent')).toHaveTextContent('+4.00%');

    // Remove single item then clear scratchpad
    fireEvent.click(screen.getByRole('button', { name: 'Remove White Label A1' }));
    expect(screen.queryByText('White Label A1')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Clear Scratchpad' }));
    expect(screen.getByText(/No tempos logged yet/i)).toBeInTheDocument();

    unmount();
    vi.useRealTimers();
  });

  it('shows pinned sticky BPM + Tap bar when primary console scrolls out of view', () => {
    const originalIO = window.IntersectionObserver;
    let observerCallback;
    window.IntersectionObserver = class MockIntersectionObserver {
      constructor(cb) {
        observerCallback = cb;
      }
      observe() {}
      disconnect() {}
    };

    try {
      render(<BPMCounterTool />);

      // Not shown while primary console is in view
      expect(
        screen.queryByRole('region', { name: /Pinned BPM readout and quick tap/i })
      ).not.toBeInTheDocument();

      // Simulate scrolling past the primary console
      act(() => {
        observerCallback([{ isIntersecting: false }]);
      });

      const pinnedBar = screen.getByRole('region', {
        name: /Pinned BPM readout and quick tap/i,
      });
      expect(pinnedBar).toBeInTheDocument();

      // Tapping from the pinned bar measures 125.00 BPM
      const pinnedTapBtn = screen.getByRole('button', { name: /^TAP/ });
      fireEvent.click(pinnedTapBtn);
      fakeNow += 480;
      fireEvent.click(pinnedTapBtn);

      expect(screen.getByTestId('active-bpm-display')).toHaveTextContent('125.00');

      // Resetting from the pinned bar works
      fireEvent.click(
        screen.getByRole('button', { name: /Reset tempo from pinned bar/i })
      );
      expect(screen.getByTestId('active-bpm-display')).toHaveTextContent('120.00');

      // Scrolling back up hides the pinned bar
      act(() => {
        observerCallback([{ isIntersecting: true }]);
      });
      expect(
        screen.queryByRole('region', { name: /Pinned BPM readout and quick tap/i })
      ).not.toBeInTheDocument();
    } finally {
      window.IntersectionObserver = originalIO;
    }
  });
});
