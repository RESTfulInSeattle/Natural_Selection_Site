import { describe, it, expect } from 'vitest';
import React from 'react';
import { render, screen, act } from '@testing-library/react';
import HomeFeaturedListen from '@/components/HomeFeaturedListen';
import { AudioProvider } from '@/context/AudioContext';

describe('HomeFeaturedListen component', () => {
  it('renders featured tracks and triggers play, play collection, and add to queue', () => {
    render(
      <AudioProvider>
        <HomeFeaturedListen />
      </AudioProvider>
    );

    expect(screen.getByText('Listen on this site')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Open Music Player/i })).toHaveAttribute('href', '/music-player');

    // Play Featured collection
    act(() => {
      screen.getByRole('button', { name: /Play Featured/i }).click();
    });

    // Play an individual track and add to queue
    const playButtons = screen.getAllByRole('button', { name: /Play/i });
    const individualPlayBtn = playButtons.find((btn) => !btn.textContent.includes('Featured'));
    if (individualPlayBtn) {
      act(() => {
        individualPlayBtn.click();
      });
    }

    const queueButtons = screen.getAllByTitle('Add to Queue');
    act(() => {
      queueButtons[0].click();
    });

    expect(screen.getByText('Playing')).toBeInTheDocument();
  });
});
