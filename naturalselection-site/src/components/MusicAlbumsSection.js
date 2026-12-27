'use client';

import { useEffect, useMemo } from 'react';
import AlbumPlayerCard from './AlbumPlayerCard';
import { naturalSelectionAlbums } from '@/data/albums';
import { mergeCatalogCollections } from '@/data/mediaCatalog';
import { useAudio } from '@/context/AudioContext';

export default function MusicAlbumsSection() {
  const { registerPageTracks, customTracks = [] } = useAudio();

  const albums = useMemo(() => {
    const customMusic = customTracks.filter((t) => t?.sourceSection === 'music');
    const base = naturalSelectionAlbums.map((album) => ({
      ...album,
      collectionType: 'Album',
      sourceLabel: 'Natural Selection Music',
    }));
    return mergeCatalogCollections(base, customMusic);
  }, [customTracks]);

  const albumTracks = useMemo(
    () => albums.flatMap((a) => a.tracks || []),
    [albums]
  );

  useEffect(() => {
    if (albumTracks.length > 0) {
      registerPageTracks?.({
        title: 'Natural Selection Music — Albums',
        route: '/music',
        tracks: albumTracks,
      });
    }
  }, [registerPageTracks, albumTracks]);

  return (
    <div className="mb-16 space-y-8">
      <div className="grid md:grid-cols-2 gap-8">
        {albums.map((album) => (
          <AlbumPlayerCard key={album.id} collection={album} />
        ))}
      </div>
    </div>
  );
}
