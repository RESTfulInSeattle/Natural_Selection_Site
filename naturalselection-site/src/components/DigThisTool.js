'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { useAudio } from '@/context/AudioContext';
import { formatCrateExport } from '@/lib/digThis';
import DigThisAiPartner from '@/components/DigThisAiPartner';
import DigThisAgentConnect from '@/components/DigThisAgentConnect';

const HISTORY_STORAGE_KEY = 'ns-dig-this-history';
const CRATE_STORAGE_KEY = 'ns-dig-this-crate';

const EXAMPLE_TRACKS = [
  { title: 'Good Life', artist: 'Inner City' },
  { title: 'Windowlicker', artist: 'Aphex Twin' },
  { title: 'Brown Paper Bag', artist: 'Roni Size' },
  { title: 'Strings of Life', artist: 'Rhythim Is Rhythim' },
  { title: 'Midnight Request Line', artist: 'Skream' },
];

const DIG_TABS = [
  { id: 'all', label: 'All Crate Paths' },
  { id: 'bandcamp', label: 'Bandcamp & Stores' },
  { id: 'artist', label: 'More From Artist' },
  { id: 'label', label: 'Record Label' },
  { id: 'credits', label: 'Credits & Lineage' },
  { id: 'similar', label: 'More Like It' },
];

function CrateArtwork({ src, alt, className = 'w-14 h-14' }) {
  const [failedSrc, setFailedSrc] = useState(null);
  const hasValidImage = Boolean(src) && failedSrc !== src;

  return (
    <div
      className={`relative shrink-0 rounded-xl overflow-hidden bg-slate-900/10 dark:bg-white/10 border border-slate-900/10 dark:border-white/10 flex items-center justify-center ${className}`}
    >
      {hasValidImage ? (
        <Image
          src={src}
          alt={alt || 'Release artwork'}
          fill
          unoptimized
          sizes="120px"
          className="object-cover"
          onError={() => setFailedSrc(src)}
        />
      ) : (
        <svg
          className="w-6 h-6 text-slate-500 dark:text-slate-400"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9" strokeWidth="1.75" />
          <circle cx="12" cy="12" r="3" strokeWidth="1.75" />
        </svg>
      )}
    </div>
  );
}

function ExternalLinkIcon({ className = 'w-3.5 h-3.5' }) {
  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
      />
    </svg>
  );
}

function readStoredHistory() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, 6) : [];
  } catch {
    return [];
  }
}

function readStoredCrate() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CRATE_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, 100) : [];
  } catch {
    return [];
  }
}

function makeCrateKey(artist = '', title = '') {
  return `${String(artist || '').trim().toLowerCase()}::${String(title || '').trim().toLowerCase()}`;
}

function triggerFileDownload(content, filename, mimeType) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function DigThisTool() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const audioCtx = useAudio();

  const initialQuery = searchParams?.get('q') || '';
  const initialArtist = searchParams?.get('artist') || '';

  const [songInput, setSongInput] = useState(initialQuery);
  const [artistInput, setArtistInput] = useState(initialArtist);

  const [matches, setMatches] = useState([]);
  const [selectedTrackId, setSelectedTrackId] = useState('');
  const [digData, setDigData] = useState(null);
  const [activeTab, setActiveTab] = useState('all');

  const [isSearching, setIsSearching] = useState(false);
  const [isDigging, setIsDigging] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [hasSearched, setHasSearched] = useState(false);

  const [recentDigs, setRecentDigs] = useState(() => readStoredHistory());
  const [crateItems, setCrateItems] = useState(() => readStoredCrate());
  const [crateOpen, setCrateOpen] = useState(false);
  const [crateCopied, setCrateCopied] = useState(false);
  const [aiPanelOpen, setAiPanelOpen] = useState(false);
  const [agentPanelOpen, setAgentPanelOpen] = useState(false);
  const [digTrail, setDigTrail] = useState([]);
  const [previewingUrl, setPreviewingUrl] = useState('');

  const jumpToSection = useCallback((elementId, beforeScroll) => {
    if (typeof beforeScroll === 'function') {
      beforeScroll();
    }
    if (typeof document !== 'undefined') {
      setTimeout(() => {
        const el = document.getElementById(elementId);
        if (el && typeof el.scrollIntoView === 'function') {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 20);
    }
  }, []);

  const previewAudioRef = useRef(null);
  const initialAutoRanRef = useRef('');

  const stopPreview = useCallback(() => {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current.currentTime = 0;
    }
    setPreviewingUrl('');
  }, []);

  useEffect(() => {
    return () => {
      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
      }
    };
  }, []);

  const togglePreview = useCallback(
    (url) => {
      if (!url) return;

      if (previewingUrl === url) {
        stopPreview();
        return;
      }

      // Pause main site transport if currently playing so audio streams do not overlap
      if (audioCtx?.isPlaying && audioCtx?.togglePlayPause) {
        audioCtx.togglePlayPause();
      }

      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
      }

      const audio = new Audio(url);
      audio.volume = 0.85;
      audio.onended = () => setPreviewingUrl('');
      audio.onerror = () => setPreviewingUrl('');
      previewAudioRef.current = audio;

      const playPromise = audio.play();
      setPreviewingUrl(url);
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => setPreviewingUrl(''));
      }
    },
    [audioCtx, previewingUrl, stopPreview]
  );

  const saveRecentDig = useCallback((trackItem) => {
    if (!trackItem?.title) return;
    setRecentDigs((prev) => {
      const entry = {
        title: trackItem.title,
        artist: trackItem.artist || '',
      };
      const filtered = prev.filter(
        (item) =>
          !(
            item.title.toLowerCase() === entry.title.toLowerCase() &&
            item.artist.toLowerCase() === entry.artist.toLowerCase()
          )
      );
      const next = [entry, ...filtered].slice(0, 6);
      try {
        window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota issues
      }
      return next;
    });
  }, []);

  const clearHistory = () => {
    setRecentDigs([]);
    try {
      window.localStorage.removeItem(HISTORY_STORAGE_KEY);
    } catch {
      // Ignore storage issues
    }
  };

  const persistCrate = useCallback((nextItems) => {
    try {
      window.localStorage.setItem(CRATE_STORAGE_KEY, JSON.stringify(nextItems));
    } catch {
      // Ignore storage quota issues
    }
  }, []);

  const isTrackInCrate = useCallback(
    (artist, title) => {
      const key = makeCrateKey(artist, title);
      return crateItems.some((item) => makeCrateKey(item.artist, item.title) === key);
    },
    [crateItems]
  );

  const toggleCrateItem = useCallback(
    (item) => {
      if (!item?.title) return;
      const key = makeCrateKey(item.artist, item.title);
      setCrateItems((prev) => {
        const exists = prev.some((c) => makeCrateKey(c.artist, c.title) === key);
        const next = exists
          ? prev.filter((c) => makeCrateKey(c.artist, c.title) !== key)
          : [
              {
                id: key,
                title: item.title,
                artist: item.artist || '',
                album: item.album || '',
                label: item.label || '',
                year: item.year || '',
                bpm: item.bpm || null,
                tags: Array.isArray(item.tags) ? item.tags.slice(0, 4) : [],
                artworkUrl: item.artworkUrl || '',
                previewUrl: item.previewUrl || '',
                bandcampUrl:
                  item.bandcampUrl ||
                  `https://bandcamp.com/search?q=${encodeURIComponent(
                    [item.artist, item.title].filter(Boolean).join(' ')
                  )}&item_type=t`,
                discogsUrl:
                  item.discogsUrl ||
                  `https://www.discogs.com/search/?q=${encodeURIComponent(
                    [item.artist, item.title].filter(Boolean).join(' ')
                  )}&type=all`,
              },
              ...prev,
            ].slice(0, 100);
        persistCrate(next);
        return next;
      });
    },
    [persistCrate]
  );

  const clearCrate = () => {
    setCrateItems([]);
    setCrateOpen(false);
    try {
      window.localStorage.removeItem(CRATE_STORAGE_KEY);
    } catch {
      // Ignore storage issues
    }
  };

  const handleCopyCrate = async () => {
    const text = formatCrateExport(crateItems, 'text');
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      }
      setCrateCopied(true);
      setTimeout(() => setCrateCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleExportCrate = (format) => {
    const content = formatCrateExport(crateItems, format);
    if (format === 'csv') {
      triggerFileDownload(content, 'dig-this-crate.csv', 'text/csv;charset=utf-8');
    } else if (format === 'm3u') {
      triggerFileDownload(content, 'dig-this-crate.m3u', 'audio/x-mpegurl;charset=utf-8');
    }
  };

  const pushDigTrail = useCallback((entry) => {
    if (!entry?.title) return;
    const key = makeCrateKey(entry.artist, entry.title);
    setDigTrail((prev) => {
      const existingIdx = prev.findIndex((t) => makeCrateKey(t.artist, t.title) === key);
      if (existingIdx !== -1) {
        return prev.slice(0, existingIdx + 1);
      }
      return [
        ...prev,
        {
          title: entry.title,
          artist: entry.artist || '',
        },
      ].slice(-8);
    });
  }, []);

  const executeDeepDig = useCallback(
    async (trackCandidate) => {
      if (!trackCandidate) return;
      stopPreview();
      setSelectedTrackId(trackCandidate.id || '');
      setIsDigging(true);
      setErrorMsg('');

      try {
        const params = new URLSearchParams({
          mode: 'dig',
          title: trackCandidate.title || '',
          artist: trackCandidate.artist || '',
          album: trackCandidate.album || '',
          recordingId: trackCandidate.recordingId || '',
          artistId: trackCandidate.artistId || '',
          releaseId: trackCandidate.releaseId || '',
          itunesArtistId: trackCandidate.itunesArtistId || '',
          itunesCollectionId: trackCandidate.itunesCollectionId || '',
        });

        const res = await fetch(`/api/dj-tools/dig-this?${params.toString()}`);
        const payload = await res.json();

        if (!res.ok) {
          throw new Error(payload?.error || 'Could not dig track details.');
        }

        setDigData(payload);
        const resolvedEntry = {
          title: payload?.track?.title || trackCandidate.title,
          artist: payload?.track?.artist || trackCandidate.artist,
        };
        saveRecentDig(resolvedEntry);
        pushDigTrail(resolvedEntry);
      } catch (err) {
        setErrorMsg(err?.message || 'Unable to dig further on this track right now.');
      } finally {
        setIsDigging(false);
      }
    },
    [pushDigTrail, saveRecentDig, stopPreview]
  );

  const runSearch = useCallback(
    async (queryTitle, queryArtist = '', updateUrl = true) => {
      const cleanTitle = String(queryTitle || '').trim();
      const cleanArtist = String(queryArtist || '').trim();
      if (!cleanTitle) {
        setErrorMsg('Enter a song title to start digging.');
        return;
      }

      stopPreview();
      setSongInput(cleanTitle);
      setArtistInput(cleanArtist);
      setIsSearching(true);
      setErrorMsg('');
      setHasSearched(true);
      setDigData(null);

      if (updateUrl && router?.replace) {
        const nextParams = new URLSearchParams({ q: cleanTitle });
        if (cleanArtist) nextParams.set('artist', cleanArtist);
        router.replace(`/dj-tools/dig-this?${nextParams.toString()}`, { scroll: false });
      }

      try {
        const params = new URLSearchParams({ mode: 'search', q: cleanTitle });
        if (cleanArtist) params.set('artist', cleanArtist);

        const res = await fetch(`/api/dj-tools/dig-this?${params.toString()}`);
        const payload = await res.json();

        if (!res.ok) {
          throw new Error(payload?.error || 'Track search failed.');
        }

        const foundTracks = Array.isArray(payload?.tracks) ? payload.tracks : [];
        setMatches(foundTracks);

        if (foundTracks.length > 0) {
          await executeDeepDig(foundTracks[0]);
        } else {
          // Even when no exact metadata match is found, run fallback link generation so the DJ still gets crate links
          await executeDeepDig({
            id: 'direct-query',
            title: payload?.query?.title || cleanTitle,
            artist: payload?.query?.artist || cleanArtist,
          });
        }
      } catch (err) {
        setMatches([]);
        setErrorMsg(err?.message || 'Unable to search for that song right now.');
      } finally {
        setIsSearching(false);
      }
    },
    [executeDeepDig, router, stopPreview]
  );

  // Auto-run if URL was opened with ?q=...
  useEffect(() => {
    const key = `${initialQuery}::${initialArtist}`;
    if (initialQuery && initialAutoRanRef.current !== key) {
      initialAutoRanRef.current = key;
      runSearch(initialQuery, initialArtist, false);
    }
  }, [initialQuery, initialArtist, runSearch]);

  const handleFormSubmit = (e) => {
    e.preventDefault();
    runSearch(songInput, artistInput, true);
  };

  const activeTrack = digData?.track;
  const activeArtist = digData?.artist;
  const labels = Array.isArray(digData?.labels) ? digData.labels : [];
  const primaryLabel = labels[0] || null;
  const credits = Array.isArray(digData?.credits) ? digData.credits : [];
  const relatedRecordings = Array.isArray(digData?.relatedRecordings)
    ? digData.relatedRecordings
    : [];
  const artistAliases = Array.isArray(activeArtist?.aliases) ? activeArtist.aliases : [];
  const similarArtists = Array.isArray(digData?.similarArtists) ? digData.similarArtists : [];
  const bandcampLinks = Array.isArray(digData?.links?.bandcamp) ? digData.links.bandcamp : [];
  const tagLinks = Array.isArray(digData?.links?.tags) ? digData.links.tags : [];
  const storeLinks = Array.isArray(digData?.links?.stores) ? digData.links.stores : [];

  const showBandcampSection = activeTab === 'all' || activeTab === 'bandcamp';
  const showArtistSection = activeTab === 'all' || activeTab === 'artist';
  const showLabelSection = activeTab === 'all' || activeTab === 'label';
  const showCreditsSection = activeTab === 'all' || activeTab === 'credits';
  const showSimilarSection = activeTab === 'all' || activeTab === 'similar';

  const activeTrackInCrate = activeTrack
    ? isTrackInCrate(activeTrack.artist, activeTrack.title)
    : false;

  return (
    <div className="space-y-6">
      {/* Quick-Jump Workspace Navigation */}
      <nav
        aria-label="Dig This workspace navigation"
        className="theme-card-glass rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2.5"
      >
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => jumpToSection('dig-search')}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold theme-card-subtle theme-heading hover:opacity-85 cursor-pointer"
          >
            Crate Search
          </button>
          {digData && (
            <button
              type="button"
              onClick={() => jumpToSection('dig-results')}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-cyan-500/15 text-cyan-800 dark:text-cyan-200 border border-cyan-500/30 hover:bg-cyan-500/25 cursor-pointer"
            >
              Active Dig
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              jumpToSection(crateItems.length > 0 ? 'dig-crate-bag' : 'dig-search', () => {
                if (crateItems.length > 0) setCrateOpen(true);
              })
            }
            className="px-3 py-1.5 rounded-xl text-xs font-semibold theme-card-subtle theme-heading hover:opacity-85 cursor-pointer"
          >
            Crate Bag ({crateItems.length})
          </button>
          <button
            type="button"
            onClick={() => jumpToSection('dig-ai-partner', () => setAiPanelOpen(true))}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-cyan-500/12 text-cyan-800 dark:text-cyan-200 border border-cyan-500/25 hover:bg-cyan-500/20 cursor-pointer"
          >
            AI Crate Partner (BYOK)
          </button>
          <button
            type="button"
            onClick={() => jumpToSection('dig-agent-connect', () => setAgentPanelOpen(true))}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-indigo-500/12 text-indigo-800 dark:text-indigo-200 border border-indigo-500/25 hover:bg-indigo-500/20 cursor-pointer"
          >
            MCP Server &amp; Skill
          </button>
        </div>

        <Link
          href="/dj-tools/bpm-counter"
          className="px-3 py-1.5 rounded-xl text-xs font-semibold theme-card-subtle theme-muted hover:opacity-85 transition-opacity"
        >
          BPM Counter →
        </Link>
      </nav>

      {/* Search Console Card */}
      <div id="dig-search" className="theme-card-glass rounded-2xl p-6 sm:p-8 scroll-mt-24">
        <form onSubmit={handleFormSubmit} className="space-y-4">
          <div className="grid md:grid-cols-12 gap-3.5">
            <div className="md:col-span-6">
              <label
                htmlFor="dig-song-input"
                className="block text-xs font-semibold uppercase tracking-wider theme-muted mb-1.5"
              >
                Song Title
              </label>
              <input
                id="dig-song-input"
                type="text"
                value={songInput}
                onChange={(e) => setSongInput(e.target.value)}
                placeholder='Enter a song title (or "Artist - Song Title")...'
                className="w-full px-4 py-3 rounded-xl bg-white/85 dark:bg-black/45 border border-slate-900/15 dark:border-white/15 text-sm sm:text-base theme-heading placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-500 dark:focus:ring-white/40"
              />
            </div>

            <div className="md:col-span-4">
              <label
                htmlFor="dig-artist-input"
                className="block text-xs font-semibold uppercase tracking-wider theme-muted mb-1.5"
              >
                Artist Filter <span className="font-normal opacity-75">(Optional)</span>
              </label>
              <input
                id="dig-artist-input"
                type="text"
                value={artistInput}
                onChange={(e) => setArtistInput(e.target.value)}
                placeholder="Narrow by artist name..."
                className="w-full px-4 py-3 rounded-xl bg-white/85 dark:bg-black/45 border border-slate-900/15 dark:border-white/15 text-sm sm:text-base theme-heading placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-500 dark:focus:ring-white/40"
              />
            </div>

            <div className="md:col-span-2 flex items-end">
              <button
                type="submit"
                disabled={isSearching || isDigging}
                className="w-full py-3 px-5 rounded-xl brand-btn-glass font-bold text-sm sm:text-base disabled:opacity-60 cursor-pointer"
              >
                {isSearching ? 'Searching...' : 'Dig This'}
              </button>
            </div>
          </div>
        </form>

        {/* Quick Example Tracks */}
        <div className="mt-4 pt-4 border-t border-slate-900/10 dark:border-white/10 flex flex-wrap items-center gap-2 text-xs">
          <span className="theme-muted font-semibold">Sample crates:</span>
          {EXAMPLE_TRACKS.map((sample) => (
            <button
              key={`${sample.artist}-${sample.title}`}
              type="button"
              onClick={() => runSearch(sample.title, sample.artist, true)}
              className="px-3 py-1.5 rounded-full theme-card-subtle theme-body hover:opacity-80 transition-opacity cursor-pointer"
            >
              {sample.artist} – {sample.title}
            </button>
          ))}
        </div>

        {/* Recent Digs History */}
        {recentDigs.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
            <span className="theme-muted font-semibold">Recent digs:</span>
            {recentDigs.map((item) => (
              <button
                key={`recent-${item.artist}-${item.title}`}
                type="button"
                onClick={() => runSearch(item.title, item.artist, true)}
                className="px-2.5 py-1 rounded-lg bg-slate-900/5 dark:bg-white/8 border border-slate-900/10 dark:border-white/12 theme-body hover:opacity-80 transition-opacity cursor-pointer"
              >
                {item.artist ? `${item.artist} – ${item.title}` : item.title}
              </button>
            ))}
            <button
              type="button"
              onClick={clearHistory}
              className="px-2 py-1 text-xs theme-muted underline hover:opacity-80 cursor-pointer"
            >
              Clear
            </button>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="mt-4 rounded-xl px-4 py-3 text-sm bg-red-500/10 border border-red-500/25 text-red-700 dark:text-red-300"
          >
            {errorMsg}
          </div>
        )}

        {/* Session Crate Bag Bar */}
        {crateItems.length > 0 && (
          <div id="dig-crate-bag" className="mt-4 pt-4 border-t border-slate-900/10 dark:border-white/10 scroll-mt-24">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setCrateOpen((prev) => !prev)}
                aria-expanded={crateOpen}
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-cyan-500/15 text-cyan-800 dark:text-cyan-200 border border-cyan-500/30 hover:bg-cyan-500/25 transition-colors cursor-pointer"
              >
                <span>Crate Bag ({crateItems.length})</span>
                <span aria-hidden="true">{crateOpen ? '▲' : '▼'}</span>
              </button>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleCopyCrate}
                  className="px-2.5 py-1 rounded-lg text-xs font-semibold theme-card-subtle theme-heading hover:opacity-80 cursor-pointer"
                >
                  {crateCopied ? 'Copied!' : 'Copy Tracklist'}
                </button>
                <button
                  type="button"
                  onClick={() => handleExportCrate('csv')}
                  className="px-2.5 py-1 rounded-lg text-xs font-semibold theme-card-subtle theme-heading hover:opacity-80 cursor-pointer"
                >
                  Export CSV
                </button>
                <button
                  type="button"
                  onClick={() => handleExportCrate('m3u')}
                  className="px-2.5 py-1 rounded-lg text-xs font-semibold theme-card-subtle theme-heading hover:opacity-80 cursor-pointer"
                >
                  Export M3U
                </button>
                <button
                  type="button"
                  onClick={clearCrate}
                  className="px-2 py-1 text-xs theme-muted underline hover:opacity-80 cursor-pointer"
                >
                  Clear Crate
                </button>
              </div>
            </div>

            {crateOpen && (
              <div className="mt-3 grid sm:grid-cols-2 gap-2.5">
                {crateItems.map((item) => {
                  const isPlayingCrate =
                    Boolean(item.previewUrl) && previewingUrl === item.previewUrl;
                  return (
                    <div
                      key={item.id}
                      className="theme-card-subtle rounded-xl p-2.5 flex items-center gap-2.5"
                    >
                      <CrateArtwork
                        src={item.artworkUrl}
                        alt={`${item.artist} - ${item.title}`}
                        className="w-10 h-10"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold theme-heading truncate">
                          {item.title}
                        </div>
                        <div className="text-[11px] theme-muted truncate">
                          {[item.artist, item.label, item.bpm ? `${item.bpm} BPM` : '']
                            .filter(Boolean)
                            .join(' • ')}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {item.previewUrl && (
                          <button
                            type="button"
                            onClick={() => togglePreview(item.previewUrl)}
                            aria-label={
                              isPlayingCrate
                                ? `Stop preview for ${item.title}`
                                : `Preview ${item.title}`
                            }
                            className="w-7 h-7 rounded-lg brand-icon-glass flex items-center justify-center text-[11px] font-bold cursor-pointer"
                          >
                            {isPlayingCrate ? '■' : '▶'}
                          </button>
                        )}
                        <a
                          href={item.bandcampUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-cyan-500/12 text-cyan-800 dark:text-cyan-300 border border-cyan-500/25"
                        >
                          BC
                        </a>
                        <button
                          type="button"
                          onClick={() => runSearch(item.title, item.artist, true)}
                          className="px-2 py-1 rounded-lg text-[11px] font-semibold brand-icon-glass cursor-pointer"
                        >
                          Dig
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleCrateItem(item)}
                          aria-label={`Remove ${item.title} from crate`}
                          className="w-7 h-7 rounded-lg theme-card-subtle theme-muted hover:text-red-500 flex items-center justify-center text-xs font-bold cursor-pointer"
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Interactive Dig Trail Breadcrumbs */}
        {digTrail.length > 1 && (
          <nav
            aria-label="Dig trail"
            className="mt-3 pt-3 border-t border-slate-900/10 dark:border-white/10 flex flex-wrap items-center gap-1.5 text-xs"
          >
            <span className="theme-muted font-semibold mr-1">Dig trail:</span>
            {digTrail.map((node, index) => {
              const isCurrent = index === digTrail.length - 1;
              const label = node.artist ? `${node.artist} – ${node.title}` : node.title;
              return (
                <span key={`${node.artist}-${node.title}-${index}`} className="inline-flex items-center gap-1.5">
                  {index > 0 && <span aria-hidden="true" className="theme-muted">→</span>}
                  {isCurrent ? (
                    <span className="px-2 py-0.5 rounded-md font-bold bg-cyan-500/15 text-cyan-800 dark:text-cyan-200 border border-cyan-500/30">
                      {label}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => runSearch(node.title, node.artist, true)}
                      className="px-2 py-0.5 rounded-md theme-card-subtle theme-body hover:opacity-80 cursor-pointer"
                    >
                      {label}
                    </button>
                  )}
                </span>
              );
            })}
            <button
              type="button"
              onClick={() => setDigTrail((prev) => prev.slice(-1))}
              className="ml-1 px-1.5 py-0.5 text-[11px] theme-muted underline hover:opacity-80 cursor-pointer"
            >
              Reset trail
            </button>
          </nav>
        )}
      </div>

      {/* BYOK AI Crate Partner */}
      <DigThisAiPartner
        id="dig-ai-partner"
        isOpen={aiPanelOpen}
        onToggleOpen={setAiPanelOpen}
        activeTrack={activeTrack}
        labels={labels}
        credits={credits}
        crateItems={crateItems}
        isTrackInCrate={isTrackInCrate}
        onToggleCrateItem={toggleCrateItem}
        onDigTrack={(title, artist) => runSearch(title, artist, true)}
      />

      {/* MCP Server & Agent Skill Connect */}
      <DigThisAgentConnect
        id="dig-agent-connect"
        isOpen={agentPanelOpen}
        onToggleOpen={setAgentPanelOpen}
      />

      {/* Candidate Song Matches Switcher */}
      {matches.length > 1 && (
        <div className="theme-card-glass rounded-2xl p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="text-sm font-bold uppercase tracking-wider theme-heading">
              Matching Releases ({matches.length})
            </h2>
            <span className="text-xs theme-muted">
              Select a different recording or artist if your song shares a title
            </span>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {matches.slice(0, 6).map((candidate) => {
              const isSelected = candidate.id === selectedTrackId;
              const isPreviewPlaying =
                Boolean(candidate.previewUrl) && previewingUrl === candidate.previewUrl;

              return (
                <div
                  key={candidate.id}
                  className={`rounded-xl p-3 flex items-center gap-3 border transition-all ${
                    isSelected
                      ? 'brand-pill-active'
                      : 'theme-card-subtle hover:border-slate-900/25 dark:hover:border-white/25'
                  }`}
                >
                  <CrateArtwork
                    src={candidate.artworkUrl}
                    alt={`${candidate.artist} - ${candidate.title}`}
                    className="w-12 h-12"
                  />

                  <button
                    type="button"
                    onClick={() => executeDeepDig(candidate)}
                    className="min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <div
                      className={`text-sm font-bold truncate ${
                        isSelected ? 'text-white' : 'theme-heading'
                      }`}
                    >
                      {candidate.title}
                    </div>
                    <div
                      className={`text-xs truncate ${
                        isSelected ? 'text-slate-200' : 'theme-body'
                      }`}
                    >
                      {candidate.artist}
                    </div>
                    {(candidate.album || candidate.year) && (
                      <div
                        className={`text-[11px] truncate ${
                          isSelected ? 'text-slate-300' : 'theme-muted'
                        }`}
                      >
                        {[candidate.album, candidate.year].filter(Boolean).join(' • ')}
                      </div>
                    )}
                  </button>

                  {candidate.previewUrl && (
                    <button
                      type="button"
                      onClick={() => togglePreview(candidate.previewUrl)}
                      aria-label={
                        isPreviewPlaying
                          ? `Stop preview for ${candidate.title}`
                          : `Preview ${candidate.title}`
                      }
                      className={`shrink-0 w-8 h-8 rounded-full flex items-center justify-center border text-xs font-bold cursor-pointer ${
                        isSelected
                          ? 'bg-white/20 border-white/35 text-white hover:bg-white/30'
                          : 'brand-icon-glass hover:opacity-85'
                      }`}
                    >
                      {isPreviewPlaying ? '■' : '▶'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Loading Skeleton State */}
      {(isSearching || isDigging) && (
        <div
          aria-live="polite"
          className="theme-card-glass rounded-2xl p-8 text-center space-y-2"
        >
          <div className="text-base font-bold theme-heading">
            Pulling records from the crates...
          </div>
          <p className="text-sm theme-muted">
            Checking artist discography, record label imprints, Bandcamp pages, and sonic neighbors.
          </p>
        </div>
      )}

      {/* Empty Initial Guide & Capability Showcase */}
      {!hasSearched && !isSearching && !digData && (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          <div className="theme-card-glass rounded-2xl p-6 flex flex-col justify-between gap-4">
            <div>
              <div className="w-10 h-10 rounded-xl brand-icon-glass flex items-center justify-center font-bold mb-4">
                01
              </div>
              <h3 className="text-lg font-bold theme-heading mb-2">
                Artist, Label &amp; Credits Lineage
              </h3>
              <p className="text-sm theme-body leading-relaxed">
                Uncover the record label, catalog number, producers, remixers, and artist aliases behind a track—then browse sister releases across the imprint.
              </p>
            </div>
            <button
              type="button"
              onClick={() => runSearch('Good Life', 'Inner City', true)}
              className="text-xs font-bold text-cyan-700 dark:text-cyan-300 hover:underline self-start cursor-pointer"
            >
              Try with Inner City – Good Life →
            </button>
          </div>

          <div className="theme-card-glass rounded-2xl p-6 flex flex-col justify-between gap-4">
            <div>
              <div className="w-10 h-10 rounded-xl brand-icon-glass flex items-center justify-center font-bold mb-4">
                02
              </div>
              <h3 className="text-lg font-bold theme-heading mb-2">
                Bandcamp &amp; DJ Record Stores
              </h3>
              <p className="text-sm theme-body leading-relaxed">
                Jump straight to verified official Bandcamp pages and 12+ crate portals including Discogs, Beatport, Traxsource, Juno, WhoSampled, NTS Radio, and MixesDB.
              </p>
            </div>
            <button
              type="button"
              onClick={() => runSearch('Windowlicker', 'Aphex Twin', true)}
              className="text-xs font-bold text-cyan-700 dark:text-cyan-300 hover:underline self-start cursor-pointer"
            >
              Explore Aphex Twin on Bandcamp →
            </button>
          </div>

          <div className="theme-card-glass rounded-2xl p-6 flex flex-col justify-between gap-4">
            <div>
              <div className="w-10 h-10 rounded-xl brand-icon-glass flex items-center justify-center font-bold mb-4">
                03
              </div>
              <h3 className="text-lg font-bold theme-heading mb-2">
                BPM Mix Windows &amp; Crate Bag
              </h3>
              <p className="text-sm theme-body leading-relaxed">
                See ±6% / ±8% pitch mix ranges and half/double-time bridges, save discoveries to your persistent Crate Bag, follow Dig Trail breadcrumbs, and export to CSV or M3U.
              </p>
            </div>
            <Link
              href="/dj-tools/bpm-counter"
              className="text-xs font-bold text-cyan-700 dark:text-cyan-300 hover:underline self-start"
            >
              Open BPM Counter →
            </Link>
          </div>

          <div className="theme-card-glass rounded-2xl p-6 flex flex-col justify-between gap-4">
            <div>
              <div className="w-10 h-10 rounded-xl brand-icon-glass flex items-center justify-center font-bold mb-4">
                04
              </div>
              <h3 className="text-lg font-bold theme-heading mb-2">
                Sonic Neighbors &amp; Setlists
              </h3>
              <p className="text-sm theme-body leading-relaxed">
                Explore related artists, Bandcamp genre tag feeds, and 1001Tracklists club sets to see what working DJs mix before and after the record.
              </p>
            </div>
            <button
              type="button"
              onClick={() => runSearch('Strings of Life', 'Rhythim Is Rhythim', true)}
              className="text-xs font-bold text-cyan-700 dark:text-cyan-300 hover:underline self-start cursor-pointer"
            >
              Dig Detroit techno lineage →
            </button>
          </div>

          <div className="theme-card-glass rounded-2xl p-6 flex flex-col justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 mb-4">
                <span className="w-10 h-10 rounded-xl brand-icon-glass flex items-center justify-center font-bold">
                  05
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-cyan-500/15 text-cyan-800 dark:text-cyan-200 border border-cyan-500/30">
                  BYOK AI
                </span>
              </div>
              <h3 className="text-lg font-bold theme-heading mb-2">
                AI Crate Partner (Your Own Key)
              </h3>
              <p className="text-sm theme-body leading-relaxed">
                Plug in your own OpenAI, Claude, Gemini, or OpenRouter/Ollama key for Before &amp; After transitions, natural-language Vibe Search, liner notes, and Crate Gap analysis.
              </p>
            </div>
            <button
              type="button"
              onClick={() => jumpToSection('dig-ai-partner', () => setAiPanelOpen(true))}
              className="text-xs font-bold text-cyan-700 dark:text-cyan-300 hover:underline self-start cursor-pointer"
            >
              Open AI Crate Partner →
            </button>
          </div>

          <div className="theme-card-glass rounded-2xl p-6 flex flex-col justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 mb-4">
                <span className="w-10 h-10 rounded-xl brand-icon-glass flex items-center justify-center font-bold">
                  06
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-indigo-500/15 text-indigo-800 dark:text-indigo-200 border border-indigo-500/30">
                  MCP &amp; Skill
                </span>
              </div>
              <h3 className="text-lg font-bold theme-heading mb-2">
                MCP Server &amp; Agent Skill
              </h3>
              <p className="text-sm theme-body leading-relaxed">
                Connect Antigravity, Cursor, Claude, or Codex directly to our Streamable HTTP MCP server or download SKILL.md to automate DJ crate research.
              </p>
            </div>
            <button
              type="button"
              onClick={() => jumpToSection('dig-agent-connect', () => setAgentPanelOpen(true))}
              className="text-xs font-bold text-indigo-700 dark:text-indigo-300 hover:underline self-start cursor-pointer"
            >
              Connect Agent / Get SKILL.md →
            </button>
          </div>
        </div>
      )}

      {/* Deep Dig Results Workspace */}
      {digData && !isDigging && (
        <div id="dig-results" className="space-y-6 scroll-mt-24">
          {/* Active Track Spotlight Header */}
          <div className="theme-card-glass rounded-2xl p-6 sm:p-8">
            <div className="flex flex-col md:flex-row md:items-center gap-6">
              <CrateArtwork
                src={activeTrack?.artworkUrl}
                alt={`${activeTrack?.artist} - ${activeTrack?.title}`}
                className="w-24 h-24 sm:w-28 sm:h-28"
              />

              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wider brand-icon-glass">
                    Active Dig
                  </span>
                  {primaryLabel?.name && (
                    <span className="px-3 py-0.5 rounded-full text-xs font-semibold bg-cyan-500/15 text-cyan-800 dark:text-cyan-200 border border-cyan-500/30">
                      Label: {primaryLabel.name}
                      {primaryLabel.catalogNumber ? ` (${primaryLabel.catalogNumber})` : ''}
                    </span>
                  )}
                  {activeTrack?.bpm && (
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30">
                      {activeTrack.bpm} BPM
                    </span>
                  )}
                  {activeTrack?.year && (
                    <span className="text-xs font-mono theme-muted">
                      {activeTrack.year}
                    </span>
                  )}
                </div>

                <h2 className="text-2xl sm:text-3xl font-extrabold theme-heading leading-tight">
                  {activeTrack?.title}
                </h2>

                <div className="text-base sm:text-lg font-medium theme-body">
                  {activeTrack?.artist || 'Artist Unknown'}
                  {activeTrack?.album ? (
                    <span className="theme-muted font-normal"> — {activeTrack.album}</span>
                  ) : null}
                </div>

                {/* Tempo Mix Window & BPM Counter Bridge */}
                {activeTrack?.bpmInfo ? (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs theme-muted pt-0.5">
                    <span>
                      ±6%: <strong className="theme-heading font-mono">{activeTrack.bpmInfo.range6.min}–{activeTrack.bpmInfo.range6.max}</strong> BPM
                    </span>
                    <span>•</span>
                    <span>
                      ±8%: <strong className="theme-heading font-mono">{activeTrack.bpmInfo.range8.min}–{activeTrack.bpmInfo.range8.max}</strong> BPM
                    </span>
                    <span>•</span>
                    <span>
                      Half / Double: <strong className="theme-heading font-mono">{activeTrack.bpmInfo.halfTime} / {activeTrack.bpmInfo.doubleTime}</strong>
                    </span>
                    <Link
                      href="/dj-tools/bpm-counter"
                      className="font-semibold text-cyan-700 dark:text-cyan-300 hover:underline"
                    >
                      Open BPM Counter →
                    </Link>
                  </div>
                ) : (
                  <div className="pt-0.5">
                    <Link
                      href="/dj-tools/bpm-counter"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-700 dark:text-cyan-300 hover:underline"
                    >
                      <span>Tap tempo in BPM Counter →</span>
                    </Link>
                  </div>
                )}

                {Array.isArray(activeTrack?.tags) && activeTrack.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {activeTrack.tags.map((tag) => (
                      <span
                        key={tag}
                        className="px-2.5 py-0.5 rounded-md text-xs theme-card-subtle theme-muted"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Audio Preview & Save to Crate Actions */}
              <div className="shrink-0 flex flex-wrap md:flex-col gap-2">
                {activeTrack?.previewUrl && (
                  <button
                    type="button"
                    onClick={() => togglePreview(activeTrack.previewUrl)}
                    className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl brand-btn-glass font-bold text-sm cursor-pointer"
                  >
                    <span>
                      {previewingUrl === activeTrack.previewUrl ? '■ Stop Preview' : '▶ 30s Preview'}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    toggleCrateItem({
                      title: activeTrack?.title,
                      artist: activeTrack?.artist,
                      album: activeTrack?.album,
                      label: primaryLabel?.name || '',
                      year: activeTrack?.year || '',
                      bpm: activeTrack?.bpm || null,
                      tags: activeTrack?.tags || [],
                      artworkUrl: activeTrack?.artworkUrl || '',
                      previewUrl: activeTrack?.previewUrl || '',
                      bandcampUrl: bandcampLinks[0]?.url || '',
                      discogsUrl: storeLinks.find((s) => s.id === 'discogs')?.url || '',
                    })
                  }
                  className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                    activeTrackInCrate
                      ? 'bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 border border-emerald-500/35'
                      : 'theme-card-subtle theme-heading hover:opacity-85'
                  }`}
                >
                  <span>{activeTrackInCrate ? '✓ In Crate Bag' : '+ Add to Crate'}</span>
                </button>
              </div>
            </div>

            {/* Filter Section Tabs */}
            <div
              role="tablist"
              aria-label="Crate digging sections"
              className="mt-6 pt-5 border-t border-slate-900/10 dark:border-white/10 flex flex-wrap gap-2"
            >
              {DIG_TABS.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                      isActive
                        ? 'brand-pill-active'
                        : 'theme-card-subtle theme-body hover:opacity-80'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 1. Bandcamp & DJ Crate Destinations */}
          {showBandcampSection && (
            <div className="theme-card-glass rounded-2xl p-6 sm:p-8 space-y-6">
              <div>
                <h3 className="text-xl font-bold theme-heading mb-1">
                  Bandcamp &amp; DJ Record Stores
                </h3>
                <p className="text-sm theme-muted">
                  Direct Bandcamp pages and deep-dig links across independent digital &amp; vinyl stores
                </p>
              </div>

              {/* Highlighted Bandcamp Cards */}
              {bandcampLinks.length > 0 && (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {bandcampLinks.map((bc) => (
                    <a
                      key={bc.id}
                      href={bc.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group rounded-xl p-4 border border-cyan-500/30 bg-cyan-500/10 hover:bg-cyan-500/18 transition-all flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-xs font-bold uppercase tracking-wider text-cyan-800 dark:text-cyan-300">
                            Bandcamp
                          </span>
                          {bc.verified && (
                            <span className="px-2 py-0.2 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30">
                              Verified Page
                            </span>
                          )}
                        </div>
                        <div className="text-sm font-bold theme-heading truncate">
                          {bc.label}
                        </div>
                        <div className="text-xs theme-muted mt-0.5">{bc.sublabel}</div>
                      </div>
                      <ExternalLinkIcon className="w-4 h-4 shrink-0 text-cyan-700 dark:text-cyan-300 group-hover:translate-x-0.5 transition-transform" />
                    </a>
                  ))}
                </div>
              )}

              {/* Other DJ Stores & Mix Setlist Platforms */}
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {storeLinks.map((store) => (
                  <a
                    key={store.id}
                    href={store.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group theme-card-subtle rounded-xl p-3.5 hover:border-slate-900/25 dark:hover:border-white/25 transition-all flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-bold theme-heading">
                          {store.platform}
                        </span>
                        {store.verified && (
                          <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                            Direct
                          </span>
                        )}
                      </div>
                      <div className="text-xs theme-muted truncate">{store.category}</div>
                    </div>
                    <ExternalLinkIcon className="w-3.5 h-3.5 shrink-0 theme-muted group-hover:translate-x-0.5 transition-transform" />
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* 2. More From This Artist */}
          {showArtistSection && (
            <div className="theme-card-glass rounded-2xl p-6 sm:p-8 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="text-xl font-bold theme-heading mb-1">
                    More From {activeArtist?.name || activeTrack?.artist || 'This Artist'}
                  </h3>
                  <p className="text-sm theme-muted">
                    Preview other tracks, browse EPs &amp; albums, or chain-dig deeper into their catalog
                  </p>
                </div>

                {activeArtist?.urls?.bandcamp && (
                  <a
                    href={activeArtist.urls.bandcamp}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-cyan-500/15 text-cyan-800 dark:text-cyan-200 border border-cyan-500/30 hover:bg-cyan-500/25 transition-colors self-start"
                  >
                    <span>Official Artist Bandcamp</span>
                    <ExternalLinkIcon />
                  </a>
                )}
              </div>

              {/* Artist Top Tracks with Preview & Chain Dig */}
              {Array.isArray(activeArtist?.topTracks) && activeArtist.topTracks.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider theme-muted mb-3">
                    Tracks to Check Out
                  </h4>
                  <div className="grid sm:grid-cols-2 gap-3">
                    {activeArtist.topTracks.map((song) => {
                      const isPlayingSong =
                        Boolean(song.previewUrl) && previewingUrl === song.previewUrl;

                      return (
                        <div
                          key={song.id}
                          className="theme-card-subtle rounded-xl p-3 flex items-center gap-3"
                        >
                          <CrateArtwork
                            src={song.artworkUrl}
                            alt={song.title}
                            className="w-12 h-12"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-bold theme-heading truncate">
                              {song.title}
                            </div>
                            <div className="text-xs theme-muted truncate">
                              {[song.album, song.year].filter(Boolean).join(' • ')}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {song.previewUrl && (
                              <button
                                type="button"
                                onClick={() => togglePreview(song.previewUrl)}
                                aria-label={
                                  isPlayingSong
                                    ? `Stop preview for ${song.title}`
                                    : `Preview ${song.title}`
                                }
                                className="w-8 h-8 rounded-lg brand-icon-glass flex items-center justify-center text-xs font-bold cursor-pointer hover:opacity-80"
                              >
                                {isPlayingSong ? '■' : '▶'}
                              </button>
                            )}
                            <a
                              href={song.bandcampSearchUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-cyan-500/12 text-cyan-800 dark:text-cyan-300 border border-cyan-500/25 hover:bg-cyan-500/20"
                            >
                              BC
                            </a>
                            <button
                              type="button"
                              onClick={() =>
                                toggleCrateItem({
                                  title: song.title,
                                  artist: song.artist,
                                  album: song.album,
                                  year: song.year,
                                  artworkUrl: song.artworkUrl,
                                  previewUrl: song.previewUrl,
                                  bandcampUrl: song.bandcampSearchUrl,
                                })
                              }
                              aria-label={
                                isTrackInCrate(song.artist, song.title)
                                  ? `Remove ${song.title} from crate`
                                  : `Add ${song.title} to crate`
                              }
                              className={`px-2 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                                isTrackInCrate(song.artist, song.title)
                                  ? 'bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 border border-emerald-500/35'
                                  : 'theme-card-subtle theme-heading hover:opacity-80'
                              }`}
                            >
                              {isTrackInCrate(song.artist, song.title) ? '✓' : '+'}
                            </button>
                            <button
                              type="button"
                              onClick={() => runSearch(song.title, song.artist, true)}
                              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold brand-icon-glass hover:opacity-80 cursor-pointer"
                            >
                              Dig
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Artist Discography (Albums / EPs / Singles) */}
              {Array.isArray(activeArtist?.releases) && activeArtist.releases.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider theme-muted mb-3">
                    Discography &amp; Releases
                  </h4>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {activeArtist.releases.map((rel) => (
                      <div
                        key={rel.id}
                        className="theme-card-subtle rounded-xl p-3.5 flex flex-col justify-between gap-2.5"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 text-[11px] font-mono theme-muted mb-1">
                            <span>{rel.type}</span>
                            {rel.year && <span>{rel.year}</span>}
                          </div>
                          <div className="text-sm font-bold theme-heading line-clamp-1">
                            {rel.title}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 pt-1">
                          <a
                            href={rel.bandcampSearchUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-700 dark:text-cyan-300 hover:underline"
                          >
                            <span>Bandcamp</span>
                            <ExternalLinkIcon className="w-3 h-3" />
                          </a>
                          <span className="theme-muted text-xs">•</span>
                          <a
                            href={rel.discogsSearchUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-semibold theme-body hover:underline"
                          >
                            <span>Discogs</span>
                            <ExternalLinkIcon className="w-3 h-3" />
                          </a>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {(!activeArtist?.topTracks || activeArtist.topTracks.length === 0) &&
                (!activeArtist?.releases || activeArtist.releases.length === 0) && (
                  <p className="text-sm theme-muted">
                    Use the Bandcamp, Discogs, or Beatport links above to browse releases from{' '}
                    <span className="font-semibold theme-heading">
                      {activeTrack?.artist || 'this artist'}
                    </span>
                    .
                  </p>
                )}
            </div>
          )}

          {/* 3. Record Label Imprint & Catalog */}
          {showLabelSection && (
            <div className="theme-card-glass rounded-2xl p-6 sm:p-8 space-y-6">
              {labels.length > 0 ? (
                labels.map((lbl) => {
                  const labelBandcampUrl =
                    lbl.urls?.bandcamp ||
                    `https://bandcamp.com/search?q=${encodeURIComponent(lbl.name)}&item_type=b`;
                  const labelDiscogsUrl =
                    lbl.urls?.discogs ||
                    `https://www.discogs.com/search/?q=${encodeURIComponent(lbl.name)}&type=label`;
                  const labelBeatportUrl = `https://www.beatport.com/search/labels?q=${encodeURIComponent(lbl.name)}`;

                  return (
                    <div key={lbl.id || lbl.name} className="space-y-5">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                          <div className="text-xs font-bold uppercase tracking-wider theme-muted mb-1">
                            Record Label Imprint
                          </div>
                          <h3 className="text-xl sm:text-2xl font-bold theme-heading">
                            {lbl.name}
                          </h3>
                          <div className="text-xs sm:text-sm theme-muted mt-0.5">
                            {[
                              lbl.catalogNumber ? `Catalog #: ${lbl.catalogNumber}` : '',
                              lbl.country ? `Country: ${lbl.country}` : '',
                              lbl.disambiguation || '',
                            ]
                              .filter(Boolean)
                              .join(' • ') || 'Dig the label catalog for labelmates and sister pressings'}
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <a
                            href={labelBandcampUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-cyan-500/15 text-cyan-800 dark:text-cyan-200 border border-cyan-500/30 hover:bg-cyan-500/25 transition-colors"
                          >
                            <span>
                              {lbl.urls?.bandcamp ? 'Official Label Bandcamp' : 'Find Label on Bandcamp'}
                            </span>
                            <ExternalLinkIcon />
                          </a>
                          <a
                            href={labelDiscogsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold theme-card-subtle theme-heading hover:opacity-85 transition-opacity"
                          >
                            <span>Discogs Catalog</span>
                            <ExternalLinkIcon />
                          </a>
                          <a
                            href={labelBeatportUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold theme-card-subtle theme-heading hover:opacity-85 transition-opacity"
                          >
                            <span>Beatport Label</span>
                            <ExternalLinkIcon />
                          </a>
                        </div>
                      </div>

                      {Array.isArray(lbl.releases) && lbl.releases.length > 0 && (
                        <div>
                          <h4 className="text-xs font-bold uppercase tracking-wider theme-muted mb-3">
                            Catalog Releases on {lbl.name}
                          </h4>
                          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                            {lbl.releases.map((rel) => (
                              <div
                                key={rel.id}
                                className="theme-card-subtle rounded-xl p-3 flex items-center gap-3"
                              >
                                <CrateArtwork
                                  src={rel.artworkUrl}
                                  alt={rel.title}
                                  className="w-11 h-11"
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="text-sm font-bold theme-heading truncate">
                                    {rel.title}
                                  </div>
                                  <div className="text-xs theme-muted">
                                    {[rel.date, rel.country].filter(Boolean).join(' • ') || lbl.name}
                                  </div>
                                  <div className="flex items-center gap-2 mt-1">
                                    <a
                                      href={rel.bandcampSearchUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-[11px] font-semibold text-cyan-700 dark:text-cyan-300 hover:underline"
                                    >
                                      Bandcamp
                                    </a>
                                    <a
                                      href={rel.discogsSearchUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-[11px] font-semibold theme-body hover:underline"
                                    >
                                      Discogs
                                    </a>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              ) : (
                <div className="space-y-3">
                  <h3 className="text-xl font-bold theme-heading">
                    Uncover the Record Label Imprint
                  </h3>
                  <p className="text-sm theme-body max-w-2xl">
                    This track may be self-released, a white-label pressing, or missing imprint metadata in open databases. Check Discogs or Beatport below to inspect exact pressing and label credits:
                  </p>
                  <div className="flex flex-wrap gap-2.5 pt-1">
                    <a
                      href={`https://www.discogs.com/search/?q=${encodeURIComponent(
                        [activeTrack?.artist, activeTrack?.title].filter(Boolean).join(' ')
                      )}&type=release`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold theme-card-subtle theme-heading hover:opacity-85"
                    >
                      <span>Check Pressing Credits on Discogs</span>
                      <ExternalLinkIcon />
                    </a>
                    <a
                      href={`https://www.beatport.com/search?q=${encodeURIComponent(
                        [activeTrack?.artist, activeTrack?.title].filter(Boolean).join(' ')
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold theme-card-subtle theme-heading hover:opacity-85"
                    >
                      <span>Check Imprint on Beatport</span>
                      <ExternalLinkIcon />
                    </a>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 3.5 Credits, Aliases & Sample Lineage */}
          {showCreditsSection && (
            <div className="theme-card-glass rounded-2xl p-6 sm:p-8 space-y-6">
              <div>
                <h3 className="text-xl font-bold theme-heading mb-1">
                  Credits, Aliases &amp; Sample Lineage
                </h3>
                <p className="text-sm theme-muted">
                  Follow remixers, producers, side-project aliases, and sampled recordings to uncover deep crate connections
                </p>
              </div>

              {credits.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider theme-muted mb-3">
                    Producers, Remixers &amp; Personnel
                  </h4>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {credits.map((credit) => (
                      <div
                        key={`${credit.role}-${credit.name}`}
                        className="theme-card-subtle rounded-xl p-3.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-[11px] font-semibold uppercase tracking-wider text-cyan-700 dark:text-cyan-300">
                            {credit.role}
                          </div>
                          <div className="text-sm font-bold theme-heading truncate">
                            {credit.name}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <a
                            href={credit.bandcampSearchUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2 py-1 rounded-lg text-xs font-semibold bg-cyan-500/12 text-cyan-800 dark:text-cyan-300 border border-cyan-500/25"
                          >
                            BC
                          </a>
                          <button
                            type="button"
                            onClick={() => runSearch(credit.name, '', true)}
                            className="px-2.5 py-1 rounded-lg text-xs font-semibold brand-icon-glass hover:opacity-80 cursor-pointer"
                          >
                            Dig
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {artistAliases.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider theme-muted mb-3">
                    Artist Aliases &amp; Side Projects
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {artistAliases.map((alias) => (
                      <div
                        key={alias.name}
                        className="theme-card-subtle rounded-xl px-3 py-2 inline-flex items-center gap-2 text-xs"
                      >
                        <span className="font-bold theme-heading">{alias.name}</span>
                        <a
                          href={alias.bandcampSearchUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-cyan-700 dark:text-cyan-300 hover:underline"
                        >
                          BC
                        </a>
                        <button
                          type="button"
                          onClick={() => runSearch(alias.name, '', true)}
                          className="px-2 py-0.5 rounded-md font-semibold brand-icon-glass hover:opacity-80 cursor-pointer"
                        >
                          Dig
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {relatedRecordings.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider theme-muted mb-3">
                    Connected Recordings &amp; Remixes
                  </h4>
                  <div className="grid sm:grid-cols-2 gap-3">
                    {relatedRecordings.map((rec) => (
                      <div
                        key={`${rec.relation}-${rec.title}`}
                        className="theme-card-subtle rounded-xl p-3 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-[11px] font-semibold uppercase tracking-wider theme-muted">
                            {rec.relation}
                          </div>
                          <div className="text-sm font-bold theme-heading truncate">
                            {rec.title}
                          </div>
                          {rec.artist && (
                            <div className="text-xs theme-muted truncate">{rec.artist}</div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => runSearch(rec.title, rec.artist, true)}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold brand-icon-glass hover:opacity-80 shrink-0 cursor-pointer"
                        >
                          Dig
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* WhoSampled & NTS Radio Lineage Quick Links */}
              <div className="theme-card-subtle rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold theme-heading">
                    Trace Samples, Remixes &amp; Underground Radio Plays
                  </div>
                  <div className="text-xs theme-muted">
                    Check WhoSampled for sample lineage and NTS Radio / MixesDB for underground DJ sets featuring this track.
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <a
                    href={`https://www.whosampled.com/search/?q=${encodeURIComponent(
                      [activeTrack?.artist, activeTrack?.title].filter(Boolean).join(' ')
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold brand-btn-glass"
                  >
                    <span>WhoSampled</span>
                    <ExternalLinkIcon />
                  </a>
                  <a
                    href={`https://www.nts.live/find?q=${encodeURIComponent(
                      [activeTrack?.artist, activeTrack?.title].filter(Boolean).join(' ')
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold theme-card-subtle theme-heading hover:opacity-85"
                  >
                    <span>NTS Radio</span>
                    <ExternalLinkIcon />
                  </a>
                </div>
              </div>
            </div>
          )}

          {/* 4. More Music Like It (Similar Artists + Bandcamp Genre Tags) */}
          {showSimilarSection && (
            <div className="theme-card-glass rounded-2xl p-6 sm:p-8 space-y-6">
              <div>
                <h3 className="text-xl font-bold theme-heading mb-1">
                  More Music Like It
                </h3>
                <p className="text-sm theme-muted">
                  Explore sonic neighbors, Bandcamp genre tag feeds, and DJ tracklists featuring this song
                </p>
              </div>

              {/* Similar Artists Grid */}
              {similarArtists.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider theme-muted mb-3">
                    Related Artists in a Similar Lane
                  </h4>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {similarArtists.map((sim) => (
                      <div
                        key={sim.id}
                        className="theme-card-subtle rounded-xl p-3.5 flex flex-col justify-between gap-3"
                      >
                        <div className="flex items-center gap-3">
                          <CrateArtwork
                            src={sim.pictureUrl}
                            alt={sim.name}
                            className="w-11 h-11"
                          />
                          <div className="min-w-0">
                            <div className="text-sm font-bold theme-heading truncate">
                              {sim.name}
                            </div>
                            <div className="text-xs theme-muted">Similar artist</div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-900/10 dark:border-white/10">
                          <a
                            href={sim.bandcampSearchUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-700 dark:text-cyan-300 hover:underline"
                          >
                            <span>Bandcamp</span>
                            <ExternalLinkIcon className="w-3 h-3" />
                          </a>
                          <button
                            type="button"
                            onClick={() => runSearch(sim.name, '', true)}
                            className="px-2.5 py-1 rounded-lg text-xs font-semibold brand-icon-glass hover:opacity-80 cursor-pointer"
                          >
                            Dig Artist
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Bandcamp Genre & Style Tag Portals */}
              {tagLinks.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider theme-muted mb-3">
                    Dig Genre &amp; Style Tags on Bandcamp
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {tagLinks.map((tag) => (
                      <a
                        key={tag.slug}
                        href={tag.bandcampUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-cyan-500/10 text-cyan-800 dark:text-cyan-200 border border-cyan-500/25 hover:bg-cyan-500/20 transition-colors"
                      >
                        <span>bandcamp.com/discover/{tag.slug}</span>
                        <ExternalLinkIcon className="w-3 h-3" />
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* DJ Setlist Discovery Callout */}
              <div className="theme-card-subtle rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold theme-heading">
                    See What Other DJs Mix With This Track
                  </div>
                  <div className="text-xs theme-muted">
                    Look up recorded club &amp; radio tracklists containing &ldquo;{activeTrack?.title}&rdquo; to discover adjacent tracks in real sets.
                  </div>
                </div>
                <a
                  href={`https://www.1001tracklists.com/search/result.php?main_search=${encodeURIComponent(
                    [activeTrack?.artist, activeTrack?.title].filter(Boolean).join(' ')
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold brand-btn-glass shrink-0 self-start sm:self-center"
                >
                  <span>Search 1001Tracklists</span>
                  <ExternalLinkIcon />
                </a>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
