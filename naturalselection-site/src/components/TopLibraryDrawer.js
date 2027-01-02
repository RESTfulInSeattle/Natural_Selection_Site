'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useAudio } from '@/context/AudioContext';
import { SHOW_PLAY_COUNTS, formatPlayCount, formatListenerLabel, getTrackAnalyticsId } from '@/lib/audioStats';
import StreamingPlatformLinks from './StreamingPlatformLinks';
import { getTrackDownloadProps } from '@/data/mediaConfig';
import {
  allCatalogTracks,
  allCatalogCollections,
  buildSourceCategories,
  filterCatalogTracks,
} from '@/data/mediaCatalog';

function TrackThumbnail({ src, alt }) {
  const [imgError, setImgError] = useState(false);

  if (!src || imgError) {
    return (
      <span className="flex items-center justify-center w-full h-full text-sm">
        🎧
      </span>
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes="36px"
      className="object-cover"
      onError={() => setImgError(true)}
    />
  );
}

export default function TopLibraryDrawer() {
  const {
    currentTrack,
    isPlaying,
    volume,
    isMuted,
    playbackRate,
    queue = [],
    queueIndex = -1,
    shuffle = false,
    repeatMode = 'off',
    pageCollection = null,
    isLibraryOpen = false,
    setLibraryOpen,
    playTrack,
    playCollection,
    addToQueue,
    removeFromQueue,
    moveQueueItem,
    clearQueue,
    togglePlayPause,
    toggleShuffle,
    cycleRepeatMode,
    setVolume,
    toggleMute,
    setPlaybackRate,
    playCounts = {},
    activeListeners = 0,
    getPlayCount,
    trackDownload,
    catalogTracks = allCatalogTracks,
    catalogCollections = allCatalogCollections,
  } = useAudio();

  const [activeTab, setActiveTab] = useState('library'); // 'queue' | 'library' | 'page'
  const [sourceFilter, setSourceFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const sourceCategories = useMemo(
    () => buildSourceCategories(catalogTracks),
    [catalogTracks]
  );

  useEffect(() => {
    if (!isLibraryOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setLibraryOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isLibraryOpen, setLibraryOpen]);

  const filteredTracks = useMemo(
    () => filterCatalogTracks({ source: sourceFilter, query: searchQuery }, catalogTracks),
    [sourceFilter, searchQuery, catalogTracks]
  );

  const filteredCollections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalogCollections.filter((col) => {
      if (sourceFilter !== 'all' && col.sourceSection !== sourceFilter) return false;
      if (!q) return true;
      return `${col.title} ${col.artistName} ${col.genre} ${col.description}`
        .toLowerCase()
        .includes(q);
    });
  }, [sourceFilter, searchQuery, catalogCollections]);

  if (!isLibraryOpen) return null;

  const speeds = [1, 1.25, 1.5];
  const cycleSpeed = () => {
    const nextIdx = (speeds.indexOf(playbackRate) + 1) % speeds.length;
    setPlaybackRate(speeds[nextIdx]);
  };

  return (
    <div
      className="absolute inset-x-0 top-full z-[60] px-2 sm:px-6 lg:px-8 pt-2 pointer-events-none"
      role="dialog"
      aria-label="Music Library and Queue Controls"
    >
      <div className="max-w-4xl mx-auto rounded-2xl bg-white dark:bg-[#0b0e15] border border-slate-900/12 dark:border-white/15 shadow-2xl backdrop-blur-2xl overflow-hidden pointer-events-auto">
        {/* Top Control Strip: Title, Close, and Playback Modes */}
        <div className="px-4 py-3 border-b border-slate-200/80 dark:border-white/10 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex items-center gap-2 min-w-0 order-1">
            <span className="text-xs font-bold uppercase tracking-wider theme-muted shrink-0">
              Library &amp; Transport
            </span>
            {activeListeners > 0 && (
              <span
                className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 shrink-0"
                aria-label={`${activeListeners} listening now`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" aria-hidden="true" />
                {formatListenerLabel(activeListeners)}
              </span>
            )}
            {currentTrack && (
              <span className="text-xs theme-heading font-semibold truncate max-w-[160px] sm:max-w-xs">
                • {currentTrack.mixTitle}
              </span>
            )}
          </div>

          <button
            onClick={() => setLibraryOpen(false)}
            className="p-1.5 rounded-lg theme-muted hover:theme-heading hover:bg-slate-900/5 dark:hover:bg-white/10 shrink-0 order-2 sm:order-3"
            aria-label="Close library drawer"
            title="Close"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>

          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap w-full sm:w-auto order-3 sm:order-2 sm:ml-auto">
            {currentTrack && (
              <button
                onClick={togglePlayPause}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold brand-btn-glass"
              >
                {isPlaying ? 'Pause' : 'Play'}
              </button>
            )}

            <button
              onClick={toggleShuffle}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors border ${
                shuffle
                  ? 'brand-pill-active border-transparent'
                  : 'theme-card-subtle theme-muted hover:theme-heading border-slate-200 dark:border-white/10'
              }`}
              title="Toggle Shuffle"
              aria-pressed={shuffle}
            >
              Shuffle {shuffle ? 'On' : 'Off'}
            </button>

            <button
              onClick={cycleRepeatMode}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors border ${
                repeatMode !== 'off'
                  ? 'brand-pill-active border-transparent'
                  : 'theme-card-subtle theme-muted hover:theme-heading border-slate-200 dark:border-white/10'
              }`}
              title="Cycle Repeat Mode"
            >
              Repeat: {repeatMode === 'one' ? '1' : repeatMode === 'all' ? 'All' : 'Off'}
            </button>

            <button
              onClick={cycleSpeed}
              className="px-2 py-1 rounded-lg text-xs font-mono theme-card-subtle theme-heading border border-slate-200 dark:border-white/10"
              title="Playback Speed"
            >
              {playbackRate}x
            </button>

            {/* Volume slider */}
            <div className="flex items-center gap-1.5 pl-1">
              <button
                onClick={toggleMute}
                className="p-1 theme-muted hover:theme-heading"
                aria-label={isMuted ? 'Unmute volume' : 'Mute volume'}
              >
                {isMuted || volume === 0 ? '🔇' : '🔊'}
              </button>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={isMuted ? 0 : volume}
                onChange={(e) => setVolume(parseFloat(e.target.value))}
                className="w-16 h-1 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-slate-900 dark:accent-white"
                aria-label="Master volume"
              />
            </div>
          </div>
        </div>

        {/* Drawer Tabs */}
        <div className="px-4 pt-3 pb-2 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/70 dark:border-white/10">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'library', label: `Browse Library (${catalogTracks.length})` },
              { id: 'queue', label: `Up Next (${queue.length})` },
              {
                id: 'page',
                label: `On This Page${pageCollection?.tracks?.length ? ` (${pageCollection.tracks.length})` : ''}`,
              },
            ].map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    isActive
                      ? 'brand-pill-active'
                      : 'theme-muted hover:theme-heading hover:bg-slate-900/5 dark:hover:bg-white/10'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <Link
            href="/music-player"
            onClick={() => setLibraryOpen(false)}
            className="text-xs font-semibold theme-heading hover:opacity-75 transition-opacity whitespace-nowrap"
          >
            Open Full Player →
          </Link>
        </div>

        {/* Drawer Body */}
        <div className="p-4 max-h-[60vh] overflow-y-auto">
          {activeTab === 'library' && (
            <div className="space-y-3">
              {/* Search & Source Filters */}
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search mixes, tracks, albums, genres..."
                  className="flex-1 px-3 py-1.5 rounded-xl text-xs sm:text-sm bg-slate-100/90 dark:bg-white/5 border border-slate-200 dark:border-white/10 theme-heading placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-400/40"
                />
                <button
                  onClick={() => playCollection(filteredTracks, 0)}
                  disabled={filteredTracks.length === 0}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold brand-btn-glass disabled:opacity-40 whitespace-nowrap"
                >
                  ▶ Play Filtered ({filteredTracks.length})
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {sourceCategories.map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => setSourceFilter(cat.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                      sourceFilter === cat.id
                        ? 'brand-pill-active'
                        : 'theme-card-subtle theme-muted hover:theme-heading'
                    }`}
                  >
                    {cat.icon} {cat.label}
                  </button>
                ))}
              </div>

              {/* Track List */}
              {filteredTracks.length > 0 ? (
                <div className="divide-y divide-slate-200/60 dark:divide-white/10">
                  {filteredTracks.map((track) => {
                    const isActive =
                      currentTrack &&
                      (currentTrack.id === track.id || currentTrack.mp3Url === track.mp3Url);
                    return (
                      <div
                        key={track.id}
                        className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="relative w-9 h-9 rounded-lg overflow-hidden bg-slate-200 dark:bg-slate-800 shrink-0">
                            <TrackThumbnail src={track.artworkUrl} alt={track.mixTitle} />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-semibold theme-heading truncate">
                              {track.mixTitle}
                            </p>
                            <p className="text-[11px] theme-muted truncate">
                              {track.artistName} • {track.sourceLabel || track.genre}
                              {SHOW_PLAY_COUNTS && (
                                <>
                                  {' '}•{' '}
                                  <span className="font-mono">
                                    {formatPlayCount(
                                      getPlayCount
                                        ? getPlayCount(track)
                                        : (getTrackAnalyticsId(track) ? playCounts[getTrackAnalyticsId(track)] || 0 : 0)
                                    )}
                                  </span>
                                </>
                              )}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={() => playTrack(track, filteredTracks)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                              isActive ? 'brand-pill-active' : 'brand-btn-glass'
                            }`}
                          >
                            {isActive && isPlaying ? 'Playing' : 'Play'}
                          </button>
                          <button
                            onClick={() => addToQueue(track)}
                            className="px-2 py-1 rounded-lg text-xs theme-card-subtle theme-heading hover:bg-slate-900/10 dark:hover:bg-white/10"
                            title="Add to Queue"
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
                                className="p-1.5 rounded-lg theme-muted hover:theme-heading"
                                title={`Download ${dl.filename}`}
                                aria-label={`Download ${track.mixTitle}`}
                              >
                                ⬇
                              </a>
                            );
                          })()}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : filteredCollections.length > 0 ? (
                <div className="space-y-3 pt-1">
                  <p className="text-xs theme-muted">
                    Individual S3 track filenames are not yet listed for these collections — stream on DSPs or open the collection page:
                  </p>
                  <div className="grid sm:grid-cols-2 gap-3">
                    {filteredCollections.map((col) => (
                      <div
                        key={col.id}
                        className="p-3.5 rounded-xl theme-card-subtle border border-slate-200/80 dark:border-white/10 space-y-2.5"
                      >
                        <div className="flex items-center gap-3">
                          <div className="relative w-10 h-10 rounded-lg overflow-hidden bg-slate-200 dark:bg-slate-800 shrink-0">
                            <TrackThumbnail src={col.artworkUrl} alt={col.title} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs sm:text-sm font-bold theme-heading truncate">
                              {col.title}
                            </p>
                            <p className="text-[11px] theme-muted truncate">
                              {col.artistName}
                              {col.releaseYear ? ` • ${col.releaseYear}` : ''}
                            </p>
                          </div>
                          <Link
                            href={col.sourceRoute}
                            onClick={() => setLibraryOpen(false)}
                            className="text-xs font-semibold theme-heading hover:opacity-75 shrink-0"
                          >
                            View →
                          </Link>
                        </div>
                        {col.externalLinks && (
                          <StreamingPlatformLinks links={col.externalLinks} compact />
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-xs theme-muted py-6 text-center">
                  No tracks matched your filter.
                </p>
              )}
            </div>
          )}

          {activeTab === 'queue' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs theme-muted">
                  {queue.length} {queue.length === 1 ? 'item' : 'items'} in queue
                </span>
                {queue.length > 0 && (
                  <button
                    onClick={clearQueue}
                    className="text-xs text-red-500 hover:underline font-medium"
                  >
                    Clear Queue
                  </button>
                )}
              </div>

              {queue.length === 0 ? (
                <div className="py-6 text-center space-y-3">
                  <p className="text-xs theme-muted">Your queue is empty.</p>
                  <button
                    onClick={() => playCollection(catalogTracks, 0)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold brand-btn-glass"
                  >
                    ▶ Play Entire Catalog ({catalogTracks.length})
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-slate-200/60 dark:divide-white/10">
                  {queue.map((item, idx) => {
                    const isCurrent =
                      idx === queueIndex ||
                      (currentTrack &&
                        (currentTrack.id === item.id || currentTrack.mp3Url === item.mp3Url));
                    return (
                      <div
                        key={`${item.id}-${idx}`}
                        className={`py-2 px-2 rounded-lg flex items-center justify-between gap-2 ${
                          isCurrent ? 'bg-slate-900/5 dark:bg-white/10' : ''
                        }`}
                      >
                        <button
                          onClick={() => playCollection(queue, idx)}
                          className="flex items-center gap-2.5 min-w-0 text-left flex-1"
                        >
                          <span className="text-xs font-mono theme-muted w-5 shrink-0">
                            {isCurrent && isPlaying ? '▶' : idx + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-semibold theme-heading truncate">
                              {item.mixTitle}
                            </p>
                            <p className="text-[11px] theme-muted truncate">
                              {item.artistName}
                            </p>
                          </div>
                        </button>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={() => moveQueueItem(idx, Math.max(0, idx - 1))}
                            disabled={idx === 0}
                            className="px-1.5 py-0.5 text-xs theme-muted hover:theme-heading disabled:opacity-30"
                            title="Move up"
                          >
                            ↑
                          </button>
                          <button
                            onClick={() => moveQueueItem(idx, Math.min(queue.length - 1, idx + 1))}
                            disabled={idx === queue.length - 1}
                            className="px-1.5 py-0.5 text-xs theme-muted hover:theme-heading disabled:opacity-30"
                            title="Move down"
                          >
                            ↓
                          </button>
                          <button
                            onClick={() => removeFromQueue(idx)}
                            className="px-1.5 py-0.5 text-xs text-slate-400 hover:text-red-500"
                            title="Remove from queue"
                            aria-label={`Remove ${item.mixTitle} from queue`}
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'page' && (
            <div className="space-y-3">
              {pageCollection?.tracks?.length > 0 ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold theme-heading">
                        {pageCollection.title}
                      </p>
                      <p className="text-[11px] theme-muted">
                        {pageCollection.tracks.length} playable S3 items on this page
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => playCollection(pageCollection.tracks, 0)}
                        className="px-3 py-1.5 rounded-xl text-xs font-semibold brand-btn-glass"
                      >
                        ▶ Play All
                      </button>
                      <button
                        onClick={() => addToQueue(pageCollection.tracks)}
                        className="px-3 py-1.5 rounded-xl text-xs font-semibold theme-card-subtle theme-heading"
                      >
                        + Queue All
                      </button>
                    </div>
                  </div>
                  <div className="divide-y divide-slate-200/60 dark:divide-white/10">
                    {pageCollection.tracks.map((track, idx) => (
                      <div key={track.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-semibold theme-heading truncate">
                            {track.mixTitle}
                          </p>
                          <p className="text-[11px] theme-muted truncate">
                            {track.genre || track.artistName}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={() => playCollection(pageCollection.tracks, idx)}
                            className="px-2.5 py-1 rounded-lg text-xs font-semibold brand-btn-glass"
                          >
                            Play
                          </button>
                          <button
                            onClick={() => addToQueue(track)}
                            className="px-2 py-1 rounded-lg text-xs theme-card-subtle theme-heading"
                          >
                            + Queue
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="py-6 text-center space-y-2">
                  <p className="text-xs theme-muted">
                    Visit DJ Services, Music, or Clayton The Chemist to load page-specific collections, or browse the full library.
                  </p>
                  <button
                    onClick={() => setActiveTab('library')}
                    className="px-3 py-1.5 rounded-xl text-xs font-semibold brand-btn-glass"
                  >
                    Browse Full Library
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
