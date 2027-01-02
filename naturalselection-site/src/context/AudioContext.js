'use client';

import { createContext, useContext, useState, useRef, useEffect, useCallback, useMemo } from 'react';
import {
  AUDIO_STATS_ENDPOINT,
  HEARTBEAT_INTERVAL_MS,
  STATS_POLL_INTERVAL_MS,
  getTrackAnalyticsId,
  createListenerSessionId,
} from '@/lib/audioStats';
import {
  allCatalogTracks,
  allCatalogCollections,
  mergeCatalogTracks,
  mergeCatalogCollections,
} from '@/data/mediaCatalog';

const AudioContext = createContext(null);

function isSameTrack(a, b) {
  if (!a || !b) return false;
  if (a.id && b.id && a.id === b.id) return true;
  if (a.mp3Url && b.mp3Url && a.mp3Url === b.mp3Url) return true;
  return false;
}

export function AudioProvider({ children }) {
  const [currentTrack, setCurrentTrack] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.8);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRateState] = useState(1);
  const [audioError, setAudioError] = useState(false);

  // Queue, library & playback modes
  const [queue, setQueue] = useState([]);
  const [queueIndex, setQueueIndex] = useState(-1);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState('off'); // 'off' | 'all' | 'one'
  const [pageCollection, setPageCollection] = useState(null);
  const [isLibraryOpen, setIsLibraryOpen] = useState(false);

  // Listener presence & per-track play counts
  const [playCounts, setPlayCounts] = useState({});
  const [activeListeners, setActiveListeners] = useState(0);
  const [activeListenersByTrack, setActiveListenersByTrack] = useState({});

  // Dynamically uploaded S3 tracks merged with static catalog
  const [customTracks, setCustomTracks] = useState([]);

  const audioRef = useRef(null);
  const sessionIdRef = useRef(null);
  const countedTrackKeyRef = useRef(null);
  const isListenerActiveRef = useRef(false);
  const isMountedRef = useRef(true);
  const pendingSeekRef = useRef(null);

  // Keep latest state accessible inside native audio event listeners without re-binding
  const latestRef = useRef({});

  const getSessionId = useCallback(() => {
    if (!sessionIdRef.current) {
      sessionIdRef.current = createListenerSessionId();
    }
    return sessionIdRef.current;
  }, []);

  const applyStatsSnapshot = useCallback((snapshot) => {
    if (!isMountedRef.current || !snapshot || typeof snapshot !== 'object') return;
    if (typeof snapshot.activeListeners === 'number' && Number.isFinite(snapshot.activeListeners)) {
      setActiveListeners(Math.max(0, Math.floor(snapshot.activeListeners)));
    }
    if (snapshot.plays && typeof snapshot.plays === 'object') {
      setPlayCounts(snapshot.plays);
    }
    if (snapshot.activeByTrack && typeof snapshot.activeByTrack === 'object') {
      setActiveListenersByTrack(snapshot.activeByTrack);
    }
  }, []);

  const fetchAudioStats = useCallback(async () => {
    if (typeof fetch !== 'function') return;
    try {
      const response = await fetch(AUDIO_STATS_ENDPOINT, {
        method: 'GET',
        cache: 'no-store',
      });
      if (!response?.ok) return;
      const snapshot = await response.json();
      applyStatsSnapshot(snapshot);
    } catch {
      // Ignore transient network errors or test environments without an API server
    }
  }, [applyStatsSnapshot]);

  const fetchCustomCatalog = useCallback(async () => {
    if (typeof fetch !== 'function') return;
    try {
      const response = await fetch('/api/media-catalog', {
        method: 'GET',
        cache: 'no-store',
      });
      if (!response?.ok) return;
      const data = await response.json();
      if (isMountedRef.current && Array.isArray(data?.tracks)) {
        setCustomTracks(data.tracks);
      }
    } catch {
      // Ignore transient network errors or test environments without an API server
    }
  }, []);

  const catalogTracks = useMemo(
    () => mergeCatalogTracks(allCatalogTracks, customTracks),
    [customTracks]
  );

  const catalogCollections = useMemo(
    () => mergeCatalogCollections(allCatalogCollections, customTracks),
    [customTracks]
  );

  const catalogVideos = useMemo(
    () =>
      customTracks.filter(
        (item) =>
          item &&
          (item.mediaKind === 'video' || item.mediaType === 'video' || Boolean(item.videoUrl))
      ),
    [customTracks]
  );

  const sendStatsEvent = useCallback(async (payload, { useBeacon = false } = {}) => {
    const body = JSON.stringify(payload);
    if (useBeacon && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      try {
        const blob = new Blob([body], { type: 'application/json' });
        if (navigator.sendBeacon(AUDIO_STATS_ENDPOINT, blob)) {
          return;
        }
      } catch {
        // Fall through to fetch
      }
    }

    if (typeof fetch !== 'function') return;
    try {
      const response = await fetch(AUDIO_STATS_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        cache: 'no-store',
        credentials: 'same-origin',
        keepalive: useBeacon,
      });
      if (!response?.ok) return;
      const snapshot = await response.json();
      applyStatsSnapshot(snapshot);
    } catch {
      // Ignore transient network errors or test environments without an API server
    }
  }, [applyStatsSnapshot]);

  const reportLeave = useCallback(({ useBeacon = false } = {}) => {
    if (!isListenerActiveRef.current) return;
    isListenerActiveRef.current = false;
    const sessionId = sessionIdRef.current;
    if (!sessionId) return;
    sendStatsEvent({ action: 'leave', sessionId }, { useBeacon });
  }, [sendStatsEvent]);

  const trackDownload = useCallback((trackOrId) => {
    const trackId = typeof trackOrId === 'string' ? trackOrId : getTrackAnalyticsId(trackOrId);
    if (!trackId) return;
    sendStatsEvent({ action: 'download', trackId }, { useBeacon: true });
  }, [sendStatsEvent]);

  const recordVideoPlay = useCallback((videoOrId) => {
    const videoId =
      typeof videoOrId === 'string'
        ? videoOrId
        : videoOrId?.id || videoOrId?.videoUrl || null;
    if (!videoId) return;
    const sessionId = getSessionId();
    setPlayCounts((prev) => ({
      ...prev,
      [videoId]: (prev[videoId] || 0) + 1,
    }));
    sendStatsEvent({ action: 'play', trackId: videoId, sessionId });
  }, [getSessionId, sendStatsEvent]);

  const getPlayCount = useCallback((trackOrId) => {
    const trackId = typeof trackOrId === 'string' ? trackOrId : getTrackAnalyticsId(trackOrId);
    if (!trackId) return 0;
    const count = playCounts[trackId];
    return typeof count === 'number' && Number.isFinite(count) && count >= 0 ? count : 0;
  }, [playCounts]);

  const startAudioElement = useCallback((track) => {
    const audio = audioRef.current;
    if (!audio || !track) return;

    // Suppress redundant 'leave' beacon when swapping audio.src triggers a native 'pause' event
    isListenerActiveRef.current = false;
    countedTrackKeyRef.current = null;
    setCurrentTrack(track);
    latestRef.current = { ...latestRef.current, currentTrack: track };
    setAudioError(false);
    setIsLoading(true);
    setCurrentTime(0);
    setDuration(0);

    audio.src = track.mp3Url;
    audio.playbackRate = latestRef.current.playbackRate ?? 1;
    audio.volume = latestRef.current.isMuted ? 0 : (latestRef.current.volume ?? 0.8);

    audio.play().catch((err) => {
      console.warn('Audio playback error:', err);
      setIsLoading(false);
      setAudioError(true);
    });
  }, []);

  // Play a specific track (or resume if already selected), optionally with a collection context
  const playTrack = useCallback((track, contextTracks = null) => {
    if (!audioRef.current || !track) return;

    if (Array.isArray(contextTracks) && contextTracks.length > 0) {
      const idx = contextTracks.findIndex((item) => isSameTrack(item, track));
      const nextQueue = idx >= 0 ? contextTracks : [track, ...contextTracks];
      const nextIndex = idx >= 0 ? idx : 0;
      setQueue(nextQueue);
      setQueueIndex(nextIndex);
    } else {
      setQueue((prevQueue) => {
        const existingIdx = prevQueue.findIndex((item) => isSameTrack(item, track));
        if (existingIdx >= 0) {
          setQueueIndex(existingIdx);
          return prevQueue;
        }
        const updated = [...prevQueue, track];
        setQueueIndex(updated.length - 1);
        return updated;
      });
    }

    if (isSameTrack(currentTrack, track)) {
      if (!isPlaying) {
        setIsLoading(true);
        audioRef.current.play().catch(() => {
          setIsLoading(false);
          setAudioError(true);
        });
      }
      return;
    }

    startAudioElement(track);
  }, [currentTrack, isPlaying, startAudioElement]);

  const playCollection = useCallback((tracks, startIndex = 0) => {
    if (!Array.isArray(tracks) || tracks.length === 0) return;
    const safeIndex = Math.max(0, Math.min(startIndex, tracks.length - 1));
    const targetTrack = tracks[safeIndex];
    setQueue(tracks);
    setQueueIndex(safeIndex);

    if (isSameTrack(currentTrack, targetTrack)) {
      if (!isPlaying && audioRef.current) {
        setIsLoading(true);
        audioRef.current.play().catch(() => {
          setIsLoading(false);
          setAudioError(true);
        });
      }
      return;
    }

    startAudioElement(targetTrack);
  }, [currentTrack, isPlaying, startAudioElement]);

  const addToQueue = useCallback((trackOrTracks) => {
    const incoming = Array.isArray(trackOrTracks) ? trackOrTracks : [trackOrTracks];
    const valid = incoming.filter((item) => item && item.mp3Url);
    if (valid.length === 0) return;

    setQueue((prev) => {
      const deduped = valid.filter((item) => !prev.some((existing) => isSameTrack(existing, item)));
      return [...prev, ...deduped];
    });
  }, []);

  const playNextInQueue = useCallback((track) => {
    if (!track || !track.mp3Url) return;
    setQueue((prev) => {
      const filtered = prev.filter((item) => !isSameTrack(item, track));
      const currentIdx = filtered.findIndex((item) => isSameTrack(item, latestRef.current.currentTrack));
      const insertAt = currentIdx >= 0 ? currentIdx + 1 : 0;
      const updated = [
        ...filtered.slice(0, insertAt),
        track,
        ...filtered.slice(insertAt),
      ];
      if (currentIdx >= 0) {
        setQueueIndex(currentIdx);
      }
      return updated;
    });
  }, []);

  const removeFromQueue = useCallback((indexToRemove) => {
    setQueue((prev) => {
      if (indexToRemove < 0 || indexToRemove >= prev.length) return prev;
      const next = prev.filter((_, idx) => idx !== indexToRemove);
      setQueueIndex((prevIdx) => {
        if (next.length === 0) return -1;
        if (indexToRemove < prevIdx) return prevIdx - 1;
        if (indexToRemove === prevIdx) return Math.min(prevIdx, next.length - 1);
        return prevIdx;
      });
      return next;
    });
  }, []);

  const moveQueueItem = useCallback((fromIndex, toIndex) => {
    setQueue((prev) => {
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= prev.length ||
        toIndex >= prev.length ||
        fromIndex === toIndex
      ) {
        return prev;
      }
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      const activeTrack = latestRef.current.currentTrack;
      if (activeTrack) {
        const newActiveIdx = next.findIndex((item) => isSameTrack(item, activeTrack));
        setQueueIndex(newActiveIdx);
      }
      return next;
    });
  }, []);

  const clearQueue = useCallback(() => {
    const active = latestRef.current.currentTrack;
    if (active) {
      setQueue([active]);
      setQueueIndex(0);
    } else {
      setQueue([]);
      setQueueIndex(-1);
    }
  }, []);

  const nextTrack = useCallback((fromEnded = false) => {
    const {
      queue: q,
      queueIndex: idx,
      shuffle: isShuffle,
      repeatMode: repeat,
    } = latestRef.current;

    if (!q || q.length === 0) return false;

    if (fromEnded && repeat === 'one' && audioRef.current) {
      countedTrackKeyRef.current = null;
      audioRef.current.currentTime = 0;
      setCurrentTime(0);
      audioRef.current.play().catch(() => {
        setAudioError(true);
      });
      return true;
    }

    let nextIdx = -1;
    if (isShuffle && q.length > 1) {
      const candidates = q.map((_, i) => i).filter((i) => i !== idx);
      nextIdx = candidates[Math.floor(Math.random() * candidates.length)];
    } else if (idx + 1 < q.length) {
      nextIdx = idx + 1;
    } else if (repeat === 'all') {
      nextIdx = 0;
    }

    if (nextIdx >= 0 && q[nextIdx]) {
      setQueueIndex(nextIdx);
      startAudioElement(q[nextIdx]);
      return true;
    }
    return false;
  }, [startAudioElement]);

  const prevTrack = useCallback(() => {
    const { queue: q, queueIndex: idx } = latestRef.current;
    const audio = audioRef.current;

    // If past the first few seconds, restart current track first
    if (audio && audio.currentTime > 4) {
      audio.currentTime = 0;
      setCurrentTime(0);
      return;
    }

    if (!q || q.length === 0) return;
    let prevIdx = idx - 1;
    if (prevIdx < 0) {
      prevIdx = latestRef.current.repeatMode === 'all' ? q.length - 1 : 0;
    }
    if (q[prevIdx]) {
      setQueueIndex(prevIdx);
      startAudioElement(q[prevIdx]);
    }
  }, [startAudioElement]);

  const toggleShuffle = useCallback(() => {
    setShuffle((prev) => !prev);
  }, []);

  const cycleRepeatMode = useCallback(() => {
    setRepeatMode((prev) => {
      if (prev === 'off') return 'all';
      if (prev === 'all') return 'one';
      return 'off';
    });
  }, []);

  const registerPageTracks = useCallback((collectionMeta) => {
    setPageCollection(collectionMeta);
  }, []);

  const pauseTrack = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
  }, []);

  const togglePlayPause = useCallback(() => {
    if (!audioRef.current || !currentTrack) return;
    if (isPlaying) {
      pauseTrack();
    } else {
      setIsLoading(true);
      audioRef.current.play().catch(() => {
        setIsLoading(false);
        setAudioError(true);
      });
    }
  }, [currentTrack, isPlaying, pauseTrack]);

  const seek = useCallback((timeInSeconds) => {
    const audio = audioRef.current;
    if (!audio || typeof timeInSeconds !== 'number' || !Number.isFinite(timeInSeconds)) return;
    const effectiveDuration =
      duration || (Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0);
    if (!effectiveDuration) return;
    const clampedTime = Math.max(0, Math.min(timeInSeconds, effectiveDuration));
    audio.currentTime = clampedTime;
    setCurrentTime(clampedTime);
  }, [duration]);

  const seekToCue = useCallback((track, timeInSeconds, contextTracks = null) => {
    const audio = audioRef.current;
    if (!audio || !track) return;
    const targetTime =
      typeof timeInSeconds === 'number' && Number.isFinite(timeInSeconds)
        ? Math.max(0, timeInSeconds)
        : 0;

    if (isSameTrack(currentTrack, track)) {
      const effectiveDuration =
        duration || (Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0);
      if (effectiveDuration > 0) {
        const clamped = Math.max(0, Math.min(targetTime, effectiveDuration));
        audio.currentTime = clamped;
        setCurrentTime(clamped);
        pendingSeekRef.current = null;
      } else {
        pendingSeekRef.current = {
          id: track.id,
          mp3Url: track.mp3Url,
          time: targetTime,
        };
      }
      if (!isPlaying) {
        setIsLoading(true);
        audio.play().catch(() => {
          setIsLoading(false);
          setAudioError(true);
        });
      }
      return;
    }

    pendingSeekRef.current = {
      id: track.id,
      mp3Url: track.mp3Url,
      time: targetTime,
    };
    playTrack(track, contextTracks);
  }, [currentTrack, duration, isPlaying, playTrack]);

  const skip = useCallback((deltaSeconds) => {
    if (!audioRef.current || !duration) return;
    const newTime = Math.max(0, Math.min(audioRef.current.currentTime + deltaSeconds, duration));
    audioRef.current.currentTime = newTime;
    setCurrentTime(newTime);
  }, [duration]);

  const setVolume = useCallback((newVolume) => {
    const clamped = Math.max(0, Math.min(newVolume, 1));
    setVolumeState(clamped);
    if (audioRef.current) {
      audioRef.current.volume = isMuted ? 0 : clamped;
    }
    if (clamped === 0) {
      setIsMuted(true);
    } else if (isMuted) {
      setIsMuted(false);
    }
  }, [isMuted]);

  const toggleMute = useCallback(() => {
    if (!audioRef.current) return;
    if (isMuted) {
      audioRef.current.volume = volume || 0.5;
      setIsMuted(false);
    } else {
      audioRef.current.volume = 0;
      setIsMuted(true);
    }
  }, [isMuted, volume]);

  const setPlaybackRate = useCallback((rate) => {
    setPlaybackRateState(rate);
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
    }
  }, []);

  const closePlayer = useCallback(() => {
    reportLeave();
    countedTrackKeyRef.current = null;
    pendingSeekRef.current = null;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.removeAttribute('src');
      audioRef.current.load();
    }
    setCurrentTrack(null);
    setIsPlaying(false);
    setIsLoading(false);
    setCurrentTime(0);
    setDuration(0);
    setAudioError(false);
    setQueueIndex(-1);
  }, [reportLeave]);

  useEffect(() => {
    latestRef.current = {
      currentTrack,
      queue,
      queueIndex,
      shuffle,
      repeatMode,
      playbackRate,
      volume,
      isMuted,
    };
  });

  // Set up audio event listeners once
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleLoadedMetadata = () => {
      const loadedDuration = audio.duration || 0;
      setDuration(loadedDuration);
      setIsLoading(false);
      setAudioError(false);

      const pending = pendingSeekRef.current;
      const activeTrack = latestRef.current.currentTrack;
      if (
        pending &&
        activeTrack &&
        isSameTrack(activeTrack, pending) &&
        loadedDuration > 0
      ) {
        const clamped = Math.max(0, Math.min(pending.time, loadedDuration));
        audio.currentTime = clamped;
        setCurrentTime(clamped);
        pendingSeekRef.current = null;
      }
    };

    const handleTimeUpdate = () => {
      setCurrentTime(audio.currentTime || 0);
    };

    const handleWaiting = () => {
      setIsLoading(true);
    };

    const handleCanPlay = () => {
      setIsLoading(false);
    };

    const handleEnded = () => {
      const advanced = nextTrack(true);
      if (!advanced) {
        reportLeave();
        setIsPlaying(false);
        setCurrentTime(0);
      }
    };

    const handleError = () => {
      reportLeave();
      setIsLoading(false);
      setAudioError(true);
      setIsPlaying(false);
    };

    const handlePause = () => {
      reportLeave();
      setIsPlaying(false);
    };

    const handlePlay = () => {
      setIsPlaying(true);
      setIsLoading(false);
      setAudioError(false);

      const activeTrack = latestRef.current.currentTrack;
      const trackId = getTrackAnalyticsId(activeTrack);
      if (!trackId) return;

      const sessionId = getSessionId();
      isListenerActiveRef.current = true;

      if (countedTrackKeyRef.current !== trackId) {
        countedTrackKeyRef.current = trackId;
        setPlayCounts((prev) => ({
          ...prev,
          [trackId]: (prev[trackId] || 0) + 1,
        }));
        sendStatsEvent({ action: 'play', trackId, sessionId });
      } else {
        sendStatsEvent({ action: 'heartbeat', trackId, sessionId });
      }
    };

    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('waiting', handleWaiting);
    audio.addEventListener('canplay', handleCanPlay);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('error', handleError);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('play', handlePlay);

    return () => {
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('waiting', handleWaiting);
      audio.removeEventListener('canplay', handleCanPlay);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('error', handleError);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('play', handlePlay);
    };
  }, [nextTrack, getSessionId, sendStatsEvent, reportLeave]);

  // Fetch initial stats and poll periodically for live listener counts
  useEffect(() => {
    isMountedRef.current = true;
    const initialTimer = setTimeout(() => {
      void fetchAudioStats();
      void fetchCustomCatalog();
    }, 0);
    const pollTimer = setInterval(() => {
      void fetchAudioStats();
    }, STATS_POLL_INTERVAL_MS);

    const handlePageHide = () => {
      reportLeave({ useBeacon: true });
    };
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('beforeunload', handlePageHide);

    return () => {
      isMountedRef.current = false;
      clearTimeout(initialTimer);
      clearInterval(pollTimer);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('beforeunload', handlePageHide);
      reportLeave({ useBeacon: true });
    };
  }, [fetchAudioStats, fetchCustomCatalog, reportLeave]);

  // Send periodic heartbeat while audio is actively playing
  useEffect(() => {
    if (!isPlaying || !currentTrack) return;
    const trackId = getTrackAnalyticsId(currentTrack);
    if (!trackId) return;

    const sessionId = getSessionId();
    const heartbeatTimer = setInterval(() => {
      isListenerActiveRef.current = true;
      sendStatsEvent({ action: 'heartbeat', trackId, sessionId });
    }, HEARTBEAT_INTERVAL_MS);

    return () => clearInterval(heartbeatTimer);
  }, [isPlaying, currentTrack, getSessionId, sendStatsEvent]);

  // Synchronize Media Session API for mobile lock screens and keyboard media controls
  useEffect(() => {
    if (typeof window === 'undefined' || !('mediaSession' in navigator) || !currentTrack) return;

    try {
      navigator.mediaSession.metadata = new window.MediaMetadata({
        title: currentTrack.mixTitle || 'DJ Mix',
        artist: currentTrack.artistName || 'Clayton The Chemist',
        album: currentTrack.albumTitle || currentTrack.collectionTitle || 'Natural Selection Media',
        artwork: currentTrack.artworkUrl
          ? [
              { src: currentTrack.artworkUrl, sizes: '512x512', type: 'image/jpeg' },
              { src: currentTrack.artworkUrl, sizes: '256x256', type: 'image/jpeg' },
            ]
          : [],
      });

      navigator.mediaSession.setActionHandler('play', () => {
        if (audioRef.current) audioRef.current.play();
      });
      navigator.mediaSession.setActionHandler('pause', () => {
        if (audioRef.current) audioRef.current.pause();
      });
      navigator.mediaSession.setActionHandler('previoustrack', () => prevTrack());
      navigator.mediaSession.setActionHandler('nexttrack', () => nextTrack(false));
      navigator.mediaSession.setActionHandler('seekbackward', () => skip(-10));
      navigator.mediaSession.setActionHandler('seekforward', () => skip(10));
    } catch {
      // Ignore browsers that don't support specific action handlers
    }
  }, [currentTrack, skip, prevTrack, nextTrack]);

  const value = {
    currentTrack,
    isPlaying,
    isLoading,
    currentTime,
    duration,
    volume,
    isMuted,
    playbackRate,
    audioError,
    queue,
    queueIndex,
    shuffle,
    repeatMode,
    pageCollection,
    isLibraryOpen,
    playCounts,
    activeListeners,
    activeListenersByTrack,
    customTracks,
    catalogTracks,
    catalogCollections,
    catalogVideos,
    getPlayCount,
    trackDownload,
    recordVideoPlay,
    refreshStats: fetchAudioStats,
    refreshCatalog: fetchCustomCatalog,
    playTrack,
    playCollection,
    addToQueue,
    playNextInQueue,
    removeFromQueue,
    moveQueueItem,
    clearQueue,
    nextTrack,
    prevTrack,
    toggleShuffle,
    cycleRepeatMode,
    registerPageTracks,
    setLibraryOpen: setIsLibraryOpen,
    pauseTrack,
    togglePlayPause,
    seek,
    seekToCue,
    skip,
    setVolume,
    toggleMute,
    setPlaybackRate,
    closePlayer,
  };

  return (
    <AudioContext.Provider value={value}>
      {children}
      {/* Global persistent audio element */}
      <audio ref={audioRef} preload="metadata" className="hidden" />
    </AudioContext.Provider>
  );
}

export function useAudioOptional() {
  return useContext(AudioContext);
}

export function useAudio() {
  const context = useContext(AudioContext);
  if (!context) {
    throw new Error('useAudio must be used within an AudioProvider');
  }
  return context;
}
