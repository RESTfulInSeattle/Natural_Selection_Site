import crypto from 'crypto';
import { lookupDirectoryBandcamp } from '@/data/bandcampDirectory';

const USER_AGENT =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const MUSICBRAINZ_USER_AGENT =
  'NaturalSelectionDJTools/1.0 (https://naturalselectionmusic.com)';

const CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_CACHE_ENTRIES = 100;
const playlistCache = new Map();
const itunesCache = new Map();
const storeLookupCache = new Map();

export const MAX_PLAYLIST_TRACKS = 100;

export const STORE_CATALOG = [
  {
    id: 'bandcamp',
    name: 'Bandcamp',
    formats: 'MP3 / FLAC / WAV / AIFF',
    supportsApiCart: false,
    cartModeLabel: 'Direct Artist Support',
    cartNote:
      'Bandcamp pays the highest share directly to independent artists and labels (~82–85%, and ~93% on Bandcamp Fridays). Open tracks or full releases to buy lossless or MP3 downloads.',
    accent: 'cyan',
  },
  {
    id: 'beatport',
    name: 'Beatport',
    formats: 'MP3 / AIFF / WAV',
    supportsApiCart: true,
    cartModeLabel: 'API Batch Cart',
    cartNote:
      'Alternative electronic/DJ store. Supports Fast-Buy Queue, batch tab launch, or direct batch add-to-cart via Beatport Partner API v4.',
    accent: 'emerald',
  },
  {
    id: 'traxsource',
    name: 'Traxsource',
    formats: 'MP3 / WAV / AIFF',
    supportsApiCart: false,
    cartModeLabel: 'Batch Tab Queue',
    cartNote:
      'Traxsource does not expose a public cart API. Use Batch Open Tabs to add tracks into your Traxsource cart.',
    accent: 'blue',
  },
  {
    id: 'itunes',
    name: 'iTunes / Apple',
    formats: 'AAC 256kbps',
    supportsApiCart: false,
    cartModeLabel: 'Verified Direct Buy',
    cartNote:
      'Direct store links and live track pricing are resolved via the Apple iTunes Search API. Open selected tracks in batches.',
    accent: 'pink',
  },
  {
    id: 'qobuz',
    name: 'Qobuz',
    formats: 'MP3 / FLAC / Hi-Res',
    supportsApiCart: false,
    cartModeLabel: 'Batch Tab Queue',
    cartNote:
      'Qobuz has no public consumer cart API. Use Batch Open Tabs to purchase lossless or MP3 downloads.',
    accent: 'indigo',
  },
  {
    id: '7digital',
    name: '7digital',
    formats: 'MP3 / FLAC',
    supportsApiCart: false,
    cartModeLabel: 'Batch Tab Queue',
    cartNote:
      '7digital consumer cart API requires partner licensing. Use Batch Open Tabs to buy MP3/FLAC tracks.',
    accent: 'violet',
  },
  {
    id: 'amazon',
    name: 'Amazon Music',
    formats: 'MP3 256kbps',
    supportsApiCart: false,
    cartModeLabel: 'Batch Tab Queue',
    cartNote:
      'Amazon Digital Music does not expose a public MP3 cart API. Use Batch Open Tabs to purchase MP3 downloads.',
    accent: 'amber',
  },
  {
    id: 'bleep',
    name: 'Bleep',
    formats: 'MP3 / WAV / FLAC',
    supportsApiCart: false,
    cartModeLabel: 'Batch Tab Queue',
    cartNote:
      'Bleep has no public cart API. Use Batch Open Tabs for independent electronic MP3/WAV/FLAC downloads.',
    accent: 'slate',
  },
  {
    id: 'discogs',
    name: 'Discogs',
    formats: 'Vinyl / CD / Digital',
    supportsApiCart: false,
    cartModeLabel: 'Marketplace Queue',
    cartNote:
      'Discogs Marketplace does not allow third-party batch cart insertion. Use Batch Open Tabs to hunt releases.',
    accent: 'zinc',
  },
];

export const STORE_MAP = Object.fromEntries(
  STORE_CATALOG.map((store) => [store.id, store])
);

export function clearPlaylistToCrateCache() {
  playlistCache.clear();
  itunesCache.clear();
  storeLookupCache.clear();
}

function normalizeForMatch(value = '') {
  return decodeHtmlEntities(String(value || ''))
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(
      /\s*[\(\[]\s*(?:original\s*mix|extended\s*mix|radio\s*edit|club\s*mix|remaster(?:ed)?(?:\s*\d{4})?|feat\.?[^\)\]]*|ft\.?[^\)\]]*|dj|uk|us)\s*[\)\]]/gi,
      ''
    )
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenOverlapScore(a = '', b = '') {
  const tokensA = new Set(a.split(' ').filter((t) => t.length >= 2));
  const tokensB = new Set(b.split(' ').filter((t) => t.length >= 2));
  if (tokensA.size === 0 || tokensB.size === 0) return 0;
  let shared = 0;
  for (const t of tokensA) {
    if (tokensB.has(t)) shared += 1;
  }
  return shared / Math.min(tokensA.size, tokensB.size);
}

/**
 * Strictly verifies whether a candidate store listing matches the target track's
 * title and artist so we never attach unrelated search results as "verified".
 */
export function isTrackMatch(
  targetTitle = '',
  targetArtist = '',
  candidateTitle = '',
  candidateArtist = ''
) {
  const normTargetTitle = normalizeForMatch(targetTitle);
  const normCandTitle = normalizeForMatch(candidateTitle);
  if (!normTargetTitle || !normCandTitle) return false;

  const titleMatches =
    normCandTitle === normTargetTitle ||
    (normTargetTitle.length >= 4 && normCandTitle.includes(normTargetTitle)) ||
    (normCandTitle.length >= 4 && normTargetTitle.includes(normCandTitle)) ||
    tokenOverlapScore(normTargetTitle, normCandTitle) >= 0.75;

  if (!titleMatches) return false;

  const normTargetArtist = normalizeForMatch(targetArtist);
  if (!normTargetArtist || normTargetArtist === 'unknown artist') {
    return true;
  }

  const normCandArtist = normalizeForMatch(candidateArtist);
  if (!normCandArtist) return false;

  const artistVariants = String(targetArtist || '')
    .split(/\s*[,&]\s*|\s+(?:feat\.?|ft\.?|featuring|x)\s+/i)
    .map((part) => normalizeForMatch(part))
    .filter(Boolean);
  if (!artistVariants.includes(normTargetArtist)) {
    artistVariants.unshift(normTargetArtist);
  }

  return artistVariants.some(
    (variant) =>
      normCandArtist === variant ||
      (variant.length >= 3 && normCandArtist.includes(variant)) ||
      (normCandArtist.length >= 3 && variant.includes(normCandArtist)) ||
      tokenOverlapScore(variant, normCandArtist) >= 0.6
  );
}

function getCached(cache, key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.value;
}

function setCached(cache, key, value) {
  if (cache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey) cache.delete(oldestKey);
  }
  cache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
}

function decodeHtmlEntities(str = '') {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&#x2F;/gi, '/')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}

/**
 * Validates and classifies a Spotify, Apple Music, or SoundCloud playlist, album, or song URL.
 * Enforces strict hostname allowlisting to prevent SSRF.
 */
export function parsePlaylistUrl(rawInput = '') {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) {
    return {
      valid: false,
      error: 'Please paste a Spotify, Apple Music, or SoundCloud playlist, album, or song URL.',
    };
  }

  // Handle spotify:playlist:<id>, spotify:album:<id>, or spotify:track:<id> URIs
  const spotifyUriMatch = trimmed.match(/^spotify:(playlist|album|track):([A-Za-z0-9]{10,40})$/i);
  if (spotifyUriMatch) {
    const kind = spotifyUriMatch[1].toLowerCase();
    const id = spotifyUriMatch[2];
    return {
      valid: true,
      platform: 'spotify',
      kind,
      id,
      normalizedUrl: `https://open.spotify.com/${kind}/${id}`,
    };
  }

  let parsed;
  try {
    const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    parsed = new URL(withProtocol);
  } catch {
    return {
      valid: false,
      error: 'That does not look like a valid URL. Paste a full Spotify, Apple Music, or SoundCloud link.',
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { valid: false, error: 'Only HTTP/HTTPS links are supported.' };
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  const pathSegments = parsed.pathname.split('/').filter(Boolean);

  // Spotify
  if (host === 'open.spotify.com' || host === 'play.spotify.com') {
    // Handles /playlist/:id, /album/:id, /track/:id (with optional /embed or /intl-xx prefixes)
    const idx = pathSegments.findIndex(
      (seg) => seg === 'playlist' || seg === 'album' || seg === 'track'
    );
    const id = idx >= 0 ? pathSegments[idx + 1] : null;
    if (id && /^[A-Za-z0-9]{10,40}$/.test(id)) {
      const kind = pathSegments[idx];
      return {
        valid: true,
        platform: 'spotify',
        kind,
        id,
        normalizedUrl: `https://open.spotify.com/${kind}/${id}`,
      };
    }
    return {
      valid: false,
      error: 'Please paste a Spotify playlist, album, or track link (e.g. open.spotify.com/track/...).',
    };
  }

  // Apple Music
  if (host === 'music.apple.com' || host === 'embed.music.apple.com') {
    const hasPlaylist = pathSegments.includes('playlist');
    const hasAlbum = pathSegments.includes('album');
    const hasSong = pathSegments.includes('song');
    const songParam = parsed.searchParams.get('i');
    if (hasPlaylist || hasAlbum || hasSong) {
      const kind = hasSong || (hasAlbum && songParam)
        ? 'song'
        : hasPlaylist
          ? 'playlist'
          : 'album';
      const id = pathSegments[pathSegments.length - 1] || '';
      const songId = hasSong ? id : songParam || null;
      return {
        valid: true,
        platform: 'apple-music',
        kind,
        id,
        songId,
        normalizedUrl: `https://music.apple.com${parsed.pathname}${songParam ? `?i=${encodeURIComponent(songParam)}` : ''}`,
      };
    }
    return {
      valid: false,
      error: 'Please paste an Apple Music playlist, album, or song link (e.g. music.apple.com/us/album/...).',
    };
  }

  // SoundCloud
  if (
    host === 'soundcloud.com' ||
    host === 'm.soundcloud.com' ||
    host === 'on.soundcloud.com'
  ) {
    if (pathSegments.length === 0) {
      return {
        valid: false,
        error: 'Please paste a specific SoundCloud playlist/set or track link.',
      };
    }
    const kind = pathSegments.includes('sets')
      ? 'playlist'
      : host === 'on.soundcloud.com'
        ? 'shortlink'
        : 'track';
    return {
      valid: true,
      platform: 'soundcloud',
      kind,
      id: pathSegments.join('/'),
      normalizedUrl: `https://${host}${parsed.pathname}${parsed.search}`,
    };
  }

  // YouTube & YouTube Music
  if (
    host === 'youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'music.youtube.com' ||
    host === 'youtu.be'
  ) {
    const listId = parsed.searchParams.get('list');
    const videoId =
      host === 'youtu.be'
        ? pathSegments[0] || null
        : pathSegments[0] === 'shorts'
          ? pathSegments[1] || null
          : parsed.searchParams.get('v');

    if (listId && (pathSegments[0] === 'playlist' || !videoId) && /^[A-Za-z0-9_-]{8,80}$/.test(listId)) {
      return {
        valid: true,
        platform: 'youtube',
        kind: 'playlist',
        id: listId,
        normalizedUrl: `https://www.youtube.com/playlist?list=${encodeURIComponent(listId)}`,
      };
    }
    if (videoId && /^[A-Za-z0-9_-]{6,20}$/.test(videoId)) {
      return {
        valid: true,
        platform: 'youtube',
        kind: 'track',
        id: videoId,
        normalizedUrl: `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`,
      };
    }
    return {
      valid: false,
      error: 'Please paste a YouTube or YouTube Music playlist or video link.',
    };
  }

  // Discogs Release or Master
  if (host === 'discogs.com') {
    const relIdx = pathSegments.findIndex((seg) => seg === 'release' || seg === 'master');
    const rawIdSeg = relIdx >= 0 ? pathSegments[relIdx + 1] || '' : '';
    const numMatch = rawIdSeg.match(/^(\d+)/);
    if (relIdx >= 0 && numMatch) {
      const resourceType = pathSegments[relIdx];
      const id = numMatch[1];
      return {
        valid: true,
        platform: 'discogs',
        kind: 'album',
        resourceType,
        id,
        normalizedUrl: `https://www.discogs.com/${resourceType}/${id}`,
      };
    }
    return {
      valid: false,
      error: 'Please paste a Discogs release or master URL (e.g. discogs.com/release/12345).',
    };
  }

  return {
    valid: false,
    error: 'Unsupported link. Paste a Spotify, Apple Music, SoundCloud, YouTube, or Discogs URL (or switch to Enter Songs / Tracklist).',
  };
}

/**
 * Cleans up a track title & artist for accurate store search matching.
 * Strips noise like "[FREE DL]", "(Official Audio)", "Premiere:", etc.
 * Only splits "Artist - Track" to override an existing artist when `allowDashArtistOverride`
 * is explicitly enabled (e.g. SoundCloud label/promo channel uploads) and the right-hand
 * side is not a mix/remix/edit suffix.
 */
export function cleanTrackForStoreSearch(rawTitle = '', rawArtist = '', options = {}) {
  const { allowDashArtistOverride = false } = options;
  let title = decodeHtmlEntities(String(rawTitle || '')).trim();
  let artist = decodeHtmlEntities(String(rawArtist || '')).trim();

  // Remove common SoundCloud/YouTube prefixes like "PREMIERE: " or "[Premiere] "
  title = title
    .replace(/^(?:\[[^\]]*premiere[^\]]*\]|\([^)]*premiere[^)]*\)|premiere\s*[:|-])\s*/i, '')
    .replace(/\[(?:free\s*d\/?l|free\s*download|out\s*now|official\s*(?:audio|video|lyric\s*video)|hd|hq|full\s*track)[^\]]*\]/gi, '')
    .replace(/\((?:free\s*d\/?l|free\s*download|out\s*now|official\s*(?:audio|video|lyric\s*video))\)/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  // Split "Artist - Track" when no artist was provided (manual tracklists) or for SoundCloud uploaders
  const dashMatch = title.match(/^(.+?)\s+[-–—]\s+(.+)$/);
  if (dashMatch && (!artist || (allowDashArtistOverride && title.length > 6))) {
    const left = dashMatch[1].trim();
    const right = dashMatch[2].trim();
    const rightLooksLikeMixSuffix =
      /\b(?:original\s*mix|extended\s*mix|radio\s*edit|club\s*mix|remix|re-?rub|rework|dub|edit|remaster(?:ed)?|instrumental|vip|version|mix)\b/i.test(
        right
      );
    if (!artist) {
      artist = left;
      title = right;
    } else if (
      allowDashArtistOverride &&
      !rightLooksLikeMixSuffix &&
      left.length >= 2 &&
      right.length >= 2 &&
      !left.toLowerCase().includes('mix') &&
      !left.toLowerCase().includes('edit')
    ) {
      // Often SoundCloud/YouTube uploaders are labels/channels or the artist repeating their name
      artist = left;
      title = right;
    }
  }

  // Strip "(feat. ...)" / "ft. ..." and remaster/original-mix/edit suffixes for higher store match rates
  const searchTitle = title
    .replace(/\s*[\(\[]\s*(?:feat\.?|ft\.?|featuring)\s+[^\)\]]+[\)\]]/gi, '')
    .replace(/\s+(?:feat\.?|ft\.?|featuring)\s+.+$/i, '')
    .replace(/\s*[\(\[]\s*(?:\d{4}\s+)?(?:original\s+mix|extended\s+mix|club\s+mix|remaster(?:ed)?(?:\s+version)?|radio\s+edit|single\s+version|album\s+version)\s*[\)\]]/gi, '')
    .replace(/\s+[-–—]\s+(?:\d{4}\s+)?(?:original\s+mix|extended\s+mix|club\s+mix|remaster(?:ed)?(?:\s+version)?|radio\s+edit|single\s+version|album\s+version)$/i, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  const searchArtist = artist
    .split(/\s*[,&]\s*|\s+(?:feat\.?|ft\.?|featuring|x)\s+/i)[0]
    .trim() || artist;

  const searchQuery = [searchArtist, searchTitle].filter(Boolean).join(' ').trim();

  return {
    title: title || rawTitle.trim(),
    artist: artist || rawArtist.trim(),
    searchTitle: searchTitle || title,
    searchArtist: searchArtist || artist,
    searchQuery: searchQuery || title,
  };
}

/**
 * Parses a pasted plain-text tracklist (one track per line: "Artist - Title" or "1. Artist - Title").
 */
export function parseManualTracklist(rawText = '') {
  const lines = String(rawText || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const tracks = [];
  for (const line of lines) {
    // Strip leading track numbers like "01. ", "1) ", "1 - "
    const stripped = line.replace(/^\d{1,3}\s*[.)]\s+/, '').trim();
    if (!stripped || stripped.length < 2) continue;

    const cleaned = cleanTrackForStoreSearch(stripped, '');
    tracks.push({
      index: tracks.length + 1,
      id: `manual-${tracks.length + 1}`,
      title: cleaned.title,
      artist: cleaned.artist || 'Unknown Artist',
      searchTitle: cleaned.searchTitle,
      searchArtist: cleaned.searchArtist,
      searchQuery: cleaned.searchQuery,
      album: null,
      durationMs: null,
      artworkUrl: null,
      sourceUrl: null,
      directPurchaseUrl: null,
    });

    if (tracks.length >= MAX_PLAYLIST_TRACKS) break;
  }

  return tracks;
}

function parseDelimitedLine(line = '', delimiter = ',') {
  const cells = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

/**
 * Parses imported tracklist files (.m3u, .m3u8, .csv, .tsv, .txt) including M3U playlists,
 * Shazam CSV exports, and Rekordbox/Serato/Traktor tracklists into plain "Artist - Title" lines.
 */
export function parseImportedTracklistFile(rawText = '', filename = '') {
  const text = String(rawText || '').replace(/^\uFEFF/, '').trim();
  if (!text) return [];

  const lowerName = String(filename || '').toLowerCase();
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) return [];

  // 1. M3U / M3U8 format (#EXTINF:duration,Artist - Title)
  if (lowerName.endsWith('.m3u') || lowerName.endsWith('.m3u8') || lines[0].startsWith('#EXTM3U')) {
    const extInfLines = [];
    const pathFallbackLines = [];
    for (const line of lines) {
      if (line.startsWith('#EXTINF:')) {
        const commaIdx = line.indexOf(',');
        if (commaIdx >= 0) {
          const entry = line.slice(commaIdx + 1).trim();
          if (entry) extInfLines.push(entry);
        }
      } else if (!line.startsWith('#') && !/^https?:\/\//i.test(line)) {
        const base = line.split(/[\\/]/).pop()?.replace(/\.(mp3|wav|flac|aiff?|m4a|ogg)$/i, '').trim();
        if (base) pathFallbackLines.push(base);
      }
    }
    if (extInfLines.length > 0) return extInfLines.slice(0, MAX_PLAYLIST_TRACKS);
    if (pathFallbackLines.length > 0) return pathFallbackLines.slice(0, MAX_PLAYLIST_TRACKS);
  }

  // 2. CSV / TSV (Shazam CSV, Rekordbox/Traktor TSV, or Find on Bandcamp CSV)
  // Shazam CSVs sometimes include a preamble line like "Shazam Library" before the header row
  let headerIdx = 0;
  if (
    lines.length >= 2 &&
    !/\b(artist|title|track|song)\b/i.test(lines[0]) &&
    /\b(artist|title|track|song)\b/i.test(lines[1])
  ) {
    headerIdx = 1;
  }
  const headerLine = lines[headerIdx];
  const delimiter = headerLine.includes('\t') ? '\t' : headerLine.includes(',') ? ',' : null;
  if (delimiter && (lowerName.endsWith('.csv') || lowerName.endsWith('.tsv') || lines.length >= 2)) {
    const headers = parseDelimitedLine(headerLine, delimiter).map((h) =>
      h.toLowerCase().replace(/[^a-z0-9\s]/g, '').trim()
    );
    const artistCol = headers.findIndex((h) =>
      ['artist', 'artist name', 'artists', 'creator'].includes(h)
    );
    const titleCol = headers.findIndex((h) =>
      ['title', 'track', 'track title', 'track name', 'song', 'song title', 'name'].includes(h)
    );
    if (titleCol >= 0 && (artistCol >= 0 || headers.length >= 2)) {
      const parsedLines = [];
      for (const row of lines.slice(headerIdx + 1)) {
        const cols = parseDelimitedLine(row, delimiter);
        const title = (cols[titleCol] || '').trim();
        const artist = artistCol >= 0 ? (cols[artistCol] || '').trim() : '';
        if (!title) continue;
        parsedLines.push(artist ? `${artist} - ${title}` : title);
        if (parsedLines.length >= MAX_PLAYLIST_TRACKS) break;
      }
      if (parsedLines.length > 0) return parsedLines;
    }
  }

  // 3. Plain text fallback
  return lines
    .filter((l) => !l.startsWith('#'))
    .slice(0, MAX_PLAYLIST_TRACKS);
}

/**
 * Formats milliseconds into M:SS.
 */
export function formatDurationMs(ms) {
  const num = Number(ms);
  if (!Number.isFinite(num) || num <= 0) return null;
  const totalSec = Math.round(num / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

/**
 * Builds purchase links across major DJ MP3/lossless stores for a track,
 * incorporating any verified direct URLs & pricing discovered via iTunes, SoundCloud, or Beatport API.
 */
export function buildStoreOptionsForTrack(track, enrichment = {}) {
  const query = track.searchQuery || `${track.artist || ''} ${track.title || ''}`.trim();
  const encoded = encodeURIComponent(query);

  const itunes = enrichment.itunes || null;
  const beatport = enrichment.beatport || null;
  const bandcamp = enrichment.bandcamp || null;
  const odesli = enrichment.odesli || null;
  const traxsource = enrichment.traxsource || null;
  const qobuz = enrichment.qobuz || null;
  const sevenDigital = enrichment.sevenDigital || null;
  const amazon = enrichment.amazon || null;
  const bleep = enrichment.bleep || null;
  const discogs = enrichment.discogs || null;
  const mbUrls = enrichment.musicbrainz || {};
  const directUrl = track.directPurchaseUrl || null;

  let directStoreId = null;
  if (directUrl) {
    try {
      const host = new URL(directUrl).hostname.toLowerCase();
      if (host.includes('bandcamp.com')) directStoreId = 'bandcamp';
      else if (host.includes('beatport.com')) directStoreId = 'beatport';
      else if (host.includes('traxsource.com')) directStoreId = 'traxsource';
      else if (host.includes('apple.com')) directStoreId = 'itunes';
      else if (host.includes('qobuz.com')) directStoreId = 'qobuz';
      else if (host.includes('7digital.com')) directStoreId = '7digital';
      else if (host.includes('amazon.')) directStoreId = 'amazon';
      else if (host.includes('bleep.com')) directStoreId = 'bleep';
      else if (host.includes('discogs.com')) directStoreId = 'discogs';
    } catch {
      directStoreId = null;
    }
  }

  const bandcampDirectUrl =
    bandcamp?.url ||
    odesli?.bandcampUrl ||
    (directStoreId === 'bandcamp' ? directUrl : null) ||
    mbUrls.bandcamp ||
    mbUrls.bandcampLabel ||
    mbUrls.bandcampArtist ||
    null;
  const bandcampMatchType = bandcamp?.itemType
    ? bandcamp.itemType
    : odesli?.bandcampUrl
      ? odesli.bandcampItemType || 'track'
      : directStoreId === 'bandcamp' || mbUrls.bandcamp
        ? 'track'
        : mbUrls.bandcampLabel
          ? 'label'
          : mbUrls.bandcampArtist
            ? 'artist'
            : null;

  return [
    {
      storeId: 'bandcamp',
      name: 'Bandcamp',
      formats: 'MP3 / FLAC / WAV / AIFF',
      url: bandcampDirectUrl || `https://bandcamp.com/search?q=${encoded}`,
      searchUrl: `https://bandcamp.com/search?q=${encoded}`,
      verified: Boolean(bandcampDirectUrl),
      price: bandcamp?.price ?? null,
      currency: bandcamp?.currency || null,
      matchType: bandcampMatchType,
      releaseTitle: bandcamp?.releaseTitle || null,
      releaseUrl: bandcamp?.releaseUrl || null,
      artistStorefrontUrl: mbUrls.bandcampArtist || null,
      labelStorefrontUrl: mbUrls.bandcampLabel || null,
      supportsApiCart: false,
    },
    {
      storeId: 'beatport',
      name: 'Beatport',
      formats: 'MP3 / AIFF / WAV',
      url:
        beatport?.url ||
        (directStoreId === 'beatport' ? directUrl : null) ||
        mbUrls.beatport ||
        `https://www.beatport.com/search?q=${encoded}`,
      verified: Boolean(beatport?.url || directStoreId === 'beatport' || mbUrls.beatport),
      price: beatport?.price ?? null,
      currency: beatport?.currency || null,
      beatportTrackId: beatport?.trackId || null,
      supportsApiCart: true,
    },
    {
      storeId: 'traxsource',
      name: 'Traxsource',
      formats: 'MP3 / WAV / AIFF',
      url:
        traxsource?.url ||
        (directStoreId === 'traxsource' ? directUrl : null) ||
        mbUrls.traxsource ||
        `https://www.traxsource.com/search?term=${encoded}`,
      verified: Boolean(traxsource?.url || directStoreId === 'traxsource' || mbUrls.traxsource),
      price: traxsource?.price ?? null,
      currency: traxsource?.currency || null,
      supportsApiCart: false,
    },
    {
      storeId: 'itunes',
      name: 'iTunes / Apple',
      formats: 'AAC 256kbps',
      url:
        itunes?.trackViewUrl ||
        odesli?.itunesUrl ||
        (directStoreId === 'itunes' ? directUrl : null) ||
        mbUrls.itunes ||
        `https://music.apple.com/us/search?term=${encoded}`,
      verified: Boolean(
        itunes?.trackViewUrl || odesli?.itunesUrl || directStoreId === 'itunes' || mbUrls.itunes
      ),
      price: itunes?.trackPrice ?? null,
      currency: itunes?.currency || null,
      supportsApiCart: false,
    },
    {
      storeId: 'qobuz',
      name: 'Qobuz',
      formats: 'MP3 / FLAC / Hi-Res',
      url:
        qobuz?.url ||
        (directStoreId === 'qobuz' ? directUrl : null) ||
        mbUrls.qobuz ||
        `https://www.qobuz.com/us-en/search?q=${encoded}`,
      verified: Boolean(qobuz?.url || directStoreId === 'qobuz' || mbUrls.qobuz),
      price: qobuz?.price ?? null,
      currency: qobuz?.currency || null,
      supportsApiCart: false,
    },
    {
      storeId: '7digital',
      name: '7digital',
      formats: 'MP3 / FLAC',
      url:
        sevenDigital?.url ||
        (directStoreId === '7digital' ? directUrl : null) ||
        mbUrls['7digital'] ||
        `https://us.7digital.com/search?q=${encoded}`,
      verified: Boolean(sevenDigital?.url || directStoreId === '7digital' || mbUrls['7digital']),
      price: sevenDigital?.price ?? null,
      currency: sevenDigital?.currency || null,
      supportsApiCart: false,
    },
    {
      storeId: 'amazon',
      name: 'Amazon Music',
      formats: 'MP3 256kbps',
      url:
        amazon?.url ||
        odesli?.amazonUrl ||
        (directStoreId === 'amazon' ? directUrl : null) ||
        mbUrls.amazon ||
        `https://www.amazon.com/s?k=${encoded}&i=digital-music`,
      verified: Boolean(
        amazon?.url || odesli?.amazonUrl || directStoreId === 'amazon' || mbUrls.amazon
      ),
      price: amazon?.price ?? null,
      currency: amazon?.currency || null,
      supportsApiCart: false,
    },
    {
      storeId: 'bleep',
      name: 'Bleep',
      formats: 'MP3 / WAV / FLAC',
      url:
        bleep?.url ||
        (directStoreId === 'bleep' ? directUrl : null) ||
        mbUrls.bleep ||
        `https://bleep.com/search/query?q=${encoded}`,
      verified: Boolean(bleep?.url || directStoreId === 'bleep' || mbUrls.bleep),
      price: bleep?.price ?? null,
      currency: bleep?.currency || null,
      supportsApiCart: false,
    },
    {
      storeId: 'discogs',
      name: 'Discogs',
      formats: 'Vinyl / CD / Digital',
      url:
        discogs?.url ||
        (directStoreId === 'discogs' ? directUrl : null) ||
        mbUrls.discogs ||
        `https://www.discogs.com/search/?q=${encoded}&type=release`,
      verified: Boolean(discogs?.url || directStoreId === 'discogs' || mbUrls.discogs),
      price: null,
      currency: null,
      supportsApiCart: false,
    },
  ];
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'User-Agent': USER_AGENT,
        ...(options.headers || {}),
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Extracts a Spotify playlist or album via Spotify Web API (when credentials are configured)
 * or via Spotify's public embed page __NEXT_DATA__ payload (zero-config default).
 */
export async function extractSpotifyPlaylist(parsed) {
  const clientId = process.env.SPOTIFY_CLIENT_ID;
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;

  // Path 1: Official Spotify Web API if credentials are configured
  if (clientId && clientSecret) {
    try {
      const authHeader = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
      const tokenRes = await fetchWithTimeout('https://accounts.spotify.com/api/token', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: 'grant_type=client_credentials',
      });
      if (tokenRes.ok) {
        const tokenData = await tokenRes.json();
        const apiUrl =
          parsed.kind === 'track'
            ? `https://api.spotify.com/v1/tracks/${parsed.id}`
            : parsed.kind === 'album'
              ? `https://api.spotify.com/v1/albums/${parsed.id}`
              : `https://api.spotify.com/v1/playlists/${parsed.id}?fields=name,description,owner(display_name),images,external_urls,tracks.items(track(id,name,duration_ms,external_urls,preview_url,album(name,images),artists(name)))`;
        const apiRes = await fetchWithTimeout(apiUrl, {
          headers: { Authorization: `Bearer ${tokenData.access_token}` },
        });
        if (apiRes.ok) {
          const data = await apiRes.json();
          const rawItems =
            parsed.kind === 'track'
              ? [{ track: data }]
              : parsed.kind === 'album'
                ? (data.tracks?.items || []).map((t) => ({ track: { ...t, album: { name: data.name, images: data.images } } }))
                : data.tracks?.items || [];

          const tracks = rawItems
            .map((item) => item?.track)
            .filter((t) => t && t.name)
            .slice(0, MAX_PLAYLIST_TRACKS)
            .map((t, i) => {
              const artistStr = Array.isArray(t.artists)
                ? t.artists.map((a) => a.name).filter(Boolean).join(', ')
                : '';
              const cleaned = cleanTrackForStoreSearch(t.name, artistStr);
              return {
                index: i + 1,
                id: t.id || `sp-${i + 1}`,
                title: cleaned.title,
                artist: cleaned.artist || 'Unknown Artist',
                searchTitle: cleaned.searchTitle,
                searchArtist: cleaned.searchArtist,
                searchQuery: cleaned.searchQuery,
                album: t.album?.name || null,
                durationMs: t.duration_ms || null,
                artworkUrl: t.album?.images?.[1]?.url || t.album?.images?.[0]?.url || null,
                previewUrl: t.preview_url || null,
                sourceUrl: t.external_urls?.spotify || null,
                directPurchaseUrl: null,
              };
            });

          return {
            platform: 'spotify',
            platformLabel: 'Spotify',
            kind: parsed.kind,
            title: data.name || (parsed.kind === 'track' ? 'Spotify Track' : 'Spotify Playlist'),
            creator: data.owner?.display_name || data.artists?.map((a) => a.name).filter(Boolean).join(', ') || null,
            artworkUrl: data.images?.[0]?.url || data.album?.images?.[0]?.url || null,
            sourceUrl: data.external_urls?.spotify || parsed.normalizedUrl,
            extractionMethod: 'spotify-api',
            tracks,
          };
        }
      }
    } catch {
      // Fall through to public embed parser
    }
  }

  // Path 2: Public Spotify Embed HTML (__NEXT_DATA__)
  const embedUrl = `https://open.spotify.com/embed/${parsed.kind}/${parsed.id}`;
  const res = await fetchWithTimeout(embedUrl, {
    headers: { Accept: 'text/html,application/xhtml+xml' },
  });

  if (!res.ok) {
    throw new Error(
      `Could not load Spotify ${parsed.kind} (HTTP ${res.status}). Make sure the playlist is set to Public.`
    );
  }

  const html = await res.text();
  const nextDataMatch = html.match(
    /<script[^>]*id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/i
  );

  if (!nextDataMatch) {
    throw new Error(
      'Unable to read tracklist from this Spotify page. Make sure the playlist is public, or paste the tracklist manually.'
    );
  }

  let entity = null;
  try {
    const json = JSON.parse(nextDataMatch[1]);
    entity =
      json?.props?.pageProps?.state?.data?.entity ||
      json?.props?.pageProps?.entity ||
      null;
  } catch {
    throw new Error('Failed to parse Spotify playlist metadata.');
  }

  const coverUrl =
    entity?.coverArt?.sources?.[0]?.url ||
    entity?.visualIdentity?.image?.[0]?.url ||
    null;

  if (parsed.kind === 'track' && entity && (!Array.isArray(entity.trackList) || entity.trackList.length === 0)) {
    const rawTitle = entity.name || entity.title || '';
    const rawArtist = Array.isArray(entity.artists)
      ? entity.artists.map((a) => a?.name).filter(Boolean).join(', ')
      : entity.subtitle || '';
    if (!rawTitle) {
      throw new Error('No track metadata was found on this Spotify track link.');
    }
    const cleaned = cleanTrackForStoreSearch(rawTitle, rawArtist);
    return {
      platform: 'spotify',
      platformLabel: 'Spotify',
      kind: 'track',
      title: cleaned.title,
      creator: cleaned.artist || null,
      artworkUrl: coverUrl,
      sourceUrl: parsed.normalizedUrl,
      extractionMethod: 'spotify-embed',
      tracks: [
        {
          index: 1,
          id: parsed.id || 'sp-1',
          title: cleaned.title,
          artist: cleaned.artist || 'Unknown Artist',
          searchTitle: cleaned.searchTitle,
          searchArtist: cleaned.searchArtist,
          searchQuery: cleaned.searchQuery,
          album: entity.album?.name || null,
          durationMs: entity.duration || null,
          artworkUrl: coverUrl,
          previewUrl: entity.audioPreview?.url || null,
          sourceUrl: parsed.normalizedUrl,
          directPurchaseUrl: null,
        },
      ],
    };
  }

  if (!entity || !Array.isArray(entity.trackList) || entity.trackList.length === 0) {
    throw new Error(
      'No tracks were found in this Spotify link. Private or empty playlists cannot be read without authentication.'
    );
  }

  const tracks = entity.trackList.slice(0, MAX_PLAYLIST_TRACKS).map((item, i) => {
    const rawTitle = item.title || item.name || '';
    const rawArtist = item.subtitle || item.artist || '';
    const cleaned = cleanTrackForStoreSearch(rawTitle, rawArtist);
    const trackUriId =
      typeof item.uri === 'string' && item.uri.startsWith('spotify:track:')
        ? item.uri.split(':')[2]
        : null;

    return {
      index: i + 1,
      id: trackUriId || `sp-${i + 1}`,
      title: cleaned.title,
      artist: cleaned.artist || 'Unknown Artist',
      searchTitle: cleaned.searchTitle,
      searchArtist: cleaned.searchArtist,
      searchQuery: cleaned.searchQuery,
      album: parsed.kind === 'album' ? entity.name || null : null,
      durationMs: item.duration || null,
      artworkUrl: coverUrl,
      previewUrl: item.audioPreview?.url || null,
      sourceUrl: trackUriId ? `https://open.spotify.com/track/${trackUriId}` : null,
      directPurchaseUrl: null,
    };
  });

  return {
    platform: 'spotify',
    platformLabel: 'Spotify',
    kind: parsed.kind,
    title: entity.name || entity.title || 'Spotify Playlist',
    creator: entity.subtitle || null,
    artworkUrl: coverUrl,
    sourceUrl: parsed.normalizedUrl,
    extractionMethod: 'spotify-embed',
    tracks,
  };
}

function parseIsoDurationToMs(iso = '') {
  const match = String(iso || '').match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?/i);
  if (!match) return null;
  const hours = Number(match[1] || 0);
  const mins = Number(match[2] || 0);
  const secs = Number(match[3] || 0);
  const totalMs = Math.round((hours * 3600 + mins * 60 + secs) * 1000);
  return totalMs > 0 ? totalMs : null;
}

/**
 * Extracts an Apple Music playlist or album from public page JSON-LD or serialized server data.
 */
export async function extractAppleMusicPlaylist(parsed) {
  const res = await fetchWithTimeout(parsed.normalizedUrl, {
    headers: {
      Accept: 'text/html,application/xhtml+xml',
      'Accept-Language': 'en-US,en;q=0.9',
    },
  });

  if (!res.ok) {
    throw new Error(
      `Could not load Apple Music ${parsed.kind} (HTTP ${res.status}). Make sure the playlist is public.`
    );
  }

  const html = await res.text();
  let playlistTitle = 'Apple Music Playlist';
  let creator = null;
  let artworkUrl = null;
  const tracks = [];

  // 1. Parse JSON-LD blocks (schema.org MusicPlaylist / MusicAlbum)
  const ldJsonMatches = [
    ...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi),
  ];

  for (const match of ldJsonMatches) {
    try {
      const data = JSON.parse(match[1]);
      const candidates = Array.isArray(data) ? data : [data];
      for (const obj of candidates) {
        if (!obj || typeof obj !== 'object') continue;
        if (
          obj.name &&
          (obj['@type'] === 'MusicPlaylist' ||
            obj['@type'] === 'MusicAlbum' ||
            obj['@type'] === 'MusicRecording')
        ) {
          playlistTitle = decodeHtmlEntities(obj.name);
        }
        if (obj.author?.name) {
          creator = decodeHtmlEntities(obj.author.name);
        } else if (Array.isArray(obj.byArtist)) {
          creator = obj.byArtist.map((a) => a?.name).filter(Boolean).map(decodeHtmlEntities).join(', ') || creator;
        } else if (obj.byArtist?.name) {
          creator = decodeHtmlEntities(obj.byArtist.name);
        }
        if (typeof obj.image === 'string') {
          artworkUrl = obj.image;
        }

        const rawTracks = Array.isArray(obj.track)
          ? obj.track
          : Array.isArray(obj.tracks)
            ? obj.tracks
            : obj['@type'] === 'MusicRecording' && obj.name
              ? [obj]
              : [];

        for (const item of rawTracks) {
          if (!item?.name) continue;
          const artistName = Array.isArray(item.byArtist)
            ? item.byArtist.map((a) => a?.name).filter(Boolean).join(', ')
            : item.byArtist?.name || creator || '';
          const cleaned = cleanTrackForStoreSearch(item.name, artistName);
          tracks.push({
            index: tracks.length + 1,
            id: `am-${tracks.length + 1}`,
            title: cleaned.title,
            artist: cleaned.artist || 'Unknown Artist',
            searchTitle: cleaned.searchTitle,
            searchArtist: cleaned.searchArtist,
            searchQuery: cleaned.searchQuery,
            album: item.inAlbum?.name || (parsed.kind === 'album' ? playlistTitle : null),
            durationMs: parseIsoDurationToMs(item.duration),
            artworkUrl: artworkUrl,
            previewUrl: null,
            sourceUrl: item.url || null,
            directPurchaseUrl: item.url || null,
          });
          if (tracks.length >= MAX_PLAYLIST_TRACKS) break;
        }
      }
    } catch {
      // Ignore malformed JSON-LD block
    }
    if (tracks.length > 0) break;
  }

  // 2. Fallback: Apple Music serialized-server-data JSON
  if (tracks.length === 0) {
    const serverDataMatch = html.match(
      /<script[^>]*id="serialized-server-data"[^>]*>([\s\S]*?)<\/script>/i
    );
    if (serverDataMatch) {
      try {
        const serialized = JSON.parse(serverDataMatch[1]);
        const stack = [serialized];
        const seenKeys = new Set();

        while (stack.length > 0 && tracks.length < MAX_PLAYLIST_TRACKS) {
          const node = stack.pop();
          if (!node || typeof node !== 'object') continue;

          if (Array.isArray(node)) {
            for (let i = node.length - 1; i >= 0; i--) {
              stack.push(node[i]);
            }
            continue;
          }

          if (
            typeof node.title === 'string' &&
            typeof node.artistName === 'string' &&
            (node.duration !== undefined || node.contentDescriptor?.kind === 'song' || node.playAction)
          ) {
            const key = `${node.artistName.toLowerCase()}::${node.title.toLowerCase()}`;
            if (!seenKeys.has(key)) {
              seenKeys.add(key);
              const cleaned = cleanTrackForStoreSearch(node.title, node.artistName);
              const rawArt = node.artwork?.dictionary?.url || node.artwork?.url || null;
              const formattedArt = rawArt
                ? rawArt.replace('{w}', '200').replace('{h}', '200').replace('{f}', 'jpg')
                : artworkUrl;
              tracks.push({
                index: tracks.length + 1,
                id: node.id || `am-${tracks.length + 1}`,
                title: cleaned.title,
                artist: cleaned.artist || 'Unknown Artist',
                searchTitle: cleaned.searchTitle,
                searchArtist: cleaned.searchArtist,
                searchQuery: cleaned.searchQuery,
                album: node.tertiaryLinks?.[0]?.title || null,
                durationMs: typeof node.duration === 'number' ? node.duration : null,
                artworkUrl: formattedArt,
                previewUrl: null,
                sourceUrl: node.contentDescriptor?.url || null,
                directPurchaseUrl: node.contentDescriptor?.url || null,
              });
            }
          }

          for (const val of Object.values(node)) {
            if (val && typeof val === 'object') {
              stack.push(val);
            }
          }
        }
      } catch {
        // Ignore parse error
      }
    }
  }

  // Extract og:title / og:image if still default
  if (playlistTitle === 'Apple Music Playlist') {
    const ogTitle = html.match(/<meta[^>]*property="og:title"[^>]*content="([^"]+)"/i);
    if (ogTitle?.[1]) {
      playlistTitle = decodeHtmlEntities(ogTitle[1]).replace(/\s*on Apple Music$/i, '').trim();
    }
  }
  if (!artworkUrl) {
    const ogImage = html.match(/<meta[^>]*property="og:image"[^>]*content="([^"]+)"/i);
    if (ogImage?.[1]) {
      artworkUrl = decodeHtmlEntities(ogImage[1]);
    }
  }

  if (tracks.length === 0) {
    throw new Error(
      'No tracks could be extracted from this Apple Music link. Make sure the playlist is public, or use Paste Tracklist.'
    );
  }

  // If an Apple Music album link targeted a specific song (?i=<songId>), narrow to that song when present
  let finalTracks = tracks;
  if (parsed.songId && tracks.length > 1) {
    const matchedSong = tracks.find(
      (t) =>
        String(t.id) === String(parsed.songId) ||
        (t.sourceUrl && t.sourceUrl.includes(String(parsed.songId)))
    );
    if (matchedSong) {
      finalTracks = [{ ...matchedSong, index: 1 }];
      playlistTitle = matchedSong.title;
    }
  }

  return {
    platform: 'apple-music',
    platformLabel: 'Apple Music',
    kind: parsed.kind,
    title: playlistTitle,
    creator,
    artworkUrl,
    sourceUrl: parsed.normalizedUrl,
    extractionMethod: 'apple-music-web',
    tracks: finalTracks,
  };
}

/**
 * Extracts a SoundCloud playlist/set or single track from window.__sc_hydration JSON.
 */
export async function extractSoundCloudPlaylist(parsed) {
  const res = await fetchWithTimeout(parsed.normalizedUrl, {
    redirect: 'follow',
    headers: { Accept: 'text/html,application/xhtml+xml' },
  });

  if (!res.ok) {
    throw new Error(
      `Could not load SoundCloud link (HTTP ${res.status}). Make sure the playlist is public.`
    );
  }

  const finalUrl = res.url || parsed.normalizedUrl;
  // Re-verify final hostname after redirect (SSRF defense)
  try {
    const finalHost = new URL(finalUrl).hostname.toLowerCase().replace(/^www\./, '');
    if (
      finalHost !== 'soundcloud.com' &&
      finalHost !== 'm.soundcloud.com' &&
      finalHost !== 'on.soundcloud.com'
    ) {
      throw new Error('SoundCloud link redirected to an unexpected host.');
    }
  } catch (err) {
    if (err.message.includes('unexpected host')) throw err;
  }

  const html = await res.text();
  let playlistTitle = 'SoundCloud Playlist';
  let creator = null;
  let artworkUrl = null;
  const tracks = [];

  // 1. Extract window.__sc_hydration JSON
  const hydrationMatch = html.match(
    /window\.__sc_hydration\s*=\s*(\[[\s\S]*?\]);\s*<\/script>/i
  );

  if (hydrationMatch) {
    try {
      const hydration = JSON.parse(hydrationMatch[1]);
      const playlistObj = hydration.find((h) => h?.hydratable === 'playlist')?.data;
      const soundObj = hydration.find((h) => h?.hydratable === 'sound')?.data;

      if (playlistObj) {
        playlistTitle = playlistObj.title || playlistTitle;
        creator = playlistObj.user?.username || null;
        artworkUrl = playlistObj.artwork_url || playlistObj.user?.avatar_url || null;

        const rawTracks = Array.isArray(playlistObj.tracks) ? playlistObj.tracks : [];
        for (const t of rawTracks) {
          if (!t || !t.title) continue;
          const uploader = t.user?.username || creator || '';
          const cleaned = cleanTrackForStoreSearch(t.title, uploader, {
            allowDashArtistOverride: true,
          });
          tracks.push({
            index: tracks.length + 1,
            id: String(t.id || `sc-${tracks.length + 1}`),
            title: cleaned.title,
            artist: cleaned.artist || 'Unknown Artist',
            searchTitle: cleaned.searchTitle,
            searchArtist: cleaned.searchArtist,
            searchQuery: cleaned.searchQuery,
            album: null,
            durationMs: t.duration || null,
            artworkUrl: t.artwork_url || artworkUrl,
            previewUrl: null,
            sourceUrl: t.permalink_url || null,
            directPurchaseUrl: t.purchase_url || null,
          });
          if (tracks.length >= MAX_PLAYLIST_TRACKS) break;
        }
      } else if (soundObj && soundObj.title) {
        playlistTitle = soundObj.title;
        creator = soundObj.user?.username || null;
        artworkUrl = soundObj.artwork_url || soundObj.user?.avatar_url || null;
        const cleaned = cleanTrackForStoreSearch(soundObj.title, creator || '', {
          allowDashArtistOverride: true,
        });
        tracks.push({
          index: 1,
          id: String(soundObj.id || 'sc-1'),
          title: cleaned.title,
          artist: cleaned.artist || 'Unknown Artist',
          searchTitle: cleaned.searchTitle,
          searchArtist: cleaned.searchArtist,
          searchQuery: cleaned.searchQuery,
          album: null,
          durationMs: soundObj.duration || null,
          artworkUrl,
          previewUrl: null,
          sourceUrl: soundObj.permalink_url || finalUrl,
          directPurchaseUrl: soundObj.purchase_url || null,
        });
      }
    } catch {
      // Fall through to HTML fallback
    }
  }

  // 2. Fallback: parse <article itemprop="track"> in noscript HTML
  if (tracks.length === 0) {
    const trackMatches = [
      ...html.matchAll(
        /<article[^>]*itemprop="track"[^>]*>[\s\S]*?<a[^>]*itemprop="url"[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>[\s\S]*?<\/article>/gi
      ),
    ];
    for (const m of trackMatches.slice(0, MAX_PLAYLIST_TRACKS)) {
      const href = m[1];
      const rawTitle = decodeHtmlEntities(m[2]);
      const cleaned = cleanTrackForStoreSearch(rawTitle, '');
      tracks.push({
        index: tracks.length + 1,
        id: `sc-${tracks.length + 1}`,
        title: cleaned.title,
        artist: cleaned.artist || 'Unknown Artist',
        searchTitle: cleaned.searchTitle,
        searchArtist: cleaned.searchArtist,
        searchQuery: cleaned.searchQuery,
        album: null,
        durationMs: null,
        artworkUrl,
        previewUrl: null,
        sourceUrl: href.startsWith('http') ? href : `https://soundcloud.com${href}`,
        directPurchaseUrl: null,
      });
    }
  }

  if (tracks.length === 0) {
    throw new Error(
      'No tracks could be extracted from this SoundCloud playlist. Make sure it is public, or paste the tracklist manually.'
    );
  }

  return {
    platform: 'soundcloud',
    platformLabel: 'SoundCloud',
    kind: parsed.kind,
    title: playlistTitle,
    creator,
    artworkUrl,
    sourceUrl: finalUrl,
    extractionMethod: 'soundcloud-hydration',
    tracks,
  };
}

function parseClockDurationToMs(str = '') {
  const parts = String(str || '')
    .trim()
    .split(':')
    .map((n) => Number(n));
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return null;
  if (parts.length === 2) return (parts[0] * 60 + parts[1]) * 1000;
  if (parts.length === 3) return (parts[0] * 3600 + parts[1] * 60 + parts[2]) * 1000;
  return null;
}

function stripYoutubeTopicSuffix(name = '') {
  return String(name || '').replace(/\s*-\s*Topic$/i, '').trim();
}

/**
 * Extracts a public YouTube / YouTube Music playlist or single video track.
 */
export async function extractYouTubePlaylist(parsed) {
  if (parsed.kind === 'track') {
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(parsed.normalizedUrl)}&format=json`;
    const res = await fetchWithTimeout(oembedUrl, { headers: { Accept: 'application/json' } }, 6000);
    if (!res.ok) {
      throw new Error(`Could not load YouTube video (HTTP ${res.status}). Make sure the video is public.`);
    }
    const data = await res.json();
    const rawTitle = data?.title || '';
    const rawArtist = stripYoutubeTopicSuffix(data?.author_name || '');
    if (!rawTitle) {
      throw new Error('No track metadata was found on this YouTube link.');
    }
    const cleaned = cleanTrackForStoreSearch(rawTitle, rawArtist, {
      allowDashArtistOverride: true,
    });
    return {
      platform: 'youtube',
      platformLabel: 'YouTube',
      kind: 'track',
      title: cleaned.title,
      creator: cleaned.artist || rawArtist || null,
      artworkUrl: data?.thumbnail_url || null,
      sourceUrl: parsed.normalizedUrl,
      extractionMethod: 'youtube-oembed',
      tracks: [
        {
          index: 1,
          id: `yt-${parsed.id}`,
          title: cleaned.title,
          artist: cleaned.artist || rawArtist || 'Unknown Artist',
          searchTitle: cleaned.searchTitle,
          searchArtist: cleaned.searchArtist,
          searchQuery: cleaned.searchQuery,
          album: null,
          durationMs: null,
          artworkUrl: data?.thumbnail_url || null,
          previewUrl: null,
          sourceUrl: parsed.normalizedUrl,
          directPurchaseUrl: null,
        },
      ],
    };
  }

  // Playlist extraction via public ytInitialData
  const res = await fetchWithTimeout(
    parsed.normalizedUrl,
    { headers: { Accept: 'text/html,application/xhtml+xml' } },
    8000
  );
  if (!res.ok) {
    throw new Error(`Could not load YouTube playlist (HTTP ${res.status}). Make sure the playlist is public.`);
  }
  const html = await res.text();
  const dataMatch =
    html.match(/var\s+ytInitialData\s*=\s*(\{[\s\S]*?\});\s*<\/script>/i) ||
    html.match(/window\["ytInitialData"\]\s*=\s*(\{[\s\S]*?\});/i);
  if (!dataMatch) {
    throw new Error('Unable to read tracks from this YouTube playlist. Make sure it is public, or paste the tracklist manually.');
  }

  let ytData;
  try {
    ytData = JSON.parse(dataMatch[1]);
  } catch {
    throw new Error('Failed to parse YouTube playlist metadata.');
  }

  const playlistTitle =
    ytData?.metadata?.playlistMetadataRenderer?.title ||
    ytData?.header?.playlistHeaderRenderer?.title?.simpleText ||
    'YouTube Playlist';
  const creator =
    ytData?.header?.playlistHeaderRenderer?.ownerText?.runs?.[0]?.text || null;

  // Walk JSON tree to collect all playlistVideoRenderer items
  const videoItems = [];
  const stack = [ytData];
  while (stack.length > 0 && videoItems.length < MAX_PLAYLIST_TRACKS) {
    const node = stack.pop();
    if (!node || typeof node !== 'object') continue;
    if (node.playlistVideoRenderer) {
      videoItems.push(node.playlistVideoRenderer);
      continue;
    }
    if (Array.isArray(node)) {
      for (let i = node.length - 1; i >= 0; i -= 1) stack.push(node[i]);
    } else {
      for (const val of Object.values(node)) {
        if (val && typeof val === 'object') stack.push(val);
      }
    }
  }

  const tracks = [];
  for (const item of videoItems) {
    const rawTitle =
      item?.title?.runs?.map((r) => r?.text).join('') ||
      item?.title?.simpleText ||
      '';
    if (!rawTitle || /^\[?(?:deleted|private)\s+video\]?$/i.test(rawTitle.trim())) continue;
    const rawChannel = stripYoutubeTopicSuffix(
      item?.shortBylineText?.runs?.[0]?.text || ''
    );
    const cleaned = cleanTrackForStoreSearch(rawTitle, rawChannel, {
      allowDashArtistOverride: true,
    });
    const vid = item?.videoId || `yt-${tracks.length + 1}`;
    const thumb = item?.thumbnail?.thumbnails?.[0]?.url || null;
    const durationSec = Number(item?.lengthSeconds);
    const durationMs =
      Number.isFinite(durationSec) && durationSec > 0
        ? durationSec * 1000
        : parseClockDurationToMs(item?.lengthText?.simpleText || '');

    tracks.push({
      index: tracks.length + 1,
      id: `yt-${vid}`,
      title: cleaned.title,
      artist: cleaned.artist || rawChannel || 'Unknown Artist',
      searchTitle: cleaned.searchTitle,
      searchArtist: cleaned.searchArtist,
      searchQuery: cleaned.searchQuery,
      album: null,
      durationMs,
      artworkUrl: thumb,
      previewUrl: null,
      sourceUrl: item?.videoId ? `https://www.youtube.com/watch?v=${item.videoId}` : null,
      directPurchaseUrl: null,
    });
    if (tracks.length >= MAX_PLAYLIST_TRACKS) break;
  }

  if (tracks.length === 0) {
    throw new Error('No public videos were found in this YouTube playlist.');
  }

  return {
    platform: 'youtube',
    platformLabel: 'YouTube',
    kind: 'playlist',
    title: playlistTitle,
    creator,
    artworkUrl: tracks[0]?.artworkUrl || null,
    sourceUrl: parsed.normalizedUrl,
    extractionMethod: 'youtube-initial-data',
    tracks,
  };
}

function cleanDiscogsArtistName(name = '') {
  return String(name || '').replace(/\s*\(\d+\)\s*$/, '').trim();
}

/**
 * Extracts a Discogs release or master tracklist via the public Discogs REST API.
 */
export async function extractDiscogsRelease(parsed) {
  const endpoint = parsed.resourceType === 'master' ? 'masters' : 'releases';
  const apiUrl = `https://api.discogs.com/${endpoint}/${parsed.id}`;
  const res = await fetchWithTimeout(
    apiUrl,
    {
      headers: {
        'User-Agent': MUSICBRAINZ_USER_AGENT,
        Accept: 'application/json',
      },
    },
    7000
  );
  if (!res.ok) {
    throw new Error(`Could not load Discogs ${parsed.resourceType} (HTTP ${res.status}).`);
  }

  const data = await res.json();
  const releaseTitle = data?.title || 'Discogs Release';
  const releaseArtist = Array.isArray(data?.artists)
    ? data.artists.map((a) => cleanDiscogsArtistName(a?.name || '')).filter(Boolean).join(', ')
    : '';
  const releaseLabel = Array.isArray(data?.labels)
    ? cleanDiscogsArtistName(data.labels[0]?.name || '') || null
    : null;
  const releaseYear = data?.year ? String(data.year) : null;
  const artworkUrl = data?.images?.[0]?.uri150 || data?.thumb || null;

  const rawTracklist = Array.isArray(data?.tracklist) ? data.tracklist : [];
  const tracks = [];
  for (const item of rawTracklist) {
    if (!item?.title) continue;
    if (item.type_ && item.type_ !== 'track') continue;
    const trackArtist =
      Array.isArray(item.artists) && item.artists.length > 0
        ? item.artists.map((a) => cleanDiscogsArtistName(a?.name || '')).filter(Boolean).join(', ')
        : releaseArtist;
    const cleaned = cleanTrackForStoreSearch(item.title, trackArtist);
    tracks.push({
      index: tracks.length + 1,
      id: `dg-${parsed.id}-${tracks.length + 1}`,
      title: cleaned.title,
      artist: cleaned.artist || trackArtist || 'Unknown Artist',
      searchTitle: cleaned.searchTitle,
      searchArtist: cleaned.searchArtist,
      searchQuery: cleaned.searchQuery,
      album: releaseTitle,
      label: releaseLabel,
      releaseYear,
      durationMs: parseClockDurationToMs(item.duration || ''),
      artworkUrl,
      previewUrl: null,
      sourceUrl: parsed.normalizedUrl,
      directPurchaseUrl: null,
    });
    if (tracks.length >= MAX_PLAYLIST_TRACKS) break;
  }

  if (tracks.length === 0) {
    throw new Error('No tracks were found on this Discogs release.');
  }

  return {
    platform: 'discogs',
    platformLabel: 'Discogs',
    kind: 'album',
    title: releaseTitle,
    creator: releaseArtist || releaseLabel || null,
    artworkUrl,
    sourceUrl: parsed.normalizedUrl,
    extractionMethod: 'discogs-api',
    tracks,
  };
}

/**
 * Looks up a single track on the free Apple iTunes Search API for verified purchase URL,
 * live price, artwork, release year, and 30-second audio preview.
 */
export async function lookupTrackOnItunes(track) {
  const query = (track.searchQuery || `${track.artist} ${track.title}`).trim();
  if (!query) return null;

  const cacheKey = query.toLowerCase();
  const cached = getCached(itunesCache, cacheKey);
  if (cached !== null) return cached || null;

  const titleTarget = track.searchTitle || track.title || '';
  const artistTarget = track.artist || track.searchArtist || '';
  const cleanFirstArtist = String(track.searchArtist || track.artist || '')
    .replace(/\s*[\(\[]\s*(?:dj|uk|us)\s*[\)\]]/gi, '')
    .trim();
  const secondaryArtist = String(track.artist || '')
    .split(/\s*[,&]\s*/)
    .map((s) => s.replace(/\s*[\(\[]\s*(?:dj|uk|us)\s*[\)\]]/gi, '').trim())
    .filter(Boolean)[1];

  const queriesToTry = [query];
  const cleanAltQuery = [cleanFirstArtist, titleTarget].filter(Boolean).join(' ').trim();
  if (cleanAltQuery && cleanAltQuery.toLowerCase() !== query.toLowerCase()) {
    queriesToTry.push(cleanAltQuery);
  }
  if (secondaryArtist && titleTarget) {
    const secondQuery = `${secondaryArtist} ${titleTarget}`.trim();
    if (!queriesToTry.some((q) => q.toLowerCase() === secondQuery.toLowerCase())) {
      queriesToTry.push(secondQuery);
    }
  }

  try {
    let best = null;
    for (const q of queriesToTry) {
      const url = `https://itunes.apple.com/search?term=${encodeURIComponent(q)}&media=music&entity=song&limit=8`;
      const res = await fetchWithTimeout(url, { headers: { Accept: 'application/json' } }, 4500);
      if (!res.ok) continue;
      const data = await res.json();
      const results = Array.isArray(data.results) ? data.results : [];
      best = results.find((r) =>
        isTrackMatch(titleTarget, artistTarget, r.trackName || '', r.artistName || '')
      );
      if (best) break;
    }

    if (!best) {
      setCached(itunesCache, cacheKey, false);
      return null;
    }

    const match = {
      trackId: best.trackId || null,
      trackName: best.trackName || null,
      artistName: best.artistName || null,
      collectionName: best.collectionName || null,
      trackViewUrl: best.trackViewUrl || null,
      previewUrl: best.previewUrl || null,
      artworkUrl: best.artworkUrl100 || null,
      trackPrice: typeof best.trackPrice === 'number' && best.trackPrice > 0 ? best.trackPrice : null,
      currency: best.currency || 'USD',
      releaseYear: best.releaseDate ? String(best.releaseDate).slice(0, 4) : null,
      genre: best.primaryGenreName || null,
    };

    setCached(itunesCache, cacheKey, match);
    return match;
  } catch {
    return null;
  }
}

function isBandcampChallengeHtml(html = '') {
  return (
    /<title>\s*Client Challenge\s*<\/title>/i.test(html) ||
    html.includes('/_fs-ch-')
  );
}

/**
 * Verifies whether a release (album/EP/single) is available on Bandcamp by parsing
 * Bandcamp's public album search (`item_type=a`) and strictly matching release title and artist.
 */
export async function lookupReleaseOnBandcamp({ title = '', artist = '' } = {}, runtimeState = null) {
  if (runtimeState?.bandcampChallenged) return null;
  const cleanTitle = String(title || '').trim();
  const cleanArtist = String(artist || '').trim();
  const query = [cleanArtist, cleanTitle].filter(Boolean).join(' ').trim();
  if (!query || !cleanTitle) return null;

  const cacheKey = `bandcamp-album:${query.toLowerCase()}`;
  const cached = getCached(storeLookupCache, cacheKey);
  if (cached !== null) return cached || null;

  try {
    const url = `https://bandcamp.com/search?q=${encodeURIComponent(query)}&item_type=a`;
    const res = await fetchWithTimeout(
      url,
      { headers: { Accept: 'text/html,application/xhtml+xml' } },
      4500
    );
    if (!res.ok) return null;
    const html = await res.text();
    if (isBandcampChallengeHtml(html)) {
      if (runtimeState) runtimeState.bandcampChallenged = true;
      return null;
    }

    const blocks = html.split(/<li[^>]*class="[^"]*searchresult[^"]*"[^>]*>/i).slice(1, 10);
    for (const block of blocks) {
      const headingMatch = block.match(
        /<div[^>]*class="heading"[^>]*>[\s\S]*?<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i
      );
      if (!headingMatch) continue;

      const rawHref = decodeHtmlEntities(headingMatch[1]).split('?')[0].trim();
      const candTitle = decodeHtmlEntities(headingMatch[2].replace(/<[^>]+>/g, '')).trim();
      if (!rawHref.includes('bandcamp.com')) continue;

      const subheadMatch = block.match(/<div[^>]*class="subhead"[^>]*>([\s\S]*?)<\/div>/i);
      const subheadText = subheadMatch
        ? decodeHtmlEntities(subheadMatch[1].replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim()
        : '';
      const byMatch = subheadText.match(/\bby\s+(.+)$/i);
      const candArtist = byMatch ? byMatch[1].trim() : subheadText;

      if (isTrackMatch(cleanTitle, cleanArtist, candTitle, candArtist)) {
        const match = {
          url: rawHref,
          title: candTitle,
          artist: candArtist,
          itemType: 'album',
        };
        setCached(storeLookupCache, cacheKey, match);
        return match;
      }
    }

    setCached(storeLookupCache, cacheKey, false);
    return null;
  } catch {
    return null;
  }
}

/**
 * Verifies whether a track (or its release/album) is for sale on Bandcamp by parsing
 * Bandcamp's public track search (`item_type=t`) and falling back to album/release search (`item_type=a`),
 * strictly verifying both title and artist match.
 */
export async function lookupTrackOnBandcamp(track, runtimeState = null) {
  if (runtimeState?.bandcampChallenged) return null;
  const query = (track.searchQuery || `${track.artist} ${track.title}`).trim();
  if (!query) return null;

  const cacheKey = `bandcamp:${query.toLowerCase()}`;
  const cached = getCached(storeLookupCache, cacheKey);
  if (cached !== null) return cached || null;

  try {
    const url = `https://bandcamp.com/search?q=${encodeURIComponent(query)}&item_type=t`;
    const res = await fetchWithTimeout(
      url,
      { headers: { Accept: 'text/html,application/xhtml+xml' } },
      4500
    );
    if (res.ok) {
      const html = await res.text();
      if (isBandcampChallengeHtml(html)) {
        if (runtimeState) runtimeState.bandcampChallenged = true;
        return null;
      }
      const blocks = html.split(/<li[^>]*class="[^"]*searchresult[^"]*"[^>]*>/i).slice(1, 10);
      for (const block of blocks) {
        const headingMatch = block.match(
          /<div[^>]*class="heading"[^>]*>[\s\S]*?<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i
        );
        if (!headingMatch) continue;

        const rawHref = decodeHtmlEntities(headingMatch[1]).split('?')[0].trim();
        const candTitle = decodeHtmlEntities(headingMatch[2].replace(/<[^>]+>/g, '')).trim();
        if (!rawHref.includes('bandcamp.com')) continue;

        const subheadMatch = block.match(/<div[^>]*class="subhead"[^>]*>([\s\S]*?)<\/div>/i);
        const subheadText = subheadMatch
          ? decodeHtmlEntities(subheadMatch[1].replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim()
          : '';
        // Bandcamp track subhead is typically "from Album by Artist" or "by Artist"
        const fromByMatch = subheadText.match(/^from\s+(.+?)\s+by\s+(.+)$/i);
        const byMatch = subheadText.match(/\bby\s+(.+)$/i);
        const releaseTitle = fromByMatch ? fromByMatch[1].trim() : null;
        const candArtist = fromByMatch
          ? fromByMatch[2].trim()
          : byMatch
            ? byMatch[1].trim()
            : subheadText;

        if (
          isTrackMatch(
            track.searchTitle || track.title,
            track.searchArtist || track.artist,
            candTitle,
            candArtist
          )
        ) {
          const match = {
            url: rawHref,
            title: candTitle,
            artist: candArtist,
            itemType: 'track',
            releaseTitle,
          };
          setCached(storeLookupCache, cacheKey, match);
          return match;
        }
      }
    }

    // Fallback: check if the track's album/release or single/EP title is listed as a Bandcamp release
    const releaseCandidates = [
      track.album ? { title: track.album, artist: track.searchArtist || track.artist } : null,
      { title: track.searchTitle || track.title, artist: track.searchArtist || track.artist },
    ].filter(Boolean);

    for (const candidate of releaseCandidates) {
      const releaseMatch = await lookupReleaseOnBandcamp(candidate, runtimeState);
      if (releaseMatch) {
        const match = {
          url: releaseMatch.url,
          title: releaseMatch.title,
          artist: releaseMatch.artist,
          itemType: 'album',
          releaseTitle: releaseMatch.title,
          releaseUrl: releaseMatch.url,
        };
        setCached(storeLookupCache, cacheKey, match);
        return match;
      }
    }

    setCached(storeLookupCache, cacheKey, false);
    return null;
  } catch {
    return null;
  }
}

/**
 * Verifies whether a track is for sale on Traxsource by parsing Traxsource's public track search
 * and strictly verifying both title and artist match.
 */
export async function lookupTrackOnTraxsource(track, runtimeState = null) {
  if (runtimeState?.traxsourceBlocked) return null;
  const query = (track.searchQuery || `${track.artist} ${track.title}`).trim();
  if (!query) return null;

  const cacheKey = `traxsource:${query.toLowerCase()}`;
  const cached = getCached(storeLookupCache, cacheKey);
  if (cached !== null) return cached || null;

  try {
    const url = `https://www.traxsource.com/search/tracks?term=${encodeURIComponent(query)}`;
    const res = await fetchWithTimeout(
      url,
      { headers: { Accept: 'text/html,application/xhtml+xml' } },
      4500
    );
    if (res.status === 403 || res.status === 405 || res.status === 429) {
      if (runtimeState) runtimeState.traxsourceBlocked = true;
      return null;
    }
    if (!res.ok) return null;
    const html = await res.text();

    const rows = html.split(/<div[^>]*class="[^"]*\btrk-row\b[^"]*"[^>]*>/i).slice(1, 12);
    for (const row of rows) {
      const trackLinkMatch = row.match(
        /<a[^>]*href="(\/track\/\d+\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/i
      );
      if (!trackLinkMatch) continue;

      const trackPath = trackLinkMatch[1];
      const candTitle = decodeHtmlEntities(trackLinkMatch[2].replace(/<[^>]+>/g, '')).trim();
      const artistMatches = [
        ...row.matchAll(/<a[^>]*href="\/artist\/[^"]+"[^>]*>([\s\S]*?)<\/a>/gi),
      ];
      const candArtist = artistMatches
        .map((m) => decodeHtmlEntities(m[1].replace(/<[^>]+>/g, '')).trim())
        .filter(Boolean)
        .join(', ');

      if (
        isTrackMatch(
          track.searchTitle || track.title,
          track.searchArtist || track.artist,
          candTitle,
          candArtist
        )
      ) {
        const priceMatch = row.match(/\$([0-9]+\.[0-9]{2})/);
        const match = {
          url: `https://www.traxsource.com${trackPath}`,
          title: candTitle,
          artist: candArtist,
          price: priceMatch ? Number(priceMatch[1]) : null,
          currency: priceMatch ? 'USD' : null,
        };
        setCached(storeLookupCache, cacheKey, match);
        return match;
      }
    }

    setCached(storeLookupCache, cacheKey, false);
    return null;
  } catch {
    return null;
  }
}

/**
 * Verifies whether a track is for sale on Qobuz by checking public Qobuz track search HTML.
 */
export async function lookupTrackOnQobuz(track, runtimeState = null) {
  if (runtimeState?.qobuzBlocked) return null;
  const query = (track.searchQuery || `${track.artist} ${track.title}`).trim();
  if (!query) return null;

  const cacheKey = `qobuz:${query.toLowerCase()}`;
  const cached = getCached(storeLookupCache, cacheKey);
  if (cached !== null) return cached || null;

  try {
    const url = `https://www.qobuz.com/us-en/search/tracks/${encodeURIComponent(query)}`;
    const res = await fetchWithTimeout(
      url,
      { headers: { Accept: 'text/html,application/xhtml+xml' } },
      4500
    );
    if (res.status === 403 || res.status === 405 || res.status === 429) {
      if (runtimeState) runtimeState.qobuzBlocked = true;
      return null;
    }
    if (!res.ok) return null;
    const html = await res.text();

    const blocks = html.split(/<li[^>]*class="[^"]*ReleaseCard|TrackRow|product[^"]*"[^>]*>/i).slice(1, 10);
    for (const block of blocks) {
      const linkMatch = block.match(
        /<a[^>]*href="(\/us-en\/album\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/i
      );
      if (!linkMatch) continue;
      const href = `https://www.qobuz.com${linkMatch[1]}`;
      const text = decodeHtmlEntities(block.replace(/<[^>]+>/g, ' '))
        .replace(/\s+/g, ' ')
        .trim();
      const candTitle = decodeHtmlEntities(linkMatch[2].replace(/<[^>]+>/g, '')).trim();
      if (
        isTrackMatch(
          track.searchTitle || track.title,
          track.searchArtist || track.artist,
          candTitle || text,
          text
        )
      ) {
        const match = { url: href, title: candTitle };
        setCached(storeLookupCache, cacheKey, match);
        return match;
      }
    }

    setCached(storeLookupCache, cacheKey, false);
    return null;
  } catch {
    return null;
  }
}

/**
 * Resolves a single track on Beatport:
 * - Uses Beatport API v4 when a Bearer token is supplied.
 * - Falls back to checking Beatport's public search page __NEXT_DATA__ when unauthenticated.
 * Always enforces strict artist + title verification.
 */
export async function lookupTrackOnBeatport(track, beatportToken, runtimeState = null) {
  const query = (track.searchQuery || `${track.artist} ${track.title}`).trim();
  if (!query) return null;

  // Path 1: Authenticated Beatport API v4
  if (beatportToken) {
    try {
      const url = `https://api.beatport.com/v4/catalog/search?q=${encodeURIComponent(query)}&type=tracks&per_page=8`;
      const res = await fetchWithTimeout(
        url,
        {
          headers: {
            Authorization: `Bearer ${beatportToken}`,
            Accept: 'application/json',
          },
        },
        6000
      );
      if (!res.ok) return null;
      const data = await res.json();
      const list = Array.isArray(data?.tracks)
        ? data.tracks
        : Array.isArray(data?.results)
          ? data.results
          : [];
      if (list.length === 0) return null;

      const best = list.find((item) => {
        const candArtists = Array.isArray(item.artists)
          ? item.artists.map((a) => a?.name).filter(Boolean).join(', ')
          : '';
        return isTrackMatch(
          track.searchTitle || track.title,
          track.searchArtist || track.artist,
          item.name || '',
          candArtists || track.searchArtist || track.artist
        );
      });
      if (!best) return null;

      const slug = best.slug || 'track';
      const trackId = best.id || null;
      const priceValue =
        typeof best.price?.value === 'number'
          ? best.price.value
          : typeof best.price?.display === 'string'
            ? Number(best.price.display.replace(/[^0-9.]/g, '')) || null
            : null;

      return {
        trackId,
        name: best.name || null,
        mixName: best.mix_name || null,
        bpm: best.bpm || null,
        key: best.key?.name || null,
        label: best.release?.label?.name || null,
        price: priceValue,
        currency: best.price?.code || 'USD',
        url: trackId ? `https://www.beatport.com/track/${slug}/${trackId}` : null,
        previewUrl: best.sample_url || null,
      };
    } catch {
      return null;
    }
  }

  // Path 2: Unauthenticated Beatport search SSR __NEXT_DATA__ verification
  if (runtimeState?.beatportBlocked) return null;
  const cacheKey = `beatport-web:${query.toLowerCase()}`;
  const cached = getCached(storeLookupCache, cacheKey);
  if (cached !== null) return cached || null;

  try {
    const url = `https://www.beatport.com/search/tracks?q=${encodeURIComponent(query)}`;
    const res = await fetchWithTimeout(
      url,
      { headers: { Accept: 'text/html,application/xhtml+xml' } },
      4500
    );
    if (res.status === 403 || res.status === 405 || res.status === 429) {
      if (runtimeState) runtimeState.beatportBlocked = true;
      return null;
    }
    if (!res.ok) return null;
    const html = await res.text();
    const nextDataMatch = html.match(
      /<script[^>]*id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/i
    );
    if (!nextDataMatch) {
      setCached(storeLookupCache, cacheKey, false);
      return null;
    }

    const parsedJson = JSON.parse(nextDataMatch[1]);
    const queries = parsedJson?.props?.pageProps?.dehydratedState?.queries || [];
    const candidateTracks = [];
    for (const q of queries) {
      const data = q?.state?.data;
      if (Array.isArray(data?.tracks?.data)) {
        candidateTracks.push(...data.tracks.data);
      } else if (Array.isArray(data?.data)) {
        candidateTracks.push(...data.data);
      }
    }

    const best = candidateTracks.find((item) => {
      const candTitle = item?.track_name || item?.name || '';
      const candArtists = Array.isArray(item?.artists)
        ? item.artists.map((a) => a?.artist_name || a?.name).filter(Boolean).join(', ')
        : '';
      return isTrackMatch(
        track.searchTitle || track.title,
        track.searchArtist || track.artist,
        candTitle,
        candArtists
      );
    });

    if (!best) {
      setCached(storeLookupCache, cacheKey, false);
      return null;
    }

    const trackId = best.track_id || best.id || null;
    const slug =
      best.slug ||
      normalizeForMatch(best.track_name || best.name || 'track').replace(/\s+/g, '-');
    const priceRaw = best.price?.value ?? best.track_price?.value ?? null;

    const match = {
      trackId,
      name: best.track_name || best.name || null,
      mixName: best.mix_name || null,
      bpm: best.bpm || null,
      key: best.key_name || best.key?.name || null,
      label: best.label?.label_name || best.release?.label?.name || null,
      price: typeof priceRaw === 'number' ? priceRaw : null,
      currency: best.price?.code || 'USD',
      url: trackId ? `https://www.beatport.com/track/${slug}/${trackId}` : null,
      previewUrl: best.sample_url || null,
    };
    setCached(storeLookupCache, cacheKey, match);
    return match;
  } catch {
    return null;
  }
}

/**
 * Verifies whether a track/release is for sale on Bleep (MP3/WAV/FLAC independent electronic store).
 */
export async function lookupTrackOnBleep(track, runtimeState = null) {
  if (runtimeState?.bleepBlocked) return null;
  const query = (track.searchQuery || `${track.artist} ${track.title}`).trim();
  if (!query) return null;

  const cacheKey = `bleep:${query.toLowerCase()}`;
  const cached = getCached(storeLookupCache, cacheKey);
  if (cached !== null) return cached || null;

  try {
    const url = `https://bleep.com/search/query?q=${encodeURIComponent(query)}`;
    const res = await fetchWithTimeout(
      url,
      { headers: { Accept: 'text/html,application/xhtml+xml' } },
      4500
    );
    if (res.status === 202 || res.status === 403 || res.status === 405 || res.status === 429) {
      if (runtimeState) runtimeState.bleepBlocked = true;
      return null;
    }
    if (!res.ok) return null;
    const html = await res.text();

    const matches = [
      ...html.matchAll(
        /<a[^>]*href="(\/release\/\d+-[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi
      ),
    ];
    for (const m of matches.slice(0, 15)) {
      const releasePath = m[1];
      const text = decodeHtmlEntities(m[2].replace(/<[^>]+>/g, ' '))
        .replace(/\s+/g, ' ')
        .trim();
      if (
        isTrackMatch(
          track.searchTitle || track.title,
          track.searchArtist || track.artist,
          text,
          text
        )
      ) {
        const match = { url: `https://bleep.com${releasePath}`, title: text };
        setCached(storeLookupCache, cacheKey, match);
        return match;
      }
    }

    setCached(storeLookupCache, cacheKey, false);
    return null;
  } catch {
    return null;
  }
}

/**
 * Verifies whether a track/release is for sale on 7digital (MP3/FLAC download store).
 */
export async function lookupTrackOn7digital(track, runtimeState = null) {
  if (runtimeState?.sevenDigitalBlocked) return null;
  const query = (track.searchQuery || `${track.artist} ${track.title}`).trim();
  if (!query) return null;

  const cacheKey = `7digital:${query.toLowerCase()}`;
  const cached = getCached(storeLookupCache, cacheKey);
  if (cached !== null) return cached || null;

  try {
    const url = `https://us.7digital.com/search?q=${encodeURIComponent(query)}`;
    const res = await fetchWithTimeout(
      url,
      { headers: { Accept: 'text/html,application/xhtml+xml' } },
      4500
    );
    if (res.status === 403 || res.status === 405 || res.status === 429) {
      if (runtimeState) runtimeState.sevenDigitalBlocked = true;
      return null;
    }
    if (!res.ok) return null;
    const html = await res.text();

    const matches = [
      ...html.matchAll(
        /<a[^>]*href="(\/artist\/[^"]+\/release\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi
      ),
    ];
    for (const m of matches.slice(0, 15)) {
      const releasePath = m[1];
      const slugArtist = decodeURIComponent(
        (releasePath.match(/^\/artist\/([^/]+)\//) || [])[1] || ''
      ).replace(/-/g, ' ');
      const candTitle = decodeHtmlEntities(m[2].replace(/<[^>]+>/g, ' '))
        .replace(/\s+/g, ' ')
        .trim();
      if (
        isTrackMatch(
          track.searchTitle || track.title,
          track.searchArtist || track.artist,
          candTitle,
          slugArtist || candTitle
        )
      ) {
        const match = { url: `https://us.7digital.com${releasePath}`, title: candTitle };
        setCached(storeLookupCache, cacheKey, match);
        return match;
      }
    }

    setCached(storeLookupCache, cacheKey, false);
    return null;
  } catch {
    return null;
  }
}

let musicBrainzQueue = Promise.resolve();
let lastMusicBrainzRequestAt = 0;

function musicBrainzFetch(url) {
  const isTestEnv = process.env.NODE_ENV === 'test' || Boolean(process.env.VITEST);
  const run = async () => {
    if (!isTestEnv) {
      const waitMs = Math.max(0, 1100 - (Date.now() - lastMusicBrainzRequestAt));
      if (waitMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, waitMs));
      }
      lastMusicBrainzRequestAt = Date.now();
    }
    return fetchWithTimeout(
      url,
      {
        headers: {
          'User-Agent': MUSICBRAINZ_USER_AGENT,
          Accept: 'application/json',
        },
      },
      5500
    );
  };
  const next = musicBrainzQueue.then(run, run);
  musicBrainzQueue = next.catch(() => {});
  return next;
}

function inferBandcampItemType(url = '') {
  try {
    const pathname = new URL(url).pathname.toLowerCase();
    if (pathname.includes('/track/')) return 'track';
    if (pathname.includes('/album/')) return 'album';
    return 'artist';
  } catch {
    return 'track';
  }
}

/**
 * Resolves a streaming track URL (Spotify, Apple Music, SoundCloud) via the free public
 * Songlink / Odesli API to uncover direct Bandcamp, iTunes, and Amazon Store purchase links
 * without hitting Bandcamp's HTML search challenge.
 */
export async function lookupTrackOnOdesli(track, runtimeState = null) {
  if (runtimeState?.odesliBlocked) return null;
  const sourceUrl = typeof track?.sourceUrl === 'string' ? track.sourceUrl.trim() : '';
  if (!sourceUrl) return null;

  let host = '';
  try {
    host = new URL(sourceUrl).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return null;
  }

  const supportedHost =
    host === 'open.spotify.com' ||
    host === 'music.apple.com' ||
    host === 'soundcloud.com' ||
    host === 'm.soundcloud.com';
  if (!supportedHost) return null;

  const cacheKey = `odesli:${sourceUrl}`;
  const cached = getCached(storeLookupCache, cacheKey);
  if (cached !== null) return cached || null;

  try {
    const apiUrl = `https://api.song.link/v1-alpha.1/links?url=${encodeURIComponent(sourceUrl)}&userCountry=US`;
    const res = await fetchWithTimeout(
      apiUrl,
      { headers: { Accept: 'application/json' } },
      4500
    );
    if (res.status === 429 || res.status === 403) {
      if (runtimeState) runtimeState.odesliBlocked = true;
      return null;
    }
    if (!res.ok) return null;

    const data = await res.json();
    const links = data?.linksByPlatform || {};
    const bandcampUrl = links.bandcamp?.url || null;
    const itunesUrl = links.itunes?.url || null;
    const amazonUrl = links.amazonStore?.url || null;

    if (!bandcampUrl && !itunesUrl && !amazonUrl) {
      setCached(storeLookupCache, cacheKey, false);
      return null;
    }

    const match = {
      bandcampUrl,
      bandcampItemType: bandcampUrl ? inferBandcampItemType(bandcampUrl) : null,
      itunesUrl,
      amazonUrl,
    };
    setCached(storeLookupCache, cacheKey, match);
    return match;
  } catch {
    return null;
  }
}

function isBandcampRelation(rel, host = '') {
  if (host.includes('bandcamp.com')) return true;
  const relType = String(rel?.type || '').toLowerCase();
  return relType === 'bandcamp';
}

/**
 * Queries the free public MusicBrainz API (strictly paced at <=1 req/sec per MusicBrainz policy)
 * to harvest verified purchase/store URL relations across releases, record labels, and artist
 * storefronts (Bandcamp, Beatport, Traxsource, Qobuz, 7digital, Bleep, Amazon MP3, iTunes, Discogs).
 */
export async function lookupTrackStoreLinksOnMusicBrainz(track) {
  const title = (track.searchTitle || track.title || '').trim();
  const artist = (track.searchArtist || track.artist || '').trim();
  if (!title) return {};

  const cacheKey = `mb:${artist.toLowerCase()}::${title.toLowerCase()}`;
  const cached = getCached(storeLookupCache, cacheKey);
  if (cached !== null) return cached || {};

  try {
    const escapedTitle = title.replace(/"/g, '');
    const escapedArtist = artist.replace(/"/g, '');
    const lucene = escapedArtist
      ? `recording:"${escapedTitle}" AND artist:"${escapedArtist}"`
      : `recording:"${escapedTitle}"`;

    const searchUrl = `https://musicbrainz.org/ws/2/recording?query=${encodeURIComponent(lucene)}&limit=3&fmt=json`;
    const res = await musicBrainzFetch(searchUrl);
    if (!res.ok) return {};
    const data = await res.json();
    const recordings = Array.isArray(data?.recordings) ? data.recordings : [];

    const matchedRec = recordings.find((rec) => {
      const recArtist = (rec['artist-credit'] || [])
        .map((ac) => ac?.name || ac?.artist?.name)
        .filter(Boolean)
        .join(', ');
      return isTrackMatch(title, track.artist || artist, rec.title || '', recArtist);
    });

    const urls = {};
    const candidateReleases = Array.isArray(matchedRec?.releases)
      ? matchedRec.releases.slice(0, 2)
      : [];
    const artistId = matchedRec?.['artist-credit']?.[0]?.artist?.id || null;
    let labelId = null;

    for (const relObj of candidateReleases) {
      if (!relObj?.id) continue;
      const relUrl = `https://musicbrainz.org/ws/2/release/${relObj.id}?inc=url-rels+labels&fmt=json`;
      const relRes = await musicBrainzFetch(relUrl);
      if (!relRes.ok) continue;
      const relData = await relRes.json();

      // Extract record label info for label-level Bandcamp storefront discovery
      const labelInfos = Array.isArray(relData?.['label-info']) ? relData['label-info'] : [];
      for (const li of labelInfos) {
        const lbl = li?.label;
        const lblName = typeof lbl?.name === 'string' ? lbl.name.trim() : '';
        if (lblName && !/^\[no label\]$/i.test(lblName)) {
          if (!urls.labelName) urls.labelName = lblName;
          if (!labelId && lbl?.id) labelId = lbl.id;
          break;
        }
      }

      const relations = Array.isArray(relData?.relations) ? relData.relations : [];
      for (const rel of relations) {
        const resource = rel?.url?.resource;
        if (!resource || typeof resource !== 'string') continue;
        let host = '';
        try {
          host = new URL(resource).hostname.toLowerCase();
        } catch {
          continue;
        }

        if (isBandcampRelation(rel, host) && !urls.bandcamp) urls.bandcamp = resource;
        else if (host.includes('beatport.com') && !urls.beatport) urls.beatport = resource;
        else if (host.includes('traxsource.com') && !urls.traxsource) urls.traxsource = resource;
        else if ((host.includes('music.apple.com') || host.includes('itunes.apple.com')) && !urls.itunes) urls.itunes = resource;
        else if (host.includes('qobuz.com') && !urls.qobuz) urls.qobuz = resource;
        else if (host.includes('7digital.com') && !urls['7digital']) urls['7digital'] = resource;
        else if (host.includes('amazon.') && !urls.amazon) urls.amazon = resource;
        else if (host.includes('bleep.com') && !urls.bleep) urls.bleep = resource;
        else if (host.includes('discogs.com') && !urls.discogs) urls.discogs = resource;
      }
      if (urls.bandcamp) break;
    }

    // Check the record label's MusicBrainz URL relations (cached by labelId) to uncover
    // official label Bandcamp storefronts (where most indie/electronic releases are sold).
    if (!urls.bandcamp && labelId) {
      const labelCacheKey = `mb-label-bc:${labelId}`;
      const cachedLabelBc = getCached(storeLookupCache, labelCacheKey);
      if (cachedLabelBc !== null) {
        if (cachedLabelBc) urls.bandcampLabel = cachedLabelBc;
      } else {
        const labelRes = await musicBrainzFetch(
          `https://musicbrainz.org/ws/2/label/${labelId}?inc=url-rels&fmt=json`
        );
        if (labelRes.ok) {
          let labelBc = false;
          const labelData = await labelRes.json();
          const labelRels = Array.isArray(labelData?.relations) ? labelData.relations : [];
          for (const rel of labelRels) {
            const resource = rel?.url?.resource;
            if (!resource || typeof resource !== 'string') continue;
            try {
              const host = new URL(resource).hostname.toLowerCase();
              if (isBandcampRelation(rel, host)) {
                labelBc = resource;
                break;
              }
            } catch {
              // ignore invalid URL
            }
          }
          setCached(storeLookupCache, labelCacheKey, labelBc);
          if (labelBc) urls.bandcampLabel = labelBc;
        }
      }
    }

    // Check the artist's MusicBrainz URL relations (cached by artistId) to surface
    // their official Bandcamp storefront.
    if (!urls.bandcamp && artistId) {
      const artistCacheKey = `mb-artist-bc:${artistId}`;
      const cachedArtistBc = getCached(storeLookupCache, artistCacheKey);
      if (cachedArtistBc !== null) {
        if (cachedArtistBc) urls.bandcampArtist = cachedArtistBc;
      } else {
        const artistRes = await musicBrainzFetch(
          `https://musicbrainz.org/ws/2/artist/${artistId}?inc=url-rels&fmt=json`
        );
        if (artistRes.ok) {
          let artistBc = false;
          const artistData = await artistRes.json();
          const artistRels = Array.isArray(artistData?.relations) ? artistData.relations : [];
          for (const rel of artistRels) {
            const resource = rel?.url?.resource;
            if (!resource || typeof resource !== 'string') continue;
            try {
              const host = new URL(resource).hostname.toLowerCase();
              if (isBandcampRelation(rel, host)) {
                artistBc = resource;
                break;
              }
            } catch {
              // ignore invalid URL
            }
          }
          setCached(storeLookupCache, artistCacheKey, artistBc);
          if (artistBc) urls.bandcampArtist = artistBc;
        }
      }
    }

    setCached(storeLookupCache, cacheKey, urls);
    return urls;
  } catch {
    return {};
  }
}

function sha256Hex(value) {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

function hmacSha256(key, value) {
  return crypto.createHmac('sha256', key).update(value, 'utf8').digest();
}

/**
 * Optional Amazon Product Advertising API 5.0 (PA-API) DigitalMusic MP3 verifier.
 * Activated automatically when AMAZON_PAAPI_ACCESS_KEY, AMAZON_PAAPI_SECRET_KEY, and
 * AMAZON_PAAPI_PARTNER_TAG are configured in environment variables.
 */
export async function lookupTrackOnAmazonPaApi(track) {
  const accessKey = process.env.AMAZON_PAAPI_ACCESS_KEY;
  const secretKey = process.env.AMAZON_PAAPI_SECRET_KEY;
  const partnerTag = process.env.AMAZON_PAAPI_PARTNER_TAG;
  if (!accessKey || !secretKey || !partnerTag) return null;

  const query = (track.searchQuery || `${track.artist} ${track.title}`).trim();
  if (!query) return null;

  const cacheKey = `amazon-paapi:${query.toLowerCase()}`;
  const cached = getCached(storeLookupCache, cacheKey);
  if (cached !== null) return cached || null;

  try {
    const host = 'webservices.amazon.com';
    const region = 'us-east-1';
    const service = 'ProductAdvertisingAPI';
    const path = '/paapi5/searchitems';
    const target = 'com.amazon.paapi5.v1.ProductAdvertisingAPIv1.SearchItems';

    const payload = JSON.stringify({
      Keywords: query,
      SearchIndex: 'DigitalMusic',
      ItemCount: 5,
      PartnerTag: partnerTag,
      PartnerType: 'Associates',
      Resources: [
        'ItemInfo.Title',
        'ItemInfo.ByLineInfo',
        'Offers.Listings.Price',
      ],
    });

    const now = new Date();
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
    const dateStamp = amzDate.slice(0, 8);
    const payloadHash = sha256Hex(payload);

    const canonicalHeaders =
      `content-encoding:amz-1.0\n` +
      `content-type:application/json; charset=utf-8\n` +
      `host:${host}\n` +
      `x-amz-date:${amzDate}\n` +
      `x-amz-target:${target}\n`;
    const signedHeaders = 'content-encoding;content-type;host;x-amz-date;x-amz-target';
    const canonicalRequest = [
      'POST',
      path,
      '',
      canonicalHeaders,
      signedHeaders,
      payloadHash,
    ].join('\n');

    const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
    const stringToSign = [
      'AWS4-HMAC-SHA256',
      amzDate,
      credentialScope,
      sha256Hex(canonicalRequest),
    ].join('\n');

    const kDate = hmacSha256(`AWS4${secretKey}`, dateStamp);
    const kRegion = hmacSha256(kDate, region);
    const kService = hmacSha256(kRegion, service);
    const kSigning = hmacSha256(kService, 'aws4_request');
    const signature = crypto
      .createHmac('sha256', kSigning)
      .update(stringToSign, 'utf8')
      .digest('hex');

    const authorization =
      `AWS4-HMAC-SHA256 Credential=${accessKey}/${credentialScope}, ` +
      `SignedHeaders=${signedHeaders}, Signature=${signature}`;

    const res = await fetchWithTimeout(
      `https://${host}${path}`,
      {
        method: 'POST',
        headers: {
          'Content-Encoding': 'amz-1.0',
          'Content-Type': 'application/json; charset=utf-8',
          Host: host,
          'X-Amz-Date': amzDate,
          'X-Amz-Target': target,
          Authorization: authorization,
        },
        body: payload,
      },
      5000
    );

    if (!res.ok) return null;
    const data = await res.json();
    const items = Array.isArray(data?.SearchResult?.Items) ? data.SearchResult.Items : [];
    const best = items.find((item) => {
      const candTitle = item?.ItemInfo?.Title?.DisplayValue || '';
      const candArtist =
        item?.ItemInfo?.ByLineInfo?.Contributors?.map((c) => c?.Name).filter(Boolean).join(', ') ||
        item?.ItemInfo?.ByLineInfo?.Brand?.DisplayValue ||
        candTitle;
      return isTrackMatch(
        track.searchTitle || track.title,
        track.searchArtist || track.artist,
        candTitle,
        candArtist
      );
    });

    if (!best?.DetailPageURL) {
      setCached(storeLookupCache, cacheKey, false);
      return null;
    }

    const priceObj = best?.Offers?.Listings?.[0]?.Price || null;
    const match = {
      url: best.DetailPageURL,
      asin: best.ASIN || null,
      price: typeof priceObj?.Amount === 'number' ? priceObj.Amount : null,
      currency: priceObj?.Currency || 'USD',
    };
    setCached(storeLookupCache, cacheKey, match);
    return match;
  } catch {
    return null;
  }
}

async function runWithConcurrency(items, concurrency, worker) {
  const results = new Array(items.length);
  let cursor = 0;

  async function next() {
    while (cursor < items.length) {
      const idx = cursor++;
      results[idx] = await worker(items[idx], idx);
    }
  }

  const workers = Array.from(
    { length: Math.min(concurrency, items.length) },
    () => next()
  );
  await Promise.all(workers);
  return results;
}

/**
 * Enriches extracted tracks by verifying availability across iTunes, Bandcamp, Traxsource,
 * Beatport, Qobuz, Bleep, 7digital, Amazon PA-API (when configured), and MusicBrainz URL relations.
 */
export async function enrichPlaylistTracks(tracks = [], options = {}) {
  const {
    enrich = true,
    beatportToken = null,
    maxEnrich = 50,
    runtimeState = null,
    enableHtmlStoreScraping = process.env.ENABLE_STORE_HTML_SCRAPING === 'true',
  } = options;

  return runWithConcurrency(tracks, 4, async (track, idx) => {
    const shouldLookup = enrich && idx < maxEnrich;
    const [itunes, beatport, bandcamp, odesli, traxsource, qobuz, bleep, sevenDigital, amazon] = shouldLookup
      ? await Promise.all([
          lookupTrackOnItunes(track),
          // Only query Beatport via official Partner API v4 (when token is provided) unless HTML scraping is explicitly opted in,
          // so server-side HTML scraping never triggers Cloudflare/WAF human-verification loops on Beatport or Traxsource.
          beatportToken || enableHtmlStoreScraping
            ? lookupTrackOnBeatport(track, beatportToken, runtimeState)
            : Promise.resolve(null),
          lookupTrackOnBandcamp(track, runtimeState),
          idx < 15 ? lookupTrackOnOdesli(track, runtimeState) : Promise.resolve(null),
          enableHtmlStoreScraping ? lookupTrackOnTraxsource(track, runtimeState) : Promise.resolve(null),
          enableHtmlStoreScraping ? lookupTrackOnQobuz(track, runtimeState) : Promise.resolve(null),
          enableHtmlStoreScraping ? lookupTrackOnBleep(track, runtimeState) : Promise.resolve(null),
          enableHtmlStoreScraping ? lookupTrackOn7digital(track, runtimeState) : Promise.resolve(null),
          lookupTrackOnAmazonPaApi(track),
        ])
      : [null, null, null, null, null, null, null, null, null];

    // Query MusicBrainz URL relations (serialized at <=1 req/sec) for up to 12 tracks
    // to uncover additional verified store links (Bandcamp release/label/artist, Beatport, Discogs, etc.)
    const musicbrainz =
      shouldLookup && idx < 12
        ? await lookupTrackStoreLinksOnMusicBrainz(track)
        : {};

    const resolvedLabel = track.label || beatport?.label || musicbrainz?.labelName || null;
    const directoryMatch = shouldLookup
      ? lookupDirectoryBandcamp({
          artist: track.searchArtist || track.artist,
          label: resolvedLabel || '',
          title: track.searchTitle || track.title,
        })
      : { releaseUrl: null, labelUrl: null, artistUrl: null };

    const mergedMusicBrainz = {
      ...musicbrainz,
      bandcamp: musicbrainz.bandcamp || directoryMatch.releaseUrl || undefined,
      bandcampLabel: musicbrainz.bandcampLabel || directoryMatch.labelUrl || undefined,
      bandcampArtist: musicbrainz.bandcampArtist || directoryMatch.artistUrl || undefined,
    };

    const stores = buildStoreOptionsForTrack(track, {
      itunes,
      beatport,
      bandcamp,
      odesli,
      traxsource,
      qobuz,
      bleep,
      sevenDigital,
      amazon,
      musicbrainz: mergedMusicBrainz,
    });
    const verifiedStoreCount = stores.filter((s) => s.verified).length;

    return {
      ...track,
      album: track.album || itunes?.collectionName || null,
      artworkUrl: track.artworkUrl || itunes?.artworkUrl || null,
      previewUrl: track.previewUrl || itunes?.previewUrl || beatport?.previewUrl || null,
      bpm: beatport?.bpm || null,
      musicalKey: beatport?.key || null,
      label: resolvedLabel,
      bandcampArtistUrl: mergedMusicBrainz.bandcampArtist || null,
      bandcampLabelUrl: mergedMusicBrainz.bandcampLabel || null,
      releaseYear: track.releaseYear || itunes?.releaseYear || null,
      genre: itunes?.genre || null,
      beatportTrackId: beatport?.trackId || null,
      verifiedStoreCount,
      stores,
    };
  });
}

/**
 * Deeply enriches a batch of tracks (up to 12) for progressive client-side background enrichment
 * on large playlists (>12 tracks), running Odesli + MusicBrainz + store verifiers and merging results.
 */
export async function enrichTracksDeepBatch(tracks = [], options = {}) {
  const { beatportToken = null } = options;
  const slice = (Array.isArray(tracks) ? tracks : []).slice(0, 12);
  if (slice.length === 0) {
    return { tracks: [], bandcampSearchRestricted: false };
  }

  const runtimeState = { bandcampChallenged: false, odesliBlocked: false };
  const enriched = await enrichPlaylistTracks(slice, {
    enrich: true,
    beatportToken,
    maxEnrich: slice.length,
    runtimeState,
  });

  return {
    tracks: enriched,
    bandcampSearchRestricted: Boolean(runtimeState.bandcampChallenged),
  };
}

/**
 * High-level entry point: resolves a playlist URL (or manual tracklist) into a crate with store buy options.
 */
export async function resolvePlaylistToCrate({
  url = '',
  tracklistText = '',
  enrich = true,
  beatportToken = null,
} = {}) {
  if (tracklistText && !url) {
    const parsedTracks = parseManualTracklist(tracklistText);
    if (parsedTracks.length === 0) {
      throw new Error('Paste at least one track line (e.g. "Artist - Track Title").');
    }
    const runtimeState = { bandcampChallenged: false };
    const enrichedTracks = await enrichPlaylistTracks(parsedTracks, {
      enrich,
      beatportToken,
      runtimeState,
    });
    return {
      platform: 'manual',
      platformLabel: parsedTracks.length === 1 ? 'Single Song' : 'Entered Tracklist',
      kind: parsedTracks.length === 1 ? 'track' : 'playlist',
      title:
        parsedTracks.length === 1
          ? `${enrichedTracks[0].artist} - ${enrichedTracks[0].title}`
          : `Custom Tracklist (${enrichedTracks.length} tracks)`,
      creator: null,
      artworkUrl: enrichedTracks[0]?.artworkUrl || null,
      sourceUrl: null,
      extractionMethod: 'manual-text',
      bandcampRelease: null,
      bandcampSearchRestricted: runtimeState.bandcampChallenged,
      deepEnrichedCount: Math.min(enrichedTracks.length, 12),
      trackCount: enrichedTracks.length,
      tracks: enrichedTracks,
      storesCatalog: STORE_CATALOG,
    };
  }

  const parsed = parsePlaylistUrl(url);
  if (!parsed.valid) {
    throw new Error(parsed.error);
  }

  const cacheKey = `${parsed.platform}:${parsed.normalizedUrl}:enrich=${enrich}:bp=${Boolean(beatportToken)}`;
  const cached = getCached(playlistCache, cacheKey);
  if (cached) return cached;

  let extracted;
  if (parsed.platform === 'spotify') {
    extracted = await extractSpotifyPlaylist(parsed);
  } else if (parsed.platform === 'apple-music') {
    extracted = await extractAppleMusicPlaylist(parsed);
  } else if (parsed.platform === 'soundcloud') {
    extracted = await extractSoundCloudPlaylist(parsed);
  } else if (parsed.platform === 'youtube') {
    extracted = await extractYouTubePlaylist(parsed);
  } else if (parsed.platform === 'discogs') {
    extracted = await extractDiscogsRelease(parsed);
  } else {
    throw new Error('Unsupported streaming platform.');
  }

  const runtimeState = { bandcampChallenged: false };
  const [enrichedTracks, bandcampRelease] = await Promise.all([
    enrichPlaylistTracks(extracted.tracks, {
      enrich,
      beatportToken,
      runtimeState,
    }),
    enrich && extracted.kind === 'album'
      ? lookupReleaseOnBandcamp(
          {
            title: extracted.title,
            artist: extracted.creator || extracted.tracks[0]?.searchArtist || extracted.tracks[0]?.artist || '',
          },
          runtimeState
        )
      : Promise.resolve(null),
  ]);

  const payload = {
    ...extracted,
    bandcampRelease,
    bandcampSearchRestricted: runtimeState.bandcampChallenged,
    deepEnrichedCount: Math.min(enrichedTracks.length, 12),
    trackCount: enrichedTracks.length,
    tracks: enrichedTracks,
    storesCatalog: STORE_CATALOG,
  };

  if (!beatportToken) {
    setCached(playlistCache, cacheKey, payload);
  }
  return payload;
}

/**
 * Fetches the authenticated user's Beatport carts via Beatport API v4.
 */
export async function fetchBeatportCarts(beatportToken) {
  if (!beatportToken || typeof beatportToken !== 'string') {
    throw new Error('A Beatport API Bearer token is required.');
  }

  const res = await fetchWithTimeout(
    'https://api.beatport.com/v4/my/carts/',
    {
      headers: {
        Authorization: `Bearer ${beatportToken.trim()}`,
        Accept: 'application/json',
      },
    },
    8000
  );

  if (res.status === 401 || res.status === 403) {
    throw new Error('Beatport rejected the token (401/403). Check that your OAuth Bearer token is valid and not expired.');
  }

  if (!res.ok) {
    throw new Error(`Beatport API returned HTTP ${res.status} while listing carts.`);
  }

  const data = await res.json();
  const list = Array.isArray(data?.results) ? data.results : Array.isArray(data) ? data : [];
  return list.map((cart) => ({
    id: String(cart.id),
    name: cart.name || (cart.is_default ? 'Main Cart' : `Cart ${cart.id}`),
    isDefault: Boolean(cart.is_default),
    itemCount: cart.item_count ?? cart.items?.length ?? 0,
  }));
}

/**
 * Batch-adds selected tracks to a Beatport cart via Beatport API v4.
 * Resolves Beatport track IDs automatically when not already present.
 */
export async function batchAddTracksToBeatportCart({
  beatportToken,
  cartId = 'default',
  tracks = [],
} = {}) {
  if (!beatportToken || typeof beatportToken !== 'string') {
    throw new Error('A Beatport API Bearer token is required.');
  }
  if (!Array.isArray(tracks) || tracks.length === 0) {
    throw new Error('Select at least one track to add to your Beatport cart.');
  }

  const token = beatportToken.trim();
  const safeCartId = String(cartId || 'default').replace(/[^a-zA-Z0-9_-]/g, '') || 'default';

  const results = await runWithConcurrency(tracks.slice(0, 50), 3, async (track) => {
    let bpTrackId = track.beatportTrackId || null;
    let matchedName = track.title;
    let matchedUrl = null;

    if (!bpTrackId) {
      const match = await lookupTrackOnBeatport(track, token);
      if (match?.trackId) {
        bpTrackId = match.trackId;
        matchedName = match.mixName ? `${match.name} (${match.mixName})` : match.name || track.title;
        matchedUrl = match.url;
      }
    }

    if (!bpTrackId) {
      return {
        trackId: track.id,
        title: track.title,
        artist: track.artist,
        status: 'not_found',
        message: 'No exact match found on Beatport catalog.',
      };
    }

    try {
      const addRes = await fetchWithTimeout(
        `https://api.beatport.com/v4/my/carts/${safeCartId}/items/`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            item_id: Number(bpTrackId),
            item_type: 'track',
          }),
        },
        8000
      );

      if (addRes.ok || addRes.status === 201) {
        return {
          trackId: track.id,
          beatportTrackId: bpTrackId,
          title: matchedName,
          artist: track.artist,
          url: matchedUrl || `https://www.beatport.com/track/track/${bpTrackId}`,
          status: 'added',
          message: 'Added to Beatport cart',
        };
      }

      if (addRes.status === 401 || addRes.status === 403) {
        return {
          trackId: track.id,
          beatportTrackId: bpTrackId,
          title: matchedName,
          artist: track.artist,
          status: 'auth_error',
          message: 'Beatport token unauthorized or missing cart write scope.',
        };
      }

      return {
        trackId: track.id,
        beatportTrackId: bpTrackId,
        title: matchedName,
        artist: track.artist,
        status: 'error',
        message: `Beatport returned HTTP ${addRes.status}`,
      };
    } catch {
      return {
        trackId: track.id,
        beatportTrackId: bpTrackId,
        title: matchedName,
        artist: track.artist,
        status: 'error',
        message: 'Network error contacting Beatport API.',
      };
    }
  });

  const summary = {
    total: results.length,
    added: results.filter((r) => r.status === 'added').length,
    notFound: results.filter((r) => r.status === 'not_found').length,
    errors: results.filter((r) => r.status === 'error' || r.status === 'auth_error').length,
  };

  return { cartId: safeCartId, summary, results };
}

function escapeCsvCell(value = '') {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Exports the crate shopping list in CSV, M3U, or plain-text format.
 */
export function formatPlaylistCrateExport(tracks = [], format = 'csv', preferredStoreId = 'bandcamp') {
  const list = Array.isArray(tracks) ? tracks : [];

  if (format === 'csv') {
    const header =
      'Index,Artist,Title,Album,Duration,Bandcamp URL,Beatport URL,Traxsource URL,iTunes URL,Qobuz URL,7digital URL,Amazon URL';
    const rows = list.map((track, idx) => {
      const byId = Object.fromEntries(
        (track.stores || []).map((s) => [s.storeId, s.url])
      );
      return [
        idx + 1,
        track.artist || '',
        track.title || '',
        track.album || '',
        formatDurationMs(track.durationMs) || '',
        byId.bandcamp || '',
        byId.beatport || '',
        byId.traxsource || '',
        byId.itunes || '',
        byId.qobuz || '',
        byId['7digital'] || '',
        byId.amazon || '',
      ]
        .map(escapeCsvCell)
        .join(',');
    });
    return [header, ...rows].join('\n');
  }

  if (format === 'm3u') {
    const lines = ['#EXTM3U'];
    for (const track of list) {
      const secs = track.durationMs ? Math.round(track.durationMs / 1000) : -1;
      lines.push(`#EXTINF:${secs},${track.artist || 'Unknown'} - ${track.title || 'Untitled'}`);
      const chosen =
        (track.stores || []).find((s) => s.storeId === preferredStoreId) ||
        track.stores?.[0];
      lines.push(chosen?.url || track.sourceUrl || '');
    }
    return lines.join('\n');
  }

  // Plain text shopping list
  return list
    .map((track, idx) => {
      const chosen =
        (track.stores || []).find((s) => s.storeId === preferredStoreId) ||
        track.stores?.[0];
      const storeLabel = chosen ? ` [${chosen.name}: ${chosen.url}]` : '';
      return `${idx + 1}. ${track.artist || 'Unknown'} - ${track.title || 'Untitled'}${storeLabel}`;
    })
    .join('\n');
}

/**
 * Returns Bandcamp Friday timing info (first Friday of the month) so buyers know when
 * Bandcamp typically waives its revenue share (~93% to artists & labels).
 */
export function getBandcampFridayInfo(referenceDate = new Date()) {
  const now = referenceDate instanceof Date ? referenceDate : new Date(referenceDate);
  const year = now.getFullYear();
  const month = now.getMonth();
  const todayUtc = Date.UTC(year, month, now.getDate());

  const firstFridayOfMonth = (y, m) => {
    const first = new Date(Date.UTC(y, m, 1));
    const offset = (5 - first.getUTCDay() + 7) % 7;
    return Date.UTC(y, m, 1 + offset);
  };

  let targetUtc = firstFridayOfMonth(year, month);
  if (targetUtc < todayUtc) {
    targetUtc = firstFridayOfMonth(month === 11 ? year + 1 : year, (month + 1) % 12);
  }

  const daysUntil = Math.round((targetUtc - todayUtc) / (24 * 60 * 60 * 1000));
  const targetDate = new Date(targetUtc);
  const formattedDate = targetDate.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });

  return {
    isToday: daysUntil === 0,
    isSoon: daysUntil > 0 && daysUntil <= 7,
    daysUntil,
    formattedDate,
    checkUrl: 'https://isitbandcampfriday.com',
  };
}

/**
 * Detects albums/EPs/releases that appear on 2+ tracks in a crate so buyers can purchase
 * the full release on Bandcamp instead of paying per track.
 */
export function groupTracksByRelease(tracks = []) {
  const groups = new Map();

  for (const track of Array.isArray(tracks) ? tracks : []) {
    const bc = (track.stores || []).find((s) => s.storeId === 'bandcamp');
    const albumTitle = (bc?.releaseTitle || track.album || '').trim();
    if (!albumTitle) continue;

    const artistName = (track.searchArtist || track.artist || '').trim();
    const releaseUrl =
      bc?.releaseUrl ||
      (bc?.verified && bc?.matchType === 'album' ? bc.url : null);
    const key = `album:${normalizeForMatch(albumTitle)}::${normalizeForMatch(artistName)}`;

    if (!groups.has(key)) {
      groups.set(key, {
        key,
        title: albumTitle,
        artist: artistName || 'Various Artists',
        trackIds: [],
        trackTitles: [],
        bandcampUrl:
          releaseUrl ||
          `https://bandcamp.com/search?q=${encodeURIComponent(`${artistName} ${albumTitle}`.trim())}&item_type=a`,
        verified: Boolean(releaseUrl),
      });
    }

    const entry = groups.get(key);
    entry.trackIds.push(track.id);
    entry.trackTitles.push(track.title);
    if (releaseUrl && !entry.verified) {
      entry.bandcampUrl = releaseUrl;
      entry.verified = true;
    }
  }

  return Array.from(groups.values())
    .filter((g) => g.trackIds.length >= 2)
    .sort((a, b) => b.trackIds.length - a.trackIds.length);
}

/**
 * Groups crate tracks by Artist & Record Label with Bandcamp storefront links so buyers
 * can discover catalogs and follow independent artists & labels directly.
 */
export function groupTracksByCreator(tracks = []) {
  const artists = new Map();
  const labels = new Map();

  for (const track of Array.isArray(tracks) ? tracks : []) {
    const bc = (track.stores || []).find((s) => s.storeId === 'bandcamp');
    const onBandcamp = Boolean(bc?.verified);
    const artistName = (track.searchArtist || track.artist || 'Unknown Artist').trim();
    const artistKey = normalizeForMatch(artistName) || artistName.toLowerCase();

    const artistStorefrontUrl =
      track.bandcampArtistUrl ||
      bc?.artistStorefrontUrl ||
      (onBandcamp && bc?.matchType === 'artist' ? bc.url : null) ||
      null;

    if (!artists.has(artistKey)) {
      artists.set(artistKey, {
        key: artistKey,
        name: artistName,
        kind: 'artist',
        tracks: [],
        bandcampCount: 0,
        storefrontUrl: artistStorefrontUrl,
        searchUrl: `https://bandcamp.com/search?q=${encodeURIComponent(artistName)}&item_type=b`,
      });
    }
    const aEntry = artists.get(artistKey);
    aEntry.tracks.push(track);
    if (onBandcamp) aEntry.bandcampCount += 1;
    if (!aEntry.storefrontUrl && artistStorefrontUrl) {
      aEntry.storefrontUrl = artistStorefrontUrl;
    }

    const labelName = typeof track.label === 'string' ? track.label.trim() : '';
    if (labelName) {
      const labelKey = normalizeForMatch(labelName) || labelName.toLowerCase();
      const labelStorefrontUrl =
        track.bandcampLabelUrl ||
        bc?.labelStorefrontUrl ||
        (onBandcamp && bc?.matchType === 'label' ? bc.url : null) ||
        null;

      if (!labels.has(labelKey)) {
        labels.set(labelKey, {
          key: labelKey,
          name: labelName,
          kind: 'label',
          tracks: [],
          bandcampCount: 0,
          storefrontUrl: labelStorefrontUrl,
          searchUrl: `https://bandcamp.com/search?q=${encodeURIComponent(labelName)}&item_type=b`,
        });
      }
      const lEntry = labels.get(labelKey);
      lEntry.tracks.push(track);
      if (onBandcamp) lEntry.bandcampCount += 1;
      if (!lEntry.storefrontUrl && labelStorefrontUrl) {
        lEntry.storefrontUrl = labelStorefrontUrl;
      }
    }
  }

  const sortGroups = (map) =>
    Array.from(map.values()).sort(
      (a, b) =>
        b.bandcampCount - a.bandcampCount ||
        b.tracks.length - a.tracks.length ||
        a.name.localeCompare(b.name)
    );

  return {
    artists: sortGroups(artists),
    labels: sortGroups(labels),
  };
}

/**
 * Estimates direct artist & label payout impact for tracks matched on Bandcamp vs. streaming.
 */
export function estimateDirectSupportImpact(tracks = [], options = {}) {
  const { isBandcampFriday = false } = options;
  const list = Array.isArray(tracks) ? tracks : [];
  let bandcampCount = 0;
  let estimatedSpend = 0;

  for (const track of list) {
    const bc = (track.stores || []).find((s) => s.storeId === 'bandcamp' && s.verified);
    if (!bc) continue;
    bandcampCount += 1;
    estimatedSpend += typeof bc.price === 'number' && bc.price > 0 ? bc.price : 1.5;
  }

  const shareRate = isBandcampFriday ? 0.93 : 0.84;
  const artistPayout = Number((estimatedSpend * shareRate).toFixed(2));
  // ~$0.0035 avg streaming payout per play => rough streaming-equivalent plays
  const equivalentStreams = artistPayout > 0 ? Math.round(artistPayout / 0.0035) : 0;

  return {
    bandcampCount,
    estimatedSpend: Number(estimatedSpend.toFixed(2)),
    sharePercent: isBandcampFriday ? '93%' : '82–85%',
    artistPayout,
    equivalentStreams,
  };
}

/**
 * Builds a MusicBrainz search link so artists, labels, or fans can add a missing Bandcamp
 * URL relation to the open music database.
 */
export function buildMusicBrainzSubmitUrl(track = {}) {
  const query = [track.searchArtist || track.artist, track.searchTitle || track.title]
    .filter(Boolean)
    .join(' ')
    .trim();
  return `https://musicbrainz.org/search?query=${encodeURIComponent(query)}&type=release&method=indexed`;
}

/**
 * Generates copy-pasteable embeddable HTML badge, Markdown badge, and direct share URL
 * for DJs, radio hosts, playlist curators, artists, and labels.
 */
export function buildEmbedSnippets({
  origin = 'https://naturalselectiondeejaying.com',
  sourceUrl = '',
  title = 'this playlist',
  bandcampCount = 0,
  trackCount = 0,
} = {}) {
  const cleanOrigin = String(origin || 'https://naturalselectiondeejaying.com').replace(/\/+$/, '');
  const shareUrl = sourceUrl
    ? `${cleanOrigin}/dj-tools/find-on-bandcamp?url=${encodeURIComponent(sourceUrl)}`
    : `${cleanOrigin}/dj-tools/find-on-bandcamp`;
  const safeTitle = String(title || 'this playlist').replace(/[<>"'&]/g, '').trim() || 'this playlist';
  const countSuffix =
    bandcampCount > 0 && trackCount > 0 ? ` (${bandcampCount}/${trackCount} on Bandcamp)` : '';
  const labelText = `Buy "${safeTitle}" on Bandcamp${countSuffix}`;

  const htmlBadge = `<a href="${shareUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-flex;align-items:center;gap:8px;padding:10px 16px;border-radius:10px;background:#0891b2;color:#ffffff;font-family:system-ui,-apple-system,sans-serif;font-size:13px;font-weight:700;text-decoration:none;">Find on Bandcamp: ${safeTitle}${countSuffix} &#8599;</a>`;
  const markdownBadge = `[${labelText}](${shareUrl})`;

  return {
    shareUrl,
    labelText,
    htmlBadge,
    markdownBadge,
  };
}
