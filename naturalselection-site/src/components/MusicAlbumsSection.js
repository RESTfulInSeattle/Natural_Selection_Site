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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 theme-card-glass rounded-2xl px-4 sm:px-6 py-4">
        <div>
          <h2 className="text-lg sm:text-xl font-bold theme-heading">
            Natural Selection Albums
          </h2>
          <p className="text-xs sm:text-sm theme-muted">
            Stream directly or listen on SoundCloud, Spotify, Apple Music, and Amazon Music
          </p>
        </div>
        <Link
          href="/music-player?source=music"
          className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold brand-btn-glass text-center shrink-0"
        >
          Open in Music Player →
        </Link>
      </div>

      <div className="grid md:grid-cols-2 gap-8">
        {naturalSelectionAlbums.map((album) => (
          <AlbumPlayerCard key={album.id} collection={album} />
        ))}
      </div>
    </div>
  );
}
