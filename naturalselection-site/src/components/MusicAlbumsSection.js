'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import AlbumPlayerCard from './AlbumPlayerCard';
import { naturalSelectionAlbums, allAlbumTracks } from '@/data/albums';
import { useAudio } from '@/context/AudioContext';

export default function MusicAlbumsSection() {
  const { registerPageTracks } = useAudio();

  useEffect(() => {
    if (allAlbumTracks.length > 0) {
      registerPageTracks?.({
        title: 'Natural Selection Music — Albums',
        route: '/music',
        tracks: allAlbumTracks,
      });
    }
  }, [registerPageTracks]);

  return (
    <div className="mb-16 space-y-8">


      <div className="grid md:grid-cols-2 gap-8">
        {naturalSelectionAlbums.map((album) => (
          <AlbumPlayerCard key={album.id} collection={album} />
        ))}
      </div>
    </div>
  );
}
