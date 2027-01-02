import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import MixTracklist from '@/components/MixTracklist';

const sampleCues = [
  { time: '00:00', artist: 'Kerri Chandler', title: 'Rain', recordLabel: 'Nervous' },
  { time: '06:30', artist: 'Moodymann', title: 'Shades of Jae' },
  { time: '14:00', artist: 'Bicep', title: 'Glue' },
];

describe('MixTracklist component', () => {
  it('returns null when no valid cue points are provided', () => {
    const { container } = render(<MixTracklist cuePoints={[]} />);
    expect(container.firstChild).toBeNull();
  });

  it('toggles tracklist, highlights active cue, and seeks on click', () => {
    const onSelectCue = vi.fn();
    render(
      <MixTracklist
        cuePoints={sampleCues}
        currentTime={420}
        isCurrent
        isPlaying
        onSelectCue={onSelectCue}
      />
    );

    // Active cue badge should reflect 06:30 Moodymann - Shades of Jae
    expect(screen.getByTestId('active-cue-badge')).toHaveTextContent('6:30');
    expect(screen.getByTestId('active-cue-badge')).toHaveTextContent('Shades of Jae');

    // Expand tracklist
    const toggleBtn = screen.getByRole('button', { name: /Tracklist & Cue Points/i });
    fireEvent.click(toggleBtn);

    const thirdTrackBtn = screen.getByRole('listitem', { name: /Seek to 14:00/i });
    fireEvent.click(thirdTrackBtn);

    expect(onSelectCue).toHaveBeenCalledTimes(1);
    expect(onSelectCue.mock.calls[0][0]).toMatchObject({
      time: 840,
      title: 'Glue',
    });

    // Prev / Next Cue quick jump buttons
    fireEvent.click(screen.getByRole('button', { name: 'Previous cue point' }));
    expect(onSelectCue).toHaveBeenLastCalledWith(
      expect.objectContaining({ time: 0, title: 'Rain' })
    );

    fireEvent.click(screen.getByRole('button', { name: 'Next cue point' }));
    expect(onSelectCue).toHaveBeenLastCalledWith(
      expect.objectContaining({ time: 840, title: 'Glue' })
    );
  });
});
