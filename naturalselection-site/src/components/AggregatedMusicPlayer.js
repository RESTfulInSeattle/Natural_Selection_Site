'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useSearchParams } from 'next/navigation';
import { useAudio } from '@/context/AudioContext';
import { SHOW_PLAY_COUNTS, formatPlayCount, formatListenerLabel, getTrackAnalyticsId } from '@/lib/audioStats';
import StreamingPlatformLinks from './StreamingPlatformLinks';
import VideoPlayerCard from './VideoPlayerCard';
import WaveformScrubber from './WaveformScrubber';
import MixTracklist from './MixTracklist';
import { getTrackDownloadProps } from '@/data/mediaConfig';
import { formatMixTime, normalizeCuePoints } from '@/lib/mixPlayerUtils';
import {
  buildSourceCategories,
  allCatalogTracks,
  allCatalogCollections,
  filterCatalogTracks,
  getCatalogGenres,
} from '@/data/mediaCatalog';

function SafeArtwork({ src, alt, sizes, fallbackClass = 'text-base' }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return <span className={`flex items-center justify-center w-full h-full ${fallbackClass}`}>🎧</span>;
  }
  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      className="object-cover"
      onError={() => setFailed(true)}
    />
  );
}

export default function AggregatedMusicPlayer() {
  const searchParams = useSearchParams();
  const initialSource = searchParams?.get('source') || 'all';

  const {
    currentTrack,
    isPlaying,
    isLoading,
    currentTime,
    duration,
    volume,
    isMuted,
    playbackRate,
    audioError,
    queue = [],
    queueIndex = -1,
    shuffle = false,
    repeatMode = 'off',
    playTrack,
    playCollection,
    addToQueue,
    playNextInQueue,
    removeFromQueue,
    moveQueueItem,
    clearQueue,
    nextTrack,
    prevTrack,
    togglePlayPause,
    seek,
    seekToCue,
    skip,
    setVolume,
    toggleMute,
    setPlaybackRate,
    toggleShuffle,
    cycleRepeatMode,
    registerPageTracks,
    playCounts = {},
    activeListeners = 0,
    getPlayCount,
    trackDownload,
    catalogTracks = allCatalogTracks,
    catalogCollections = allCatalogCollections,
    catalogVideos = [],
  } = useAudio();

  const sourceCategories = useMemo(
    () => buildSourceCategories(catalogTracks),
    [catalogTracks]
  );

  const [sourceFilter, setSourceFilter] = useState(
    buildSourceCategories(catalogTracks).some((c) => c.id === initialSource) ? initialSource : 'all'
  );
  const [genreFilter, setGenreFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState('tracks'); // 'tracks' | 'collections'

  const genres = useMemo(
    () => getCatalogGenres(sourceFilter, catalogTracks),
    [sourceFilter, catalogTracks]
  );

  const filteredTracks = useMemo(
    () =>
      filterCatalogTracks(
        {
          source: sourceFilter,
          genre: genreFilter,
          query: searchQuery,
        },
        catalogTracks
      ),
    [sourceFilter, genreFilter, searchQuery, catalogTracks]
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

  useEffect(() => {
    registerPageTracks?.({
      title: 'Aggregated Music Catalog',
      route: '/music-player',
      tracks: catalogTracks,
    });
  }, [registerPageTracks, catalogTracks]);

  const currentTrackCues = useMemo(
    () => normalizeCuePoints(currentTrack?.cuePoints || currentTrack?.tracklist),
    [currentTrack]
  );

  const currentDownloadProps = useMemo(
    () => getTrackDownloadProps(currentTrack),
    [currentTrack]
  );

  const handleCurrentCueSelect = useCallback(
    (cue) => {
      if (!cue || !currentTrack) return;
      if (seekToCue) {
        seekToCue(currentTrack, cue.time);
      } else {
        seek(cue.time);
      }
    },
    [currentTrack, seek, seekToCue]
  );

  const handleShufflePlay = () => {
    if (filteredTracks.length === 0) return;
    const randomStart = Math.floor(Math.random() * filteredTracks.length);
    if (!shuffle) toggleShuffle();
    playCollection(filteredTracks, randomStart);
  };

  const speeds = [1, 1.25, 1.5];
  const cycleSpeed = () => {
    const nextIdx = (speeds.indexOf(playbackRate) + 1) % speeds.length;
    setPlaybackRate(speeds[nextIdx]);
  };

  const resolvePlayCount = useCallback((track) => {
    if (getPlayCount) return getPlayCount(track);
    const key = getTrackAnalyticsId(track);
    return key ? playCounts[key] || 0 : 0;
  }, [getPlayCount, playCounts]);

  return (
    <div className="space-y-8">
      {/* Now Playing Stage */}
      <div className="theme-card-glass rounded-2xl p-4 sm:p-8 shadow-xl overflow-hidden">
        {currentTrack ? (
          <div className="flex flex-col md:flex-row gap-6 items-center md:items-start">
            <div className="relative w-32 h-32 sm:w-40 sm:h-40 rounded-2xl overflow-hidden bg-slate-200 dark:bg-slate-800 border border-slate-200/70 dark:border-white/15 shrink-0 shadow-lg">
              <SafeArtwork
                key={currentTrack.artworkUrl || currentTrack.id}
                src={currentTrack.artworkUrl}
                alt={currentTrack.mixTitle}
                sizes="160px"
                fallbackClass="text-4xl"
              />
            </div>

            <div className="flex-1 w-full min-w-0 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-slate-900/10 dark:bg-white/15 theme-heading">
                      Now Playing
                    </span>
                    <span
                      className="inline-flex items-center gap-1.5 text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      aria-label={`${activeListeners} listening now`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full bg-emerald-500 ${activeListeners > 0 ? 'animate-pulse' : 'opacity-50'}`}
                        aria-hidden="true"
                      />
                      {formatListenerLabel(activeListeners)}
                    </span>
                    {SHOW_PLAY_COUNTS && (
                      <span className="text-xs font-mono theme-muted">
                        {formatPlayCount(resolvePlayCount(currentTrack))}
                      </span>
                    )}
                    {currentTrack.sourceLabel && (
                      <span className="text-xs theme-muted">{currentTrack.sourceLabel}</span>
                    )}
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-bold theme-heading truncate">
                    {currentTrack.mixTitle}
                  </h2>
                  <p className="text-sm font-semibold theme-muted">
                    {currentTrack.artistName}
                    {currentTrack.genre ? ` • ${currentTrack.genre}` : ''}
                  </p>
                  {currentTrack.description && (
                    <p className="text-xs sm:text-sm theme-body mt-1 line-clamp-2">
                      {currentTrack.description}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {currentTrack.sourceRoute && (
                    <Link
                      href={currentTrack.sourceRoute}
                      className="px-3 py-1.5 rounded-xl text-xs font-semibold theme-card-subtle theme-heading hover:bg-slate-900/10 dark:hover:bg-white/10"
                    >
                      View Source Page →
                    </Link>
                  )}
                  {currentDownloadProps.available && (
                    <a
                      href={currentDownloadProps.href}
                      onClick={() => trackDownload?.(currentTrack)}
                      download={currentDownloadProps.download}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-xl text-xs font-semibold brand-btn-glass"
                      title={`Download ${currentDownloadProps.filename}`}
                    >
                      ⬇ Free Download
                    </a>
                  )}
                </div>
              </div>

              {/* Interactive Waveform / Master Scrubber */}
              <div>
                <WaveformScrubber
                  waveformUrl={currentTrack.waveformUrl}
                  waveformPeaks={currentTrack.waveformPeaks}
                  waveformSeed={currentTrack.id || currentTrack.mp3Url || currentTrack.mixTitle}
                  cuePoints={currentTrackCues}
                  currentTime={currentTime}
                  duration={duration}
                  isCurrent
                  onSeek={seek}
                  onCueSelect={handleCurrentCueSelect}
                  ariaLabel="Master playback scrubber"
                />
                <div className="flex justify-between text-xs font-mono theme-muted mt-1.5">
                  <span>{formatMixTime(currentTime)}</span>
                  <span>{formatMixTime(duration)}</span>
                </div>
              </div>

              {/* Transport Controls */}
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => prevTrack()}
                    disabled={queue.length === 0}
                    className="p-2 rounded-xl theme-card-subtle theme-heading disabled:opacity-30"
                    title="Previous track"
                    aria-label="Previous track"
                  >
                    ⏮
                  </button>
                  <button
                    onClick={() => skip(-10)}
                    disabled={!duration}
                    className="px-2.5 py-2 rounded-xl text-xs font-mono theme-card-subtle theme-heading disabled:opacity-30"
                    title="Rewind 10 seconds"
                  >
                    -10s
                  </button>
                  <button
                    onClick={togglePlayPause}
                    disabled={isLoading || audioError}
                    className="px-5 py-2.5 rounded-full brand-btn-glass text-sm font-bold disabled:opacity-50"
                  >
                    {isLoading ? 'Loading...' : isPlaying ? '❚❚ Pause' : '▶ Play'}
                  </button>
                  <button
                    onClick={() => skip(10)}
                    disabled={!duration}
                    className="px-2.5 py-2 rounded-xl text-xs font-mono theme-card-subtle theme-heading disabled:opacity-30"
                    title="Forward 10 seconds"
                  >
                    +10s
                  </button>
                  <button
                    onClick={() => nextTrack(false)}
                    disabled={queue.length <= 1}
                    className="p-2 rounded-xl theme-card-subtle theme-heading disabled:opacity-30"
                    title="Next track"
                    aria-label="Next track"
                  >
                    ⏭
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={toggleShuffle}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${
                      shuffle ? 'brand-pill-active' : 'theme-card-subtle theme-muted hover:theme-heading'
                    }`}
                  >
                    Shuffle
                  </button>
                  <button
                    onClick={cycleRepeatMode}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${
                      repeatMode !== 'off' ? 'brand-pill-active' : 'theme-card-subtle theme-muted hover:theme-heading'
                    }`}
                  >
                    Repeat: {repeatMode}
                  </button>
                  <button
                    onClick={cycleSpeed}
                    className="px-2.5 py-1.5 rounded-xl text-xs font-mono theme-card-subtle theme-heading"
                  >
                    {playbackRate}x
                  </button>
                  <div className="flex items-center gap-1.5 pl-1">
                    <button onClick={toggleMute} className="text-sm" aria-label="Toggle mute">
                      {isMuted || volume === 0 ? '🔇' : '🔊'}
                    </button>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={isMuted ? 0 : volume}
                      onChange={(e) => setVolume(parseFloat(e.target.value))}
                      className="w-20 h-1 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-slate-900 dark:accent-white"
                      aria-label="Player volume"
                    />
                  </div>
                </div>
              </div>

              {currentTrackCues.length > 0 && (
                <MixTracklist
                  cuePoints={currentTrackCues}
                  currentTime={currentTime}
                  isCurrent
                  isPlaying={isPlaying}
                  onSelectCue={handleCurrentCueSelect}
                  defaultExpanded
                />
              )}

              {currentTrack.externalLinks && (
                <div className="pt-2 border-t border-slate-200/70 dark:border-white/10">
                  <StreamingPlatformLinks links={currentTrack.externalLinks} compact />
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
            <div>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
                <h2 className="text-xl sm:text-2xl font-bold theme-heading">
                  Natural Selection Music Player
                </h2>
                <span
                  className="inline-flex items-center gap-1.5 text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                  aria-label={`${activeListeners} listening now`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full bg-emerald-500 ${activeListeners > 0 ? 'animate-pulse' : 'opacity-50'}`}
                    aria-hidden="true"
                  />
                  {formatListenerLabel(activeListeners)}
                </span>
              </div>
              <p className="text-sm theme-muted mt-1">
                DJ mixes and releases from Clayton the Chemist and Clayton & Fulcrum
              </p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <button
                onClick={() => playCollection(filteredTracks, 0)}
                disabled={filteredTracks.length === 0}
                className="px-5 py-2.5 rounded-xl text-sm font-semibold brand-btn-glass disabled:opacity-40"
              >
                ▶ Start Listening
              </button>
              <button
                onClick={handleShufflePlay}
                disabled={filteredTracks.length === 0}
                className="px-4 py-2.5 rounded-xl text-sm font-semibold theme-card-subtle theme-heading hover:bg-slate-900/10 dark:hover:bg-white/10"
              >
                🔀 Shuffle All
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Main Grid: Library Explorer (Left) + Live Queue (Right) */}
      <div className="grid lg:grid-cols-3 gap-8 items-start">
        {/* Catalog Explorer */}
        <div className="lg:col-span-2 theme-card-glass rounded-2xl p-4 sm:p-8 space-y-6 overflow-hidden">
          {/* Controls Header */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 theme-card-subtle p-1 rounded-xl self-start max-w-full">
                <button
                  onClick={() => setViewMode('tracks')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
                    viewMode === 'tracks' ? 'brand-pill-active' : 'theme-muted hover:theme-heading'
                  }`}
                >
                  Tracks &amp; Mixes ({filteredTracks.length})
                </button>
                <button
                  onClick={() => setViewMode('collections')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
                    viewMode === 'collections' ? 'brand-pill-active' : 'theme-muted hover:theme-heading'
                  }`}
                >
                  Collections &amp; Albums ({filteredCollections.length})
                </button>
                {catalogVideos.length > 0 && (
                  <button
                    onClick={() => setViewMode('videos')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all ${
                      viewMode === 'videos' ? 'brand-pill-active' : 'theme-muted hover:theme-heading'
                    }`}
                  >
                    HD Videos ({catalogVideos.length})
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => playCollection(filteredTracks, 0)}
                  disabled={filteredTracks.length === 0}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-semibold brand-btn-glass disabled:opacity-40"
                >
                  ▶ Play Filtered
                </button>
                <button
                  onClick={() => addToQueue(filteredTracks)}
                  disabled={filteredTracks.length === 0}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-semibold theme-card-subtle theme-heading disabled:opacity-40"
                >
                  + Queue All
                </button>
              </div>
            </div>

            {/* Search Input */}
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by mix title, album, genre, or description..."
              className="w-full px-4 py-2.5 rounded-xl text-sm bg-slate-100/90 dark:bg-white/5 border border-slate-200 dark:border-white/10 theme-heading placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-400/40"
            />

            {/* Source Filter Pills */}
            <div className="flex flex-wrap gap-1.5">
              {sourceCategories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => {
                    setSourceFilter(cat.id);
                    setGenreFilter('all');
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                    sourceFilter === cat.id
                      ? 'brand-pill-active'
                      : 'theme-card-subtle theme-muted hover:theme-heading'
                  }`}
                >
                  {cat.icon} {cat.label}
                </button>
              ))}
            </div>

            {/* Genre Pills */}
            {viewMode === 'tracks' && genres.length > 1 && (
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => setGenreFilter('all')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium ${
                    genreFilter === 'all'
                      ? 'brand-pill-active'
                      : 'theme-card-subtle theme-muted hover:theme-heading'
                  }`}
                >
                  All Genres
                </button>
                {genres.map((genre) => (
                  <button
                    key={genre}
                    onClick={() => setGenreFilter(genre)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium ${
                      genreFilter === genre
                        ? 'brand-pill-active'
                        : 'theme-card-subtle theme-muted hover:theme-heading'
                    }`}
                  >
                    {genre}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Body */}
          {viewMode === 'tracks' ? (
            filteredTracks.length === 0 ? (
              <div className="py-10 text-center theme-muted text-sm">
                No S3 tracks match this filter yet. Check Collections &amp; Albums for DSP streaming links.
              </div>
            ) : (
              <div className="divide-y divide-slate-200/70 dark:divide-white/10">
                {filteredTracks.map((track) => {
                  const isActive =
                    currentTrack &&
                    (currentTrack.id === track.id || currentTrack.mp3Url === track.mp3Url);
                  return (
                    <div
                      key={track.id}
                      className={`py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        isActive ? 'bg-slate-900/5 dark:bg-white/8 -mx-3 px-3 rounded-xl' : ''
                      }`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="relative w-12 h-12 rounded-xl overflow-hidden bg-slate-200 dark:bg-slate-800 shrink-0">
                          <SafeArtwork
                            key={track.artworkUrl || track.id}
                            src={track.artworkUrl}
                            alt={track.mixTitle}
                            sizes="48px"
                          />
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm sm:text-base font-bold theme-heading truncate">
                            {track.mixTitle}
                          </h3>
                          <p className="text-xs theme-muted truncate">
                            {track.artistName} • {track.genre} • {track.sourceLabel}
                            {SHOW_PLAY_COUNTS && (
                              <>
                                {' '}•{' '}
                                <span className="font-mono">{formatPlayCount(resolvePlayCount(track))}</span>
                              </>
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          onClick={() => playTrack(track, filteredTracks)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-semibold ${
                            isActive ? 'brand-pill-active' : 'brand-btn-glass'
                          }`}
                        >
                          {isActive && isPlaying ? '❚❚ Playing' : '▶ Play'}
                        </button>
                        <button
                          onClick={() => playNextInQueue(track)}
                          className="px-2.5 py-1.5 rounded-xl text-xs theme-card-subtle theme-heading hover:bg-slate-900/10 dark:hover:bg-white/10"
                          title="Play Next"
                        >
                          Next
                        </button>
                        <button
                          onClick={() => addToQueue(track)}
                          className="px-2.5 py-1.5 rounded-xl text-xs theme-card-subtle theme-heading hover:bg-slate-900/10 dark:hover:bg-white/10"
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
                              className="p-1.5 rounded-xl theme-card-subtle theme-muted hover:theme-heading"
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
            )
          ) : viewMode === 'videos' ? (
            <div className="grid gap-6">
              {catalogVideos.map((video) => (
                <VideoPlayerCard key={video.id} video={video} />
              ))}
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 gap-4">
              {filteredCollections.map((col) => (
                <div
                  key={col.id}
                  className="theme-card-subtle rounded-2xl p-5 flex flex-col justify-between gap-4 border border-slate-200/80 dark:border-white/10"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-[11px] font-bold uppercase tracking-wider theme-muted">
                        {col.collectionType} • {col.sourceLabel}
                      </span>
                      {col.releaseYear && (
                        <span className="text-xs font-mono theme-muted">{col.releaseYear}</span>
                      )}
                    </div>
                    <h3 className="text-lg font-bold theme-heading">{col.title}</h3>
                    <p className="text-xs font-semibold theme-muted">{col.artistName}</p>
                    <p className="text-xs theme-body mt-2 line-clamp-2">{col.description}</p>
                  </div>

                  <div className="space-y-3">
                    {col.externalLinks && <StreamingPlatformLinks links={col.externalLinks} compact />}
                    <div className="flex flex-wrap items-center gap-2">
                      {col.tracks?.length > 0 && (
                        <button
                          onClick={() => playCollection(col.tracks, 0)}
                          className="px-3.5 py-1.5 rounded-xl text-xs font-semibold brand-btn-glass"
                        >
                          ▶ Play ({col.tracks.length})
                        </button>
                      )}
                      <Link
                        href={col.sourceRoute}
                        className="px-3 py-1.5 rounded-xl text-xs font-semibold theme-card theme-heading hover:opacity-80"
                      >
                        Open Page →
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Live Queue Sidebar */}
        <div className="theme-card-glass rounded-2xl p-4 sm:p-6 space-y-4 overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-white/10 pb-3">
            <div>
              <h3 className="text-lg font-bold theme-heading">Up Next Queue</h3>
              <p className="text-xs theme-muted">{queue.length} queued</p>
            </div>
            {queue.length > 0 && (
              <button
                onClick={clearQueue}
                className="text-xs text-red-500 hover:underline font-semibold"
              >
                Clear
              </button>
            )}
          </div>

          {queue.length === 0 ? (
            <p className="text-xs theme-muted py-6 text-center">
              Queue is empty. Play or add tracks from the catalog to build your listening session.
            </p>
          ) : (
            <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
              {queue.map((item, idx) => {
                const isCurrent =
                  idx === queueIndex ||
                  (currentTrack &&
                    (currentTrack.id === item.id || currentTrack.mp3Url === item.mp3Url));
                return (
                  <div
                    key={`${item.id}-${idx}`}
                    className={`p-2.5 rounded-xl flex items-center justify-between gap-2 ${
                      isCurrent
                        ? 'bg-slate-900/8 dark:bg-white/12 border border-slate-900/15 dark:border-white/20'
                        : 'theme-card-subtle'
                    }`}
                  >
                    <button
                      onClick={() => playCollection(queue, idx)}
                      className="flex items-center gap-2 min-w-0 text-left flex-1"
                    >
                      <span className="text-xs font-mono theme-muted w-4 shrink-0">
                        {isCurrent && isPlaying ? '▶' : idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold theme-heading truncate">
                          {item.mixTitle}
                        </p>
                        <p className="text-[11px] theme-muted truncate">{item.artistName}</p>
                      </div>
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => moveQueueItem(idx, Math.max(0, idx - 1))}
                        disabled={idx === 0}
                        className="px-1 text-xs theme-muted hover:theme-heading disabled:opacity-30"
                        title="Move up"
                      >
                        ↑
                      </button>
                      <button
                        onClick={() => moveQueueItem(idx, Math.min(queue.length - 1, idx + 1))}
                        disabled={idx === queue.length - 1}
                        className="px-1 text-xs theme-muted hover:theme-heading disabled:opacity-30"
                        title="Move down"
                      >
                        ↓
                      </button>
                      <button
                        onClick={() => removeFromQueue(idx)}
                        className="px-1 text-xs text-slate-400 hover:text-red-500"
                        title="Remove"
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
      </div>
    </div>
  );
}
