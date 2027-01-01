'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useAudio } from '@/context/AudioContext';
import { formatCompactCount, formatListenDuration } from '@/lib/audioStats';
import {
  allCatalogTracks,
  getCatalogGenres,
  mergeCatalogTracks,
} from '@/data/mediaCatalog';

const ADD_NEW_GENRE_VALUE = '__ADD_NEW_GENRE__';

const SECTION_OPTIONS = [
  {
    id: 'clayton-mixes',
    label: 'Clayton The Chemist — DJ Mixes',
    defaultArtist: 'Clayton The Chemist',
    defaultGenre: 'House',
    defaultCollection: 'Clayton The Chemist DJ Mixes',
  },
  {
    id: 'clayton-releases',
    label: 'Clayton The Chemist — Releases / EPs',
    defaultArtist: 'Clayton The Chemist',
    defaultGenre: 'Electronic / Bass / Soulful House',
    defaultCollection: 'Clayton The Chemist Singles',
  },
  {
    id: 'clayton-and-fulcrum-mixes',
    label: 'Clayton & Fulcrum — DJ Mixes',
    defaultArtist: 'Clayton & Fulcrum',
    defaultGenre: 'Episode 1',
    defaultCollection: 'Clayton & Fulcrum — Natural Selection DJ Mixes',
  },
  {
    id: 'dj-services',
    label: 'Natural Selection Deejaying — Sample Event Mixes',
    defaultArtist: 'Dave Clayton — Event Mix',
    defaultGenre: 'Disco / Nu-Disco',
    defaultCollection: 'DJ Services Sample Mixes',
  },
  {
    id: 'music',
    label: 'Natural Selection Music — Label Albums & Tracks',
    defaultArtist: 'Clayton and Fulcrum',
    defaultGenre: 'Jazz / Funk / Downtempo',
    defaultCollection: 'Natural Selection Music',
  },
  {
    id: 'publishing',
    label: 'Music Publishing — Licensing & Catalog',
    defaultArtist: 'Natural Selection',
    defaultGenre: 'Licensing / Sync',
    defaultCollection: 'Natural Selection Publishing Catalog',
  },
  {
    id: 'videos',
    label: 'HD Video Sessions — MP4 / WebM / MOV + Poster JPG',
    defaultArtist: 'Clayton The Chemist',
    defaultGenre: 'Live Video Set',
    defaultCollection: 'Natural Selection Video Sessions',
    isVideo: true,
  },
];

const STATIC_TRACK_IDS = new Set(allCatalogTracks.map((t) => t.id));

function uploadViaXhr(url, file, headers = {}, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    Object.entries(headers).forEach(([k, v]) => {
      if (v) xhr.setRequestHeader(k, v);
    });
    if (xhr.upload && typeof onProgress === 'function') {
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable && e.total > 0) {
          onProgress(Math.round((e.loaded / e.total) * 100));
        }
      };
    }
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        resolve();
      } else {
        reject(new Error(`S3 upload failed with HTTP ${xhr.status}`));
      }
    };
    xhr.onerror = () => {
      reject(
        new Error(
          'Network or CORS error while uploading directly to S3. Check bucket CORS PUT permissions.'
        )
      );
    };
    xhr.send(file);
  });
}

export default function AdminMusicStudio() {
  const { playTrack, refreshCatalog, refreshStats } = useAudio();

  // Auth & system state
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [adminUser, setAdminUser] = useState(null);
  const [authConfigured, setAuthConfigured] = useState(true);
  const [s3Configured, setS3Configured] = useState(false);
  const [primaryBucket, setPrimaryBucket] = useState('natural-selection-media');
  const [allowedBuckets, setAllowedBuckets] = useState(['natural-selection-media']);

  // Login form state
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  // Active workspace tab
  const [activeTab, setActiveTab] = useState('dashboard'); // 'dashboard' | 'upload' | 'manage'

  // Dashboard analytics state
  const [statsData, setStatsData] = useState(null);
  const [statsLoading, setStatsLoading] = useState(false);
  const [statsError, setStatsError] = useState('');
  const [statsFilterSection, setStatsFilterSection] = useState('all');
  const [statsSearch, setStatsSearch] = useState('');

  // Upload & Edit form state
  const [editingTrack, setEditingTrack] = useState(null); // null when creating new, track object when editing
  const [sourceSection, setSourceSection] = useState('clayton-mixes');
  const [selectedBucket, setSelectedBucket] = useState('');
  const [mixTitle, setMixTitle] = useState('');
  const [artistName, setArtistName] = useState('Clayton The Chemist');
  const [genre, setGenre] = useState('House');
  const [isAddingCustomGenre, setIsAddingCustomGenre] = useState(false);
  const [customGenreInput, setCustomGenreInput] = useState('');
  const [collectionTitle, setCollectionTitle] = useState('Clayton The Chemist DJ Mixes');
  const [trackNumber, setTrackNumber] = useState('');
  const [releaseYear, setReleaseYear] = useState('');
  const [description, setDescription] = useState('');
  const [spotifyUrl, setSpotifyUrl] = useState('');
  const [appleMusicUrl, setAppleMusicUrl] = useState('');
  const [soundcloudUrl, setSoundcloudUrl] = useState('');
  const [amazonMusicUrl, setAmazonMusicUrl] = useState('');
  const [mp3File, setMp3File] = useState(null);
  const [artworkFile, setArtworkFile] = useState(null);
  const [uploadStep, setUploadStep] = useState('idle'); // 'idle' | 'signing' | 'uploading' | 'saving' | 'done'
  const [mp3Progress, setMp3Progress] = useState(0);
  const [artworkProgress, setArtworkProgress] = useState(0);
  const [uploadError, setUploadError] = useState('');
  const [lastUploadedTrack, setLastUploadedTrack] = useState(null);

  // Catalog management state (custom overrides + full catalog filter/search)
  const [managedTracks, setManagedTracks] = useState([]);
  const [manageSectionFilter, setManageSectionFilter] = useState('all');
  const [manageSearch, setManageSearch] = useState('');
  const [deletingId, setDeletingId] = useState(null);

  // Combined catalog (built-in 52 audio tracks + any custom uploaded/edited audio & video items)
  const allCombinedItems = useMemo(() => {
    const mergedAudio = mergeCatalogTracks(allCatalogTracks, managedTracks);
    const mergedIds = new Set(mergedAudio.map((t) => t.id));
    const customVideos = managedTracks.filter(
      (t) =>
        t &&
        !mergedIds.has(t.id) &&
        (t.mediaKind === 'video' || t.mediaType === 'video' || t.sourceSection === 'videos')
    );
    return [...customVideos, ...mergedAudio];
  }, [managedTracks]);

  const customIdsSet = useMemo(
    () => new Set(managedTracks.map((t) => t.id)),
    [managedTracks]
  );

  // Dynamic genres loaded for the currently selected Target Site / Section
  const sectionGenres = useMemo(() => {
    const fromCatalog = getCatalogGenres(sourceSection, allCombinedItems);
    const preset = SECTION_OPTIONS.find((s) => s.id === sourceSection);
    const combined = [...fromCatalog];
    if (preset?.defaultGenre && !combined.includes(preset.defaultGenre)) {
      combined.push(preset.defaultGenre);
    }
    return combined;
  }, [sourceSection, allCombinedItems]);

  const loadDashboardData = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setStatsLoading(true);
    }
    setStatsError('');
    try {
      const [statsRes, tracksRes] = await Promise.all([
        fetch('/api/musicadmin/stats', { cache: 'no-store', credentials: 'same-origin' }),
        fetch('/api/musicadmin/tracks', { cache: 'no-store', credentials: 'same-origin' }),
      ]);
      if (statsRes.status === 401) {
        setAuthenticated(false);
        return;
      }
      if (!statsRes.ok) {
        const errBody = await statsRes.json().catch(() => ({}));
        throw new Error(errBody.error || 'Failed to load listening statistics');
      }
      const statsJson = await statsRes.json();
      setStatsData(statsJson);

      if (tracksRes.ok) {
        const tracksJson = await tracksRes.json();
        setManagedTracks(Array.isArray(tracksJson.tracks) ? tracksJson.tracks : []);
      }
    } catch (err) {
      setStatsError(err?.message || 'Unable to load dashboard data');
    } finally {
      if (!silent) {
        setStatsLoading(false);
      }
    }
  }, []);

  const checkSession = useCallback(async () => {
    setCheckingAuth(true);
    try {
      const res = await fetch('/api/musicadmin/auth', {
        cache: 'no-store',
        credentials: 'same-origin',
      });
      const data = await res.json();
      setAuthenticated(Boolean(data.authenticated));
      setAdminUser(data.username || null);
      setAuthConfigured(Boolean(data.authConfigured));
      setS3Configured(Boolean(data.s3Configured));
      if (data.primaryBucket) setPrimaryBucket(data.primaryBucket);
      if (Array.isArray(data.allowedBuckets) && data.allowedBuckets.length > 0) {
        setAllowedBuckets(data.allowedBuckets);
      }
    } catch {
      setAuthenticated(false);
    } finally {
      setCheckingAuth(false);
    }
  }, []);

  useEffect(() => {
    void checkSession();
  }, [checkSession]);

  useEffect(() => {
    if (authenticated) {
      void loadDashboardData();
    }
  }, [authenticated, loadDashboardData]);

  // Keep dashboard stats fresh when returning from another tab or polling every 30s
  useEffect(() => {
    if (!authenticated || activeTab !== 'dashboard') return undefined;

    const handleVisibilityOrFocus = () => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        void loadDashboardData({ silent: true });
      }
    };

    const pollTimer = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        void loadDashboardData({ silent: true });
      }
    }, 30_000);

    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);

    return () => {
      clearInterval(pollTimer);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
    };
  }, [authenticated, activeTab, loadDashboardData]);

  const getGenresForSection = useCallback(
    (sectionId) => {
      const fromCat = getCatalogGenres(sectionId, allCombinedItems);
      const preset = SECTION_OPTIONS.find((s) => s.id === sectionId);
      const list = [...fromCat];
      if (preset?.defaultGenre && !list.includes(preset.defaultGenre)) {
        list.push(preset.defaultGenre);
      }
      return list;
    },
    [allCombinedItems]
  );

  const resetFormToNewUpload = useCallback(
    (targetSection = 'clayton-mixes') => {
      setEditingTrack(null);
      setUploadError('');
      setUploadStep('idle');
      setSourceSection(targetSection);
      const preset = SECTION_OPTIONS.find((s) => s.id === targetSection);
      const genresForSec = getGenresForSection(targetSection);
      const firstGenre = genresForSec[0] || preset?.defaultGenre || 'House';
      setMixTitle('');
      setArtistName(preset?.defaultArtist || 'Clayton The Chemist');
      setGenre(firstGenre);
      setIsAddingCustomGenre(false);
      setCustomGenreInput('');
      setCollectionTitle(preset?.defaultCollection || '');
      setTrackNumber('');
      setReleaseYear('');
      setDescription('');
      setSpotifyUrl('');
      setAppleMusicUrl('');
      setSoundcloudUrl('');
      setAmazonMusicUrl('');
      setMp3File(null);
      setArtworkFile(null);
      setSelectedBucket(primaryBucket);
    },
    [getGenresForSection, primaryBucket]
  );

  const handleSectionChange = (nextSectionId) => {
    setSourceSection(nextSectionId);
    const preset = SECTION_OPTIONS.find((s) => s.id === nextSectionId);
    const genresForSec = getGenresForSection(nextSectionId);
    const nextGenre = genresForSec[0] || preset?.defaultGenre || 'Electronic';

    if (!editingTrack) {
      if (preset) {
        setArtistName(preset.defaultArtist);
        setCollectionTitle(preset.defaultCollection);
      }
      setMp3File(null);
    }

    setGenre(nextGenre);
    setIsAddingCustomGenre(false);
    setCustomGenreInput('');
    setSelectedBucket(primaryBucket);
  };

  const handleStartEditTrack = (track) => {
    const sec = track.sourceSection || (track.mediaKind === 'video' ? 'videos' : 'clayton-mixes');
    const genresForSec = getGenresForSection(sec);
    const trackGenre = track.genre || genresForSec[0] || 'House';
    const genreExists = genresForSec.includes(trackGenre);

    setEditingTrack(track);
    setLastUploadedTrack(null);
    setUploadError('');
    setUploadStep('idle');
    setSourceSection(sec);
    setSelectedBucket(track.s3Bucket || primaryBucket);
    setMixTitle(track.mixTitle || track.title || '');
    setArtistName(track.artistName || '');
    if (genreExists) {
      setGenre(trackGenre);
      setIsAddingCustomGenre(false);
      setCustomGenreInput('');
    } else {
      setGenre(trackGenre);
      setIsAddingCustomGenre(true);
      setCustomGenreInput(trackGenre);
    }
    setCollectionTitle(track.collectionTitle || track.albumTitle || '');
    setTrackNumber(track.trackNumber ? String(track.trackNumber) : '');
    setReleaseYear(track.releaseYear ? String(track.releaseYear) : '');
    setDescription(track.description || '');
    setSpotifyUrl(track.externalLinks?.spotify || '');
    setAppleMusicUrl(track.externalLinks?.appleMusic || '');
    setSoundcloudUrl(track.externalLinks?.soundcloud || '');
    setAmazonMusicUrl(track.externalLinks?.amazonMusic || '');
    setMp3File(null);
    setArtworkFile(null);
    setActiveTab('upload');
  };

  const handleGenreSelectChange = (val) => {
    if (val === ADD_NEW_GENRE_VALUE) {
      setIsAddingCustomGenre(true);
      setCustomGenreInput('');
    } else {
      setIsAddingCustomGenre(false);
      setCustomGenreInput('');
      setGenre(val);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError('');
    setLoggingIn(true);
    try {
      const res = await fetch('/api/musicadmin/auth', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({
          username: loginUsername,
          password: loginPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginError(data.error || 'Sign-in failed');
        return;
      }
      setAuthenticated(true);
      setAdminUser(data.username || 'admin');
      setS3Configured(Boolean(data.s3Configured));
      if (data.primaryBucket) {
        setPrimaryBucket(data.primaryBucket);
        setSelectedBucket(data.primaryBucket);
      }
      if (Array.isArray(data.allowedBuckets)) {
        setAllowedBuckets(data.allowedBuckets);
      }
      setLoginPassword('');
    } catch {
      setLoginError('Network error while signing in');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/musicadmin/auth', {
      method: 'DELETE',
      credentials: 'same-origin',
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
    }).catch(() => {});
    setAuthenticated(false);
    setStatsData(null);
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    setUploadError('');
    setLastUploadedTrack(null);

    const isVideoUpload = sourceSection === 'videos' || editingTrack?.mediaKind === 'video';
    const isEditing = Boolean(editingTrack);
    const resolvedGenre = (isAddingCustomGenre ? customGenreInput : genre).trim();

    if (!mixTitle.trim()) {
      setUploadError(`Please enter a ${isVideoUpload ? 'video' : 'track or mix'} title.`);
      return;
    }
    if (!resolvedGenre) {
      setUploadError('Please select a genre or enter a new genre name.');
      return;
    }

    if (!isEditing) {
      if (!mp3File) {
        setUploadError(
          isVideoUpload
            ? 'Please select an MP4, WebM, or MOV video file.'
            : 'Please select an MP3 audio file.'
        );
        return;
      }
      if (!artworkFile) {
        setUploadError(
          `Please select a JPG (or PNG/WebP) ${isVideoUpload ? 'poster' : 'cover artwork'} file.`
        );
        return;
      }
    }

    setMp3Progress(0);
    setArtworkProgress(0);

    try {
      let finalMediaUrl = isVideoUpload
        ? editingTrack?.videoUrl || ''
        : editingTrack?.mp3Url || '';
      let finalArtworkUrl = editingTrack?.artworkUrl || '';
      let finalMediaKey = isVideoUpload
        ? editingTrack?.videoKey || ''
        : editingTrack?.mp3Key || '';
      let finalArtworkKey = editingTrack?.artworkKey || '';
      let finalBucket = editingTrack?.s3Bucket || selectedBucket || primaryBucket;

      // Upload new or replacement files to S3 if provided
      if (mp3File || artworkFile) {
        setUploadStep('signing');
        const mediaType = mp3File?.type || (isVideoUpload ? 'video/mp4' : 'audio/mpeg');
        const artType = artworkFile?.type || 'image/jpeg';

        const signRes = await fetch('/api/musicadmin/upload-url', {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
          },
          body: JSON.stringify({
            title: mixTitle.trim(),
            sourceSection,
            mediaKind: isVideoUpload ? 'video' : 'audio',
            genre: resolvedGenre,
            collectionTitle: collectionTitle.trim(),
            trackNumber: trackNumber ? Number(trackNumber) : null,
            bucket: selectedBucket || primaryBucket,
            includeMedia: Boolean(mp3File),
            includeArtwork: Boolean(artworkFile),
            ...(mp3File
              ? {
                  mediaFileName: mp3File.name,
                  mediaContentType: mediaType,
                  mp3FileName: mp3File.name,
                  mp3ContentType: mediaType,
                }
              : {}),
            ...(artworkFile
              ? {
                  artworkFileName: artworkFile.name,
                  artworkContentType: artType,
                }
              : {}),
          }),
        });

        const signData = await signRes.json();
        if (!signRes.ok) {
          throw new Error(signData.error || 'Could not generate S3 upload URLs.');
        }

        finalBucket = signData.bucket || finalBucket;
        const mediaTarget = signData.media || signData.mp3;
        const artworkTarget = signData.artwork;

        setUploadStep('uploading');
        const uploads = [];
        if (mp3File && mediaTarget) {
          uploads.push(
            uploadViaXhr(mediaTarget.uploadUrl, mp3File, mediaTarget.headers, setMp3Progress).then(
              () => {
                finalMediaUrl = mediaTarget.publicUrl;
                finalMediaKey = mediaTarget.key;
              }
            )
          );
        }
        if (artworkFile && artworkTarget) {
          uploads.push(
            uploadViaXhr(
              artworkTarget.uploadUrl,
              artworkFile,
              artworkTarget.headers,
              setArtworkProgress
            ).then(() => {
              finalArtworkUrl = artworkTarget.publicUrl;
              finalArtworkKey = artworkTarget.key;
            })
          );
        }
        await Promise.all(uploads);
      }

      // Save new or edited metadata in S3 catalog manifest
      setUploadStep('saving');
      const saveRes = await fetch('/api/musicadmin/tracks', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({
          ...(isEditing ? { id: editingTrack.id } : {}),
          mediaKind: isVideoUpload ? 'video' : 'audio',
          mixTitle: mixTitle.trim(),
          artistName: artistName.trim(),
          genre: resolvedGenre,
          collectionTitle: collectionTitle.trim(),
          ...(editingTrack?.collectionId ? { collectionId: editingTrack.collectionId } : {}),
          trackNumber: trackNumber ? Number(trackNumber) : null,
          releaseYear: releaseYear ? Number(releaseYear) : null,
          description: description.trim(),
          sourceSection,
          ...(isVideoUpload
            ? {
                videoUrl: finalMediaUrl,
                ...(finalMediaKey ? { videoKey: finalMediaKey } : {}),
              }
            : {
                mp3Url: finalMediaUrl,
                ...(finalMediaKey ? { mp3Key: finalMediaKey } : {}),
              }),
          artworkUrl: finalArtworkUrl,
          downloadUrl: mp3File ? finalMediaUrl : editingTrack?.downloadUrl || finalMediaUrl,
          s3Bucket: finalBucket,
          ...(finalArtworkKey ? { artworkKey: finalArtworkKey } : {}),
          externalLinks: {
            spotify: spotifyUrl.trim(),
            appleMusic: appleMusicUrl.trim(),
            soundcloud: soundcloudUrl.trim(),
            amazonMusic: amazonMusicUrl.trim(),
          },
        }),
      });

      const saveData = await saveRes.json();
      if (!saveRes.ok) {
        throw new Error(saveData.error || 'Failed to update catalog manifest.');
      }

      setUploadStep('done');
      setLastUploadedTrack({
        ...saveData.track,
        wasEdited: isEditing,
      });

      if (isEditing) {
        setEditingTrack(saveData.track);
        setGenre(resolvedGenre);
        setIsAddingCustomGenre(false);
        setCustomGenreInput('');
        setMp3File(null);
        setArtworkFile(null);
      } else {
        setMixTitle('');
        setDescription('');
        setTrackNumber('');
        setGenre(resolvedGenre);
        setIsAddingCustomGenre(false);
        setCustomGenreInput('');
        setMp3File(null);
        setArtworkFile(null);
      }

      await Promise.all([refreshCatalog?.(), refreshStats?.(), loadDashboardData()]);
    } catch (err) {
      setUploadStep('idle');
      setUploadError(err?.message || 'Save failed');
    }
  };

  const handleDeleteTrack = async (track, deleteFiles = false) => {
    setDeletingId(track.id);
    try {
      const res = await fetch(
        `/api/musicadmin/tracks?id=${encodeURIComponent(track.id)}&deleteFiles=${deleteFiles ? '1' : '0'}`,
        {
          method: 'DELETE',
          credentials: 'same-origin',
          headers: { 'X-Requested-With': 'XMLHttpRequest' },
        }
      );
      if (res.ok) {
        if (editingTrack?.id === track.id) {
          resetFormToNewUpload(sourceSection);
        }
        await Promise.all([refreshCatalog?.(), loadDashboardData()]);
      }
    } finally {
      setDeletingId(null);
    }
  };

  const filteredStatTracks = useMemo(() => {
    const list = statsData?.tracks || [];
    const q = statsSearch.trim().toLowerCase();
    return list.filter((row) => {
      if (statsFilterSection !== 'all' && row.sourceSection !== statsFilterSection) return false;
      if (!q) return true;
      return `${row.title} ${row.artistName} ${row.genre} ${row.sourceLabel}`
        .toLowerCase()
        .includes(q);
    });
  }, [statsData, statsFilterSection, statsSearch]);

  const filteredManageCatalog = useMemo(() => {
    const q = manageSearch.trim().toLowerCase();
    return allCombinedItems.filter((track) => {
      if (manageSectionFilter !== 'all' && track.sourceSection !== manageSectionFilter) {
        return false;
      }
      if (!q) return true;
      return `${track.mixTitle} ${track.artistName} ${track.genre} ${track.collectionTitle || ''} ${track.sourceLabel || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [allCombinedItems, manageSectionFilter, manageSearch]);

  const maxDailyPlays = useMemo(() => {
    const series = statsData?.dailySeries || [];
    return Math.max(1, ...series.map((d) => d.plays || 0));
  }, [statsData]);

  const maxDailyDjTools = useMemo(() => {
    const series = statsData?.djTools?.dailySeries || [];
    return Math.max(1, ...series.map((d) => d.count || 0));
  }, [statsData]);

  // Estimate monthly S3 cost under $10 budget (CloudFront Free Flat-Rate = $0 egress)
  const estimatedMonthlyAwsCost = useMemo(() => {
    const trackCount = statsData?.summary?.totalCatalogTracks || allCombinedItems.length || 52;
    const avgTrackSizeGb = 0.055;
    const storageGb = trackCount * avgTrackSizeGb;
    const billableStorageGb = Math.max(0, storageGb - 5); // 5 GB S3 credit bundled in CloudFront Free Plan
    const storageCost = billableStorageGb * 0.023;
    const monthlyPlays = (statsData?.summary?.playsLast7Days || 0) * 4.3;
    const requestCost = (monthlyPlays * 5 * 0.0004) / 1000;
    const total = Math.max(0.0, storageCost + requestCost);
    return {
      storageGb: storageGb.toFixed(2),
      estimatedUsd: total.toFixed(2),
    };
  }, [statsData, allCombinedItems.length]);

  if (checkingAuth) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center">
        <div className="theme-card-glass rounded-2xl p-10">
          <p className="text-sm theme-muted">Checking admin session...</p>
        </div>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="max-w-md mx-auto px-4 py-16">
        <div className="theme-card-glass rounded-2xl p-6 sm:p-8 shadow-2xl space-y-6">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
              Admin Studio
            </span>
            <h1 className="text-2xl font-bold theme-heading mt-2">
              Music Uploader &amp; Listening Stats
            </h1>
            <p className="text-xs sm:text-sm theme-muted mt-1">
              Sign in to upload or edit audio &amp; HD video releases on AWS S3 / CloudFront and view real-time listening analytics.
            </p>
          </div>

          {!authConfigured && (
            <div className="p-3.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-xs text-amber-800 dark:text-amber-200 space-y-1">
              <p className="font-bold">Server Setup Required</p>
              <p>
                Set <code className="font-mono">ADMIN_USERNAME</code>,{' '}
                <code className="font-mono">ADMIN_PASSWORD</code> (at least 12 characters), and{' '}
                <code className="font-mono">ADMIN_SESSION_SECRET</code> in your{' '}
                <code className="font-mono">.env.local</code> or hosting environment variables to enable login.
              </p>
            </div>
          )}

          {loginError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-red-500/15 border border-red-500/30 text-xs text-red-700 dark:text-red-300 font-medium"
            >
              {loginError}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label htmlFor="admin-username" className="block text-xs font-semibold theme-heading mb-1">
                Admin Username
              </label>
              <input
                id="admin-username"
                type="text"
                required
                autoComplete="username"
                value={loginUsername}
                onChange={(e) => setLoginUsername(e.target.value)}
                placeholder="Enter ADMIN_USERNAME"
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-100/90 dark:bg-white/5 border border-slate-200 dark:border-white/15 theme-heading focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="block text-xs font-semibold theme-heading mb-1">
                Admin Password
              </label>
              <input
                id="admin-password"
                type="password"
                required
                autoComplete="current-password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Enter ADMIN_PASSWORD"
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-100/90 dark:bg-white/5 border border-slate-200 dark:border-white/15 theme-heading focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>

            <button
              type="submit"
              disabled={loggingIn || !authConfigured}
              className="w-full py-2.5 px-4 rounded-xl text-sm font-bold brand-btn-glass disabled:opacity-40 cursor-pointer"
            >
              {loggingIn ? 'Signing in...' : 'Sign In to Music Studio'}
            </button>
          </form>

          <div className="pt-3 border-t border-slate-200/70 dark:border-white/10 flex items-center justify-between text-xs theme-muted">
            <Link href="/music-player" className="hover:underline">
              ← Back to Music Player
            </Link>
            <span>CloudFront OAC • &lt;$10/mo Budget</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Top Studio Header */}
      <div className="theme-card-glass rounded-2xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
              Signed in as {adminUser || 'admin'}
            </span>
            <span
              className={`text-[11px] font-mono px-2.5 py-0.5 rounded-full ${
                s3Configured
                  ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
              }`}
            >
              {s3Configured ? `S3 Connected (${primaryBucket})` : 'S3 Credentials Missing (Local Fallback)'}
            </span>
            <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-slate-900/10 dark:bg-white/10 theme-muted">
              Est. AWS: ~${estimatedMonthlyAwsCost.estimatedUsd}/mo ({estimatedMonthlyAwsCost.storageGb} GB)
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold theme-heading mt-2">
            Natural Selection Music Studio
          </h1>
          <p className="text-xs sm:text-sm theme-muted">
            Direct-to-S3 audio &amp; video publishing, catalog editing, and real-time listener analytics
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/music-player"
            className="px-3.5 py-2 rounded-xl text-xs font-semibold theme-card-subtle theme-heading hover:bg-slate-900/10 dark:hover:bg-white/10"
          >
            Open Music Player →
          </Link>
          <button
            onClick={() => loadDashboardData()}
            disabled={statsLoading}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold theme-card-subtle theme-heading hover:bg-slate-900/10 dark:hover:bg-white/10 cursor-pointer"
          >
            {statsLoading ? 'Refreshing...' : '↻ Refresh'}
          </button>
          <button
            onClick={handleLogout}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-red-600 dark:text-red-400 theme-card-subtle hover:bg-red-500/10 cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </div>

      {/* Workspace Navigation Tabs */}
      <div className="flex flex-wrap gap-2 theme-card-glass p-1.5 rounded-2xl w-fit">
        {[
          { id: 'dashboard', label: 'Listening Stats Dashboard' },
          {
            id: 'upload',
            label: editingTrack
              ? `✎ Editing: ${editingTrack.mixTitle}`
              : '+ Upload New Audio / Video',
          },
          { id: 'manage', label: `Edit & Manage Catalog (${allCombinedItems.length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
              activeTab === tab.id ? 'brand-pill-active' : 'theme-muted hover:theme-heading'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: LISTENING STATS DASHBOARD */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          {statsError && (
            <div className="p-4 rounded-xl bg-red-500/15 border border-red-500/30 text-xs text-red-700 dark:text-red-300">
              {statsError}
            </div>
          )}

          {statsData?.summary?.storageWarning && (
            <div
              role="status"
              className="p-4 rounded-xl bg-amber-500/15 border border-amber-500/30 text-xs text-amber-800 dark:text-amber-200"
            >
              <span className="font-bold">Analytics Storage Notice: </span>
              {statsData.summary.storageWarning}
            </div>
          )}

          {/* KPI Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="theme-card-glass rounded-2xl p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider theme-muted">
                Active Listeners
              </p>
              <div className="flex items-center gap-2 mt-1">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <p className="text-2xl sm:text-3xl font-bold theme-heading font-mono">
                  {formatCompactCount(statsData?.summary?.activeListeners || 0)}
                </p>
              </div>
              <p className="text-[11px] theme-muted mt-1">Live right now</p>
            </div>

            <div className="theme-card-glass rounded-2xl p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider theme-muted">
                Total Plays
              </p>
              <p className="text-2xl sm:text-3xl font-bold theme-heading font-mono mt-1">
                {formatCompactCount(statsData?.summary?.totalPlays || 0)}
              </p>
              <p className="text-[11px] theme-muted mt-1">
                {statsData?.summary?.playsLast7Days || 0} in last 7 days
              </p>
            </div>

            <div className="theme-card-glass rounded-2xl p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider theme-muted">
                Listening Time
              </p>
              <p className="text-2xl sm:text-3xl font-bold theme-heading font-mono mt-1">
                {formatListenDuration(statsData?.summary?.totalListeningSeconds || 0)}
              </p>
              <p className="text-[11px] theme-muted mt-1">Cumulative streamed</p>
            </div>

            <div className="theme-card-glass rounded-2xl p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider theme-muted">
                Free Downloads
              </p>
              <p className="text-2xl sm:text-3xl font-bold theme-heading font-mono mt-1">
                {formatCompactCount(statsData?.summary?.totalDownloads || 0)}
              </p>
              <p className="text-[11px] theme-muted mt-1">Direct media saves</p>
            </div>

            <div className="theme-card-glass rounded-2xl p-4 col-span-2 lg:col-span-1">
              <p className="text-[11px] font-bold uppercase tracking-wider theme-muted">
                Catalog &amp; Budget
              </p>
              <p className="text-2xl sm:text-3xl font-bold theme-heading font-mono mt-1">
                {statsData?.summary?.totalCatalogTracks || allCombinedItems.length}
              </p>
              <p className="text-[11px] theme-muted mt-1">
                Storage: {statsData?.summary?.statsStorage || 'file'} • &lt;$10/mo
              </p>
            </div>
          </div>

          {/* 14-Day Plays Trend + Section Breakdown */}
          <div className="grid lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 theme-card-glass rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base sm:text-lg font-bold theme-heading">
                    Daily Plays (Last 14 Days)
                  </h2>
                  <p className="text-xs theme-muted">UTC daily playback starts across all mixes &amp; tracks</p>
                </div>
              </div>

              <div className="h-44 flex items-end gap-1.5 sm:gap-2 pt-6 border-b border-slate-200/70 dark:border-white/10 pb-2">
                {(statsData?.dailySeries || []).map((day) => {
                  const heightPct = day.plays > 0 ? Math.max(8, Math.round((day.plays / maxDailyPlays) * 100)) : 3;
                  return (
                    <div
                      key={day.date}
                      className="flex-1 flex flex-col items-center justify-end h-full group"
                      title={`${day.date}: ${day.plays} plays`}
                    >
                      <span className="text-[10px] font-mono theme-muted mb-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        {day.plays}
                      </span>
                      <div
                        className={`w-full rounded-t-md transition-all ${
                          day.plays > 0
                            ? 'brand-progress-fill'
                            : 'bg-slate-200 dark:bg-white/10'
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                      <span className="text-[9px] font-mono theme-muted mt-1.5 truncate max-w-full">
                        {day.date.slice(5)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="theme-card-glass rounded-2xl p-5 sm:p-6 space-y-4">
              <div>
                <h2 className="text-base sm:text-lg font-bold theme-heading">Plays by Property</h2>
                <p className="text-xs theme-muted">Breakdown across brand sections</p>
              </div>

              <div className="space-y-3">
                {(statsData?.sectionBreakdown || []).map((sec) => {
                  const total = Math.max(1, statsData?.summary?.totalPlays || 1);
                  const pct = Math.min(100, Math.round((sec.plays / total) * 100));
                  return (
                    <div key={sec.section} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold theme-heading truncate">{sec.label}</span>
                        <span className="font-mono theme-muted">
                          {sec.plays} plays • {formatListenDuration(sec.listeningSeconds)}
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                        <div className="brand-progress-fill h-full rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Per-Track Leaderboard Table */}
          <div className="theme-card-glass rounded-2xl p-5 sm:p-6 space-y-4 overflow-hidden">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold theme-heading">Track &amp; Mix Listening Breakdown</h2>
                <p className="text-xs theme-muted">
                  Sorted by live listeners and total play count
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filter analytics by section"
                  value={statsFilterSection}
                  onChange={(e) => setStatsFilterSection(e.target.value)}
                  className="px-3 py-1.5 rounded-xl text-xs bg-slate-100 dark:bg-white/10 border border-slate-200 dark:border-white/15 theme-heading"
                >
                  <option value="all">All Sections</option>
                  {SECTION_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>

                <input
                  type="search"
                  value={statsSearch}
                  onChange={(e) => setStatsSearch(e.target.value)}
                  placeholder="Search tracks..."
                  className="px-3 py-1.5 rounded-xl text-xs bg-slate-100 dark:bg-white/10 border border-slate-200 dark:border-white/15 theme-heading"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200/80 dark:border-white/10 text-[11px] uppercase tracking-wider theme-muted">
                    <th className="py-2.5 pr-3">Track / Mix</th>
                    <th className="py-2.5 px-3">Section</th>
                    <th className="py-2.5 px-3 text-right">Live</th>
                    <th className="py-2.5 px-3 text-right">Plays</th>
                    <th className="py-2.5 px-3 text-right">Listen Time</th>
                    <th className="py-2.5 px-3 text-right">Downloads</th>
                    <th className="py-2.5 px-3 text-right">Last Played</th>
                    <th className="py-2.5 pl-3 text-right">Edit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/60 dark:divide-white/10">
                  {filteredStatTracks.map((row) => {
                    const catalogMatch = allCombinedItems.find((t) => t.id === row.id);
                    return (
                      <tr key={row.id} className="hover:bg-slate-900/5 dark:hover:bg-white/5">
                        <td className="py-2.5 pr-3">
                          <div className="flex items-center gap-2.5 min-w-[180px]">
                            <div className="min-w-0">
                              <p className="font-semibold theme-heading truncate max-w-[260px]">
                                {row.title}
                                {row.isCustomUpload && (
                                  <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-600 dark:text-sky-300 font-mono">
                                    {STATIC_TRACK_IDS.has(row.id) ? 'Edited' : 'Uploaded'}
                                  </span>
                                )}
                              </p>
                              <p className="text-[11px] theme-muted truncate max-w-[260px]">
                                {row.artistName} • {row.genre}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-xs theme-muted whitespace-nowrap">
                          {row.sourceLabel}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono">
                          {row.activeNow > 0 ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs">
                              ● {row.activeNow}
                            </span>
                          ) : (
                            <span className="theme-muted">0</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold theme-heading">
                          {row.plays}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono theme-muted whitespace-nowrap">
                          {formatListenDuration(row.listeningSeconds)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono theme-muted">
                          {row.downloads}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-xs theme-muted whitespace-nowrap">
                          {row.lastPlayedAt ? row.lastPlayedAt.slice(0, 10) : '—'}
                        </td>
                        <td className="py-2.5 pl-3 text-right">
                          {catalogMatch && (
                            <button
                              type="button"
                              onClick={() => handleStartEditTrack(catalogMatch)}
                              className="px-2.5 py-1 rounded-lg text-xs font-semibold theme-card-subtle theme-heading hover:bg-slate-900/10 dark:hover:bg-white/10 cursor-pointer"
                            >
                              Edit
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* DJ Tools Usage Analytics */}
          <div className="theme-card-glass rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold theme-heading">DJ Tools Usage</h2>
                <p className="text-xs theme-muted">
                  {formatCompactCount(statsData?.djTools?.totalInteractions || 0)} total interactions
                  {' • '}
                  {statsData?.djTools?.last7DaysInteractions || 0} in last 7 days
                </p>
              </div>
              <Link
                href="/dj-tools"
                className="px-3 py-1.5 rounded-xl text-xs font-semibold theme-card-subtle theme-heading hover:bg-slate-900/10 dark:hover:bg-white/10 w-fit"
              >
                Open DJ Tools →
              </Link>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              {(statsData?.djTools?.tools || []).map((tool) => (
                <div key={tool.id} className="theme-card-subtle rounded-xl p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold theme-heading">{tool.name}</h3>
                        <Link
                          href={tool.href}
                          className="text-[11px] font-semibold text-cyan-700 dark:text-cyan-300 hover:underline"
                        >
                          Open →
                        </Link>
                      </div>
                      <p className="text-xs theme-muted mt-0.5">{tool.description}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xl font-bold font-mono theme-heading">
                        {formatCompactCount(tool.totalUses || 0)}
                      </p>
                      <p className="text-[10px] theme-muted">
                        {tool.lastUsedAt ? `Last: ${tool.lastUsedAt.slice(0, 10)}` : 'No activity yet'}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-200/70 dark:border-white/10">
                    {(tool.metrics || []).map((metric) => (
                      <div
                        key={metric.key}
                        className="rounded-lg bg-white/60 dark:bg-black/25 px-2.5 py-2"
                      >
                        <p className="text-[10px] uppercase tracking-wider theme-muted truncate">
                          {metric.label}
                        </p>
                        <p className="text-sm font-bold font-mono theme-heading mt-0.5">
                          {formatCompactCount(metric.count || 0)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="grid lg:grid-cols-3 gap-6 pt-2">
              <div className="lg:col-span-2 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider theme-muted">
                    Daily DJ Tools Activity (Last 14 Days)
                  </h3>
                </div>
                <div className="h-32 flex items-end gap-1.5 sm:gap-2 pt-5 border-b border-slate-200/70 dark:border-white/10 pb-2">
                  {(statsData?.djTools?.dailySeries || []).map((day) => {
                    const heightPct =
                      day.count > 0 ? Math.max(8, Math.round((day.count / maxDailyDjTools) * 100)) : 3;
                    return (
                      <div
                        key={day.date}
                        className="flex-1 flex flex-col items-center justify-end h-full group"
                        title={`${day.date}: ${day.count} DJ tool actions`}
                      >
                        <span className="text-[10px] font-mono theme-muted mb-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          {day.count}
                        </span>
                        <div
                          className={`w-full rounded-t-md transition-all ${
                            day.count > 0
                              ? 'brand-progress-fill'
                              : 'bg-slate-200 dark:bg-white/10'
                          }`}
                          style={{ height: `${heightPct}%` }}
                        />
                        <span className="text-[9px] font-mono theme-muted mt-1.5 truncate max-w-full">
                          {day.date.slice(5)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider theme-muted">
                  Recent DJ Tool Activity
                </h3>
                {(statsData?.djTools?.recentEvents || []).length === 0 ? (
                  <p className="text-xs theme-muted py-4">No DJ tool activity recorded yet.</p>
                ) : (
                  <ul className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                    {(statsData?.djTools?.recentEvents || []).slice(0, 8).map((ev, idx) => (
                      <li
                        key={`${ev.toolId}-${ev.action}-${ev.timestamp}-${idx}`}
                        className="flex items-center justify-between gap-2 text-xs py-1 border-b border-slate-200/50 dark:border-white/5 last:border-b-0"
                      >
                        <div className="min-w-0">
                          <span className="font-semibold theme-heading">
                            {ev.toolId === 'dig-this'
                              ? 'Dig This'
                              : ev.toolId === 'find-on-bandcamp' || ev.toolId === 'playlist-to-crate'
                                ? 'Find on Bandcamp'
                                : 'BPM Counter'}
                          </span>
                          <span className="theme-muted"> · {ev.action}</span>
                          {ev.label && (
                            <p className="text-[11px] theme-muted truncate">{ev.label}</p>
                          )}
                        </div>
                        <span className="text-[10px] font-mono theme-muted shrink-0">
                          {ev.timestamp ? ev.timestamp.slice(5, 16).replace('T', ' ') : ''}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: UPLOAD NEW OR EDIT EXISTING AUDIO / VIDEO */}
      {activeTab === 'upload' && (
        <div className="theme-card-glass rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold theme-heading">
                {editingTrack
                  ? `Edit Existing Media: ${editingTrack.mixTitle}`
                  : 'Upload New Audio or HD Video to AWS S3 & CloudFront'}
              </h2>
              <p className="text-xs sm:text-sm theme-muted mt-1">
                {editingTrack
                  ? 'Update title, artist, genre/tab, album, description, or streaming links — and optionally upload replacement MP3/Video or JPG artwork.'
                  : 'Files upload directly from your browser to private S3 via signed SigV4 PUT URLs, then publish immediately via CloudFront to the site’s players.'}
              </p>
            </div>

            {editingTrack && (
              <button
                type="button"
                onClick={() => resetFormToNewUpload(sourceSection)}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold theme-card-subtle theme-heading hover:bg-slate-900/10 dark:hover:bg-white/10 shrink-0 cursor-pointer"
              >
                ✕ Cancel Edit (Switch to New Upload)
              </button>
            )}
          </div>

          {!s3Configured && (
            <div className="p-4 rounded-xl bg-amber-500/15 border border-amber-500/30 text-xs text-amber-800 dark:text-amber-200 space-y-1">
              <p className="font-bold">AWS S3 Credentials Not Set Yet</p>
              <p>
                Add <code className="font-mono">AWS_ACCESS_KEY_ID</code>,{' '}
                <code className="font-mono">AWS_SECRET_ACCESS_KEY</code>, and{' '}
                <code className="font-mono">AWS_REGION=us-west-2</code> to your environment variables so presigned S3 uploads can run.
              </p>
            </div>
          )}

          {uploadError && (
            <div
              role="alert"
              className="p-4 rounded-xl bg-red-500/15 border border-red-500/30 text-xs sm:text-sm text-red-700 dark:text-red-300 font-medium"
            >
              {uploadError}
            </div>
          )}

          {lastUploadedTrack && uploadStep === 'done' && (
            <div className="p-4 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs sm:text-sm text-emerald-900 dark:text-emerald-200">
                <p className="font-bold">
                  {lastUploadedTrack.wasEdited
                    ? 'Changes Saved to Catalog & Player!'
                    : 'Published to S3 & Media Platform!'}
                </p>
                <p>
                  <strong>{lastUploadedTrack.mixTitle}</strong> ({lastUploadedTrack.sourceLabel} • {lastUploadedTrack.genre}) is now live.
                </p>
              </div>
              {lastUploadedTrack.mediaKind === 'video' ? (
                <Link
                  href="/clayton-the-chemist#videos"
                  className="px-4 py-2 rounded-xl text-xs font-bold brand-btn-glass shrink-0"
                >
                  📺 Open Video Player →
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => playTrack(lastUploadedTrack)}
                  className="px-4 py-2 rounded-xl text-xs font-bold brand-btn-glass shrink-0 cursor-pointer"
                >
                  ▶ Test Play Now
                </button>
              )}
            </div>
          )}

          <form onSubmit={handleUploadSubmit} className="space-y-6">
            {/* Destination Section & Bucket */}
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="upload-section" className="block text-xs font-semibold theme-heading mb-1">
                  Target Site / Player Section *
                </label>
                <select
                  id="upload-section"
                  value={sourceSection}
                  onChange={(e) => handleSectionChange(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/15 theme-heading"
                >
                  {SECTION_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="upload-bucket" className="block text-xs font-semibold theme-heading mb-1">
                  Target S3 Bucket
                </label>
                <select
                  id="upload-bucket"
                  value={selectedBucket || primaryBucket}
                  onChange={(e) => setSelectedBucket(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/15 theme-heading font-mono"
                >
                  {allowedBuckets.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Primary Metadata */}
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="upload-title" className="block text-xs font-semibold theme-heading mb-1">
                  Track or Mix Title *
                </label>
                <input
                  id="upload-title"
                  type="text"
                  required
                  value={mixTitle}
                  onChange={(e) => setMixTitle(e.target.value)}
                  placeholder="e.g. Emerald City Deep Sessions"
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/15 theme-heading"
                />
              </div>

              <div>
                <label htmlFor="upload-artist" className="block text-xs font-semibold theme-heading mb-1">
                  Artist / Subtitle *
                </label>
                <input
                  id="upload-artist"
                  type="text"
                  required
                  value={artistName}
                  onChange={(e) => setArtistName(e.target.value)}
                  placeholder="Clayton The Chemist"
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/15 theme-heading"
                />
              </div>
            </div>

            {/* Dynamic Genre Selector (loaded from selected Target Site) + Album + Track # + Year */}
            <div className="grid sm:grid-cols-4 gap-4">
              <div className="sm:col-span-1 space-y-2">
                <label htmlFor="upload-genre" className="block text-xs font-semibold theme-heading mb-1">
                  Genre / Tab *
                </label>
                <select
                  id="upload-genre"
                  value={isAddingCustomGenre ? ADD_NEW_GENRE_VALUE : genre}
                  onChange={(e) => handleGenreSelectChange(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/15 theme-heading"
                >
                  {sectionGenres.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                  <option value={ADD_NEW_GENRE_VALUE}>+ Add New Genre...</option>
                </select>

                {isAddingCustomGenre && (
                  <input
                    id="upload-custom-genre"
                    aria-label="New genre name"
                    type="text"
                    required
                    value={customGenreInput}
                    onChange={(e) => setCustomGenreInput(e.target.value)}
                    placeholder="Type new genre / tab name..."
                    className="w-full px-3 py-2 rounded-xl text-xs sm:text-sm bg-white dark:bg-white/10 border border-emerald-500/50 theme-heading focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                  />
                )}
              </div>

              <div className="sm:col-span-1">
                <label htmlFor="upload-collection" className="block text-xs font-semibold theme-heading mb-1">
                  Album / Collection Name
                </label>
                <input
                  id="upload-collection"
                  type="text"
                  value={collectionTitle}
                  onChange={(e) => setCollectionTitle(e.target.value)}
                  placeholder="Album or EP Title"
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/15 theme-heading"
                />
              </div>

              <div>
                <label htmlFor="upload-track-num" className="block text-xs font-semibold theme-heading mb-1">
                  Track # (optional)
                </label>
                <input
                  id="upload-track-num"
                  type="number"
                  min="1"
                  max="99"
                  value={trackNumber}
                  onChange={(e) => setTrackNumber(e.target.value)}
                  placeholder="1"
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/15 theme-heading"
                />
              </div>

              <div>
                <label htmlFor="upload-year" className="block text-xs font-semibold theme-heading mb-1">
                  Release Year
                </label>
                <input
                  id="upload-year"
                  type="number"
                  min="1990"
                  max="2100"
                  value={releaseYear}
                  onChange={(e) => setReleaseYear(e.target.value)}
                  placeholder="2026"
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/15 theme-heading"
                />
              </div>
            </div>

            <div>
              <label htmlFor="upload-description" className="block text-xs font-semibold theme-heading mb-1">
                Description / Mix Notes
              </label>
              <textarea
                id="upload-description"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the vibe, recording venue, or release details..."
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/15 theme-heading"
              />
            </div>

            {/* File Pickers: MP3/Video + JPG (optional when editing existing item) */}
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl theme-card-subtle border border-dashed border-slate-300 dark:border-white/20 space-y-2">
                <label htmlFor="upload-mp3-file" className="block text-xs font-bold uppercase tracking-wider theme-heading">
                  {sourceSection === 'videos'
                    ? `1. Video File (MP4 / WebM / MOV) ${editingTrack ? '(Optional Replacement)' : '*'}`
                    : `1. Audio File (MP3) ${editingTrack ? '(Optional Replacement)' : '*'}`}
                </label>
                {editingTrack && !mp3File && (
                  <p className="text-[11px] theme-muted truncate">
                    Keeping current stream: <code className="font-mono">{editingTrack.videoUrl || editingTrack.mp3Url}</code>
                  </p>
                )}
                <input
                  id="upload-mp3-file"
                  type="file"
                  accept={
                    sourceSection === 'videos'
                      ? '.mp4,.webm,.mov,video/mp4,video/webm,video/quicktime'
                      : '.mp3,audio/mpeg'
                  }
                  onChange={(e) => setMp3File(e.target.files?.[0] || null)}
                  className="block w-full text-xs theme-muted file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-900/10 dark:file:bg-white/15 file:text-slate-900 dark:file:text-white cursor-pointer"
                />
                {mp3File && (
                  <p className="text-xs font-mono theme-muted truncate">
                    {mp3File.name} ({(mp3File.size / (1024 * 1024)).toFixed(1)} MB)
                  </p>
                )}
                {uploadStep === 'uploading' && mp3File && (
                  <div className="space-y-1 pt-1">
                    <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                      <div className="brand-progress-fill h-full" style={{ width: `${mp3Progress}%` }} />
                    </div>
                    <p className="text-[11px] font-mono theme-muted">
                      {sourceSection === 'videos' ? 'Video' : 'MP3'} Upload: {mp3Progress}%
                    </p>
                  </div>
                )}
              </div>

              <div className="p-4 rounded-2xl theme-card-subtle border border-dashed border-slate-300 dark:border-white/20 space-y-2">
                <label htmlFor="upload-jpg-file" className="block text-xs font-bold uppercase tracking-wider theme-heading">
                  {sourceSection === 'videos'
                    ? `2. Video Poster Thumbnail (JPG) ${editingTrack ? '(Optional Replacement)' : '*'}`
                    : `2. Cover Artwork (JPG) ${editingTrack ? '(Optional Replacement)' : '*'}`}
                </label>
                {editingTrack && !artworkFile && editingTrack.artworkUrl && (
                  <p className="text-[11px] theme-muted truncate">
                    Keeping current artwork: <code className="font-mono">{editingTrack.artworkUrl}</code>
                  </p>
                )}
                <input
                  id="upload-jpg-file"
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                  onChange={(e) => setArtworkFile(e.target.files?.[0] || null)}
                  className="block w-full text-xs theme-muted file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-slate-900/10 dark:file:bg-white/15 file:text-slate-900 dark:file:text-white cursor-pointer"
                />
                {artworkFile && (
                  <p className="text-xs font-mono theme-muted truncate">
                    {artworkFile.name} ({(artworkFile.size / 1024).toFixed(0)} KB)
                  </p>
                )}
                {uploadStep === 'uploading' && artworkFile && (
                  <div className="space-y-1 pt-1">
                    <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                      <div className="brand-progress-fill h-full" style={{ width: `${artworkProgress}%` }} />
                    </div>
                    <p className="text-[11px] font-mono theme-muted">Artwork Upload: {artworkProgress}%</p>
                  </div>
                )}
              </div>
            </div>

            {/* Optional External Streaming DSP Links */}
            <details
              open={Boolean(spotifyUrl || appleMusicUrl || soundcloudUrl || amazonMusicUrl)}
              className="rounded-xl theme-card-subtle p-4 border border-slate-200/80 dark:border-white/10"
            >
              <summary className="text-xs font-semibold theme-heading cursor-pointer">
                Optional External Streaming Links (Spotify, Apple Music, SoundCloud, Amazon Music)
              </summary>
              <div className="grid sm:grid-cols-2 gap-3 mt-3">
                <input
                  type="url"
                  value={spotifyUrl}
                  onChange={(e) => setSpotifyUrl(e.target.value)}
                  placeholder="https://open.spotify.com/..."
                  className="px-3 py-2 rounded-lg text-xs bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 theme-heading"
                />
                <input
                  type="url"
                  value={appleMusicUrl}
                  onChange={(e) => setAppleMusicUrl(e.target.value)}
                  placeholder="https://music.apple.com/..."
                  className="px-3 py-2 rounded-lg text-xs bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 theme-heading"
                />
                <input
                  type="url"
                  value={soundcloudUrl}
                  onChange={(e) => setSoundcloudUrl(e.target.value)}
                  placeholder="https://soundcloud.com/..."
                  className="px-3 py-2 rounded-lg text-xs bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 theme-heading"
                />
                <input
                  type="url"
                  value={amazonMusicUrl}
                  onChange={(e) => setAmazonMusicUrl(e.target.value)}
                  placeholder="https://music.amazon.com/..."
                  className="px-3 py-2 rounded-lg text-xs bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 theme-heading"
                />
              </div>
            </details>

            <div className="flex items-center justify-end gap-3">
              {editingTrack && (
                <button
                  type="button"
                  onClick={() => resetFormToNewUpload(sourceSection)}
                  className="px-4 py-3 rounded-xl text-xs sm:text-sm font-semibold theme-card-subtle theme-heading hover:bg-slate-900/10 dark:hover:bg-white/10 cursor-pointer"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                disabled={
                  uploadStep === 'signing' ||
                  uploadStep === 'uploading' ||
                  uploadStep === 'saving'
                }
                className="px-6 py-3 rounded-xl text-sm font-bold brand-btn-glass disabled:opacity-50 cursor-pointer"
              >
                {uploadStep === 'signing'
                  ? 'Preparing S3 Upload...'
                  : uploadStep === 'uploading'
                    ? 'Uploading Files to S3...'
                    : uploadStep === 'saving'
                      ? 'Saving to Music Player Catalog...'
                      : editingTrack
                        ? '💾 Save Changes to Music Player'
                        : '⬆ Upload to S3 & Publish to Player'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 3: EDIT & MANAGE ENTIRE CATALOG (BUILT-IN + CUSTOM UPLOADS) */}
      {activeTab === 'manage' && (
        <div className="theme-card-glass rounded-2xl p-6 sm:p-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold theme-heading">Edit &amp; Manage Music Catalog</h2>
              <p className="text-xs sm:text-sm theme-muted mt-1">
                Edit any of the {allCombinedItems.length} tracks, DJ mixes, albums, or videos across all 3 sites ({managedTracks.length} custom/edited entries stored in{' '}
                <code className="font-mono">_catalog/custom-tracks.json</code>).
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter catalog management by section"
                value={manageSectionFilter}
                onChange={(e) => setManageSectionFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl text-xs bg-slate-100 dark:bg-white/10 border border-slate-200 dark:border-white/15 theme-heading"
              >
                <option value="all">All Sections ({allCombinedItems.length})</option>
                {SECTION_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <input
                type="search"
                value={manageSearch}
                onChange={(e) => setManageSearch(e.target.value)}
                placeholder="Search catalog to edit..."
                className="px-3 py-1.5 rounded-xl text-xs bg-slate-100 dark:bg-white/10 border border-slate-200 dark:border-white/15 theme-heading"
              />
            </div>
          </div>

          {filteredManageCatalog.length === 0 ? (
            <div className="py-10 text-center space-y-3">
              <p className="text-sm theme-muted">No catalog items match your filter.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200/70 dark:divide-white/10">
              {filteredManageCatalog.map((track) => {
                const isStaticBuiltIn = STATIC_TRACK_IDS.has(track.id);
                const hasCustomRecord = customIdsSet.has(track.id);

                return (
                  <div
                    key={track.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="relative w-12 h-12 rounded-xl overflow-hidden bg-slate-200 dark:bg-slate-800 shrink-0">
                        {track.artworkUrl ? (
                          <Image
                            src={track.artworkUrl}
                            alt={track.mixTitle}
                            fill
                            sizes="48px"
                            className="object-cover"
                          />
                        ) : (
                          <span className="flex items-center justify-center w-full h-full">🎧</span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="text-sm font-bold theme-heading truncate">{track.mixTitle}</p>
                          {hasCustomRecord && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-700 dark:text-sky-300 font-mono">
                              {isStaticBuiltIn ? 'Edited' : 'Uploaded'}
                            </span>
                          )}
                        </div>
                        <p className="text-xs theme-muted truncate">
                          {track.artistName} • {track.genre} • {track.sourceLabel}
                        </p>
                        {(track.mp3Key || track.videoKey) && (
                          <p className="text-[11px] font-mono theme-muted truncate">
                            s3://{track.s3Bucket || primaryBucket}/{track.videoKey || track.mp3Key}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {track.mediaKind === 'video' ? (
                        <Link
                          href="/clayton-the-chemist#videos"
                          className="px-3 py-1.5 rounded-xl text-xs font-semibold brand-btn-glass"
                        >
                          📺 Watch
                        </Link>
                      ) : (
                        <button
                          onClick={() => playTrack(track)}
                          className="px-3 py-1.5 rounded-xl text-xs font-semibold brand-btn-glass cursor-pointer"
                        >
                          ▶ Play
                        </button>
                      )}

                      <button
                        onClick={() => handleStartEditTrack(track)}
                        className="px-3 py-1.5 rounded-xl text-xs font-semibold theme-card-subtle theme-heading hover:bg-slate-900/10 dark:hover:bg-white/10 cursor-pointer"
                      >
                        ✎ Edit
                      </button>

                      {hasCustomRecord && isStaticBuiltIn && (
                        <button
                          onClick={() => handleDeleteTrack(track, false)}
                          disabled={deletingId === track.id}
                          className="px-3 py-1.5 rounded-xl text-xs font-semibold theme-card-subtle text-amber-700 dark:text-amber-300 hover:bg-amber-500/10 cursor-pointer"
                          title="Revert edits back to original built-in metadata"
                        >
                          Reset Default
                        </button>
                      )}

                      {hasCustomRecord && !isStaticBuiltIn && (
                        <>
                          <button
                            onClick={() => handleDeleteTrack(track, false)}
                            disabled={deletingId === track.id}
                            className="px-3 py-1.5 rounded-xl text-xs font-semibold theme-card-subtle text-amber-700 dark:text-amber-300 hover:bg-amber-500/10 cursor-pointer"
                            title="Remove from music player but keep files in S3"
                          >
                            Unlist
                          </button>
                          <button
                            onClick={() => handleDeleteTrack(track, true)}
                            disabled={deletingId === track.id}
                            className="px-3 py-1.5 rounded-xl text-xs font-semibold theme-card-subtle text-red-600 dark:text-red-400 hover:bg-red-500/10 cursor-pointer"
                            title="Remove from music player and delete files from S3"
                          >
                            Delete + S3
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
