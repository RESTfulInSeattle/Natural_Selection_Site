'use client';

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  STORE_CATALOG,
  formatDurationMs,
  formatPlaylistCrateExport,
} from '@/lib/playlistToCrate';
import { trackDjToolUsage } from '@/lib/djToolsStats';

const STORE_CART_URLS = {
  beatport: 'https://www.beatport.com/cart',
  bandcamp: 'https://bandcamp.com/',
  traxsource: 'https://www.traxsource.com/cart',
  qobuz: 'https://www.qobuz.com/us-en/cart',
  '7digital': 'https://us.7digital.com/basket',
  bleep: 'https://bleep.com/cart',
};

const SAMPLE_TRACKLIST = [
  'Inner City - Good Life',
  'Kerri Chandler - Rain',
  'Bicep - Glue',
  'Roni Size & Reprazent - Brown Paper Bag',
  'Disclosure - Latch',
  'Peggy Gou - (It Goes Like) Nanana',
].join('\n');

const BATCH_TAB_SIZE = 5;
const PURCHASED_STORAGE_KEY = 'ns_playlist_to_crate_purchased_v1';

function detectPlatformBadge(rawUrl = '') {
  const lower = String(rawUrl || '').toLowerCase();
  if (lower.includes('spotify.com') || lower.startsWith('spotify:')) {
    return { id: 'spotify', label: 'Spotify', color: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30' };
  }
  if (lower.includes('music.apple.com')) {
    return { id: 'apple-music', label: 'Apple Music', color: 'bg-pink-500/15 text-pink-700 dark:text-pink-300 border-pink-500/30' };
  }
  if (lower.includes('soundcloud.com')) {
    return { id: 'soundcloud', label: 'SoundCloud', color: 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30' };
  }
  return null;
}

function formatPrice(price, currency = 'USD') {
  if (typeof price !== 'number' || !Number.isFinite(price)) return null;
  const symbol = currency === 'EUR' ? '€' : currency === 'GBP' ? '£' : '$';
  return `${symbol}${price.toFixed(2)}`;
}

export default function PlaylistToCrateTool() {
  const searchParams = useSearchParams();
  const initialUrl = searchParams?.get('url') || '';

  const [inputMode, setInputMode] = useState('url'); // 'url' | 'manual'
  const [playlistUrl, setPlaylistUrl] = useState(initialUrl);
  const [tracklistText, setTracklistText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [crate, setCrate] = useState(null);

  // Store & selection state (Bandcamp-first by default)
  const [activeStoreId, setActiveStoreId] = useState('bandcamp');
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [purchasedIds, setPurchasedIds] = useState(new Set());
  const [filterText, setFilterText] = useState('');
  const [availabilityFilter, setAvailabilityFilter] = useState('all'); // 'all' | 'bandcamp' | 'fallback' | 'unmatched'
  const [hidePurchased, setHidePurchased] = useState(false);
  const [showSearchLinks, setShowSearchLinks] = useState(false);
  const [expandedSearchTracks, setExpandedSearchTracks] = useState(new Set());

  // Batch tab queue cursor & 1-click Fast-Buy stepper
  const [tabQueueCursor, setTabQueueCursor] = useState(0);
  const [tabQueueNotice, setTabQueueNotice] = useState('');
  const [fastBuyActive, setFastBuyActive] = useState(false);
  const [fastBuyIndex, setFastBuyIndex] = useState(0);

  // Beatport API v4 batch cart state (session-only, never persisted)
  const [showBeatportConfig, setShowBeatportConfig] = useState(false);
  const [beatportToken, setBeatportToken] = useState('');
  const [beatportCarts, setBeatportCarts] = useState([]);
  const [selectedBeatportCartId, setSelectedBeatportCartId] = useState('default');
  const [beatportBusy, setBeatportBusy] = useState(false);
  const [beatportMessage, setBeatportMessage] = useState('');
  const [beatportError, setBeatportError] = useState('');
  const [beatportTrackStatuses, setBeatportTrackStatuses] = useState({});

  // Audio preview playback
  const audioRef = useRef(null);
  const [playingTrackId, setPlayingTrackId] = useState(null);

  // Copy feedback
  const [copyFeedback, setCopyFeedback] = useState('');

  // Load saved purchased track keys from localStorage
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(PURCHASED_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setPurchasedIds(new Set(parsed));
        }
      }
    } catch {
      // Ignore storage read errors
    }
  }, []);

  const persistPurchased = useCallback((nextSet) => {
    try {
      window.localStorage.setItem(
        PURCHASED_STORAGE_KEY,
        JSON.stringify(Array.from(nextSet).slice(-500))
      );
    } catch {
      // Ignore storage write errors
    }
  }, []);

  // Cleanup audio preview on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const importPlaylist = useCallback(
    async ({ url = '', manualText = '' }) => {
      setLoading(true);
      setError('');
      setTabQueueCursor(0);
      setTabQueueNotice('');
      setFastBuyActive(false);
      setFastBuyIndex(0);
      setBeatportMessage('');
      setBeatportError('');
      setBeatportTrackStatuses({});

      if (audioRef.current) {
        audioRef.current.pause();
        setPlayingTrackId(null);
      }

      try {
        const res = await fetch('/api/dj-tools/find-on-bandcamp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            url: url || undefined,
            tracklistText: manualText || undefined,
            enrich: true,
            beatportToken: beatportToken.trim() || undefined,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          setError(data?.error || 'Unable to look up tracks.');
          setCrate(null);
          return;
        }

        setCrate(data);
        setAvailabilityFilter('all');
        setSelectedIds(new Set((data.tracks || []).map((t) => t.id)));
        trackDjToolUsage(
          'find-on-bandcamp',
          'import-playlist',
          `${data.platformLabel || 'Lookup'} (${data.trackCount || 0} tracks)`
        );
      } catch {
        setError('Network error while looking up tracks. Please try again.');
      } finally {
        setLoading(false);
      }
    },
    [beatportToken]
  );

  // Auto-import if arrived via ?url=...
  const didAutoImportRef = useRef(false);
  useEffect(() => {
    if (initialUrl && !didAutoImportRef.current) {
      didAutoImportRef.current = true;
      importPlaylist({ url: initialUrl });
    }
  }, [initialUrl, importPlaylist]);

  const handleUrlSubmit = (e) => {
    e.preventDefault();
    if (!playlistUrl.trim()) {
      setError('Paste a Spotify, Apple Music, or SoundCloud playlist, album, or song URL first.');
      return;
    }
    importPlaylist({ url: playlistUrl.trim() });
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    if (!tracklistText.trim()) {
      setError('Enter at least one "Artist - Song Title" line first.');
      return;
    }
    importPlaylist({ manualText: tracklistText.trim() });
  };

  const handleLoadSampleCrate = () => {
    setInputMode('manual');
    setTracklistText(SAMPLE_TRACKLIST);
    importPlaylist({ manualText: SAMPLE_TRACKLIST });
  };

  const toggleSelectTrack = (trackId) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(trackId)) next.delete(trackId);
      else next.add(trackId);
      return next;
    });
    setTabQueueCursor(0);
  };

  const getTrackPurchaseKey = (track) =>
    `${(track.artist || '').toLowerCase()}::${(track.title || '').toLowerCase()}`;

  const togglePurchased = (track) => {
    const key = getTrackPurchaseKey(track);
    setPurchasedIds((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      persistPurchased(next);
      return next;
    });
  };

  const handleTogglePreview = (track) => {
    if (!track.previewUrl) return;
    if (playingTrackId === track.id && audioRef.current) {
      audioRef.current.pause();
      setPlayingTrackId(null);
      return;
    }

    if (audioRef.current) {
      audioRef.current.pause();
    }
    const audio = new Audio(track.previewUrl);
    audio.onended = () => setPlayingTrackId(null);
    audio.onerror = () => setPlayingTrackId(null);
    audioRef.current = audio;
    setPlayingTrackId(track.id);
    audio.play().catch(() => setPlayingTrackId(null));
  };

  const filteredTracks = useMemo(() => {
    if (!crate?.tracks) return [];
    const q = filterText.trim().toLowerCase();
    return crate.tracks.filter((track) => {
      if (hidePurchased && purchasedIds.has(getTrackPurchaseKey(track))) {
        return false;
      }
      if (availabilityFilter !== 'all') {
        const verified = (track.stores || []).filter((s) => s.verified);
        const onBandcamp = verified.some((s) => s.storeId === 'bandcamp');
        if (availabilityFilter === 'bandcamp' && !onBandcamp) return false;
        if (availabilityFilter === 'fallback' && (onBandcamp || verified.length === 0)) return false;
        if (availabilityFilter === 'unmatched' && verified.length > 0) return false;
      }
      if (!q) return true;
      return (
        String(track.title || '').toLowerCase().includes(q) ||
        String(track.artist || '').toLowerCase().includes(q) ||
        String(track.album || '').toLowerCase().includes(q) ||
        String(track.label || '').toLowerCase().includes(q)
      );
    });
  }, [crate, filterText, availabilityFilter, hidePurchased, purchasedIds]);

  const selectedTracks = useMemo(() => {
    if (!crate?.tracks) return [];
    return crate.tracks.filter((t) => selectedIds.has(t.id));
  }, [crate, selectedIds]);

  const activeStore = useMemo(
    () => STORE_CATALOG.find((s) => s.id === activeStoreId) || STORE_CATALOG[0],
    [activeStoreId]
  );

  const selectAllTracks = () => {
    if (!crate?.tracks) return;
    setSelectedIds(new Set(crate.tracks.map((t) => t.id)));
    setTabQueueCursor(0);
  };

  const clearSelection = () => {
    setSelectedIds(new Set());
    setTabQueueCursor(0);
  };

  const selectUnpurchasedTracks = () => {
    if (!crate?.tracks) return;
    const next = new Set(
      crate.tracks
        .filter((t) => !purchasedIds.has(getTrackPurchaseKey(t)))
        .map((t) => t.id)
    );
    setSelectedIds(next);
    setTabQueueCursor(0);
  };

  const activeStoreQueueTracks = useMemo(() => {
    if (showSearchLinks) return selectedTracks;
    return selectedTracks.filter((track) =>
      (track.stores || []).some((s) => s.storeId === activeStoreId && s.verified)
    );
  }, [selectedTracks, activeStoreId, showSearchLinks]);

  const handleStartFastBuy = () => {
    if (selectedTracks.length === 0) return;
    if (activeStoreQueueTracks.length === 0) {
      setTabQueueNotice(
        `No verified direct listings found on ${activeStore.name} for the selected tracks. Enable "Show unverified search links" to step through store search pages.`
      );
      return;
    }
    setTabQueueNotice('');
    setFastBuyIndex(0);
    setFastBuyActive(true);
  };

  const handleFastBuyOpenCurrent = () => {
    const track = activeStoreQueueTracks[fastBuyIndex];
    if (!track) {
      setFastBuyActive(false);
      return;
    }
    const storeOption =
      (track.stores || []).find((s) => s.storeId === activeStoreId) ||
      track.stores?.[0];
    if (storeOption?.url) {
      window.open(storeOption.url, '_blank', 'noopener,noreferrer');
    }
    // Mark track as bought/queued automatically
    const key = getTrackPurchaseKey(track);
    setPurchasedIds((prev) => {
      if (prev.has(key)) return prev;
      const next = new Set(prev);
      next.add(key);
      persistPurchased(next);
      return next;
    });
    trackDjToolUsage('find-on-bandcamp', 'batch-cart', `fast-buy:${activeStore.id}`);

    if (fastBuyIndex + 1 >= activeStoreQueueTracks.length) {
      setFastBuyActive(false);
      setTabQueueNotice(
        `Finished stepping through all ${activeStoreQueueTracks.length} track${activeStoreQueueTracks.length === 1 ? '' : 's'} on ${activeStore.name}!`
      );
    } else {
      setFastBuyIndex((i) => i + 1);
    }
  };

  const handleFastBuySkip = () => {
    if (fastBuyIndex + 1 >= activeStoreQueueTracks.length) {
      setFastBuyActive(false);
      setTabQueueNotice(`Reached the end of the ${activeStore.name} queue.`);
    } else {
      setFastBuyIndex((i) => i + 1);
    }
  };

  const handleBatchOpenTabs = () => {
    if (selectedTracks.length === 0) return;

    const queue = showSearchLinks
      ? selectedTracks
      : selectedTracks.filter((track) =>
          (track.stores || []).some((s) => s.storeId === activeStoreId && s.verified)
        );

    if (queue.length === 0) {
      setTabQueueNotice(
        `None of the selected tracks have a verified direct listing on ${activeStore.name}. Check "Show unverified search links" to batch-open search pages instead.`
      );
      return;
    }

    const start = tabQueueCursor >= queue.length ? 0 : tabQueueCursor;
    const batch = queue.slice(start, start + BATCH_TAB_SIZE);
    let opened = 0;

    for (const track of batch) {
      const storeOption =
        (track.stores || []).find((s) => s.storeId === activeStoreId) ||
        track.stores?.[0];
      if (storeOption?.url) {
        const win = window.open(storeOption.url, '_blank', 'noopener,noreferrer');
        if (win) opened += 1;
      }
    }

    const nextCursor = start + batch.length;
    setTabQueueCursor(nextCursor >= queue.length ? 0 : nextCursor);

    if (opened < batch.length) {
      setTabQueueNotice(
        `Opened ${opened} of ${batch.length} ${activeStore.name} tabs. If your browser blocked popups, allow popups for this site and click again.`
      );
    } else if (nextCursor >= queue.length) {
      setTabQueueNotice(
        `Opened the final ${batch.length} ${activeStore.name} tabs (${queue.length}/${queue.length} queued).`
      );
    } else {
      setTabQueueNotice(
        `Opened tracks ${start + 1}–${nextCursor} of ${queue.length} in ${activeStore.name}. Click again for the next batch.`
      );
    }

    trackDjToolUsage(
      'find-on-bandcamp',
      'batch-cart',
      `tab-batch:${activeStore.id} (${batch.length})`
    );
  };

  const handleLoadBeatportCarts = async () => {
    if (!beatportToken.trim()) {
      setBeatportError('Enter your Beatport API v4 Bearer token first.');
      return;
    }
    setBeatportBusy(true);
    setBeatportError('');
    setBeatportMessage('');
    try {
      const res = await fetch('/api/dj-tools/find-on-bandcamp/beatport-cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'list-carts',
          token: beatportToken.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBeatportError(data?.error || 'Could not load Beatport carts.');
        return;
      }
      const carts = Array.isArray(data.carts) ? data.carts : [];
      setBeatportCarts(carts);
      const defaultCart = carts.find((c) => c.isDefault) || carts[0];
      if (defaultCart) {
        setSelectedBeatportCartId(defaultCart.id);
      }
      setBeatportMessage(
        carts.length > 0
          ? `Connected! Loaded ${carts.length} Beatport cart${carts.length === 1 ? '' : 's'}.`
          : 'Connected to Beatport. Using default cart.'
      );
    } catch {
      setBeatportError('Network error contacting Beatport API.');
    } finally {
      setBeatportBusy(false);
    }
  };

  const handleBeatportBatchAdd = async () => {
    if (!beatportToken.trim()) {
      setShowBeatportConfig(true);
      setBeatportError('Connect your Beatport API v4 Bearer token to batch-add tracks via API.');
      return;
    }
    if (selectedTracks.length === 0) {
      setBeatportError('Select at least one track to add to your Beatport cart.');
      return;
    }

    setBeatportBusy(true);
    setBeatportError('');
    setBeatportMessage('');

    try {
      const res = await fetch('/api/dj-tools/find-on-bandcamp/beatport-cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'batch-add',
          token: beatportToken.trim(),
          cartId: selectedBeatportCartId || 'default',
          tracks: selectedTracks.map((t) => ({
            id: t.id,
            title: t.title,
            artist: t.artist,
            searchTitle: t.searchTitle,
            searchArtist: t.searchArtist,
            searchQuery: t.searchQuery,
            beatportTrackId: t.beatportTrackId,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBeatportError(data?.error || 'Beatport batch add failed.');
        return;
      }

      const statusMap = {};
      for (const item of data.results || []) {
        statusMap[item.trackId] = item;
      }
      setBeatportTrackStatuses((prev) => ({ ...prev, ...statusMap }));

      const s = data.summary || { added: 0, notFound: 0, errors: 0 };
      setBeatportMessage(
        `Beatport Cart Sync complete: ${s.added} added · ${s.notFound} not found · ${s.errors} error${s.errors === 1 ? '' : 's'}.`
      );
      trackDjToolUsage(
        'find-on-bandcamp',
        'batch-cart',
        `beatport-api (${s.added}/${selectedTracks.length})`
      );
    } catch {
      setBeatportError('Network error during Beatport batch add.');
    } finally {
      setBeatportBusy(false);
    }
  };

  const handleDownloadExport = (format) => {
    const target = selectedTracks.length > 0 ? selectedTracks : crate?.tracks || [];
    if (target.length === 0) return;

    const content = formatPlaylistCrateExport(target, format, activeStoreId);
    const mime =
      format === 'csv'
        ? 'text/csv;charset=utf-8'
        : format === 'm3u'
          ? 'audio/x-mpegurl;charset=utf-8'
          : 'text/plain;charset=utf-8';
    const ext = format === 'csv' ? 'csv' : format === 'm3u' ? 'm3u' : 'txt';
    const safeTitle = (crate?.title || 'dj-crate')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'dj-crate';

    const blob = new Blob([content], { type: mime });
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = `${safeTitle}-buy-list.${ext}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(blobUrl);

    trackDjToolUsage('find-on-bandcamp', 'export-crate', format);
  };

  const handleCopyShoppingList = async () => {
    const target = selectedTracks.length > 0 ? selectedTracks : crate?.tracks || [];
    if (target.length === 0) return;
    const text = formatPlaylistCrateExport(target, 'text', activeStoreId);
    try {
      await navigator.clipboard.writeText(text);
      setCopyFeedback('Copied!');
      setTimeout(() => setCopyFeedback(''), 2000);
      trackDjToolUsage('find-on-bandcamp', 'export-crate', 'clipboard');
    } catch {
      setCopyFeedback('Copy failed');
      setTimeout(() => setCopyFeedback(''), 2000);
    }
  };

  const detectedBadge = detectPlatformBadge(playlistUrl);
  const purchasedCount = useMemo(() => {
    if (!crate?.tracks) return 0;
    return crate.tracks.filter((t) => purchasedIds.has(getTrackPurchaseKey(t))).length;
  }, [crate, purchasedIds]);

  const verifiedPriceSummary = useMemo(() => {
    if (!crate?.tracks) return { count: 0, total: 0 };
    let count = 0;
    let total = 0;
    for (const t of crate.tracks) {
      const priced = (t.stores || []).find((s) => s.verified && typeof s.price === 'number');
      if (priced) {
        count += 1;
        total += priced.price;
      }
    }
    return { count, total };
  }, [crate]);

  const verifiedCountsByStore = useMemo(() => {
    const counts = {};
    if (!crate?.tracks) return counts;
    for (const t of crate.tracks) {
      for (const s of t.stores || []) {
        if (s.verified) {
          counts[s.storeId] = (counts[s.storeId] || 0) + 1;
        }
      }
    }
    return counts;
  }, [crate]);

  const verifiedSummary = useMemo(() => {
    if (!crate?.tracks) {
      return {
        matchedTracks: 0,
        totalLinks: 0,
        bandcampTracks: 0,
        fallbackOnlyTracks: 0,
        unmatchedTracks: 0,
      };
    }
    let matchedTracks = 0;
    let totalLinks = 0;
    let bandcampTracks = 0;
    let fallbackOnlyTracks = 0;
    let unmatchedTracks = 0;
    for (const t of crate.tracks) {
      const verified = (t.stores || []).filter((s) => s.verified);
      const hasBandcamp = verified.some((s) => s.storeId === 'bandcamp');
      if (verified.length > 0) matchedTracks += 1;
      if (hasBandcamp) bandcampTracks += 1;
      else if (verified.length > 0) fallbackOnlyTracks += 1;
      else unmatchedTracks += 1;
      totalLinks += verified.length;
    }
    return {
      matchedTracks,
      totalLinks,
      bandcampTracks,
      fallbackOnlyTracks,
      unmatchedTracks,
    };
  }, [crate]);

  const toggleTrackSearchLinks = (trackId) => {
    setExpandedSearchTracks((prev) => {
      const next = new Set(prev);
      if (next.has(trackId)) next.delete(trackId);
      else next.add(trackId);
      return next;
    });
  };

  return (
    <div className="space-y-6">
      {/* Input Card */}
      <div className="theme-card-glass rounded-2xl p-5 sm:p-8">
        {/* Mode Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div className="inline-flex rounded-xl p-1 bg-slate-900/8 dark:bg-white/10 border border-slate-900/10 dark:border-white/10">
            <button
              type="button"
              onClick={() => {
                setInputMode('url');
                setError('');
              }}
              className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                inputMode === 'url'
                  ? 'bg-white dark:bg-slate-900 theme-heading shadow-sm'
                  : 'theme-muted hover:opacity-80'
              }`}
            >
              Paste Streaming Link
            </button>
            <button
              type="button"
              onClick={() => {
                setInputMode('manual');
                setError('');
              }}
              className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                inputMode === 'manual'
                  ? 'bg-white dark:bg-slate-900 theme-heading shadow-sm'
                  : 'theme-muted hover:opacity-80'
              }`}
            >
              Enter Songs / Tracklist
            </button>
          </div>

          <button
            type="button"
            onClick={handleLoadSampleCrate}
            disabled={loading}
            className="text-xs font-semibold px-3 py-1.5 rounded-full theme-card-subtle theme-body hover:opacity-80 transition-opacity cursor-pointer disabled:opacity-50"
          >
            Try Sample 6-Track List
          </button>
        </div>

        {inputMode === 'url' ? (
          <form onSubmit={handleUrlSubmit} className="space-y-3">
            <label
              htmlFor="playlist-url-input"
              className="block text-xs font-bold uppercase tracking-wider theme-muted"
            >
              Spotify, Apple Music, or SoundCloud Playlist, Album, or Song URL
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <input
                  id="playlist-url-input"
                  type="text"
                  value={playlistUrl}
                  onChange={(e) => setPlaylistUrl(e.target.value)}
                  placeholder="https://open.spotify.com/playlist/..., /album/..., /track/..., music.apple.com/..., or soundcloud.com/..."
                  className="w-full px-4 py-3.5 pr-28 rounded-xl bg-white/85 dark:bg-black/40 border border-slate-900/15 dark:border-white/15 text-sm theme-heading placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
                />
                {detectedBadge && (
                  <span
                    className={`absolute right-3 top-1/2 -translate-y-1/2 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${detectedBadge.color}`}
                  >
                    {detectedBadge.label}
                  </span>
                )}
              </div>
              <button
                type="submit"
                disabled={loading}
                className="px-6 py-3.5 rounded-xl brand-btn-glass font-bold text-sm shrink-0 cursor-pointer disabled:opacity-50"
              >
                {loading ? 'Searching Bandcamp…' : 'Find on Bandcamp'}
              </button>
            </div>
            <p className="text-xs theme-muted">
              Works with public Spotify playlists, albums, or tracks, Apple Music playlists, albums, or songs, and SoundCloud sets or tracks (up to 100 tracks). Have a private playlist or just a song name? Switch to{' '}
              <button
                type="button"
                onClick={() => setInputMode('manual')}
                className="underline font-semibold hover:opacity-80 cursor-pointer"
              >
                Enter Songs / Tracklist
              </button>
              .
            </p>
          </form>
        ) : (
          <form onSubmit={handleManualSubmit} className="space-y-3">
            <label
              htmlFor="manual-tracklist-input"
              className="block text-xs font-bold uppercase tracking-wider theme-muted"
            >
              Enter a Song, Album, or Tracklist (one per line: Artist - Song Title)
            </label>
            <textarea
              id="manual-tracklist-input"
              rows={5}
              value={tracklistText}
              onChange={(e) => setTracklistText(e.target.value)}
              placeholder={'Inner City - Good Life\nKerri Chandler - Rain\nBicep - Glue'}
              className="w-full px-4 py-3 rounded-xl bg-white/85 dark:bg-black/40 border border-slate-900/15 dark:border-white/15 text-sm font-mono theme-heading placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={loading}
                className="px-6 py-3 rounded-xl brand-btn-glass font-bold text-sm cursor-pointer disabled:opacity-50"
              >
                {loading ? 'Searching Bandcamp…' : 'Find on Bandcamp'}
              </button>
            </div>
          </form>
        )}

        {error && (
          <div
            role="alert"
            className="mt-4 p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-sm text-red-700 dark:text-red-300"
          >
            {error}
          </div>
        )}
      </div>

      {/* Results Area */}
      {crate && (
        <>
          {/* Playlist Summary Header */}
          <div className="theme-card-glass rounded-2xl p-5 sm:p-7">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
              <div className="flex items-center gap-4 min-w-0">
                {crate.artworkUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={crate.artworkUrl}
                    alt={crate.title}
                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-cover shadow-md shrink-0 border border-slate-900/10 dark:border-white/15"
                  />
                ) : (
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-gradient-to-br from-cyan-500/25 to-indigo-500/25 border border-cyan-500/30 flex items-center justify-center shrink-0">
                    <span className="text-2xl" aria-hidden="true">
                      🎧
                    </span>
                  </div>
                )}

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-cyan-500/15 text-cyan-800 dark:text-cyan-200 border border-cyan-500/30">
                      {crate.platformLabel}
                    </span>
                    <span className="text-xs font-mono theme-muted">
                      {crate.trackCount} track{crate.trackCount === 1 ? '' : 's'}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-cyan-500/15 text-cyan-800 dark:text-cyan-200 border border-cyan-500/35">
                      {verifiedSummary.bandcampTracks}/{crate.trackCount} on Bandcamp
                    </span>
                    {verifiedSummary.fallbackOnlyTracks > 0 && (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                        {verifiedSummary.fallbackOnlyTracks} on other stores
                      </span>
                    )}
                    {purchasedCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                        {purchasedCount}/{crate.trackCount} bought
                      </span>
                    )}
                    {verifiedPriceSummary.count > 0 && (
                      <span className="text-xs theme-muted">
                        Est. {formatPrice(verifiedPriceSummary.total)} ({verifiedPriceSummary.count} priced)
                      </span>
                    )}
                  </div>
                  <h2 className="text-lg sm:text-2xl font-extrabold theme-heading truncate">
                    {crate.title}
                  </h2>
                  {crate.creator && (
                    <p className="text-xs sm:text-sm theme-muted truncate">
                      Curated by {crate.creator}
                    </p>
                  )}
                </div>
              </div>

              {/* Export Actions */}
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleDownloadExport('csv')}
                  className="px-3.5 py-2 rounded-lg text-xs font-bold theme-card-subtle theme-heading hover:opacity-80 transition-opacity cursor-pointer"
                >
                  Export CSV
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadExport('m3u')}
                  className="px-3.5 py-2 rounded-lg text-xs font-bold theme-card-subtle theme-heading hover:opacity-80 transition-opacity cursor-pointer"
                >
                  Export M3U
                </button>
                <button
                  type="button"
                  onClick={handleCopyShoppingList}
                  className="px-3.5 py-2 rounded-lg text-xs font-bold theme-card-subtle theme-heading hover:opacity-80 transition-opacity cursor-pointer"
                >
                  {copyFeedback || 'Copy Buy List'}
                </button>
              </div>
            </div>

            {crate.bandcampRelease?.url && (
              <div className="mt-5 pt-4 border-t border-slate-900/10 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-700 dark:text-cyan-300">
                    Full Release Found on Bandcamp
                  </div>
                  <div className="text-sm font-bold theme-heading truncate mt-0.5">
                    {crate.bandcampRelease.title}
                    {crate.bandcampRelease.artist ? ` — ${crate.bandcampRelease.artist}` : ''}
                  </div>
                  <p className="text-xs theme-muted">
                    Buy the complete release directly on Bandcamp to send the highest share to the artist &amp; label.
                  </p>
                </div>
                <a
                  href={crate.bandcampRelease.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-cyan-600 hover:bg-cyan-500 text-white shadow-sm transition-colors shrink-0"
                >
                  <span>Buy Full Release on Bandcamp</span>
                  <span aria-hidden="true">↗</span>
                </a>
              </div>
            )}
          </div>

          {/* Store Selector & Batch Add-to-Cart Control Bar */}
          <div className="theme-card-glass rounded-2xl p-5 sm:p-6 space-y-5">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h3 className="text-sm font-extrabold uppercase tracking-wider theme-heading">
                  1. Target Store &amp; Fast-Buy Queue (Bandcamp First)
                </h3>
                <span className="text-xs theme-muted">
                  {selectedTracks.length} of {crate.trackCount} tracks selected
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                {STORE_CATALOG.map((store) => {
                  const isActive = store.id === activeStoreId;
                  const verifiedCount = verifiedCountsByStore[store.id] || 0;
                  return (
                    <button
                      key={store.id}
                      type="button"
                      onClick={() => {
                        setActiveStoreId(store.id);
                        setTabQueueCursor(0);
                        setTabQueueNotice('');
                        setFastBuyActive(false);
                        setFastBuyIndex(0);
                      }}
                      className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${
                        isActive
                          ? 'bg-cyan-500/20 border-cyan-500/60 theme-heading shadow-sm'
                          : 'theme-card-subtle border-slate-900/10 dark:border-white/10 theme-body hover:opacity-85'
                      }`}
                    >
                      <span>{store.name}</span>
                      {verifiedCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-700 dark:text-emerald-300">
                          {verifiedCount}✓
                        </span>
                      )}
                      {store.supportsApiCart && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-cyan-500/20 text-cyan-800 dark:text-cyan-200">
                          API Cart
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Store Batch Cart Box */}
            <div className="theme-card-subtle rounded-xl p-4 sm:p-5 space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-extrabold theme-heading">
                      {activeStore.name}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-900/8 dark:bg-white/10 theme-muted">
                      {activeStore.formats}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                        activeStore.supportsApiCart
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-cyan-500/15 text-cyan-800 dark:text-cyan-200'
                      }`}
                    >
                      {activeStore.cartModeLabel}
                    </span>
                  </div>
                  <p className="text-xs theme-muted mt-1">{activeStore.cartNote}</p>
                  {activeStore.id === 'bandcamp' && crate.bandcampSearchRestricted && (
                    <p className="text-[11px] text-cyan-800 dark:text-cyan-200 mt-1.5">
                      Note: Bandcamp restricts automated server-side search with a browser check, so direct links below come from open music databases (MusicBrainz). For tracks without a direct link yet, click <strong className="font-semibold">Search Bandcamp ↗</strong> on any row (or enable <strong className="font-semibold">Show unverified search links</strong> to queue them in your browser).
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleStartFastBuy}
                    disabled={selectedTracks.length === 0}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm transition-colors cursor-pointer disabled:opacity-50"
                  >
                    Start Fast-Buy Queue ({activeStoreQueueTracks.length})
                  </button>

                  <button
                    type="button"
                    onClick={handleBatchOpenTabs}
                    disabled={selectedTracks.length === 0}
                    className="px-4 py-2 rounded-xl text-xs font-bold brand-btn-glass cursor-pointer disabled:opacity-50"
                  >
                    {selectedTracks.length === 0
                      ? `Open in ${activeStore.name}`
                      : tabQueueCursor > 0
                        ? `Open Next ${Math.min(BATCH_TAB_SIZE, selectedTracks.length - tabQueueCursor)} in ${activeStore.name}`
                        : `Batch Open ${Math.min(BATCH_TAB_SIZE, selectedTracks.length)} of ${selectedTracks.length} in ${activeStore.name}`}
                  </button>

                  {STORE_CART_URLS[activeStore.id] && (
                    <a
                      href={STORE_CART_URLS[activeStore.id]}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 py-2 rounded-xl text-xs font-bold theme-card-glass theme-heading hover:opacity-85 inline-flex items-center gap-1"
                    >
                      <span>Open {activeStore.name} Cart</span>
                      <span aria-hidden="true">↗</span>
                    </a>
                  )}

                  {activeStore.id === 'beatport' && (
                    <button
                      type="button"
                      onClick={() => setShowBeatportConfig((v) => !v)}
                      className="px-3 py-2 rounded-xl text-xs font-semibold theme-card-subtle theme-muted hover:theme-heading cursor-pointer"
                    >
                      {beatportToken
                        ? 'Partner API Connected ✓'
                        : showBeatportConfig
                          ? 'Hide Partner API'
                          : 'Advanced: Partner API'}
                    </button>
                  )}
                </div>
              </div>

              {/* Guided 1-Click Fast-Buy Stepper (zero API keys, never blocked by popup blockers) */}
              {fastBuyActive && activeStoreQueueTracks[fastBuyIndex] && (
                <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                      Fast-Buy Queue · Track {fastBuyIndex + 1} of {activeStoreQueueTracks.length} on {activeStore.name}
                    </div>
                    <div className="text-sm font-extrabold theme-heading truncate mt-0.5">
                      {activeStoreQueueTracks[fastBuyIndex].artist} — {activeStoreQueueTracks[fastBuyIndex].title}
                    </div>
                    <p className="text-[11px] theme-muted mt-0.5">
                      Opens 1 tab at a time (no popup blockers), adds to your Bought checklist, and advances to the next track.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleFastBuyOpenCurrent}
                      className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm transition-colors cursor-pointer"
                    >
                      Open on {activeStore.name} &amp; Next →
                    </button>
                    <button
                      type="button"
                      onClick={handleFastBuySkip}
                      className="px-3 py-2 rounded-xl text-xs font-semibold theme-card-glass theme-body hover:opacity-85 cursor-pointer"
                    >
                      Skip
                    </button>
                    <button
                      type="button"
                      onClick={() => setFastBuyActive(false)}
                      className="px-3 py-2 rounded-xl text-xs font-semibold theme-muted hover:theme-heading cursor-pointer"
                    >
                      Done
                    </button>
                  </div>
                </div>
              )}

              {/* Advanced: Beatport API v4 Partner Token & Cart Selector Panel */}
              {activeStore.id === 'beatport' && showBeatportConfig && (
                <div className="pt-4 border-t border-slate-900/10 dark:border-white/10 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold theme-heading">
                      Advanced: Beatport Partner API v4 Token
                    </span>
                    <div className="flex flex-wrap items-center gap-3">
                      <a
                        href="https://partnerportal.beatport.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-emerald-700 dark:text-emerald-300 hover:underline inline-flex items-center gap-1"
                      >
                        <span>Beatport Partner Portal</span>
                        <span aria-hidden="true">↗</span>
                      </a>
                      <a
                        href="https://api.beatport.com/v4/docs/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold theme-muted hover:theme-heading hover:underline inline-flex items-center gap-1"
                      >
                        <span>API v4 Docs</span>
                        <span aria-hidden="true">↗</span>
                      </a>
                    </div>
                  </div>

                  <p className="text-[11px] theme-muted">
                    Beatport does not provide a self-serve API key generator—direct API cart sync is only for approved Beatport Partners with an OAuth Bearer token. For everyday DJ use, click{' '}
                    <strong className="theme-heading">Start Fast-Buy Queue</strong> above (zero setup required).
                  </p>

                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <div className="flex-1">
                      <label htmlFor="beatport-token-input" className="sr-only">
                        Beatport API v4 Bearer Token
                      </label>
                      <input
                        id="beatport-token-input"
                        type="password"
                        value={beatportToken}
                        onChange={(e) => setBeatportToken(e.target.value)}
                        placeholder="Paste Beatport Partner OAuth Bearer token (session-only, never stored)..."
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white/85 dark:bg-black/40 border border-slate-900/15 dark:border-white/15 text-xs theme-heading placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleLoadBeatportCarts}
                      disabled={beatportBusy || !beatportToken.trim()}
                      className="px-4 py-2.5 rounded-xl text-xs font-bold theme-card-glass theme-heading hover:opacity-85 cursor-pointer disabled:opacity-50 shrink-0"
                    >
                      Load My Carts
                    </button>
                    <button
                      type="button"
                      onClick={handleBeatportBatchAdd}
                      disabled={beatportBusy || !beatportToken.trim() || selectedTracks.length === 0}
                      className="px-4 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white shadow-sm transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                    >
                      {beatportBusy
                        ? 'Syncing…'
                        : `API Batch Add (${selectedTracks.length})`}
                    </button>
                  </div>

                  {beatportCarts.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <label htmlFor="beatport-cart-select" className="font-bold theme-heading">
                        Target Beatport Cart:
                      </label>
                      <select
                        id="beatport-cart-select"
                        value={selectedBeatportCartId}
                        onChange={(e) => setSelectedBeatportCartId(e.target.value)}
                        className="px-3 py-1.5 rounded-lg bg-white/85 dark:bg-black/40 border border-slate-900/15 dark:border-white/15 text-xs theme-heading"
                      >
                        {beatportCarts.map((cart) => (
                          <option key={cart.id} value={cart.id}>
                            {cart.name} ({cart.itemCount} items)
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              )}

              {beatportMessage && (
                <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-300 font-medium">
                  {beatportMessage}
                </div>
              )}
              {beatportError && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-700 dark:text-red-300 font-medium"
                >
                  {beatportError}
                </div>
              )}
              {tabQueueNotice && (
                <div className="p-3 rounded-lg bg-cyan-500/10 border border-cyan-500/30 text-xs text-cyan-800 dark:text-cyan-200 font-medium">
                  {tabQueueNotice}
                </div>
              )}
            </div>

            {/* Availability Filter Pills */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {[
                { id: 'all', label: `All (${crate.trackCount})` },
                { id: 'bandcamp', label: `On Bandcamp (${verifiedSummary.bandcampTracks})` },
                { id: 'fallback', label: `Other Stores Only (${verifiedSummary.fallbackOnlyTracks})` },
                { id: 'unmatched', label: `Not Found (${verifiedSummary.unmatchedTracks})` },
              ].map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setAvailabilityFilter(pill.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                    availabilityFilter === pill.id
                      ? 'bg-cyan-500/20 border-cyan-500/60 theme-heading'
                      : 'theme-card-subtle border-slate-900/10 dark:border-white/10 theme-muted hover:theme-heading'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            {/* Selection & Filter Toolbar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={selectAllTracks}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold theme-card-subtle theme-body hover:opacity-80 cursor-pointer"
                >
                  Select All
                </button>
                <button
                  type="button"
                  onClick={selectUnpurchasedTracks}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold theme-card-subtle theme-body hover:opacity-80 cursor-pointer"
                >
                  Unpurchased Only
                </button>
                <button
                  type="button"
                  onClick={clearSelection}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold theme-card-subtle theme-body hover:opacity-80 cursor-pointer"
                >
                  Clear Selection
                </button>
                <label className="inline-flex items-center gap-1.5 text-xs theme-muted ml-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hidePurchased}
                    onChange={(e) => setHidePurchased(e.target.checked)}
                    className="rounded border-slate-400"
                  />
                  Hide bought
                </label>
                <label className="inline-flex items-center gap-1.5 text-xs theme-muted ml-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showSearchLinks}
                    onChange={(e) => setShowSearchLinks(e.target.checked)}
                    className="rounded border-slate-400"
                  />
                  Show unverified search links
                </label>
              </div>

              <div className="sm:w-64">
                <label htmlFor="crate-filter-input" className="sr-only">
                  Filter tracks in crate
                </label>
                <input
                  id="crate-filter-input"
                  type="text"
                  value={filterText}
                  onChange={(e) => setFilterText(e.target.value)}
                  placeholder="Filter tracks by artist or title..."
                  className="w-full px-3.5 py-1.5 rounded-lg bg-white/80 dark:bg-black/40 border border-slate-900/15 dark:border-white/15 text-xs theme-heading placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                />
              </div>
            </div>
          </div>

          {/* Track Crate Rows */}
          <div className="space-y-3">
            {filteredTracks.length === 0 ? (
              <div className="theme-card-glass rounded-2xl p-8 text-center text-sm theme-muted">
                No tracks match your current filter.
              </div>
            ) : (
              filteredTracks.map((track) => {
                const isSelected = selectedIds.has(track.id);
                const isPurchased = purchasedIds.has(getTrackPurchaseKey(track));
                const isPlaying = playingTrackId === track.id;
                const bpStatus = beatportTrackStatuses[track.id];
                const durationLabel = formatDurationMs(track.durationMs);
                const allStores = track.stores || [];
                const verifiedStores = allStores.filter((s) => s.verified);
                const unverifiedStores = allStores.filter((s) => !s.verified);
                const isSearchExpanded = showSearchLinks || expandedSearchTracks.has(track.id);
                const bandcampOption = allStores.find((s) => s.storeId === 'bandcamp') || null;
                const bandcampVerified = verifiedStores.find((s) => s.storeId === 'bandcamp') || null;

                // Primary CTA prefers verified active store, then Bandcamp, then any other verified store.
                const primaryVerifiedStore =
                  verifiedStores.find((s) => s.storeId === activeStoreId) ||
                  bandcampVerified ||
                  verifiedStores[0] ||
                  null;
                const otherVerifiedStores = verifiedStores.filter(
                  (s) => !primaryVerifiedStore || s.storeId !== primaryVerifiedStore.storeId
                );

                return (
                  <div
                    key={track.id}
                    className={`theme-card-glass rounded-2xl p-4 sm:p-5 transition-opacity ${
                      isPurchased ? 'opacity-65' : ''
                    }`}
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center gap-4">
                      {/* Left: Checkbox + Art + Preview + Track Meta */}
                      <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                        <input
                          type="checkbox"
                          aria-label={`Select ${track.artist} - ${track.title}`}
                          checked={isSelected}
                          onChange={() => toggleSelectTrack(track.id)}
                          className="mt-1 sm:mt-0 w-4 h-4 rounded border-slate-400 shrink-0 cursor-pointer"
                        />

                        <span className="text-xs font-mono theme-muted w-6 text-right shrink-0 hidden sm:inline">
                          {track.index}
                        </span>

                        {track.artworkUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={track.artworkUrl}
                            alt=""
                            className="w-12 h-12 rounded-lg object-cover shrink-0 border border-slate-900/10 dark:border-white/15"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-lg bg-slate-900/10 dark:bg-white/10 flex items-center justify-center shrink-0 text-sm theme-muted">
                            ♪
                          </div>
                        )}

                        {track.previewUrl && (
                          <button
                            type="button"
                            onClick={() => handleTogglePreview(track)}
                            aria-label={
                              isPlaying
                                ? `Stop preview for ${track.title}`
                                : `Play 30-second preview for ${track.title}`
                            }
                            className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 text-xs font-bold transition-colors cursor-pointer ${
                              isPlaying
                                ? 'bg-cyan-500 text-slate-950'
                                : 'bg-slate-900/10 dark:bg-white/15 theme-heading hover:bg-cyan-500/25'
                            }`}
                          >
                            {isPlaying ? '■' : '▶'}
                          </button>
                        )}

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="text-sm sm:text-base font-bold theme-heading truncate max-w-full">
                              {track.title}
                            </h4>
                            {bpStatus && (
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  bpStatus.status === 'added'
                                    ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                                    : bpStatus.status === 'not_found'
                                      ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                                      : 'bg-red-500/20 text-red-700 dark:text-red-300'
                                }`}
                              >
                                {bpStatus.status === 'added'
                                  ? 'In Beatport Cart ✓'
                                  : bpStatus.status === 'not_found'
                                    ? 'Not on Beatport'
                                    : bpStatus.message}
                              </span>
                            )}
                          </div>
                          <p className="text-xs sm:text-sm theme-body truncate">
                            {track.artist}
                            {track.album ? ` · ${track.album}` : ''}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] theme-muted">
                            {durationLabel && <span className="font-mono">{durationLabel}</span>}
                            {track.bpm && <span className="font-mono">{track.bpm} BPM</span>}
                            {track.musicalKey && <span>{track.musicalKey}</span>}
                            {track.label && <span>{track.label}</span>}
                            {track.releaseYear && <span>{track.releaseYear}</span>}
                            <Link
                              href={`/dj-tools/dig-this?q=${encodeURIComponent(track.searchTitle || track.title)}&artist=${encodeURIComponent(track.searchArtist || track.artist)}`}
                              className="text-cyan-700 dark:text-cyan-300 hover:underline font-semibold"
                            >
                              Dig This →
                            </Link>
                          </div>
                        </div>
                      </div>

                      {/* Right: Primary Verified Buy CTA (Bandcamp-First, Fallback to Other Stores) + Bought Toggle */}
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {primaryVerifiedStore ? (
                          <a
                            href={primaryVerifiedStore.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white shadow-sm transition-colors ${
                              primaryVerifiedStore.storeId === 'bandcamp'
                                ? 'bg-cyan-600 hover:bg-cyan-500'
                                : 'bg-emerald-600 hover:bg-emerald-500'
                            }`}
                          >
                            <span>
                              {primaryVerifiedStore.storeId === 'bandcamp' &&
                              primaryVerifiedStore.matchType === 'album'
                                ? 'Release on Bandcamp'
                                : primaryVerifiedStore.storeId === 'bandcamp' &&
                                    primaryVerifiedStore.matchType === 'artist'
                                  ? 'Artist on Bandcamp'
                                  : `Buy on ${primaryVerifiedStore.name}`}
                              {primaryVerifiedStore.price
                                ? ` (${formatPrice(primaryVerifiedStore.price, primaryVerifiedStore.currency)})`
                                : ''}
                            </span>
                            <span title="Verified direct store listing" aria-label="Verified">
                              ✓
                            </span>
                            <span aria-hidden="true">↗</span>
                          </a>
                        ) : bandcampOption?.url ? (
                          <a
                            href={bandcampOption.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold theme-card-subtle theme-heading border border-dashed border-cyan-500/40 hover:opacity-85 transition-opacity"
                          >
                            <span>Search Bandcamp</span>
                            <span aria-hidden="true">↗</span>
                          </a>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold theme-card-subtle theme-muted border border-dashed border-slate-900/15 dark:border-white/15">
                            No verified listing
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() => togglePurchased(track)}
                          className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                            isPurchased
                              ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                              : 'theme-card-subtle border-slate-900/10 dark:border-white/10 theme-muted hover:opacity-85'
                          }`}
                        >
                          {isPurchased ? 'Bought ✓' : 'Mark Bought'}
                        </button>
                      </div>
                    </div>

                    {/* Verified Store Buy Links + Optional Manual Search Row */}
                    <div className="mt-3 pt-3 border-t border-slate-900/8 dark:border-white/8 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {!bandcampVerified && primaryVerifiedStore && (
                            <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-500/12 text-amber-800 dark:text-amber-200 border border-amber-500/30 mr-1">
                              {crate.bandcampSearchRestricted
                                ? `Check Bandcamp · Found on ${primaryVerifiedStore.name}`
                                : `Not on Bandcamp · Found on ${primaryVerifiedStore.name}`}
                            </span>
                          )}
                          {bandcampVerified?.releaseTitle && (
                            <span className="text-[11px] font-medium text-cyan-800 dark:text-cyan-200 mr-1">
                              Bandcamp release: {bandcampVerified.releaseTitle}
                            </span>
                          )}
                          {otherVerifiedStores.length > 0 ? (
                            <>
                              <span className="text-[11px] font-semibold theme-muted mr-1">
                                Also available on:
                              </span>
                              {otherVerifiedStores.map((store) => (
                                <a
                                  key={store.storeId}
                                  href={store.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border bg-emerald-500/12 border-emerald-500/35 text-emerald-800 dark:text-emerald-200 transition-opacity hover:opacity-85"
                                >
                                  <span>{store.name}</span>
                                  {store.price && (
                                    <span className="font-mono">
                                      {formatPrice(store.price, store.currency)}
                                    </span>
                                  )}
                                  <span aria-hidden="true">✓</span>
                                </a>
                              ))}
                            </>
                          ) : primaryVerifiedStore ? (
                            bandcampVerified ? (
                              <span className="text-[11px] theme-muted">
                                Verified direct listing found on Bandcamp.
                              </span>
                            ) : null
                          ) : (
                            <span className="text-[11px] theme-muted">
                              Not automatically found on Bandcamp or other verified stores.
                            </span>
                          )}
                          {!bandcampVerified && primaryVerifiedStore && bandcampOption?.url && (
                            <a
                              href={bandcampOption.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold text-cyan-700 dark:text-cyan-300 hover:underline"
                            >
                              <span>Search Bandcamp</span>
                              <span aria-hidden="true">↗</span>
                            </a>
                          )}
                        </div>

                        {unverifiedStores.length > 0 && !showSearchLinks && (
                          <button
                            type="button"
                            onClick={() => toggleTrackSearchLinks(track.id)}
                            className="text-[11px] font-semibold theme-muted hover:theme-heading underline cursor-pointer shrink-0"
                          >
                            {isSearchExpanded
                              ? 'Hide manual search links'
                              : `Search ${unverifiedStores.length} other store${unverifiedStores.length === 1 ? '' : 's'} manually`}
                          </button>
                        )}
                      </div>

                      {isSearchExpanded && unverifiedStores.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-1">
                          <span className="text-[11px] font-semibold theme-muted mr-1">
                            Manual store search:
                          </span>
                          {unverifiedStores.map((store) => (
                            <a
                              key={store.storeId}
                              href={store.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium border border-dashed border-slate-900/20 dark:border-white/20 theme-muted hover:theme-heading transition-colors"
                            >
                              <span>Search {store.name}</span>
                              <span aria-hidden="true">↗</span>
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </>
      )}
    </div>
  );
}
