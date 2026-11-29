import { describe, it, expect } from 'vitest';
import React from 'react';
import { render, screen, act } from '@testing-library/react';
import AlbumPlayerCard from '@/components/AlbumPlayerCard';
import { AudioProvider } from '@/context/AudioContext';

const sampleAlbum = {
  id: 'sample-album',
  title: 'Sample Album',
  artistName: 'Clayton and Fulcrum',
  releaseYear: 2004,
  genre: 'Soul',
  collectionType: 'Album',
  s3Prefix: 'music/albums/sample-album',
  artworkUrl: 'https://test.com/cover.jpg',
  description: 'Sample album description.',
  externalLinks: {
    soundcloud: 'https://soundcloud.com/naturalselection',
    spotify: 'https://open.spotify.com/album/35mVsGO3cS1LAL0PlwfIkg',
    appleMusic: 'https://music.apple.com/us/album/the-soul-purpose/49523137',
    amazonMusic: 'https://music.amazon.com/albums/B0013R29W6',
  },
  embedIds: {
    spotifyAlbumId: '35mVsGO3cS1LAL0PlwfIkg',
  },
  tracks: [
    {
      id: 'sample-1',
      trackNumber: 1,
      mixTitle: 'Soul Intro',
      artistName: 'Clayton and Fulcrum',
      durationLabel: '3:45',
      mp3Url: 'https://test.com/01.mp3',
      downloadUrl: 'https://test.com/01.mp3',
    },
    {
      id: 'sample-2',
      trackNumber: 2,
      mixTitle: 'City Lights',
      artistName: 'Clayton and Fulcrum',
      durationLabel: '4:10',
      mp3Url: 'https://test.com/02.mp3',
      downloadUrl: 'https://test.com/02.mp3',
    },
  ],
};

describe('AlbumPlayerCard component', () => {
  it('renders album tracks, play/queue actions, DSP links, and embed toggle', () => {
    render(
      <AudioProvider>
        <AlbumPlayerCard collection={sampleAlbum} />
      </AudioProvider>
    );

    expect(screen.getByText('Sample Album')).toBeInTheDocument();
    expect(screen.getByText('Soul Intro')).toBeInTheDocument();
    expect(screen.getByText('City Lights')).toBeInTheDocument();
    expect(screen.getByText('Amazon Music')).toBeInTheDocument();

    act(() => {
      screen.getByText(/Play Album/i).click();
      screen.getByText('+ Add to Queue').click();
      screen.getByText(/Show Embedded Players/i).click();
    });

    expect(screen.getByText(/Hide Embedded Players/i)).toBeInTheDocument();
  });
});
