import { describe, it, expect } from 'vitest';
import React from 'react';
import { render, screen, act, fireEvent } from '@testing-library/react';
import TopLibraryDrawer from '@/components/TopLibraryDrawer';
import { AudioProvider, useAudio } from '@/context/AudioContext';

function DrawerHarness() {
  const { setLibraryOpen, registerPageTracks } = useAudio();
  return (
    <div>
      <button onClick={() => setLibraryOpen(true)}>Open Drawer</button>
      <button
        onClick={() =>
          registerPageTracks({
            title: 'Test Page Tracks',
            route: '/test',
            tracks: [
              {
                id: 'page-track-1',
                mixTitle: 'Page Track One',
                artistName: 'Test Artist',
                genre: 'House',
                mp3Url: 'https://test.com/page1.mp3',
              },
            ],
          })
        }
      >
        Register Page
      </button>
      <TopLibraryDrawer />
    </div>
  );
}

describe('TopLibraryDrawer component', () => {
  it('stays hidden until opened and supports tabs, search, queue, and Escape close', () => {
    render(
      <AudioProvider>
        <DrawerHarness />
      </AudioProvider>
    );

    expect(screen.queryByRole('dialog', { name: 'Music Library and Queue Controls' })).toBeNull();

    act(() => {
      screen.getByText('Register Page').click();
      screen.getByText('Open Drawer').click();
    });

    expect(screen.getByRole('dialog', { name: 'Music Library and Queue Controls' })).toBeInTheDocument();

    // Filter library by search
    const searchInput = screen.getByPlaceholderText(/Search mixes, tracks, albums, genres/i);
    fireEvent.change(searchInput, { target: { value: 'Disco' } });
    expect(screen.getByText('Natural Selection Disco')).toBeInTheDocument();

    // Filter to Natural Selection Albums (now shows populated album tracks)
    fireEvent.change(searchInput, { target: { value: '' } });
    act(() => {
      screen.getByText(/Natural Selection Albums/i).click();
    });
    expect(screen.getByText('We Like It Hot')).toBeInTheDocument();
    expect(screen.getByText('Loving The Sunshine')).toBeInTheDocument();

    // Reset filter to Catalog and search Disco to add to queue
    act(() => {
      screen.getByRole('button', { name: /Catalog/i }).click();
    });
    fireEvent.change(searchInput, { target: { value: 'Disco' } });

    // Add to queue and switch to Up Next tab
    const queueBtn = screen.getAllByTitle('Add to Queue')[0];
    act(() => {
      queueBtn.click();
    });

    act(() => {
      screen.getByText(/Up Next \(1\)/i).click();
    });
    expect(screen.getByText('Natural Selection Disco')).toBeInTheDocument();

    // Switch to On This Page tab
    act(() => {
      screen.getByText(/On This Page \(1\)/i).click();
    });
    expect(screen.getByText('Page Track One')).toBeInTheDocument();

    // Toggle Shuffle & Repeat
    act(() => {
      screen.getByTitle('Toggle Shuffle').click();
      screen.getByTitle('Cycle Repeat Mode').click();
    });
    expect(screen.getByText(/Shuffle On/i)).toBeInTheDocument();
    expect(screen.getByText(/Repeat: All/i)).toBeInTheDocument();

    // Close via Escape
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Music Library and Queue Controls' })).toBeNull();

    // Re-open, test Play All / Queue All on page tracks, empty search state, and clear queue
    act(() => {
      screen.getByText('Open Drawer').click();
    });
    fireEvent.click(screen.getByRole('button', { name: /▶ Play All/i }));
    fireEvent.click(screen.getByRole('button', { name: /\+ Queue All/i }));

    act(() => {
      screen.getByText(/Browse Library/i).click();
    });
    const search2 = screen.getByPlaceholderText(/Search mixes, tracks, albums, genres/i);
    fireEvent.change(search2, { target: { value: 'zzzz-no-match' } });
    fireEvent.change(search2, { target: { value: '' } });

    act(() => {
      screen.getByText(/Up Next/i).click();
    });
    const clearBtn = screen.queryByRole('button', { name: /Clear/i });
    if (clearBtn) fireEvent.click(clearBtn);
  });
});
