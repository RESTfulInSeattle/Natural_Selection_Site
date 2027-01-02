'use client';

import { useState } from 'react';
import Image from 'next/image';
import { useAudio } from '@/context/AudioContext';
import { SHOW_PLAY_COUNTS, formatPlayCount, getTrackAnalyticsId } from '@/lib/audioStats';
import { getTrackDownloadProps } from '@/data/mediaConfig';
import StreamingPlatformLinks from './StreamingPlatformLinks';
import { SoundCloudPlayer, SpotifyPlayer, AppleMusicPlayer } from './MusicPlayers';

export default function AlbumPlayerCard({ collection }) {
  const { currentTrack, isPlaying, playCollection, addToQueue, playCounts = {}, getPlayCount, trackDownload } = useAudio();
  const [artworkError, setArtworkError] = useState(false);
  const [showEmbeds, setShowEmbeds] = useState(
    !collection.tracks || collection.tracks.length === 0
  );

  const tracks = collection.tracks || [];
  const hasEmbeds = Boolean(
    collection.embedIds?.soundcloudPlaylistId ||
      collection.embedIds?.soundcloudPlaylistUrn ||
      collection.embedIds?.spotifyAlbumId ||
      collection.embedIds?.appleMusicAlbumId
  );

  return (
    <div id={collection.id} className="theme-card-glass rounded-2xl p-4 sm:p-8 flex flex-col gap-6 overflow-hidden">
      {/* Header: Artwork + Metadata + Play/Queue Controls */}
      <div className="flex flex-col sm:flex-row gap-5 items-start">
        <div className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-2xl overflow-hidden bg-slate-200 dark:bg-slate-800 border border-slate-200/70 dark:border-white/10 shrink-0 shadow-md">
          {!artworkError && collection.artworkUrl ? (
            <Image
              src={collection.artworkUrl}
              alt={`${collection.title} cover artwork`}
              fill
              sizes="128px"
              className="object-cover"
              onError={() => setArtworkError(true)}
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 p-2 text-center">
              <span className="text-3xl mb-1">💿</span>
              <span className="text-[10px] font-medium truncate w-full">{collection.title}</span>
            </div>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            {collection.badge && (
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-900/10 dark:bg-white/15 theme-heading">
                {collection.badge}
              </span>
            )}
            {collection.releaseYear && (
              <span className="text-xs font-mono theme-muted">{collection.releaseYear}</span>
            )}
            {collection.genre && (
              <span className="text-xs theme-muted">• {collection.genre}</span>
            )}
          </div>

          <h2 className="text-2xl font-bold theme-heading leading-tight">
            {collection.title}
          </h2>
          <p className="text-sm font-semibold theme-muted mt-0.5">
            {collection.artistName}
          </p>
          {collection.description && (
            <p className="text-xs sm:text-sm theme-body mt-2 leading-relaxed">
              {collection.description}
            </p>
          )}

          {/* Action Buttons */}
          {tracks.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 mt-4">
              <button
                onClick={() => playCollection(tracks, 0)}
                className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold brand-btn-glass"
              >
                ▶ Play {collection.collectionType || 'Album'}
              </button>
              <button
                onClick={() => addToQueue(tracks)}
                className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold theme-card-subtle theme-heading hover:bg-slate-900/10 dark:hover:bg-white/10 transition-colors"
              >
                + Add to Queue
              </button>
            </div>
          )}
        </div>
      </div>

      {/* S3 Tracklist (when tracks are populated) */}
      {tracks.length > 0 ? (
        <div className="rounded-xl theme-card-subtle border border-slate-200/80 dark:border-white/10 divide-y divide-slate-200/70 dark:divide-white/10">
          {tracks.map((track, idx) => {
            const isCurrent =
              currentTrack &&
              (currentTrack.id === track.id || currentTrack.mp3Url === track.mp3Url);
            return (
              <div
                key={track.id}
                className={`px-3 py-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 sm:gap-3 ${
                  isCurrent ? 'bg-slate-900/5 dark:bg-white/10' : ''
                }`}
              >
                <button
                  onClick={() => playCollection(tracks, idx)}
                  className="flex items-center gap-3 min-w-0 text-left flex-1 group"
                >
                  <span className="w-6 text-xs font-mono theme-muted shrink-0">
                    {isCurrent && isPlaying ? '▶' : String(track.trackNumber || idx + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold theme-heading truncate group-hover:opacity-75">
                      {track.mixTitle}
                    </p>
                    {track.artistName && track.artistName !== collection.artistName && (
                      <p className="text-xs theme-muted truncate">{track.artistName}</p>
                    )}
                  </div>
                </button>

                <div className="flex items-center gap-2 shrink-0">
                  {SHOW_PLAY_COUNTS && (
                    <span className="text-[11px] font-mono theme-muted hidden sm:inline">
                      {formatPlayCount(
                        getPlayCount
                          ? getPlayCount(track)
                          : (getTrackAnalyticsId(track) ? playCounts[getTrackAnalyticsId(track)] || 0 : 0)
                      )}
                    </span>
                  )}
                  {track.durationLabel && (
                    <span className="text-xs font-mono theme-muted hidden sm:inline">
                      {track.durationLabel}
                    </span>
                  )}
                  <button
                    onClick={() => addToQueue(track)}
                    className="px-2 py-1 rounded-lg text-xs theme-muted hover:theme-heading hover:bg-slate-900/5 dark:hover:bg-white/10"
                    title="Add track to queue"
                  >
                    + Queue
                  </button>
                  {(() => {
                    const dl = getTrackDownloadProps(track);
                    if (!dl.available) return null;
                    return (
                      <a
                        href={dl.href}
                        onClick={() => trackDownload?.(track)}
                        download={dl.download}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 rounded-lg theme-muted hover:theme-heading hover:bg-slate-900/5 dark:hover:bg-white/10"
                        title={`Download ${dl.filename}`}
                        aria-label={`Download ${track.mixTitle}`}
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                        </svg>
                      </a>
                    );
                  })()}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl theme-card-subtle border border-dashed border-slate-300 dark:border-white/15 px-4 py-3 text-xs theme-muted">
          S3 streaming &amp; free MP3 downloads are ready for track metadata in{' '}
          <code className="font-mono">{collection.s3Prefix}/</code>. Stream on the platforms below in the meantime.
        </div>
      )}

      {/* External Streaming Platforms */}
      <div className="space-y-3 pt-2 border-t border-slate-200/70 dark:border-white/10">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider theme-muted">
            Stream on Platforms
          </span>
          {hasEmbeds && (
            <button
              onClick={() => setShowEmbeds((prev) => !prev)}
              className="text-xs font-semibold theme-heading hover:opacity-75 transition-opacity"
            >
              {showEmbeds ? 'Hide Embedded Players ▲' : 'Show Embedded Players ▼'}
            </button>
          )}
        </div>

        <StreamingPlatformLinks links={collection.externalLinks} />

        {showEmbeds && hasEmbeds && (
          <div className="space-y-4 pt-3">
            {collection.embedIds?.soundcloudPlaylistId && (
              <SoundCloudPlayer
                playlistId={collection.embedIds.soundcloudPlaylistId}
                title="Full Album - SoundCloud"
              />
            )}
            {collection.embedIds?.soundcloudPlaylistUrn && (
              <iframe
                width="100%"
                height="300"
                scrolling="no"
                frameBorder="no"
                allow="autoplay"
                src={`https://w.soundcloud.com/player/?url=https%3A//api.soundcloud.com/playlists/${collection.embedIds.soundcloudPlaylistUrn}&color=%23ff5500&auto_play=false&hide_related=false&show_comments=true&show_user=true&show_reposts=false&show_teaser=true&visual=true`}
                className="rounded-lg"
                title={`${collection.title} on SoundCloud`}
              />
            )}
            {collection.embedIds?.spotifyAlbumId && (
              <SpotifyPlayer
                albumId={collection.embedIds.spotifyAlbumId}
                title="Stream on Spotify"
              />
            )}
            {collection.embedIds?.appleMusicAlbumId && (
              <AppleMusicPlayer
                albumId={collection.embedIds.appleMusicAlbumId}
                title="Listen on Apple Music"
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
