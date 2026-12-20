'use client';

import { useEffect } from 'react';
import Image from 'next/image';
import AlbumPlayerCard from './AlbumPlayerCard';
import { SoundCloudPlayer } from './MusicPlayers';
import { naturalSelectionAlbums, allAlbumTracks } from '@/data/albums';
import {
  CLAYTON_FULCRUM_LINKS,
  claytonAndFulcrumSoundCloudPlaylists,
  claytonAndFulcrumDiscography,
} from '@/data/claytonAndFulcrumData';
import { useAudio } from '@/context/AudioContext';

export default function ClaytonAndFulcrumReleases() {
  const { registerPageTracks } = useAudio();

  useEffect(() => {
    if (allAlbumTracks.length > 0) {
      registerPageTracks?.({
        title: 'Clayton & Fulcrum — Releases',
        route: '/clayton-and-fulcrum#releases',
        tracks: allAlbumTracks,
      });
    }
  }, [registerPageTracks]);

  return (
    <div className="theme-card-glass rounded-2xl p-4 sm:p-8 overflow-hidden space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-4 border-b border-slate-200/80 dark:border-slate-800 gap-3">
        <div>
          <h3 className="text-2xl font-bold theme-heading tracking-tight">
            Releases &amp; Discography
          </h3>
          <p className="text-sm theme-muted mt-1">
            Full studio albums streaming directly from S3 and major platforms, plus archival remixes and releases
          </p>
        </div>
        <a
          href={CLAYTON_FULCRUM_LINKS.soundcloud}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs text-orange-600 dark:text-orange-400 hover:underline font-semibold flex items-center gap-1 self-start sm:self-center"
        >
          <span>Clayton &amp; Fulcrum on SoundCloud</span>
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
          </svg>
        </a>
      </div>

      {/* Studio Albums (shared single source of truth from /music) */}
      <div className="grid md:grid-cols-2 gap-6">
        {naturalSelectionAlbums.map((album) => (
          <AlbumPlayerCard key={album.id} collection={album} />
        ))}
      </div>

      {/* SoundCloud Archive Playlists (from legacy site) */}
      <div className="space-y-4">
        <div>
          <h4 className="text-xl font-bold theme-heading tracking-tight">
            Remixes &amp; Free Downloads
          </h4>
          <p className="text-xs sm:text-sm theme-muted mt-0.5">
            Archival playlists from the original Clayton &amp; Fulcrum website
          </p>
        </div>
        <div className="grid md:grid-cols-2 gap-6">
          {claytonAndFulcrumSoundCloudPlaylists.map((playlist) => (
            <div
              key={playlist.id}
              className="theme-card-subtle rounded-2xl p-4 sm:p-5 border border-slate-200/80 dark:border-white/10"
            >
              <div className="flex items-start justify-between gap-2 mb-3">
                <div>
                  <h5 className="theme-heading font-bold text-base">{playlist.title}</h5>
                  <p className="text-xs theme-muted mt-0.5">{playlist.description}</p>
                </div>
                <a
                  href={playlist.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-orange-600 dark:text-orange-400 hover:underline font-semibold shrink-0"
                >
                  Open ↗
                </a>
              </div>
              <SoundCloudPlayer
                playlistId={playlist.id}
                title={`Clayton & Fulcrum — ${playlist.title}`}
                height="280"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Archival Discography (from legacy roster.htm) */}
      <div className="space-y-4 pt-2 border-t border-slate-200/80 dark:border-slate-800">
        <div>
          <h4 className="text-xl font-bold theme-heading tracking-tight">
            Full Release Archive (2003–2008)
          </h4>
          <p className="text-xs sm:text-sm theme-muted mt-0.5">
            Complete release history across Natural Selection Music, Om Records, Imperial Dub, Funk Weapons, and Dae Recordings
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {claytonAndFulcrumDiscography.map((item) => (
            <div
              key={item.id}
              className="theme-card-subtle rounded-xl p-3 border border-slate-200/80 dark:border-white/10 flex flex-col gap-3"
            >
              <div className="relative aspect-square w-full rounded-lg overflow-hidden bg-slate-200 dark:bg-slate-800">
                <Image
                  src={item.artwork}
                  alt={`${item.title} cover artwork`}
                  fill
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 250px"
                  className="object-cover"
                />
              </div>
              <div className="space-y-1 flex-1 flex flex-col">
                <p className="text-xs font-mono theme-muted">
                  {item.releaseDate} • {item.format}
                </p>
                <h5 className="text-sm font-semibold theme-heading leading-snug">
                  {item.title}
                </h5>
                <p className="text-xs theme-muted mt-auto pt-1">{item.label}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
