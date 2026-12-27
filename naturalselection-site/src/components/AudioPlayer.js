'use client';

import { useState, useRef, useCallback } from 'react';
import Image from 'next/image';
import { useAudio } from '@/context/AudioContext';
import { SHOW_PLAY_COUNTS, formatPlayCount, getTrackAnalyticsId } from '@/lib/audioStats';
import { buildEdgeDownloadUrl } from '@/data/mediaConfig';

export function AudioPlayer({
  id,
  mixTitle,
  artistName = 'Clayton The Chemist',
  mp3Url,
  artworkUrl,
  downloadUrl,
  description,
  genre,
  sourceSection,
  sourceLabel,
  sourceRoute,
  collectionTitle,
  collectionTracks,
  onPlay,
}) {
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
    playTrack,
    addToQueue,
    togglePlayPause,
    seek,
    skip,
    setVolume,
    toggleMute,
    setPlaybackRate,
    playCounts = {},
    getPlayCount,
    trackDownload,
  } = useAudio();

  const [artworkError, setArtworkError] = useState(false);
  const [hoverTime, setHoverTime] = useState(null);
  const [hoverPosition, setHoverPosition] = useState(0);
  const progressBarRef = useRef(null);

  // Check if this specific card represents the currently active global track
  const isCurrent = currentTrack && (currentTrack.mp3Url === mp3Url || (id && currentTrack.id === id));
  const cardPlaying = isCurrent && isPlaying;
  const cardLoading = isCurrent && isLoading;
  const cardError = isCurrent && audioError;
  const cardCurrentTime = isCurrent ? currentTime : 0;
  const cardDuration = isCurrent ? duration : 0;

  const trackPayload = {
    id: id || mixTitle,
    mixTitle,
    artistName,
    mp3Url,
    artworkUrl,
    downloadUrl,
    description,
    genre,
    sourceSection,
    sourceLabel,
    sourceRoute,
    collectionTitle,
  };

  const handlePlayToggle = () => {
    if (isCurrent) {
      togglePlayPause();
    } else {
      playTrack(trackPayload, collectionTracks || null);
      if (onPlay) onPlay();
    }
  };

  const handleSeek = (e) => {
    if (!progressBarRef.current) return;
    const rect = progressBarRef.current.getBoundingClientRect();
    const clickX = Math.max(0, Math.min(e.clientX - rect.left, rect.width));

    if (!isCurrent) {
      playTrack(trackPayload, collectionTracks || null);
      return;
    }

    if (duration > 0) {
      const seekTime = (clickX / rect.width) * duration;
      seek(seekTime);
    }
  };

  const handleMouseMove = (e) => {
    if (!progressBarRef.current || !cardDuration) return;
    const rect = progressBarRef.current.getBoundingClientRect();
    const moveX = Math.max(0, Math.min(e.clientX - rect.left, rect.width));
    const time = (moveX / rect.width) * cardDuration;
    setHoverTime(time);
    setHoverPosition(moveX);
  };

  const handleMouseLeave = () => {
    setHoverTime(null);
  };

  const handleSkip = (seconds) => {
    if (isCurrent) {
      skip(seconds);
    }
  };

  const formatTime = useCallback((timeInSeconds) => {
    if (isNaN(timeInSeconds) || timeInSeconds === null) return '0:00';
    const hours = Math.floor(timeInSeconds / 3600);
    const minutes = Math.floor((timeInSeconds % 3600) / 60);
    const seconds = Math.floor(timeInSeconds % 60);
    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    }
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  }, []);

  const handleVolumeChange = (e) => {
    const newVolume = parseFloat(e.target.value);
    setVolume(newVolume);
  };

  const handleSpeedChange = () => {
    const speeds = [1, 1.25, 1.5];
    const nextIndex = (speeds.indexOf(playbackRate) + 1) % speeds.length;
    setPlaybackRate(speeds[nextIndex]);
  };

  const progressPercent = cardDuration ? (cardCurrentTime / cardDuration) * 100 : 0;
  const trackKey = getTrackAnalyticsId({ id, mp3Url });
  const trackPlayCount = getPlayCount ? getPlayCount({ id, mp3Url }) : (trackKey ? playCounts[trackKey] || 0 : 0);

  return (
    <div className={`theme-card rounded-2xl p-4 sm:p-5 overflow-hidden transition-all duration-200 ${
      isCurrent
        ? 'border-slate-900/30 dark:border-white/30 shadow-md ring-1 ring-slate-900/15 dark:ring-white/20'
        : 'hover:border-slate-900/20 dark:hover:border-white/25'
    }`}>
      {/* Top section: Artwork + Title + Description */}
      <div className="flex items-start gap-3 sm:gap-4">
        {/* Artwork */}
        <div className="relative shrink-0 w-16 h-16 sm:w-28 sm:h-28 rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700/60 shadow-sm">
          {!artworkError ? (
            <Image
              src={artworkUrl}
              alt={`${mixTitle} artwork`}
              fill
              sizes="(max-width: 640px) 64px, 112px"
              className="object-cover transition-transform duration-300 hover:scale-105"
              onError={() => setArtworkError(true)}
              loading="lazy"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 p-2 text-center text-xs">
              <span className="text-2xl mb-1">🎧</span>
              <span className="truncate w-full font-medium">{mixTitle}</span>
            </div>
          )}

          {cardLoading && !cardError && (
            <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
              <div className="animate-spin rounded-full h-7 w-7 border-2 border-white border-t-transparent"></div>
            </div>
          )}

          {cardError && (
            <div className="absolute inset-0 bg-red-950/80 flex flex-col items-center justify-center text-red-200 text-xs p-1 text-center">
              <span className="text-lg">⚠️</span>
              <span>Audio Error</span>
            </div>
          )}

          {/* Playing indicator badge on artwork */}
          {cardPlaying && (
            <div className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/75 backdrop-blur-md border border-white/25 text-white text-[10px] font-bold uppercase tracking-wider shadow-sm flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping"></span>
              LIVE
            </div>
          )}
        </div>

        {/* Text Info */}
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0 flex-1 basis-36">
              <h4 className="theme-heading font-bold text-base sm:text-xl leading-snug break-words">{mixTitle}</h4>
              <p className="theme-muted text-xs sm:text-sm font-semibold break-words">
                {artistName}
                {SHOW_PLAY_COUNTS && (
                  <>
                    <span className="mx-1.5 opacity-50">•</span>
                    <span className="font-mono text-[11px] sm:text-xs font-normal" data-testid="track-play-count">
                      {formatPlayCount(trackPlayCount)}
                    </span>
                  </>
                )}
              </p>
            </div>
            {/* Queue & Direct Download Buttons */}
            <div className="flex items-center gap-1 shrink-0">
              {addToQueue && (
                <button
                  onClick={() => addToQueue(trackPayload)}
                  className="px-2 py-1.5 text-xs font-semibold text-slate-500 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-900/5 dark:hover:bg-white/10 rounded-lg transition-colors duration-150"
                  title="Add to Queue"
                  aria-label={`Add ${mixTitle} to queue`}
                >
                  + Queue
                </button>
              )}
              <a
                href={buildEdgeDownloadUrl(downloadUrl || mp3Url, `${mixTitle}.mp3`)}
                onClick={() => trackDownload?.(trackPayload)}
                download={`${mixTitle}.mp3`}
                target="_blank"
                rel="noopener noreferrer"
                className="p-2 text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-900/5 dark:hover:bg-white/10 rounded-lg transition-colors duration-150"
                title="Download Mix (MP3)"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
              </a>
            </div>
          </div>

          {description && (
            <p className="theme-muted text-xs sm:text-sm mt-2 sm:line-clamp-2 leading-relaxed break-words">
              {description}
            </p>
          )}

          {cardError && (
            <p className="text-red-500 text-xs mt-2 flex items-center gap-1">
              <span>⚠️</span> Audio stream unavailable. Please check back shortly.
            </p>
          )}
        </div>
      </div>

      {/* Controls & Progress Section */}
      <div className="mt-4 pt-4 border-t border-slate-200/80 dark:border-slate-800">
        {/* Timeline Scrubber */}
        <div className="relative mb-2">
          <div
            ref={progressBarRef}
            onClick={handleSeek}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            className="w-full bg-slate-200 dark:bg-slate-800 rounded-full h-2.5 cursor-pointer relative group overflow-hidden"
          >
            {/* Progress Fill */}
            <div
              className="brand-progress-fill h-full rounded-full transition-all duration-75 relative"
              style={{ width: `${progressPercent}%` }}
            >
              <div className="absolute right-0 top-1/2 -translate-y-1/2 w-3 h-3 bg-white rounded-full shadow-md opacity-0 group-hover:opacity-100 transition-opacity"></div>
            </div>
          </div>

          {/* Hover time tooltip */}
          {hoverTime !== null && isCurrent && (
            <div
              className="absolute -top-7 transform -translate-x-1/2 bg-slate-900 text-white text-xs px-2 py-0.5 rounded shadow pointer-events-none font-mono"
              style={{ left: `${hoverPosition}px` }}
            >
              {formatTime(hoverTime)}
            </div>
          )}
        </div>

        {/* Transport buttons & Time */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          {/* Left: Play/Pause, Skips */}
          <div className="flex items-center gap-2">
            {/* Skip Back 10s */}
            <button
              onClick={() => handleSkip(-10)}
              disabled={!isCurrent || cardError || !cardDuration}
              className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white disabled:opacity-30 transition-colors"
              title="Rewind 10s"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12.066 11.2a1 1 0 000 1.6l5.334 4A1 1 0 0019 16V8a1 1 0 00-1.6-.8l-5.334 4zM4.066 11.2a1 1 0 000 1.6l5.334 4A1 1 0 0011 16V8a1 1 0 00-1.6-.8l-5.334 4z" />
              </svg>
            </button>

            {/* Play/Pause Button */}
            <button
              onClick={handlePlayToggle}
              disabled={cardLoading || cardError}
              className="w-11 h-11 brand-btn-glass rounded-full flex items-center justify-center disabled:opacity-50"
              title={cardError ? 'Audio Error' : cardPlaying ? 'Pause' : 'Play'}
            >
              {cardLoading && !cardError ? (
                <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent"></div>
              ) : cardPlaying ? (
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                  <path fillRule="evenodd" d="M6.75 5.25a.75.75 0 01.75.75v12a.75.75 0 01-1.5 0v-12a.75.75 0 01.75-.75zm10.5 0a.75.75 0 01.75.75v12a.75.75 0 01-1.5 0v-12a.75.75 0 01.75-.75z" clipRule="evenodd" />
                </svg>
              ) : (
                <svg className="w-5 h-5 ml-0.5" fill="currentColor" viewBox="0 0 24 24">
                  <path fillRule="evenodd" d="M4.5 5.653c0-1.426 1.529-2.33 2.779-1.643l11.54 6.348c1.295.712 1.295 2.573 0 3.285L7.28 19.991c-1.25.687-2.779-.217-2.779-1.643V5.653z" clipRule="evenodd" />
                </svg>
              )}
            </button>

            {/* Skip Forward 10s */}
            <button
              onClick={() => handleSkip(10)}
              disabled={!isCurrent || cardError || !cardDuration}
              className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white disabled:opacity-30 transition-colors"
              title="Forward 10s"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11.933 12.8a1 1 0 000-1.6L6.6 7.2A1 1 0 005 8v8a1 1 0 001.6.8l5.333-4zM19.933 12.8a1 1 0 000-1.6l-5.333-4A1 1 0 0013 8v8a1 1 0 001.6.8l5.333-4z" />
              </svg>
            </button>

            {/* Current / Total Time */}
            <div className="text-xs sm:text-sm font-mono ml-2 whitespace-nowrap theme-muted">
              <span className="theme-heading font-semibold">{formatTime(cardCurrentTime)}</span>
              <span className="mx-1 opacity-50">/</span>
              <span>{formatTime(cardDuration)}</span>
            </div>
          </div>

          {/* Right: Volume & Speed */}
          <div className="flex items-center gap-3">
            {/* Speed Selector */}
            <button
              onClick={handleSpeedChange}
              className="px-2 py-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded text-xs font-mono transition-colors border border-slate-200 dark:border-slate-700"
              title="Playback Speed"
            >
              {playbackRate}x
            </button>

            {/* Volume Control */}
            <div className="flex items-center gap-1.5 group">
              <button
                onClick={toggleMute}
                className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
                title={isMuted ? 'Unmute' : 'Mute'}
              >
                {isMuted || volume === 0 ? (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2" />
                  </svg>
                ) : (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                  </svg>
                )}
              </button>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={isMuted ? 0 : volume}
                onChange={handleVolumeChange}
                className="w-16 h-1 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-slate-800 dark:accent-white"
                title="Volume"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Backward-compatible alias for existing imports
export const DropboxMP3Player = AudioPlayer;
