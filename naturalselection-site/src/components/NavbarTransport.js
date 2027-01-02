'use client';

import { useRef, useCallback, useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useAudio } from '@/context/AudioContext';
import { allCatalogTracks } from '@/data/mediaCatalog';

export default function NavbarTransport() {
  const {
    currentTrack,
    isPlaying,
    isLoading,
    currentTime,
    duration,
    volume,
    isMuted,
    audioError,
    queue = [],
    isLibraryOpen = false,
    catalogTracks = allCatalogTracks,
    setLibraryOpen,
    playCollection,
    nextTrack,
    prevTrack,
    togglePlayPause,
    seek,
    skip,
    toggleMute,
    closePlayer,
  } = useAudio();

  const progressBarRef = useRef(null);
  const titleViewportRef = useRef(null);
  const titleTextRef = useRef(null);
  const [shouldScrollTitle, setShouldScrollTitle] = useState(false);

  const trackTitle = currentTrack?.mixTitle || '';

  useEffect(() => {
    if (!trackTitle) return undefined;

    const checkOverflow = () => {
      const viewport = titleViewportRef.current;
      const textEl = titleTextRef.current;
      if (!viewport || !textEl) return;
      const overflowing = textEl.scrollWidth > viewport.clientWidth + 2;
      setShouldScrollTitle(overflowing);
    };

    checkOverflow();

    let resizeObserver;
    if (typeof ResizeObserver !== 'undefined' && titleViewportRef.current) {
      resizeObserver = new ResizeObserver(checkOverflow);
      resizeObserver.observe(titleViewportRef.current);
    }
    window.addEventListener('resize', checkOverflow);

    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener('resize', checkOverflow);
    };
  }, [trackTitle]);

  const marqueeDurationSec = Math.max(8, Math.min(20, Math.round(trackTitle.length * 0.32)));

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

  const handleSeek = (e) => {
    if (!progressBarRef.current || !duration) return;
    const rect = progressBarRef.current.getBoundingClientRect();
    const clickX = Math.max(0, Math.min(e.clientX - rect.left, rect.width));
    const seekTime = (clickX / rect.width) * duration;
    seek(seekTime);
  };

  // Idle mode: Compact quick-play & library drawer launcher
  if (!currentTrack) {
    return (
      <div
        className="flex items-center gap-1 px-1.5 sm:px-2 py-1 rounded-full bg-slate-900/5 dark:bg-white/[0.08] border border-slate-900/10 dark:border-white/15 shadow-sm backdrop-blur-md transition-all duration-200"
        role="region"
        aria-label="Music Library Launcher"
      >
        <button
          onClick={() => playCollection?.(catalogTracks, 0)}
          className="w-6 h-6 sm:w-7 sm:h-7 brand-btn-glass rounded-full flex items-center justify-center shrink-0"
          title="Quick Play Catalog"
          aria-label="Quick play music"
        >
          <svg className="w-3 h-3 ml-0.5" fill="currentColor" viewBox="0 0 24 24">
            <path fillRule="evenodd" d="M4.5 5.653c0-1.426 1.529-2.33 2.779-1.643l11.54 6.348c1.295.712 1.295 2.573 0 3.285L7.28 19.991c-1.25.687-2.779-.217-2.779-1.643V5.653z" clipRule="evenodd" />
          </svg>
        </button>

        <button
          onClick={() => setLibraryOpen?.(!isLibraryOpen)}
          className="flex items-center gap-1 px-1.5 py-0.5 rounded-full text-xs font-semibold theme-heading hover:opacity-80 transition-opacity whitespace-nowrap"
          aria-expanded={isLibraryOpen}
          aria-label="Open music library and queue"
          title="Open Music Library & Queue"
        >
          <span className="hidden xs:inline sm:inline">Player</span>
          <span className="hidden lg:inline theme-muted font-normal">· Library</span>
        </button>
      </div>
    );
  }

  const progressPercent = duration ? (currentTime / duration) * 100 : 0;
  const trackHref = currentTrack.sourceRoute || '/music-player';

  return (
    <div
      className="flex items-center gap-1 sm:gap-1.5 px-1.5 sm:px-2 py-1 rounded-full bg-slate-900/5 dark:bg-white/[0.08] border border-slate-900/10 dark:border-white/15 shadow-sm backdrop-blur-md min-w-0 max-w-full overflow-hidden transition-all duration-200"
      role="region"
      aria-label="Audio Transport Controls"
    >
      {/* Previous Track */}
      <button
        onClick={() => prevTrack?.()}
        disabled={queue.length === 0}
        className="hidden sm:inline-flex md:hidden p-1 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white disabled:opacity-30 transition-colors shrink-0"
        title="Previous track"
        aria-label="Previous track"
      >
        <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
          <path d="M6 6h2v12H6zm3.5 6l8.5 6V6z" />
        </svg>
      </button>

      {/* Play/Pause Button */}
      <button
        onClick={togglePlayPause}
        disabled={isLoading || audioError}
        className="w-7 h-7 brand-btn-glass rounded-full flex items-center justify-center shrink-0 disabled:opacity-50"
        title={audioError ? 'Audio Error' : isPlaying ? 'Pause' : 'Play'}
        aria-label={isPlaying ? 'Pause mix' : 'Play mix'}
      >
        {isLoading && !audioError ? (
          <div className="animate-spin rounded-full h-3 w-3 border-2 border-white border-t-transparent"></div>
        ) : isPlaying ? (
          <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
            <path fillRule="evenodd" d="M6.75 5.25a.75.75 0 01.75.75v12a.75.75 0 01-1.5 0v-12a.75.75 0 01.75-.75zm10.5 0a.75.75 0 01.75.75v12a.75.75 0 01-1.5 0v-12a.75.75 0 01.75-.75z" clipRule="evenodd" />
          </svg>
        ) : (
          <svg className="w-3.5 h-3.5 ml-0.5" fill="currentColor" viewBox="0 0 24 24">
            <path fillRule="evenodd" d="M4.5 5.653c0-1.426 1.529-2.33 2.779-1.643l11.54 6.348c1.295.712 1.295 2.573 0 3.285L7.28 19.991c-1.25.687-2.779-.217-2.779-1.643V5.653z" clipRule="evenodd" />
          </svg>
        )}
      </button>

      {/* Next Track */}
      <button
        onClick={() => nextTrack?.(false)}
        disabled={queue.length <= 1}
        className="hidden sm:inline-flex md:hidden xl:inline-flex p-1 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white disabled:opacity-30 transition-colors shrink-0"
        title="Next track"
        aria-label="Next track"
      >
        <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
          <path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" />
        </svg>
      </button>

      {/* Rewind 10s (Hidden on desktop navbar where space is shared with nav links) */}
      <button
        onClick={() => skip(-10)}
        disabled={audioError || !duration}
        className="hidden sm:inline-flex md:hidden p-1 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white disabled:opacity-30 transition-colors shrink-0"
        title="Rewind 10 seconds"
        aria-label="Rewind 10 seconds"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12.066 11.2a1 1 0 000 1.6l5.334 4A1 1 0 0019 16V8a1 1 0 00-1.6-.8l-5.334 4zM4.066 11.2a1 1 0 000 1.6l5.334 4A1 1 0 0011 16V8a1 1 0 00-1.6-.8l-5.334 4z" />
        </svg>
      </button>

      {/* Track info & dynamic link back to source */}
      <Link
        href={trackHref}
        className="flex items-center gap-1.5 min-w-0 max-w-[145px] sm:max-w-[180px] lg:max-w-[190px] xl:max-w-[215px] group text-left shrink overflow-hidden"
        title={`Playing: ${currentTrack.mixTitle} - Click to view source`}
      >
        {currentTrack.artworkUrl && (
          <div className="relative w-6 h-6 rounded-md overflow-hidden shrink-0 bg-slate-200 dark:bg-slate-800 border border-slate-300/60 dark:border-slate-700/60 hidden xl:block">
            <Image
              src={currentTrack.artworkUrl}
              alt=""
              fill
              sizes="24px"
              className="object-cover"
            />
          </div>
        )}

        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          {isPlaying && (
            <span className="flex items-end gap-0.5 h-2.5 shrink-0" aria-hidden="true">
              <span className="w-0.5 bg-slate-800 dark:bg-white rounded-full animate-pulse h-2"></span>
              <span className="w-0.5 bg-slate-600 dark:bg-slate-200 rounded-full animate-pulse h-3"></span>
              <span className="w-0.5 bg-slate-500 dark:bg-slate-300 rounded-full animate-pulse h-1.5"></span>
            </span>
          )}
          <div
            ref={titleViewportRef}
            className={`min-w-0 flex-1 overflow-hidden ${
              shouldScrollTitle ? 'navbar-marquee-viewport' : ''
            }`}
          >
            {shouldScrollTitle ? (
              <span
                className="navbar-marquee-track inline-flex items-center whitespace-nowrap text-xs font-semibold theme-heading group-hover:opacity-75 transition-opacity leading-tight"
                style={{ '--marquee-duration': `${marqueeDurationSec}s` }}
                data-testid="navbar-title-marquee"
              >
                <span className="pr-8 inline-block">
                  <span ref={titleTextRef}>{currentTrack.mixTitle}</span>
                </span>
                <span aria-hidden="true" className="pr-8 inline-block">
                  {currentTrack.mixTitle}
                </span>
              </span>
            ) : (
              <span className="text-xs font-semibold theme-heading whitespace-nowrap group-hover:opacity-75 transition-opacity block leading-tight">
                <span ref={titleTextRef} className="inline-block">
                  {currentTrack.mixTitle}
                </span>
              </span>
            )}
          </div>
        </div>
      </Link>

      {/* Forward 10s (Hidden on desktop navbar where space is shared with nav links) */}
      <button
        onClick={() => skip(10)}
        disabled={audioError || !duration}
        className="hidden sm:inline-flex md:hidden p-1 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white disabled:opacity-30 transition-colors shrink-0"
        title="Forward 10 seconds"
        aria-label="Forward 10 seconds"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11.933 12.8a1 1 0 000-1.6L6.6 7.2A1 1 0 005 8v8a1 1 0 001.6.8l5.333-4zM19.933 12.8a1 1 0 000-1.6l-5.333-4A1 1 0 0013 8v8a1 1 0 001.6.8l5.333-4z" />
        </svg>
      </button>

      {/* Scrubber & Time (Visible on landscape mobile & lg/xl desktop) */}
      <div className="hidden sm:flex md:hidden lg:flex items-center gap-1.5 flex-1 min-w-[64px] max-w-[150px]">
        <div
          ref={progressBarRef}
          onClick={handleSeek}
          className="w-full bg-slate-200 dark:bg-slate-800 rounded-full h-1.5 cursor-pointer relative group overflow-hidden"
          title="Click to seek"
          role="slider"
          aria-label="Playback time"
          aria-valuemin="0"
          aria-valuemax={duration || 0}
          aria-valuenow={currentTime}
        >
          <div
            className="brand-progress-fill h-full rounded-full transition-all duration-75 relative"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        <span className="text-[10px] font-mono theme-muted tabular-nums shrink-0 whitespace-nowrap">
          {formatTime(currentTime)}
        </span>
      </div>

      {/* Mute/Volume Toggle (Available in drawer on desktop; shown on landscape mobile only if room) */}
      <button
        onClick={toggleMute}
        className="hidden sm:inline-flex md:hidden p-1 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white transition-colors shrink-0"
        title={isMuted || volume === 0 ? 'Unmute' : 'Mute'}
        aria-label={isMuted || volume === 0 ? 'Unmute' : 'Mute'}
      >
        {isMuted || volume === 0 ? (
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2" />
          </svg>
        ) : (
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.536 8.464a5 5 0 010 7.072M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
          </svg>
        )}
      </button>

      {/* Library & Queue Drawer Toggle */}
      <button
        onClick={() => setLibraryOpen?.(!isLibraryOpen)}
        className={`p-1 rounded-full transition-colors shrink-0 flex items-center gap-0.5 ${
          isLibraryOpen
            ? 'text-slate-950 dark:text-white bg-slate-900/10 dark:bg-white/15'
            : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
        }`}
        title="Library & Queue"
        aria-label="Toggle music library and queue"
        aria-expanded={isLibraryOpen}
      >
        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 10h16M4 14h10M4 18h6" />
        </svg>
      </button>

      {/* Dismiss / Close Player Button */}
      <button
        onClick={closePlayer}
        className="p-1 text-slate-400 hover:text-red-500 dark:hover:text-red-400 rounded-full transition-colors shrink-0"
        title="Close Player"
        aria-label="Close audio player"
      >
        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
}
