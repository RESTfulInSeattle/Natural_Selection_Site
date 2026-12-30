'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import { useAudioOptional } from '@/context/AudioContext';
import { publishingTracks, buildLicensingMailto, PUBLISHER_INFO } from '@/data/publishingTracks';
import { mergeCatalogTracks } from '@/data/mediaCatalog';
import { buildEdgeDownloadUrl } from '@/data/mediaConfig';
import { SHOW_PLAY_COUNTS, formatPlayCount, getTrackAnalyticsId } from '@/lib/audioStats';

const EMPTY_LIST = [];
const EMPTY_MAP = {};

const MOOD_FILTERS = [
  { id: 'all', label: 'All Tracks' },
  { id: 'uplifting', label: 'Uplifting & Warm', terms: ['uplifting', 'inspirational', 'warm', 'positive', 'hopeful'] },
  { id: 'cinematic', label: 'Cinematic & Dramatic', terms: ['cinematic', 'powerful', 'dramatic', 'emotional', 'introspective'] },
  { id: 'soulful', label: 'Soulful & Groove', terms: ['soulful', 'deep', 'laid-back', 'groove', 'urban', 'dynamic'] },
  { id: 'ambient', label: 'Ambient & Creative', terms: ['ambient', 'meditative', 'creative', 'energetic'] },
];

function formatTime(timeInSeconds) {
  if (Number.isNaN(timeInSeconds) || timeInSeconds === null || timeInSeconds === undefined) return '0:00';
  const minutes = Math.floor(timeInSeconds / 60);
  const seconds = Math.floor(timeInSeconds % 60);
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

export default function PublishingCatalog() {
  const audio = useAudioOptional();
  const currentTrack = audio?.currentTrack ?? null;
  const isPlaying = audio?.isPlaying ?? false;
  const isLoading = audio?.isLoading ?? false;
  const currentTime = audio?.currentTime ?? 0;
  const duration = audio?.duration ?? 0;
  const audioError = audio?.audioError ?? false;
  const playCollection = audio?.playCollection;
  const addToQueue = audio?.addToQueue;
  const togglePlayPause = audio?.togglePlayPause;
  const seek = audio?.seek;
  const registerPageTracks = audio?.registerPageTracks;
  const customTracks = audio?.customTracks ?? EMPTY_LIST;
  const playCounts = audio?.playCounts ?? EMPTY_MAP;
  const getPlayCount = audio?.getPlayCount;
  const trackDownload = audio?.trackDownload;

  const [searchQuery, setSearchQuery] = useState('');
  const [moodFilter, setMoodFilter] = useState('all');
  const [showSoundCloud, setShowSoundCloud] = useState(false);
  const progressBarRef = useRef(null);

  const mergedTracks = useMemo(() => {
    const customPublishing = customTracks.filter((t) => t?.sourceSection === 'publishing');
    return mergeCatalogTracks(publishingTracks, customPublishing);
  }, [customTracks]);

  useEffect(() => {
    if (mergedTracks.length > 0) {
      registerPageTracks?.({
        title: 'Musica De NS — Publishing Catalog',
        route: '/publishing#catalog',
        tracks: mergedTracks,
      });
    }
  }, [registerPageTracks, mergedTracks]);

  const filteredTracks = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const activeMood = MOOD_FILTERS.find((m) => m.id === moodFilter);

    return mergedTracks.filter((track) => {
      const moodText = String(track.mood || track.genre || '').toLowerCase();
      const titleText = String(track.title || track.mixTitle || '').toLowerCase();
      const ascapText = String(track.ascapId || '').toLowerCase();

      if (activeMood && activeMood.terms) {
        const matchesMood = activeMood.terms.some((term) => moodText.includes(term));
        if (!matchesMood) return false;
      }

      if (query) {
        return (
          titleText.includes(query) ||
          moodText.includes(query) ||
          ascapText.includes(query)
        );
      }

      return true;
    });
  }, [mergedTracks, searchQuery, moodFilter]);

  const handlePlayToggle = (track, index) => {
    const isCurrent =
      currentTrack &&
      (currentTrack.id === track.id || (track.mp3Url && currentTrack.mp3Url === track.mp3Url));
    if (isCurrent && togglePlayPause) {
      togglePlayPause();
    } else if (playCollection) {
      playCollection(filteredTracks, index);
    }
  };

  const handleSeek = (e) => {
    if (!progressBarRef.current || !seek || !duration) return;
    const rect = progressBarRef.current.getBoundingClientRect();
    const clickX = Math.max(0, Math.min(e.clientX - rect.left, rect.width));
    seek((clickX / rect.width) * duration);
  };

  return (
    <section
      id="catalog"
      className="theme-card-glass rounded-2xl p-5 sm:p-8 mb-14 overflow-hidden scroll-mt-24"
    >
      {/* Header + Bulk Actions */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-6 border-b border-slate-200/80 dark:border-white/10">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <h2 className="text-2xl md:text-3xl font-bold theme-heading">
              Licensing Catalog
            </h2>
            <span className="text-xs font-mono font-semibold px-2.5 py-0.5 rounded-full theme-card-subtle theme-muted">
              {mergedTracks.length} Tracks
            </span>
          </div>
          <p className="text-sm theme-muted">
            Audition publishing versions, download evaluation MP3s, or send a pre-filled licensing request.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => playCollection?.(filteredTracks, 0)}
            disabled={filteredTracks.length === 0}
            className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold brand-btn-glass cursor-pointer disabled:opacity-50"
          >
            ▶ Play All
          </button>
          <button
            type="button"
            onClick={() => addToQueue?.(filteredTracks)}
            disabled={filteredTracks.length === 0}
            className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold theme-card-subtle theme-heading hover:bg-slate-900/10 dark:hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-50"
          >
            + Queue All
          </button>
        </div>
      </div>

      {/* Search & Mood Filters */}
      <div className="py-5 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <svg
              className="w-4 h-4 theme-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 21l-4.35-4.35M11 19a8 8 0 100-16 8 8 0 000 16z"
              />
            </svg>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by title, mood, or ASCAP ID..."
              aria-label="Search publishing catalog"
              className="w-full pl-10 pr-4 py-2 rounded-xl text-sm theme-card-subtle theme-heading placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200/80 dark:border-white/10 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
            />
          </div>
          <p className="text-xs font-medium theme-muted">
            Showing {filteredTracks.length} of {mergedTracks.length} publishing tracks
          </p>
        </div>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter tracks by mood">
          {MOOD_FILTERS.map((filter) => {
            const active = moodFilter === filter.id;
            return (
              <button
                key={filter.id}
                type="button"
                onClick={() => setMoodFilter(filter.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                  active
                    ? 'brand-pill-active'
                    : 'theme-card-subtle theme-body hover:theme-heading'
                }`}
              >
                {filter.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Track List */}
      {filteredTracks.length === 0 ? (
        <div className="theme-card-subtle rounded-xl p-8 text-center">
          <p className="text-sm font-semibold theme-heading mb-1">No matching tracks found</p>
          <p className="text-xs theme-muted mb-4">
            Try clearing your search or selecting &ldquo;All Tracks&rdquo;.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setMoodFilter('all');
            }}
            className="px-4 py-2 rounded-xl text-xs font-semibold brand-btn-glass cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredTracks.map((track, idx) => {
            const title = track.title || track.mixTitle;
            const isCurrent =
              currentTrack &&
              (currentTrack.id === track.id ||
                (track.mp3Url && currentTrack.mp3Url === track.mp3Url));
            const trackPlaying = isCurrent && isPlaying;
            const trackLoading = isCurrent && isLoading;
            const trackError = isCurrent && audioError;
            const progressPercent = isCurrent && duration ? (currentTime / duration) * 100 : 0;
            const moodTags = String(track.mood || track.genre || '')
              .split(',')
              .map((tag) => tag.trim())
              .filter(Boolean);
            const downloadHref = buildEdgeDownloadUrl(
              track.downloadUrl || track.mp3Url,
              `${title}.mp3`
            );
            const analyticsId = getTrackAnalyticsId(track);
            const playCount = getPlayCount
              ? getPlayCount(track)
              : analyticsId
                ? playCounts[analyticsId] || 0
                : 0;

            return (
              <div
                key={track.id}
                className={`rounded-2xl p-4 sm:p-5 transition-all duration-200 border ${
                  isCurrent
                    ? 'theme-card border-sky-500/40 dark:border-sky-400/40 shadow-md ring-1 ring-sky-500/20'
                    : 'theme-card-subtle border-slate-200/80 dark:border-white/10 hover:border-slate-900/20 dark:hover:border-white/25'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  {/* Left: Play Button + Track Metadata */}
                  <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => handlePlayToggle(track, idx)}
                      aria-label={
                        trackPlaying ? `Pause ${title}` : `Listen to ${title}`
                      }
                      className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 transition-all cursor-pointer shadow-sm ${
                        trackPlaying
                          ? 'bg-sky-600 text-white hover:bg-sky-700'
                          : 'brand-btn-glass'
                      }`}
                    >
                      {trackLoading ? (
                        <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                      ) : trackPlaying ? (
                        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M6 5h4v14H6V5zm8 0h4v14h-4V5z" />
                        </svg>
                      ) : (
                        <svg className="w-4 h-4 ml-0.5" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M8 5v14l11-7z" />
                        </svg>
                      )}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base sm:text-lg font-bold theme-heading leading-snug">
                          {title}
                        </h3>
                        {trackPlaying && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30">
                            Playing
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 mt-1.5">
                        {moodTags.map((tag) => (
                          <span
                            key={tag}
                            className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-900/5 dark:bg-white/10 theme-body"
                          >
                            {tag}
                          </span>
                        ))}
                        {track.ascapId && (
                          <span className="font-mono text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-900/8 dark:bg-white/10 theme-muted">
                            ASCAP ID: {track.ascapId}
                          </span>
                        )}
                        {SHOW_PLAY_COUNTS && playCount > 0 && (
                          <span className="font-mono text-[11px] theme-muted">
                            • {formatPlayCount(playCount)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right: Action Buttons (Queue, Download, Request License Email) */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0 pl-14 sm:pl-0">
                    <button
                      type="button"
                      onClick={() => addToQueue?.(track)}
                      className="px-3 py-2 rounded-xl text-xs font-semibold theme-card border border-slate-200/80 dark:border-white/10 theme-body hover:theme-heading transition-colors cursor-pointer"
                      title={`Add ${title} to queue`}
                    >
                      + Queue
                    </button>

                    {downloadHref && (
                      <a
                        href={downloadHref}
                        onClick={() => trackDownload?.(track)}
                        download={`${title}.mp3`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold theme-card border border-slate-200/80 dark:border-white/10 theme-heading hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors"
                        title={`Download ${title} (MP3)`}
                        aria-label={`Download ${title}`}
                      >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                        </svg>
                        <span>Download</span>
                      </a>
                    )}

                    <a
                      href={buildLicensingMailto(track)}
                      aria-label={`Generate a licensing request email for ${title}`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold brand-btn-glass"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                      </svg>
                      <span>Request License</span>
                    </a>
                  </div>
                </div>

                {/* Inline Scrubber when this track is active */}
                {isCurrent && (
                  <div className="mt-3 pt-3 border-t border-slate-200/70 dark:border-white/10">
                    {trackError ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-red-600 dark:text-red-400">
                        <span>
                          Direct CDN stream unavailable for this track right now.
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowSoundCloud(true)}
                          className="font-semibold underline cursor-pointer"
                        >
                          Open SoundCloud Player
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-3">
                        <span className="text-[11px] font-mono theme-muted w-10 text-right">
                          {formatTime(currentTime)}
                        </span>
                        <div
                          ref={progressBarRef}
                          onClick={handleSeek}
                          role="slider"
                          aria-label={`Seek ${title}`}
                          aria-valuemin={0}
                          aria-valuemax={Math.floor(duration || 0)}
                          aria-valuenow={Math.floor(currentTime || 0)}
                          tabIndex={0}
                          className="flex-1 h-2 rounded-full bg-slate-900/10 dark:bg-white/15 cursor-pointer overflow-hidden"
                        >
                          <div
                            className="h-full bg-sky-600 dark:bg-sky-400 rounded-full transition-all duration-100"
                            style={{ width: `${Math.min(100, Math.max(0, progressPercent))}%` }}
                          />
                        </div>
                        <span className="text-[11px] font-mono theme-muted w-10">
                          {formatTime(duration)}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Collapsible SoundCloud Alternative Player */}
      <div className="mt-6 pt-5 border-t border-slate-200/80 dark:border-white/10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs theme-muted">
            Prefer SoundCloud? Stream the full{' '}
            <a
              href={PUBLISHER_INFO.soundcloudUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:theme-heading"
            >
              Publishing Versions playlist
            </a>{' '}
            directly.
          </p>
          <button
            type="button"
            onClick={() => setShowSoundCloud((prev) => !prev)}
            className="text-xs font-semibold theme-heading hover:opacity-75 transition-opacity cursor-pointer"
          >
            {showSoundCloud ? 'Hide SoundCloud Player ▲' : 'Show SoundCloud Player ▼'}
          </button>
        </div>

        {showSoundCloud && (
          <div className="theme-card-subtle rounded-xl p-4 mt-4 shadow-sm">
            <iframe
              width="100%"
              height="380"
              allow="autoplay"
              title="Natural Selection Publishing Versions on SoundCloud"
              src={`https://w.soundcloud.com/player/?url=https%3A//api.soundcloud.com/playlists/soundcloud%253Aplaylists%253A${PUBLISHER_INFO.soundcloudPlaylistId}&color=%230284c7&auto_play=false&hide_related=false&show_comments=true&show_user=true&show_reposts=false&show_teaser=true&visual=true`}
              className="rounded-lg"
            />
          </div>
        )}
      </div>
    </section>
  );
}
