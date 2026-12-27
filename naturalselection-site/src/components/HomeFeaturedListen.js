'use client';

import { useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useAudio } from '@/context/AudioContext';
import { allCatalogTracks } from '@/data/mediaCatalog';
import { SHOW_PLAY_COUNTS, formatPlayCount, getTrackAnalyticsId } from '@/lib/audioStats';

export default function HomeFeaturedListen() {
  const {
    currentTrack,
    isPlaying,
    playTrack,
    addToQueue,
    playCollection,
    registerPageTracks,
    playCounts = {},
    getPlayCount,
    catalogTracks = allCatalogTracks,
  } = useAudio();

  const featured = useMemo(() => catalogTracks.slice(0, 4), [catalogTracks]);

  useEffect(() => {
    registerPageTracks?.({
      title: 'Featured Natural Selection Audio',
      route: '/',
      tracks: featured,
    });
  }, [registerPageTracks, featured]);

  if (featured.length === 0) return null;

  return (
    <div className="py-5">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="theme-card-glass rounded-2xl p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold theme-heading">
                Listen on this site
              </h2>
              <p className="text-sm theme-muted mt-1">
                Stream mixes and productions directly in the top player — free downloads across the catalog
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => playCollection(featured, 0)}
                className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold brand-btn-glass"
              >
                ▶ Play Featured
              </button>
              <Link
                href="/music-player"
                className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold theme-card-subtle theme-heading hover:bg-slate-900/10 dark:hover:bg-white/10 transition-colors"
              >
                Open Music Player →
              </Link>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {featured.map((track) => {
              const isCurrent =
                currentTrack &&
                (currentTrack.id === track.id || currentTrack.mp3Url === track.mp3Url);
              return (
                <div
                  key={track.id}
                  className="theme-card-subtle rounded-xl p-4 flex flex-col justify-between gap-3 border border-slate-200/80 dark:border-white/10"
                >
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider theme-muted">
                      {track.sourceLabel || track.genre}
                    </span>
                    <h3 className="text-sm font-bold theme-heading truncate mt-1">
                      {track.mixTitle}
                    </h3>
                    <p className="text-xs theme-muted truncate">{track.artistName}</p>
                    {SHOW_PLAY_COUNTS && (
                      <p className="text-[11px] font-mono theme-muted mt-0.5">
                        {formatPlayCount(
                          getPlayCount
                            ? getPlayCount(track)
                            : (getTrackAnalyticsId(track) ? playCounts[getTrackAnalyticsId(track)] || 0 : 0)
                        )}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => playTrack(track, featured)}
                      className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold ${
                        isCurrent ? 'brand-pill-active' : 'brand-btn-glass'
                      }`}
                    >
                      {isCurrent && isPlaying ? 'Playing' : '▶ Play'}
                    </button>
                    <button
                      onClick={() => addToQueue(track)}
                      className="py-1.5 px-2.5 rounded-lg text-xs theme-card theme-heading hover:bg-slate-900/5 dark:hover:bg-white/10"
                      title="Add to Queue"
                    >
                      + Queue
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
