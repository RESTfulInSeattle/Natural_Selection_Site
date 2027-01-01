'use client';

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  STORE_CATALOG,
  formatDurationMs,
  formatPlaylistCrateExport,
  parseImportedTracklistFile,
  getBandcampFridayInfo,
  groupTracksByRelease,
  groupTracksByCreator,
  estimateDirectSupportImpact,
  buildMusicBrainzSubmitUrl,
  buildEmbedSnippets,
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
const DEEP_ENRICH_BATCH_SIZE = 8;
const PURCHASED_STORAGE_KEY = 'ns_playlist_to_crate_purchased_v1';
const SAVED_CRATES_STORAGE_KEY = 'ns_find_on_bandcamp_crates_v1';

const BANDCAMP_MATCH_LABELS = {
  track: 'Exact Track',
  album: 'Full Release / EP',
  label: 'Label Storefront',
  artist: 'Artist Storefront',
};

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
  if (lower.includes('youtube.com') || lower.includes('youtu.be')) {
    return { id: 'youtube', label: 'YouTube', color: 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30' };
  }
  if (lower.includes('discogs.com')) {
    return { id: 'discogs', label: 'Discogs', color: 'bg-zinc-500/15 text-zinc-700 dark:text-zinc-300 border-zinc-500/30' };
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
  const [viewMode, setViewMode] = useState('tracks'); // 'tracks' | 'creators'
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

  // Copy & share feedback
  const [copyFeedback, setCopyFeedback] = useState('');
  const [shareFeedback, setShareFeedback] = useState('');
  const [saveCrateFeedback, setSaveCrateFeedback] = useState('');
  const [showEmbedPanel, setShowEmbedPanel] = useState(false);
  const [embedCopyFeedback, setEmbedCopyFeedback] = useState('');

  // Phase 3: Artist/Label Bandcamp Directory submission & MCP/Skill drawer
  const [showDirectoryForm, setShowDirectoryForm] = useState(false);
  const [submitKind, setSubmitKind] = useState('artist');
  const [submitName, setSubmitName] = useState('');
  const [submitTrackTitle, setSubmitTrackTitle] = useState('');
  const [submitUrl, setSubmitUrl] = useState('');
  const [submitBusy, setSubmitBusy] = useState(false);
  const [submitMessage, setSubmitMessage] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [showAgentApi, setShowAgentApi] = useState(false);
  const [mcpCopyFeedback, setMcpCopyFeedback] = useState('');

  // File import state (.m3u, .csv, .txt)
  const fileInputRef = useRef(null);
  const [fileImportNotice, setFileImportNotice] = useState('');
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  // Named Saved Crates / Bandcamp Friday Wishlist
  const [savedCrates, setSavedCrates] = useState([]);
  const [showSavedCrates, setShowSavedCrates] = useState(false);

  // Progressive deep enrichment (>12 tracks)
  const enrichAbortRef = useRef(null);
  const [deepEnrichProgress, setDeepEnrichProgress] = useState(null); // { done, total } | null

  // Load saved purchased track keys and saved crates from localStorage
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(PURCHASED_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setPurchasedIds(new Set(parsed));
        }
      }
      const savedCratesRaw = window.localStorage.getItem(SAVED_CRATES_STORAGE_KEY);
      if (savedCratesRaw) {
        const parsedCrates = JSON.parse(savedCratesRaw);
        if (Array.isArray(parsedCrates)) {
          setSavedCrates(parsedCrates);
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

  const persistSavedCrates = useCallback((nextList) => {
    try {
      window.localStorage.setItem(
        SAVED_CRATES_STORAGE_KEY,
        JSON.stringify(nextList.slice(0, 20))
      );
    } catch {
      // Ignore storage write errors
    }
  }, []);

  const stopProgressiveEnrichment = useCallback(() => {
    if (enrichAbortRef.current) {
      enrichAbortRef.current.abort();
      enrichAbortRef.current = null;
    }
    setDeepEnrichProgress(null);
  }, []);

  // Cleanup audio preview & background enrichment on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (enrichAbortRef.current) {
        enrichAbortRef.current.abort();
        enrichAbortRef.current = null;
      }
    };
  }, []);

  const runProgressiveEnrichment = useCallback(
    async (initialCrate, bpToken) => {
      const allTracks = Array.isArray(initialCrate?.tracks) ? initialCrate.tracks : [];
      const startIndex =
        typeof initialCrate?.deepEnrichedCount === 'number'
          ? initialCrate.deepEnrichedCount
          : Math.min(allTracks.length, 12);

      if (allTracks.length <= startIndex) return;

      if (enrichAbortRef.current) {
        enrichAbortRef.current.abort();
      }
      const controller = new AbortController();
      enrichAbortRef.current = controller;
      setDeepEnrichProgress({ done: startIndex, total: allTracks.length });

      for (let offset = startIndex; offset < allTracks.length; offset += DEEP_ENRICH_BATCH_SIZE) {
        if (controller.signal.aborted) break;
        const batch = allTracks.slice(offset, offset + DEEP_ENRICH_BATCH_SIZE);
        try {
          const res = await fetch('/api/dj-tools/find-on-bandcamp/enrich', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              tracks: batch,
              beatportToken: bpToken || undefined,
            }),
          });
          if (!res.ok) break;
          const batchData = await res.json();
          const enrichedMap = new Map(
            (batchData.tracks || []).map((t) => [t.id, t])
          );
          if (enrichedMap.size > 0) {
            setCrate((prev) => {
              if (!prev?.tracks) return prev;
              return {
                ...prev,
                deepEnrichedCount: Math.min(prev.tracks.length, offset + batch.length),
                tracks: prev.tracks.map((existing) => {
                  const updated = enrichedMap.get(existing.id);
                  if (!updated) return existing;
                  const mergedStores = (updated.stores || existing.stores || []).map((uStore) => {
                    const prevStore = (existing.stores || []).find((s) => s.storeId === uStore.storeId);
                    if (prevStore?.verified && !uStore.verified) return prevStore;
                    return uStore;
                  });
                  return {
                    ...existing,
                    ...updated,
                    label: updated.label || existing.label || null,
                    bandcampArtistUrl: updated.bandcampArtistUrl || existing.bandcampArtistUrl || null,
                    bandcampLabelUrl: updated.bandcampLabelUrl || existing.bandcampLabelUrl || null,
                    stores: mergedStores,
                    verifiedStoreCount: mergedStores.filter((s) => s.verified).length,
                  };
                }),
              };
            });
          }
          setDeepEnrichProgress({
            done: Math.min(allTracks.length, offset + batch.length),
            total: allTracks.length,
          });
        } catch {
          break;
        }
      }

      if (enrichAbortRef.current === controller) {
        enrichAbortRef.current = null;
        setDeepEnrichProgress(null);
      }
    },
    []
  );

  const importPlaylist = useCallback(
    async ({ url = '', manualText = '' }) => {
      stopProgressiveEnrichment();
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

        // Kick off progressive background enrichment for playlists longer than 12 tracks
        if (
          Array.isArray(data.tracks) &&
          data.tracks.length > (typeof data.deepEnrichedCount === 'number' ? data.deepEnrichedCount : 12)
        ) {
          runProgressiveEnrichment(data, beatportToken.trim());
        }
      } catch {
        setError('Network error while looking up tracks. Please try again.');
      } finally {
        setLoading(false);
      }
    },
    [beatportToken, runProgressiveEnrichment, stopProgressiveEnrichment]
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

  const handleImportFile = async (file) => {
    if (!file) return;
    setError('');
    try {
      const content = await file.text();
      const parsedLines = parseImportedTracklistFile(content, file.name);
      if (parsedLines.length === 0) {
        setError(`No tracks could be read from "${file.name}". Supported formats: .m3u, .m3u8, .csv, .tsv, or .txt.`);
        return;
      }
      setInputMode('manual');
      setTracklistText(parsedLines.join('\n'));
      setFileImportNotice(`Imported ${parsedLines.length} track${parsedLines.length === 1 ? '' : 's'} from ${file.name}.`);
      trackDjToolUsage('find-on-bandcamp', 'import-file', `${file.name.split('.').pop() || 'txt'} (${parsedLines.length})`);
    } catch {
      setError(`Could not read "${file.name}".`);
    }
  };

  const handleSaveCurrentCrate = (labelPrefix = '') => {
    if (!crate) return;
    const baseName = crate.title || 'Untitled Crate';
    const name = labelPrefix ? `${labelPrefix}: ${baseName}` : baseName;
    const entry = {
      id: `crate-${Date.now()}`,
      name,
      savedAt: new Date().toISOString(),
      trackCount: crate.trackCount || crate.tracks?.length || 0,
      bandcampCount: verifiedSummary.bandcampTracks,
      crate,
    };
    setSavedCrates((prev) => {
      const filtered = prev.filter((item) => item.name !== name);
      const next = [entry, ...filtered].slice(0, 20);
      persistSavedCrates(next);
      return next;
    });
    setSaveCrateFeedback(labelPrefix ? 'Saved for Bandcamp Friday!' : 'Saved!');
    setTimeout(() => setSaveCrateFeedback(''), 2200);
    trackDjToolUsage('find-on-bandcamp', 'save-crate', name);
  };

  const handleLoadSavedCrate = (entry) => {
    if (!entry?.crate) return;
    stopProgressiveEnrichment();
    setError('');
    setCrate(entry.crate);
    setAvailabilityFilter('all');
    setSelectedIds(new Set((entry.crate.tracks || []).map((t) => t.id)));
    setShowSavedCrates(false);
  };

  const handleDeleteSavedCrate = (crateId) => {
    setSavedCrates((prev) => {
      const next = prev.filter((c) => c.id !== crateId);
      persistSavedCrates(next);
      return next;
    });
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

  const handleCopyShareLink = async () => {
    if (!crate?.sourceUrl || typeof window === 'undefined') return;
    const shareUrl = `${window.location.origin}/dj-tools/find-on-bandcamp?url=${encodeURIComponent(crate.sourceUrl)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareFeedback('Link Copied!');
      setTimeout(() => setShareFeedback(''), 2000);
      trackDjToolUsage('find-on-bandcamp', 'share-crate', crate.platform || 'url');
    } catch {
      setShareFeedback('Copy failed');
      setTimeout(() => setShareFeedback(''), 2000);
    }
  };

  const handleCopyEmbedSnippet = async (text, label) => {
    try {
      await navigator.clipboard.writeText(text);
      setEmbedCopyFeedback(`Copied ${label}!`);
      setTimeout(() => setEmbedCopyFeedback(''), 2000);
      trackDjToolUsage('find-on-bandcamp', 'embed-badge', label);
    } catch {
      setEmbedCopyFeedback('Copy failed');
      setTimeout(() => setEmbedCopyFeedback(''), 2000);
    }
  };

  const handleSubmitBandcampLink = async (e) => {
    e.preventDefault();
    setSubmitBusy(true);
    setSubmitError('');
    setSubmitMessage('');
    try {
      const res = await fetch('/api/dj-tools/find-on-bandcamp/directory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: submitKind,
          name: submitName.trim(),
          trackTitle: submitKind === 'release' ? submitTrackTitle.trim() : undefined,
          bandcampUrl: submitUrl.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data?.error || 'Could not submit Bandcamp link.');
        return;
      }

      const entry = data.entry;
      setSubmitMessage(data.message || 'Bandcamp link added!');
      setSubmitName('');
      setSubmitTrackTitle('');
      setSubmitUrl('');
      trackDjToolUsage('find-on-bandcamp', 'submit-directory', entry?.kind || submitKind);

      // Immediately reflect the submitted Bandcamp link in any matching tracks in the active crate
      if (entry?.bandcampUrl) {
        const needle = entry.name.toLowerCase();
        setCrate((prev) => {
          if (!prev?.tracks) return prev;
          return {
            ...prev,
            tracks: prev.tracks.map((t) => {
              const matchesArtist =
                entry.kind !== 'label' &&
                String(t.artist || '').toLowerCase().includes(needle);
              const matchesLabel =
                entry.kind === 'label' &&
                String(t.label || '').toLowerCase().includes(needle);
              const matchesRelease =
                entry.kind === 'release' &&
                matchesArtist &&
                (!entry.trackTitle ||
                  String(t.title || '').toLowerCase().includes(entry.trackTitle.toLowerCase()));
              if (!matchesArtist && !matchesLabel && !matchesRelease) return t;

              const updatedStores = (t.stores || []).map((s) => {
                if (s.storeId !== 'bandcamp') return s;
                if (s.verified && entry.kind !== 'release') return s;
                return {
                  ...s,
                  url: entry.bandcampUrl,
                  verified: true,
                  matchType: entry.kind === 'release' ? 'track' : entry.kind,
                };
              });
              return {
                ...t,
                bandcampArtistUrl:
                  entry.kind === 'artist' ? entry.bandcampUrl : t.bandcampArtistUrl,
                bandcampLabelUrl:
                  entry.kind === 'label' ? entry.bandcampUrl : t.bandcampLabelUrl,
                stores: updatedStores,
                verifiedStoreCount: updatedStores.filter((s) => s.verified).length,
              };
            }),
          };
        });
      }
    } catch {
      setSubmitError('Network error while submitting Bandcamp link.');
    } finally {
      setSubmitBusy(false);
    }
  };

  const handleCopyMcpEndpoint = async () => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://naturalselectiondeejaying.com';
    try {
      await navigator.clipboard.writeText(`${origin}/api/mcp/find-on-bandcamp`);
      setMcpCopyFeedback('Copied MCP URL!');
      setTimeout(() => setMcpCopyFeedback(''), 2000);
    } catch {
      setMcpCopyFeedback('Copy failed');
      setTimeout(() => setMcpCopyFeedback(''), 2000);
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

  const bandcampFriday = useMemo(() => getBandcampFridayInfo(), []);

  const multiTrackReleases = useMemo(
    () => groupTracksByRelease(crate?.tracks || []),
    [crate]
  );

  const creatorGroups = useMemo(
    () => groupTracksByCreator(filteredTracks),
    [filteredTracks]
  );

  const supportImpact = useMemo(
    () =>
      estimateDirectSupportImpact(crate?.tracks || [], {
        isBandcampFriday: bandcampFriday.isToday,
      }),
    [crate, bandcampFriday]
  );

  const embedSnippets = useMemo(() => {
    if (!crate) return null;
    const origin =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'https://naturalselectiondeejaying.com';
    return buildEmbedSnippets({
      origin,
      sourceUrl: crate.sourceUrl || '',
      title: crate.title || 'Playlist',
      bandcampCount: verifiedSummary.bandcampTracks,
      trackCount: crate.trackCount || crate.tracks?.length || 0,
    });
  }, [crate, verifiedSummary.bandcampTracks]);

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

          <div className="flex flex-wrap items-center gap-2">
            {savedCrates.length > 0 && (
              <button
                type="button"
                onClick={() => setShowSavedCrates((v) => !v)}
                className="text-xs font-bold px-3 py-1.5 rounded-full bg-cyan-500/15 text-cyan-800 dark:text-cyan-200 border border-cyan-500/35 hover:opacity-85 transition-opacity cursor-pointer"
              >
                Saved Crates ({savedCrates.length})
              </button>
            )}
            <button
              type="button"
              onClick={handleLoadSampleCrate}
              disabled={loading}
              className="text-xs font-semibold px-3 py-1.5 rounded-full theme-card-subtle theme-body hover:opacity-80 transition-opacity cursor-pointer disabled:opacity-50"
            >
              Try Sample 6-Track List
            </button>
          </div>
        </div>

        {/* Saved Crates / Bandcamp Friday Wishlist Drawer */}
        {showSavedCrates && savedCrates.length > 0 && (
          <div className="mb-5 p-4 rounded-xl theme-card-subtle border border-cyan-500/25 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider theme-heading">
                Saved Crates &amp; Wishlists
              </span>
              <button
                type="button"
                onClick={() => setShowSavedCrates(false)}
                className="text-xs font-semibold theme-muted hover:theme-heading cursor-pointer"
              >
                Close
              </button>
            </div>
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {savedCrates.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-white/70 dark:bg-black/30 border border-slate-900/10 dark:border-white/10"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold theme-heading truncate">{entry.name}</div>
                    <div className="text-[11px] theme-muted">
                      {entry.trackCount} tracks · {entry.bandcampCount || 0} on Bandcamp
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleLoadSavedCrate(entry)}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-cyan-600 hover:bg-cyan-500 text-white cursor-pointer"
                    >
                      Load
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSavedCrate(entry.id)}
                      aria-label={`Delete saved crate ${entry.name}`}
                      className="px-2 py-1 rounded-lg text-[11px] font-semibold theme-muted hover:text-red-500 cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {inputMode === 'url' ? (
          <form onSubmit={handleUrlSubmit} className="space-y-3">
            <label
              htmlFor="playlist-url-input"
              className="block text-xs font-bold uppercase tracking-wider theme-muted"
            >
              Spotify, Apple Music, or SoundCloud Playlist, Album, or Song URL (YouTube &amp; Discogs supported)
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <input
                  id="playlist-url-input"
                  type="text"
                  value={playlistUrl}
                  onChange={(e) => setPlaylistUrl(e.target.value)}
                  placeholder="https://open.spotify.com/..., music.apple.com/..., soundcloud.com/..., youtube.com/..., or discogs.com/release/..."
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
              Works with public Spotify, Apple Music, SoundCloud, YouTube / YouTube Music playlists or videos, and Discogs releases (up to 100 tracks). Have a private playlist or crate file? Switch to{' '}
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
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="manual-tracklist-input"
                className="block text-xs font-bold uppercase tracking-wider theme-muted"
              >
                Enter a Song, Album, or Tracklist (one per line: Artist - Song Title)
              </label>
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".m3u,.m3u8,.csv,.tsv,.txt"
                  className="hidden"
                  aria-label="Import tracklist file"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleImportFile(file);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-xs font-bold px-3 py-1 rounded-lg theme-card-subtle theme-heading border border-slate-900/15 dark:border-white/15 hover:opacity-85 cursor-pointer"
                >
                  Import File (.m3u / .csv / .txt)
                </button>
              </div>
            </div>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingFile(true);
              }}
              onDragLeave={() => setIsDraggingFile(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDraggingFile(false);
                const file = e.dataTransfer?.files?.[0];
                if (file) handleImportFile(file);
              }}
              className={`rounded-xl transition-all ${
                isDraggingFile ? 'ring-2 ring-cyan-500 bg-cyan-500/10' : ''
              }`}
            >
              <textarea
                id="manual-tracklist-input"
                rows={5}
                value={tracklistText}
                onChange={(e) => {
                  setTracklistText(e.target.value);
                  if (fileImportNotice) setFileImportNotice('');
                }}
                placeholder={'Inner City - Good Life\nKerri Chandler - Rain\nBicep - Glue\n\n(Or drag & drop an .m3u, Shazam .csv, or Rekordbox/Serato/Traktor .txt file here)'}
                className="w-full px-4 py-3 rounded-xl bg-white/85 dark:bg-black/40 border border-slate-900/15 dark:border-white/15 text-sm font-mono theme-heading placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
              />
            </div>
            {fileImportNotice && (
              <p className="text-xs font-semibold text-cyan-700 dark:text-cyan-300">
                {fileImportNotice}
              </p>
            )}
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
                <button
                  type="button"
                  onClick={() =>
                    handleSaveCurrentCrate(
                      bandcampFriday.isToday || bandcampFriday.isSoon ? 'Bandcamp Friday' : ''
                    )
                  }
                  className="px-3.5 py-2 rounded-lg text-xs font-bold theme-card-subtle theme-heading hover:opacity-80 transition-opacity cursor-pointer"
                >
                  {saveCrateFeedback ||
                    (bandcampFriday.isToday || bandcampFriday.isSoon
                      ? 'Save for Bandcamp Friday'
                      : 'Save Crate')}
                </button>
                {crate.sourceUrl && (
                  <>
                    <button
                      type="button"
                      onClick={handleCopyShareLink}
                      className="px-3.5 py-2 rounded-lg text-xs font-bold bg-cyan-500/15 text-cyan-800 dark:text-cyan-200 border border-cyan-500/35 hover:opacity-85 transition-opacity cursor-pointer"
                    >
                      {shareFeedback || 'Share Buy List'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowEmbedPanel((v) => !v)}
                      className="px-3.5 py-2 rounded-lg text-xs font-bold theme-card-subtle theme-heading hover:opacity-85 transition-opacity cursor-pointer"
                    >
                      {showEmbedPanel ? 'Hide Embed' : 'Embed Badge'}
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Embeddable "Buy This Mix / Playlist on Bandcamp" Badge Generator */}
            {showEmbedPanel && embedSnippets && (
              <div className="mt-4 pt-4 border-t border-slate-900/10 dark:border-white/10 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-700 dark:text-cyan-300">
                      Embeddable Bandcamp Buy-List Badge
                    </div>
                    <p className="text-xs theme-muted">
                      Drop this badge into DJ mix pages, SoundCloud/YouTube descriptions, radio archives, or artist sites so listeners can buy the tracks directly on Bandcamp.
                    </p>
                  </div>
                  {embedCopyFeedback && (
                    <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                      {embedCopyFeedback}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopyEmbedSnippet(embedSnippets.htmlBadge, 'HTML')}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold bg-cyan-600 hover:bg-cyan-500 text-white cursor-pointer"
                  >
                    Copy HTML Badge
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopyEmbedSnippet(embedSnippets.markdownBadge, 'Markdown')}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold theme-card-subtle theme-heading hover:opacity-85 cursor-pointer"
                  >
                    Copy Markdown Badge
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopyEmbedSnippet(embedSnippets.shareUrl, 'Direct URL')}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold theme-card-subtle theme-heading hover:opacity-85 cursor-pointer"
                  >
                    Copy Direct Link
                  </button>
                </div>

                <pre className="p-3 rounded-xl bg-slate-950/5 dark:bg-black/40 border border-slate-900/10 dark:border-white/10 text-[11px] font-mono theme-body overflow-x-auto whitespace-pre-wrap break-all">
                  {embedSnippets.htmlBadge}
                </pre>
              </div>
            )}

            {/* Progressive Deep Enrichment Progress Bar (>12 tracks) */}
            {deepEnrichProgress && (
              <div className="mt-4 pt-3 border-t border-slate-900/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 theme-body">
                  <span className="inline-block w-2 h-2 rounded-full bg-cyan-500 animate-pulse" />
                  <span>
                    Checking deeper Bandcamp &amp; MusicBrainz links ({deepEnrichProgress.done}/{deepEnrichProgress.total} tracks)…
                  </span>
                </div>
                <button
                  type="button"
                  onClick={stopProgressiveEnrichment}
                  className="text-[11px] font-bold theme-muted hover:theme-heading underline cursor-pointer"
                >
                  Stop
                </button>
              </div>
            )}

            {/* Direct Artist Support Impact & Bandcamp Friday Banner */}
            {(supportImpact.bandcampCount > 0 || bandcampFriday.isToday || bandcampFriday.isSoon) && (
              <div className="mt-4 pt-3.5 border-t border-slate-900/10 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-2 theme-body">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-cyan-500/15 text-cyan-800 dark:text-cyan-200 border border-cyan-500/30">
                    Direct Artist Support
                  </span>
                  {supportImpact.bandcampCount > 0 ? (
                    <span>
                      Buying{' '}
                      <strong className="theme-heading">
                        {supportImpact.bandcampCount} Bandcamp track{supportImpact.bandcampCount === 1 ? '' : 's'}
                      </strong>{' '}
                      sends ~{supportImpact.sharePercent} (est. ~{formatPrice(supportImpact.artistPayout)}) directly to artists &amp; labels, roughly equal to{' '}
                      <strong className="theme-heading">
                        ~{supportImpact.equivalentStreams.toLocaleString()} streams
                      </strong>
                      .
                    </span>
                  ) : (
                    <span>
                      Bandcamp sends ~{supportImpact.sharePercent} of every purchase directly to independent artists &amp; labels, with lossless FLAC/WAV/AIFF included.
                    </span>
                  )}
                </div>
                {(bandcampFriday.isToday || bandcampFriday.isSoon) && (
                  <a
                    href={bandcampFriday.checkUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-800 dark:text-amber-200 border border-amber-500/35 hover:opacity-85 shrink-0"
                  >
                    <span>
                      {bandcampFriday.isToday
                        ? 'Bandcamp Friday Today (~93% to artists)'
                        : `Next First Friday: ${bandcampFriday.formattedDate} (${bandcampFriday.daysUntil}d)`}
                    </span>
                    <span aria-hidden="true">↗</span>
                  </a>
                )}
              </div>
            )}

            {crate.bandcampRelease?.url && (
              <div className="mt-5 pt-4 border-t border-slate-900/10 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-700 dark:text-cyan-300">
                    Full Release Found on Bandcamp
                  </div>
                  <div className="text-sm font-bold theme-heading truncate mt-0.5">
                    {crate.bandcampRelease.title}
                    {crate.bandcampRelease.artist ? ` - ${crate.bandcampRelease.artist}` : ''}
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

            {/* Multi-Track Releases Found in Playlist */}
            {!crate.bandcampRelease?.url && multiTrackReleases.length > 0 && (
              <div className="mt-4 pt-4 border-t border-slate-900/10 dark:border-white/10 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-700 dark:text-cyan-300">
                    Buy Full Releases &amp; Save ({multiTrackReleases.length} multi-track album{multiTrackReleases.length === 1 ? '' : 's'} detected)
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {multiTrackReleases.slice(0, 4).map((rel) => (
                    <a
                      key={rel.key}
                      href={rel.bandcampUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold theme-card-subtle border border-cyan-500/30 theme-heading hover:opacity-85 transition-opacity"
                    >
                      <span className="truncate max-w-[220px]">
                        {rel.artist} - {rel.title}
                      </span>
                      <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-cyan-500/15 text-cyan-800 dark:text-cyan-200">
                        {rel.trackIds.length} tracks
                      </span>
                      <span aria-hidden="true">{rel.verified ? '✓ ↗' : '↗'}</span>
                    </a>
                  ))}
                </div>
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
                      {activeStoreQueueTracks[fastBuyIndex].artist} - {activeStoreQueueTracks[fastBuyIndex].title}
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
                    Beatport does not provide a self-serve API key generator. Direct API cart sync is only for approved Beatport Partners with an OAuth Bearer token. For everyday DJ use, click{' '}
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

            {/* Availability Filter Pills & View Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-2">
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

              <div className="inline-flex rounded-xl p-0.5 bg-slate-900/8 dark:bg-white/10 border border-slate-900/10 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setViewMode('tracks')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    viewMode === 'tracks'
                      ? 'bg-white dark:bg-slate-900 theme-heading shadow-sm'
                      : 'theme-muted hover:opacity-80'
                  }`}
                >
                  Tracklist
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('creators')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    viewMode === 'creators'
                      ? 'bg-white dark:bg-slate-900 theme-heading shadow-sm'
                      : 'theme-muted hover:opacity-80'
                  }`}
                >
                  By Artist &amp; Label ({creatorGroups.artists.length})
                </button>
              </div>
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

          {/* Track Crate Rows or By Artist & Label View */}
          {viewMode === 'creators' ? (
            <div className="space-y-6">
              {creatorGroups.labels.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider theme-muted px-1">
                    Record Labels ({creatorGroups.labels.length})
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {creatorGroups.labels.map((group) => (
                      <div
                        key={`label-${group.key}`}
                        className="theme-card-glass rounded-2xl p-4 sm:p-5 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-700 dark:text-cyan-300">
                              Record Label
                            </div>
                            <h4 className="text-sm sm:text-base font-extrabold theme-heading truncate">
                              {group.name}
                            </h4>
                            <p className="text-xs theme-muted">
                              {group.tracks.length} track{group.tracks.length === 1 ? '' : 's'} · {group.bandcampCount} on Bandcamp
                            </p>
                          </div>
                          <a
                            href={group.storefrontUrl || group.searchUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 ${
                              group.storefrontUrl
                                ? 'bg-cyan-600 hover:bg-cyan-500 text-white'
                                : 'theme-card-subtle theme-heading border border-dashed border-cyan-500/40'
                            }`}
                          >
                            <span>
                              {group.storefrontUrl ? 'Label Bandcamp ✓' : 'Find Label on Bandcamp'}
                            </span>
                            <span aria-hidden="true">↗</span>
                          </a>
                        </div>
                        <ul className="space-y-1.5 pt-2 border-t border-slate-900/8 dark:border-white/8">
                          {group.tracks.map((t) => {
                            const bc = (t.stores || []).find((s) => s.storeId === 'bandcamp');
                            return (
                              <li key={t.id} className="flex items-center justify-between gap-2 text-xs">
                                <span className="theme-body truncate">
                                  {t.artist} - <strong className="theme-heading">{t.title}</strong>
                                </span>
                                {bc?.url && (
                                  <a
                                    href={bc.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-cyan-700 dark:text-cyan-300 font-semibold hover:underline shrink-0"
                                  >
                                    {bc.verified ? 'Bandcamp ✓ ↗' : 'Search ↗'}
                                  </a>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-3">
                <h3 className="text-xs font-extrabold uppercase tracking-wider theme-muted px-1">
                  Artists ({creatorGroups.artists.length})
                </h3>
                {creatorGroups.artists.length === 0 ? (
                  <div className="theme-card-glass rounded-2xl p-8 text-center text-sm theme-muted">
                    No artists match your current filter.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {creatorGroups.artists.map((group) => (
                      <div
                        key={`artist-${group.key}`}
                        className="theme-card-glass rounded-2xl p-4 sm:p-5 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <h4 className="text-sm sm:text-base font-extrabold theme-heading truncate">
                              {group.name}
                            </h4>
                            <p className="text-xs theme-muted">
                              {group.tracks.length} track{group.tracks.length === 1 ? '' : 's'} · {group.bandcampCount} on Bandcamp
                            </p>
                          </div>
                          <a
                            href={group.storefrontUrl || group.searchUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 ${
                              group.storefrontUrl
                                ? 'bg-cyan-600 hover:bg-cyan-500 text-white'
                                : 'theme-card-subtle theme-heading border border-dashed border-cyan-500/40'
                            }`}
                          >
                            <span>
                              {group.storefrontUrl ? 'Artist Bandcamp ✓' : 'Find Artist on Bandcamp'}
                            </span>
                            <span aria-hidden="true">↗</span>
                          </a>
                        </div>
                        <ul className="space-y-1.5 pt-2 border-t border-slate-900/8 dark:border-white/8">
                          {group.tracks.map((t) => {
                            const bc = (t.stores || []).find((s) => s.storeId === 'bandcamp');
                            return (
                              <li key={t.id} className="flex items-center justify-between gap-2 text-xs">
                                <span className="theme-heading font-medium truncate">
                                  {t.title}
                                  {t.album ? <span className="theme-muted font-normal"> · {t.album}</span> : null}
                                </span>
                                {bc?.url && (
                                  <a
                                    href={bc.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-cyan-700 dark:text-cyan-300 font-semibold hover:underline shrink-0"
                                  >
                                    {bc.verified ? 'Bandcamp ✓ ↗' : 'Search ↗'}
                                  </a>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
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
                                    primaryVerifiedStore.matchType === 'label'
                                  ? 'Label on Bandcamp'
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
                          {bandcampVerified && (
                            <>
                              {bandcampVerified.matchType && BANDCAMP_MATCH_LABELS[bandcampVerified.matchType] && (
                                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-cyan-500/12 text-cyan-800 dark:text-cyan-200 border border-cyan-500/30">
                                  {BANDCAMP_MATCH_LABELS[bandcampVerified.matchType]}
                                </span>
                              )}
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                                FLAC / WAV / AIFF included
                              </span>
                            </>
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
                          {!bandcampVerified &&
                            (track.bandcampLabelUrl ||
                              bandcampOption?.labelStorefrontUrl ||
                              track.bandcampArtistUrl ||
                              bandcampOption?.artistStorefrontUrl) && (
                              <a
                                href={
                                  track.bandcampLabelUrl ||
                                  bandcampOption?.labelStorefrontUrl ||
                                  track.bandcampArtistUrl ||
                                  bandcampOption?.artistStorefrontUrl
                                }
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-cyan-500/12 text-cyan-800 dark:text-cyan-200 border border-cyan-500/30 hover:opacity-85"
                              >
                                <span>
                                  {track.bandcampLabelUrl || bandcampOption?.labelStorefrontUrl
                                    ? 'Support Label on Bandcamp'
                                    : 'Support Artist on Bandcamp'}
                                </span>
                                <span aria-hidden="true">↗</span>
                              </a>
                            )}
                          {!bandcampVerified && (
                            <a
                              href={buildMusicBrainzSubmitUrl(track)}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Add this release's Bandcamp link to MusicBrainz so everyone can find it"
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium theme-muted hover:theme-heading hover:underline"
                            >
                              <span>Add link on MusicBrainz</span>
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
          )}
        </>
      )}

      {/* Phase 3: For Artists, Labels & AI Agents (Directory Submission + MCP / SKILL.md) */}
      <div className="theme-card-glass rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-wider theme-heading">
              For Independent Artists, Labels &amp; Developers
            </h3>
            <p className="text-xs theme-muted mt-0.5">
              Submit a verified Bandcamp storefront or custom domain, or connect AI agents via the Find on Bandcamp MCP API.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowDirectoryForm((v) => !v)}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-cyan-500/15 text-cyan-800 dark:text-cyan-200 border border-cyan-500/35 hover:opacity-85 cursor-pointer"
            >
              {showDirectoryForm ? 'Hide Bandcamp Submission' : 'Submit Artist / Label Bandcamp'}
            </button>
            <button
              type="button"
              onClick={() => setShowAgentApi((v) => !v)}
              className="px-3.5 py-2 rounded-xl text-xs font-bold theme-card-subtle theme-heading hover:opacity-85 cursor-pointer"
            >
              {showAgentApi ? 'Hide MCP & Agent Skill' : 'MCP API & Agent Skill'}
            </button>
          </div>
        </div>

        {showDirectoryForm && (
          <form
            onSubmit={handleSubmitBandcampLink}
            className="pt-3 border-t border-slate-900/10 dark:border-white/10 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="bc-submit-kind" className="block text-[11px] font-bold theme-muted mb-1">
                  Listing Type
                </label>
                <select
                  id="bc-submit-kind"
                  value={submitKind}
                  onChange={(e) => setSubmitKind(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white/85 dark:bg-black/40 border border-slate-900/15 dark:border-white/15 text-xs theme-heading"
                >
                  <option value="artist">Artist Storefront</option>
                  <option value="label">Record Label Storefront</option>
                  <option value="release">Specific Track / Release</option>
                </select>
              </div>
              <div>
                <label htmlFor="bc-submit-name" className="block text-[11px] font-bold theme-muted mb-1">
                  {submitKind === 'label' ? 'Record Label Name' : 'Artist Name'}
                </label>
                <input
                  id="bc-submit-name"
                  type="text"
                  value={submitName}
                  onChange={(e) => setSubmitName(e.target.value)}
                  placeholder={submitKind === 'label' ? 'e.g. Ninja Tune' : 'e.g. Clayton The Chemist'}
                  className="w-full px-3 py-2 rounded-xl bg-white/85 dark:bg-black/40 border border-slate-900/15 dark:border-white/15 text-xs theme-heading"
                />
              </div>
              <div>
                <label htmlFor="bc-submit-url" className="block text-[11px] font-bold theme-muted mb-1">
                  Bandcamp URL (or custom domain)
                </label>
                <input
                  id="bc-submit-url"
                  type="text"
                  value={submitUrl}
                  onChange={(e) => setSubmitUrl(e.target.value)}
                  placeholder="https://artist.bandcamp.com"
                  className="w-full px-3 py-2 rounded-xl bg-white/85 dark:bg-black/40 border border-slate-900/15 dark:border-white/15 text-xs theme-heading"
                />
              </div>
            </div>

            {submitKind === 'release' && (
              <div>
                <label htmlFor="bc-submit-title" className="block text-[11px] font-bold theme-muted mb-1">
                  Track or Release Title
                </label>
                <input
                  id="bc-submit-title"
                  type="text"
                  value={submitTrackTitle}
                  onChange={(e) => setSubmitTrackTitle(e.target.value)}
                  placeholder="e.g. Glue"
                  className="w-full px-3 py-2 rounded-xl bg-white/85 dark:bg-black/40 border border-slate-900/15 dark:border-white/15 text-xs theme-heading"
                />
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] theme-muted">
                Immediately updates matching tracks in this session and registers the storefront in the Find on Bandcamp directory.
              </p>
              <button
                type="submit"
                disabled={submitBusy}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-cyan-600 hover:bg-cyan-500 text-white cursor-pointer disabled:opacity-50"
              >
                {submitBusy ? 'Saving...' : 'Add Bandcamp Link'}
              </button>
            </div>

            {submitMessage && (
              <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-300 font-medium">
                {submitMessage}
              </div>
            )}
            {submitError && (
              <div role="alert" className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-xs text-red-700 dark:text-red-300 font-medium">
                {submitError}
              </div>
            )}
          </form>
        )}

        {showAgentApi && (
          <div className="pt-3 border-t border-slate-900/10 dark:border-white/10 space-y-3 text-xs">
            <p className="theme-muted">
              Connect Claude Desktop, Cursor, Antigravity, or custom apps to the Find on Bandcamp Streamable HTTP MCP server to convert playlists and tracklists into Bandcamp-first buy lists programmatically.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleCopyMcpEndpoint}
                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-cyan-600 hover:bg-cyan-500 text-white cursor-pointer"
              >
                {mcpCopyFeedback || 'Copy MCP Endpoint'}
              </button>
              <a
                href="/dj-tools/find-on-bandcamp/skill.md?download=1"
                className="px-3 py-1.5 rounded-lg text-xs font-bold theme-card-subtle theme-heading hover:opacity-85 inline-flex items-center gap-1"
              >
                <span>Download SKILL.md</span>
                <span aria-hidden="true">↓</span>
              </a>
              <a
                href="/api/mcp/find-on-bandcamp"
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-lg text-xs font-semibold theme-muted hover:theme-heading hover:underline inline-flex items-center gap-1"
              >
                <span>Inspect MCP Metadata</span>
                <span aria-hidden="true">↗</span>
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
