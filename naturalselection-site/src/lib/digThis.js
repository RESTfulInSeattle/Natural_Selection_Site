const USER_AGENT =
  'NaturalSelectionDJTools/1.0 (https://naturalselectionmusic.com)';

const CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_CACHE_ENTRIES = 200;
const responseCache = new Map();

const GENERIC_COPYRIGHT_WORDS =
  /^(?:all rights reserved|phonographic copyright|copyright|published by|distributed by|under exclusive license.*)$/i;

export function clearDigThisCache() {
  responseCache.clear();
}

/**
 * Parses a user query such as "Kerri Chandler - Rain" or "Good Life by Inner City"
 * into normalized song title and optional artist hint when explicit artist isn't provided.
 */
export function parseSongQuery(rawQuery = '', rawArtist = '') {
  const trimmedQuery = String(rawQuery || '').trim();
  const trimmedArtist = String(rawArtist || '').trim();

  if (!trimmedQuery) {
    return { title: '', artist: trimmedArtist, raw: '' };
  }

  if (trimmedArtist) {
    return {
      title: trimmedQuery,
      artist: trimmedArtist,
      raw: `${trimmedArtist} - ${trimmedQuery}`,
    };
  }

  // Handle "Artist - Song Title" or "Artist – Song Title"
  const dashMatch = trimmedQuery.match(/^(.+?)\s+[-–—]\s+(.+)$/);
  if (dashMatch) {
    return {
      artist: dashMatch[1].trim(),
      title: dashMatch[2].trim(),
      raw: trimmedQuery,
    };
  }

  // Handle "Song Title by Artist"
  const byMatch = trimmedQuery.match(/^["']?(.+?)["']?\s+by\s+(.+)$/i);
  if (byMatch && byMatch[1].length >= 2 && byMatch[2].length >= 2) {
    return {
      title: byMatch[1].trim(),
      artist: byMatch[2].trim(),
      raw: trimmedQuery,
    };
  }

  return {
    title: trimmedQuery,
    artist: '',
    raw: trimmedQuery,
  };
}

/**
 * Converts a genre/style string into a Bandcamp discover tag slug.
 */
export function slugifyBandcampTag(tag = '') {
  return String(tag || '')
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Extracts a likely record label name from an iTunes/DSP copyright string
 * such as "℗ 1998 Warp Records" or "℗ 2022 Defected Records Limited under exclusive license".
 */
export function extractLabelFromCopyright(copyright = '') {
  const raw = String(copyright || '').trim();
  if (!raw) return null;

  let cleaned = raw
    .replace(/^[℗©(p)(c)\s]+/gi, '')
    .replace(/^\d{4}\s*[-/,]?\s*(\d{4}\s*)?/, '')
    .split(/\s+(?:under exclusive|distributed by|manufactured by|all rights)/i)[0]
    .split(/[;/]/)[0]
    .trim();

  cleaned = cleaned.replace(/^[,.\-–—\s]+|[,.\-–—\s]+$/g, '');

  if (!cleaned || cleaned.length < 2 || cleaned.length > 70) {
    return null;
  }
  if (GENERIC_COPYRIGHT_WORDS.test(cleaned)) {
    return null;
  }

  return cleaned;
}

/**
 * Categorizes MusicBrainz URL relations into platform-keyed direct URLs.
 */
export function extractUrlRelations(relations = []) {
  const urls = {};
  if (!Array.isArray(relations)) return urls;

  for (const rel of relations) {
    const resource = rel?.url?.resource;
    if (!resource || typeof resource !== 'string') continue;

    let hostname = '';
    try {
      hostname = new URL(resource).hostname.toLowerCase();
    } catch {
      continue;
    }

    if (hostname.includes('bandcamp.com') && !urls.bandcamp) {
      urls.bandcamp = resource;
    } else if (hostname.includes('discogs.com') && !urls.discogs) {
      urls.discogs = resource;
    } else if (hostname.includes('soundcloud.com') && !urls.soundcloud) {
      urls.soundcloud = resource;
    } else if (hostname.includes('beatport.com') && !urls.beatport) {
      urls.beatport = resource;
    } else if (hostname.includes('traxsource.com') && !urls.traxsource) {
      urls.traxsource = resource;
    } else if (
      (hostname.includes('junodownload.com') || hostname.includes('juno.co.uk')) &&
      !urls.juno
    ) {
      urls.juno = resource;
    } else if (hostname.includes('spotify.com') && !urls.spotify) {
      urls.spotify = resource;
    } else if (
      (hostname.includes('music.apple.com') || hostname.includes('itunes.apple.com')) &&
      !urls.appleMusic
    ) {
      urls.appleMusic = resource;
    } else if (hostname.includes('youtube.com') && !urls.youtube) {
      urls.youtube = resource;
    } else if (rel.type === 'official homepage' && !urls.official) {
      urls.official = resource;
    }
  }

  return urls;
}

/**
 * Computes DJ tempo mix windows (±6% & ±8%) and half/double-time bridges for a BPM.
 */
export function computeBpmMixInfo(rawBpm) {
  const bpm = Number(rawBpm);
  if (!Number.isFinite(bpm) || bpm <= 0) return null;

  const round1 = (val) => Math.round(val * 10) / 10;
  return {
    bpm: round1(bpm),
    range6: { min: round1(bpm * 0.94), max: round1(bpm * 1.06) },
    range8: { min: round1(bpm * 0.92), max: round1(bpm * 1.08) },
    halfTime: round1(bpm / 2),
    doubleTime: round1(bpm * 2),
  };
}

const CREDIT_ROLE_LABELS = {
  remixer: 'Remixer',
  producer: 'Producer',
  mix: 'Mix Engineer',
  'mix-DJ': 'Mix DJ',
  engineer: 'Engineer',
  recording: 'Recording Engineer',
  mastering: 'Mastering',
  programming: 'Programming',
  vocal: 'Vocals',
  instrument: 'Instrument',
  arranger: 'Arranger',
  composer: 'Composer',
  performer: 'Performer',
};

const RECORDING_RELATION_LABELS = {
  remix: 'Remix of',
  'samples material': 'Samples',
  'DJ-mix': 'DJ Mix of',
  edit: 'Edit of',
  'karaoke': 'Karaoke of',
  'mash-up': 'Mash-up of',
  medley: 'Medley of',
};

/**
 * Extracts producer, remixer, engineer, and sample/remix lineage from MusicBrainz recording relations.
 */
export function extractRecordingCredits(relations = []) {
  const credits = [];
  const relatedRecordings = [];
  if (!Array.isArray(relations)) {
    return { credits, relatedRecordings };
  }

  const seenCredits = new Set();
  const seenRecordings = new Set();

  for (const rel of relations) {
    const type = String(rel?.type || '').trim();
    if (!type) continue;

    if (rel?.artist?.name) {
      const name = String(rel.artist.name).trim();
      const baseRole = CREDIT_ROLE_LABELS[type] || (type.charAt(0).toUpperCase() + type.slice(1));
      const attrs = Array.isArray(rel.attributes) && rel.attributes.length > 0
        ? ` (${rel.attributes.slice(0, 2).join(', ')})`
        : '';
      const role = `${baseRole}${attrs}`;
      const key = `${normalizeComparisonKey(baseRole)}::${normalizeComparisonKey(name)}`;
      if (!seenCredits.has(key)) {
        seenCredits.add(key);
        credits.push({
          role,
          type,
          name,
          artistId: rel.artist.id || '',
          bandcampSearchUrl: `https://bandcamp.com/search?q=${encodeURIComponent(name)}&item_type=b`,
          discogsSearchUrl: `https://www.discogs.com/search/?q=${encodeURIComponent(name)}&type=artist`,
        });
      }
    } else if (rel?.recording?.title) {
      const recTitle = String(rel.recording.title).trim();
      const recArtist =
        rel.recording?.['artist-credit']?.[0]?.name ||
        rel.recording?.['artist-credit']?.[0]?.artist?.name ||
        '';
      const direction = rel.direction === 'backward' && type === 'samples material'
        ? 'Sampled by'
        : rel.direction === 'backward' && type === 'remix'
          ? 'Remixed as'
          : RECORDING_RELATION_LABELS[type] || (type.charAt(0).toUpperCase() + type.slice(1));
      const key = `${normalizeComparisonKey(direction)}::${normalizeComparisonKey(recTitle)}`;
      if (!seenRecordings.has(key)) {
        seenRecordings.add(key);
        relatedRecordings.push({
          relation: direction,
          title: recTitle,
          artist: recArtist,
          recordingId: rel.recording.id || '',
        });
      }
    }
  }

  return {
    credits: credits.slice(0, 12),
    relatedRecordings: relatedRecordings.slice(0, 8),
  };
}

/**
 * Extracts distinct artist aliases / side-project pseudonyms from MusicBrainz artist aliases.
 */
export function extractArtistAliases(aliases = [], primaryName = '') {
  if (!Array.isArray(aliases)) return [];
  const normPrimary = normalizeComparisonKey(primaryName);
  const seen = new Set(normPrimary ? [normPrimary] : []);
  const result = [];

  for (const alias of aliases) {
    const name = String(alias?.name || '').trim();
    if (!name || name.length < 2) continue;
    const key = normalizeComparisonKey(name);
    if (!key || seen.has(key)) continue;
    seen.add(key);

    result.push({
      name,
      type: alias?.type || 'Alias',
      bandcampSearchUrl: `https://bandcamp.com/search?q=${encodeURIComponent(name)}&item_type=b`,
      discogsSearchUrl: `https://www.discogs.com/search/?q=${encodeURIComponent(name)}&type=artist`,
    });
    if (result.length >= 10) break;
  }

  return result;
}

function escapeCsvCell(value = '') {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Formats saved Crate Bag items for DJ export in plain text, CSV, or M3U format.
 */
export function formatCrateExport(items = [], format = 'text') {
  const list = Array.isArray(items) ? items : [];

  if (format === 'csv') {
    const header = 'Artist,Title,Album,Label,Year,BPM,Tags,Bandcamp URL,Discogs URL';
    const rows = list.map((item) =>
      [
        item.artist || '',
        item.title || '',
        item.album || '',
        item.label || '',
        item.year || '',
        item.bpm || '',
        Array.isArray(item.tags) ? item.tags.join('; ') : '',
        item.bandcampUrl || '',
        item.discogsUrl || '',
      ]
        .map(escapeCsvCell)
        .join(',')
    );
    return [header, ...rows].join('\n');
  }

  if (format === 'm3u') {
    const lines = ['#EXTM3U', '#PLAYLIST:Natural Selection Dig This Crate'];
    for (const item of list) {
      const label = [item.artist, item.title].filter(Boolean).join(' - ') || 'Untitled Track';
      const meta = [item.label, item.bpm ? `${item.bpm} BPM` : ''].filter(Boolean).join(' | ');
      lines.push(`#EXTINF:-1,${meta ? `${label} [${meta}]` : label}`);
      lines.push(item.bandcampUrl || item.discogsUrl || `${label}.mp3`);
    }
    return lines.join('\n');
  }

  // Default: readable DJ tracklist text
  return list
    .map((item, idx) => {
      const core = [item.artist, item.title].filter(Boolean).join(' – ') || 'Untitled Track';
      const extras = [
        item.label ? `[${item.label}]` : '',
        item.year ? `(${item.year})` : '',
        item.bpm ? `${item.bpm} BPM` : '',
      ]
        .filter(Boolean)
        .join(' ');
      const url = item.bandcampUrl || item.discogsUrl || '';
      return `${idx + 1}. ${core}${extras ? ` ${extras}` : ''}${url ? ` — ${url}` : ''}`;
    })
    .join('\n');
}

/**
 * Builds direct + search-based Bandcamp, DJ record store, and mix discovery links.
 */
export function buildCrateDigLinks({
  title = '',
  artist = '',
  label = '',
  tags = [],
  artistUrls = {},
  labelUrls = {},
  releaseUrls = {},
  appleMusicUrl = '',
} = {}) {
  const cleanTitle = String(title || '').trim();
  const cleanArtist = String(artist || '').trim();
  const cleanLabel = String(label || '').trim();
  const combinedQuery = [cleanArtist, cleanTitle].filter(Boolean).join(' ').trim() || cleanTitle;

  const bandcampLinks = [];

  if (releaseUrls?.bandcamp) {
    bandcampLinks.push({
      id: 'bc-release-direct',
      label: 'Release on Bandcamp',
      sublabel: 'Verified direct release link',
      url: releaseUrls.bandcamp,
      verified: true,
    });
  }

  if (artistUrls?.bandcamp) {
    bandcampLinks.push({
      id: 'bc-artist-direct',
      label: `${cleanArtist || 'Artist'} Bandcamp`,
      sublabel: 'Verified official artist page',
      url: artistUrls.bandcamp,
      verified: true,
    });
  }

  if (labelUrls?.bandcamp) {
    bandcampLinks.push({
      id: 'bc-label-direct',
      label: `${cleanLabel || 'Record Label'} Bandcamp`,
      sublabel: 'Verified official label page',
      url: labelUrls.bandcamp,
      verified: true,
    });
  }

  if (combinedQuery) {
    bandcampLinks.push({
      id: 'bc-track-search',
      label: `Find "${cleanTitle || combinedQuery}" on Bandcamp`,
      sublabel: 'Track & remix search',
      url: `https://bandcamp.com/search?q=${encodeURIComponent(combinedQuery)}&item_type=t`,
      verified: false,
    });
  }

  if (cleanArtist && !artistUrls?.bandcamp) {
    bandcampLinks.push({
      id: 'bc-artist-search',
      label: `Search ${cleanArtist} on Bandcamp`,
      sublabel: 'Artists & labels matching name',
      url: `https://bandcamp.com/search?q=${encodeURIComponent(cleanArtist)}&item_type=b`,
      verified: false,
    });
  }

  if (cleanLabel && !labelUrls?.bandcamp) {
    bandcampLinks.push({
      id: 'bc-label-search',
      label: `Search ${cleanLabel} on Bandcamp`,
      sublabel: 'Dig label imprint on Bandcamp',
      url: `https://bandcamp.com/search?q=${encodeURIComponent(cleanLabel)}&item_type=b`,
      verified: false,
    });
  }

  const tagLinks = (Array.isArray(tags) ? tags : [])
    .map((t) => ({
      name: String(t || '').trim(),
      slug: slugifyBandcampTag(t),
    }))
    .filter((t) => t.name && t.slug.length >= 2)
    .slice(0, 8)
    .map((t) => ({
      name: t.name,
      slug: t.slug,
      bandcampUrl: `https://bandcamp.com/discover/${t.slug}`,
      beatportUrl: `https://www.beatport.com/search?q=${encodeURIComponent(t.name)}`,
    }));

  const storeLinks = [
    {
      id: 'discogs',
      platform: 'Discogs',
      category: 'Vinyl, Pressings & Label Credits',
      url:
        releaseUrls?.discogs ||
        artistUrls?.discogs ||
        `https://www.discogs.com/search/?q=${encodeURIComponent(combinedQuery)}&type=all`,
      verified: Boolean(releaseUrls?.discogs || artistUrls?.discogs),
    },
    {
      id: 'beatport',
      platform: 'Beatport',
      category: 'Club & DJ Digital Crate',
      url:
        artistUrls?.beatport ||
        `https://www.beatport.com/search?q=${encodeURIComponent(combinedQuery)}`,
      verified: Boolean(artistUrls?.beatport),
    },
    {
      id: 'traxsource',
      platform: 'Traxsource',
      category: 'House, Underground & Soulful DJ Store',
      url:
        artistUrls?.traxsource ||
        `https://www.traxsource.com/search?term=${encodeURIComponent(combinedQuery)}`,
      verified: Boolean(artistUrls?.traxsource),
    },
    {
      id: 'juno',
      platform: 'Juno Download',
      category: 'Dance, Vinyl & Underground Catalog',
      url:
        artistUrls?.juno ||
        `https://www.junodownload.com/search/?q%5Ball%5D%5B%5D=${encodeURIComponent(combinedQuery)}`,
      verified: Boolean(artistUrls?.juno),
    },
    {
      id: '1001tracklists',
      platform: '1001Tracklists',
      category: 'DJ Sets Mixing This Track',
      url: `https://www.1001tracklists.com/search/result.php?main_search=${encodeURIComponent(combinedQuery)}`,
      verified: false,
    },
    {
      id: 'soundcloud',
      platform: 'SoundCloud',
      category: 'Edits, Bootlegs & DJ Mixes',
      url:
        artistUrls?.soundcloud ||
        `https://soundcloud.com/search?q=${encodeURIComponent(combinedQuery)}`,
      verified: Boolean(artistUrls?.soundcloud),
    },
    {
      id: 'spotify',
      platform: 'Spotify',
      category: 'Streaming & Track Radio',
      url:
        artistUrls?.spotify ||
        `https://open.spotify.com/search/${encodeURIComponent(combinedQuery)}`,
      verified: Boolean(artistUrls?.spotify),
    },
    {
      id: 'appleMusic',
      platform: 'Apple Music',
      category: 'Streaming & High-Res Preview',
      url:
        appleMusicUrl ||
        artistUrls?.appleMusic ||
        `https://music.apple.com/us/search?term=${encodeURIComponent(combinedQuery)}`,
      verified: Boolean(appleMusicUrl || artistUrls?.appleMusic),
    },
    {
      id: 'whosampled',
      platform: 'WhoSampled',
      category: 'Samples, Remixes & Covers',
      url: `https://www.whosampled.com/search/?q=${encodeURIComponent(combinedQuery)}`,
      verified: false,
    },
    {
      id: 'nts',
      platform: 'NTS Radio',
      category: 'Underground Radio Tracklists',
      url: `https://www.nts.live/find?q=${encodeURIComponent(combinedQuery)}`,
      verified: false,
    },
    {
      id: 'mixesdb',
      platform: 'MixesDB',
      category: 'Club, Rave & Archive Setlists',
      url: `https://www.mixesdb.com/w/index.php?search=${encodeURIComponent(combinedQuery)}`,
      verified: false,
    },
    {
      id: 'rateyourmusic',
      platform: 'RateYourMusic',
      category: 'Genre Charts & Pressings',
      url: `https://rateyourmusic.com/search?searchterm=${encodeURIComponent(combinedQuery)}&searchtype=a`,
      verified: false,
    },
  ];

  return {
    bandcamp: bandcampLinks,
    tags: tagLinks,
    stores: storeLinks,
  };
}

async function fetchJsonCached(url, { headers = {}, timeoutMs = 4500, fetchImpl = fetch } = {}) {
  const now = Date.now();
  const cached = responseCache.get(url);
  if (cached && now - cached.timestamp < CACHE_TTL_MS) {
    return cached.data;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetchImpl(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': USER_AGENT,
        ...headers,
      },
      signal: controller.signal,
    });

    if (!res.ok) {
      return null;
    }

    const data = await res.json();
    if (responseCache.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = responseCache.keys().next().value;
      if (oldestKey) responseCache.delete(oldestKey);
    }
    responseCache.set(url, { timestamp: now, data });
    return data;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function upgradeItunesArtwork(url = '') {
  if (!url) return '';
  return String(url).replace(/\/\d+x\d+bb\./, '/600x600bb.');
}

function normalizeComparisonKey(str = '') {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

/**
 * Searches for matching songs given a song title and optional artist hint.
 */
export async function searchTracks({ query = '', artist = '', fetchImpl = fetch } = {}) {
  const parsed = parseSongQuery(query, artist);
  if (!parsed.title) {
    return { query: parsed, tracks: [] };
  }

  const escapedTitle = parsed.title.replace(/"/g, '');
  const escapedArtist = parsed.artist.replace(/"/g, '');
  const mbLucene = escapedArtist
    ? `recording:"${escapedTitle}" AND artist:"${escapedArtist}"`
    : `recording:"${escapedTitle}" OR (${escapedTitle})`;

  const mbUrl = `https://musicbrainz.org/ws/2/recording/?query=${encodeURIComponent(mbLucene)}&limit=10&fmt=json`;
  const itunesTerm = [parsed.artist, parsed.title].filter(Boolean).join(' ');
  const itunesUrl = `https://itunes.apple.com/search?term=${encodeURIComponent(itunesTerm)}&entity=song&limit=12`;

  const [mbData, itunesData] = await Promise.all([
    fetchJsonCached(mbUrl, { fetchImpl }),
    fetchJsonCached(itunesUrl, { fetchImpl }),
  ]);

  const itunesResults = Array.isArray(itunesData?.results) ? itunesData.results : [];
  const mbRecordings = Array.isArray(mbData?.recordings) ? mbData.recordings : [];

  const tracks = [];
  const seenKeys = new Set();

  // 1. Normalize MusicBrainz recordings and enrich with matching iTunes artwork & 30s preview
  for (const rec of mbRecordings) {
    const recTitle = rec?.title || '';
    const artistCredit = Array.isArray(rec?.['artist-credit']) ? rec['artist-credit'][0] : null;
    const artistName =
      artistCredit?.name || artistCredit?.artist?.name || 'Unknown Artist';
    const artistMbid = artistCredit?.artist?.id || '';

    const releases = Array.isArray(rec?.releases) ? rec.releases : [];
    // Prefer official album/single/EP releases over compilations where possible
    const preferredRelease =
      releases.find((r) => {
        const secondary = r?.['release-group']?.['secondary-types'] || [];
        return r?.status === 'Official' && !secondary.includes('Compilation');
      }) ||
      releases[0] ||
      null;

    const releaseTitle = preferredRelease?.title || '';
    const releaseMbid = preferredRelease?.id || '';
    const year = (preferredRelease?.date || rec?.['first-release-date'] || '').slice(0, 4);

    const dedupeKey = `${normalizeComparisonKey(artistName)}::${normalizeComparisonKey(recTitle)}`;
    if (seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);

    // Match against iTunes results for cover artwork, 30s preview, and genre
    const normArtist = normalizeComparisonKey(artistName);
    const normTitle = normalizeComparisonKey(recTitle);
    const matchedItunes =
      itunesResults.find((it) => {
        const itArtist = normalizeComparisonKey(it.artistName);
        const itTitle = normalizeComparisonKey(it.trackName);
        return (
          (itArtist === normArtist || itArtist.includes(normArtist) || normArtist.includes(itArtist)) &&
          (itTitle === normTitle || itTitle.includes(normTitle) || normTitle.includes(itTitle))
        );
      }) || null;

    const mbTags = Array.isArray(rec?.tags)
      ? rec.tags
          .sort((a, b) => (b.count || 0) - (a.count || 0))
          .map((t) => t.name)
          .filter(Boolean)
      : [];

    const tags = Array.from(
      new Set([matchedItunes?.primaryGenreName, ...mbTags].filter(Boolean))
    ).slice(0, 6);

    tracks.push({
      id: rec.id || `mb-${tracks.length}`,
      recordingId: rec.id || '',
      title: recTitle,
      artist: artistName,
      artistId: artistMbid,
      itunesArtistId: matchedItunes?.artistId ? String(matchedItunes.artistId) : '',
      itunesCollectionId: matchedItunes?.collectionId ? String(matchedItunes.collectionId) : '',
      album: releaseTitle || matchedItunes?.collectionName || '',
      releaseId: releaseMbid,
      allReleaseIds: releases.map((r) => r.id).filter(Boolean).slice(0, 4),
      year: year || (matchedItunes?.releaseDate || '').slice(0, 4),
      artworkUrl: matchedItunes?.artworkUrl100
        ? upgradeItunesArtwork(matchedItunes.artworkUrl100)
        : releaseMbid
          ? `https://coverartarchive.org/release/${releaseMbid}/front-250`
          : '',
      previewUrl: matchedItunes?.previewUrl || '',
      appleMusicUrl: matchedItunes?.trackViewUrl || '',
      durationMs: rec.length || matchedItunes?.trackTimeMillis || null,
      tags,
      source: 'musicbrainz',
    });
  }

  // 2. Append distinct iTunes matches not already represented
  for (const it of itunesResults) {
    if (!it?.trackName || !it?.artistName) continue;
    const dedupeKey = `${normalizeComparisonKey(it.artistName)}::${normalizeComparisonKey(it.trackName)}`;
    if (seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);

    tracks.push({
      id: `itunes-${it.trackId || tracks.length}`,
      recordingId: '',
      title: it.trackName,
      artist: it.artistName,
      artistId: '',
      itunesArtistId: it.artistId ? String(it.artistId) : '',
      itunesCollectionId: it.collectionId ? String(it.collectionId) : '',
      album: it.collectionName || '',
      releaseId: '',
      allReleaseIds: [],
      year: (it.releaseDate || '').slice(0, 4),
      artworkUrl: upgradeItunesArtwork(it.artworkUrl100),
      previewUrl: it.previewUrl || '',
      appleMusicUrl: it.trackViewUrl || '',
      durationMs: it.trackTimeMillis || null,
      tags: it.primaryGenreName ? [it.primaryGenreName] : [],
      source: 'itunes',
    });
  }

  return {
    query: parsed,
    tracks: tracks.slice(0, 10),
  };
}

/**
 * Performs a deep crate-dig on a selected track:
 * - Uncovers the record label(s) & catalog releases
 * - Finds more releases & tracks from the artist
 * - Extracts direct Bandcamp / Discogs / DJ store links
 * - Discovers similar artists & genre Bandcamp portals
 */
export async function digTrack({
  title = '',
  artist = '',
  album = '',
  recordingId = '',
  artistId = '',
  releaseId = '',
  itunesArtistId = '',
  itunesCollectionId = '',
  fetchImpl = fetch,
} = {}) {
  let resolvedArtistId = artistId;
  let resolvedReleaseId = releaseId;
  let resolvedItunesArtistId = itunesArtistId;
  let resolvedItunesCollectionId = itunesCollectionId;
  let resolvedAlbum = album;
  let primaryArtwork = '';
  let primaryPreviewUrl = '';
  let primaryAppleMusicUrl = '';
  const collectedTags = new Set();

  // Kick off iTunes + Deezer enrichment in parallel with MusicBrainz lookups
  const itunesSearchTerm = [artist, title].filter(Boolean).join(' ').trim();
  const itunesTrackPromise = itunesSearchTerm
    ? fetchJsonCached(
        `https://itunes.apple.com/search?term=${encodeURIComponent(itunesSearchTerm)}&entity=song&limit=5`,
        { fetchImpl }
      )
    : Promise.resolve(null);

  const deezerSearchPromise = itunesSearchTerm
    ? fetchJsonCached(
        `https://api.deezer.com/search?q=${encodeURIComponent(itunesSearchTerm)}&limit=5`,
        { fetchImpl }
      )
    : Promise.resolve(null);

  let resolvedRecordingId = recordingId;
  let recordingData = null;

  // Resolve recording details (including producer/remixer/sample relations) when recordingId is provided,
  // or look up by title/artist when IDs are missing.
  if (resolvedRecordingId) {
    recordingData = await fetchJsonCached(
      `https://musicbrainz.org/ws/2/recording/${encodeURIComponent(resolvedRecordingId)}?inc=releases+artist-credits+tags+artist-rels+recording-rels&fmt=json`,
      { fetchImpl }
    );
    if (recordingData) {
      resolvedArtistId = resolvedArtistId || recordingData['artist-credit']?.[0]?.artist?.id || '';
      resolvedReleaseId = resolvedReleaseId || recordingData.releases?.[0]?.id || '';
      resolvedAlbum = resolvedAlbum || recordingData.releases?.[0]?.title || '';
      if (Array.isArray(recordingData.tags)) {
        recordingData.tags.forEach((t) => t?.name && collectedTags.add(t.name));
      }
    }
  } else if (!resolvedArtistId && !resolvedReleaseId && title) {
    const mbQuery = artist
      ? `recording:"${title.replace(/"/g, '')}" AND artist:"${artist.replace(/"/g, '')}"`
      : `recording:"${title.replace(/"/g, '')}"`;
    const mbLookup = await fetchJsonCached(
      `https://musicbrainz.org/ws/2/recording/?query=${encodeURIComponent(mbQuery)}&limit=3&fmt=json`,
      { fetchImpl }
    );
    const firstRec = mbLookup?.recordings?.[0];
    if (firstRec) {
      resolvedRecordingId = firstRec.id || '';
      resolvedArtistId = firstRec['artist-credit']?.[0]?.artist?.id || '';
      resolvedReleaseId = firstRec.releases?.[0]?.id || '';
      resolvedAlbum = resolvedAlbum || firstRec.releases?.[0]?.title || '';
      if (Array.isArray(firstRec.tags)) {
        firstRec.tags.forEach((t) => t?.name && collectedTags.add(t.name));
      }
    }
  }

  const { credits, relatedRecordings } = extractRecordingCredits(recordingData?.relations);

  // 1. Fetch MusicBrainz Release details (Record Label, Catalog #, Release URL relations)
  let releaseData = null;
  if (resolvedReleaseId) {
    releaseData = await fetchJsonCached(
      `https://musicbrainz.org/ws/2/release/${encodeURIComponent(resolvedReleaseId)}?inc=labels+url-rels+artist-credits+release-groups&fmt=json`,
      { fetchImpl }
    );
  }

  const releaseUrls = extractUrlRelations(releaseData?.relations);
  const labels = [];
  const seenLabels = new Set();

  if (Array.isArray(releaseData?.['label-info'])) {
    for (const li of releaseData['label-info']) {
      const labelObj = li?.label;
      const labelName = labelObj?.name || '';
      if (!labelName || /^\[no label\]$/i.test(labelName)) continue;
      const key = normalizeComparisonKey(labelName);
      if (seenLabels.has(key)) continue;
      seenLabels.add(key);

      labels.push({
        id: labelObj.id || '',
        name: labelName,
        catalogNumber: li?.['catalog-number'] || '',
        disambiguation: labelObj?.disambiguation || '',
        urls: {},
        releases: [],
      });
    }
  }

  // 2. Fetch MusicBrainz Artist details (Official Bandcamp/Discogs links, Release Groups, Tags, Aliases)
  let artistData = null;
  if (resolvedArtistId) {
    artistData = await fetchJsonCached(
      `https://musicbrainz.org/ws/2/artist/${encodeURIComponent(resolvedArtistId)}?inc=url-rels+release-groups+tags+aliases&fmt=json`,
      { fetchImpl }
    );
  }

  const artistUrls = extractUrlRelations(artistData?.relations);
  const artistAliases = extractArtistAliases(artistData?.aliases, artistData?.name || artist);
  if (Array.isArray(artistData?.tags)) {
    artistData.tags
      .sort((a, b) => (b.count || 0) - (a.count || 0))
      .slice(0, 8)
      .forEach((t) => t?.name && collectedTags.add(t.name));
  }

  // 3. Fetch MusicBrainz Primary Label details (Label Bandcamp/Discogs URLs + Label Catalog Releases)
  const primaryLabel = labels[0] || null;
  if (primaryLabel?.id) {
    const labelData = await fetchJsonCached(
      `https://musicbrainz.org/ws/2/label/${encodeURIComponent(primaryLabel.id)}?inc=url-rels+releases+tags&fmt=json`,
      { fetchImpl }
    );
    if (labelData) {
      primaryLabel.urls = extractUrlRelations(labelData.relations);
      primaryLabel.country = labelData.country || '';
      primaryLabel.type = labelData.type || '';

      if (Array.isArray(labelData.tags)) {
        labelData.tags
          .sort((a, b) => (b.count || 0) - (a.count || 0))
          .slice(0, 4)
          .forEach((t) => t?.name && collectedTags.add(t.name));
      }

      const rawLabelReleases = Array.isArray(labelData.releases) ? labelData.releases : [];
      const seenRelTitles = new Set();
      for (const rel of rawLabelReleases) {
        if (!rel?.title) continue;
        const normRel = normalizeComparisonKey(rel.title);
        if (seenRelTitles.has(normRel)) continue;
        seenRelTitles.add(normRel);

        primaryLabel.releases.push({
          id: rel.id,
          title: rel.title,
          date: (rel.date || '').slice(0, 4),
          country: rel.country || '',
          artworkUrl: rel.id
            ? `https://coverartarchive.org/release/${rel.id}/front-250`
            : '',
          bandcampSearchUrl: `https://bandcamp.com/search?q=${encodeURIComponent(`${primaryLabel.name} ${rel.title}`)}`,
          discogsSearchUrl: `https://www.discogs.com/search/?q=${encodeURIComponent(`${primaryLabel.name} ${rel.title}`)}&type=release`,
        });
        if (primaryLabel.releases.length >= 10) break;
      }
    }
  }

  // Await iTunes & Deezer track lookups
  const [itunesTrackData, deezerSearchData] = await Promise.all([
    itunesTrackPromise,
    deezerSearchPromise,
  ]);

  const matchedItunesTrack = Array.isArray(itunesTrackData?.results)
    ? itunesTrackData.results[0]
    : null;

  if (matchedItunesTrack) {
    resolvedItunesArtistId =
      resolvedItunesArtistId ||
      (matchedItunesTrack.artistId ? String(matchedItunesTrack.artistId) : '');
    resolvedItunesCollectionId =
      resolvedItunesCollectionId ||
      (matchedItunesTrack.collectionId ? String(matchedItunesTrack.collectionId) : '');
    resolvedAlbum = resolvedAlbum || matchedItunesTrack.collectionName || '';
    primaryArtwork = upgradeItunesArtwork(matchedItunesTrack.artworkUrl100);
    primaryPreviewUrl = matchedItunesTrack.previewUrl || '';
    primaryAppleMusicUrl = matchedItunesTrack.trackViewUrl || '';
    if (matchedItunesTrack.primaryGenreName) {
      collectedTags.add(matchedItunesTrack.primaryGenreName);
    }
  }

  // Fetch iTunes Artist Songs/Albums + Collection Copyright (fallback label detection!) + Deezer Related Artists + Deezer Track BPM
  const deezerTrack = Array.isArray(deezerSearchData?.data) ? deezerSearchData.data[0] : null;
  const deezerTrackId = deezerTrack?.id ? String(deezerTrack.id) : '';
  const deezerArtistId = deezerTrack?.artist?.id ? String(deezerTrack.artist.id) : '';
  if (!primaryArtwork && deezerTrack?.album?.cover_big) {
    primaryArtwork = deezerTrack.album.cover_big;
  }
  if (!primaryPreviewUrl && deezerTrack?.preview) {
    primaryPreviewUrl = deezerTrack.preview;
  }

  const [itunesArtistSongsData, itunesCollectionData, deezerRelatedData, deezerTrackDetails] =
    await Promise.all([
      resolvedItunesArtistId
        ? fetchJsonCached(
            `https://itunes.apple.com/lookup?id=${encodeURIComponent(resolvedItunesArtistId)}&entity=song&limit=15`,
            { fetchImpl }
          )
        : artist
          ? fetchJsonCached(
              `https://itunes.apple.com/search?term=${encodeURIComponent(artist)}&entity=song&limit=12`,
              { fetchImpl }
            )
          : Promise.resolve(null),
      labels.length === 0 && resolvedItunesCollectionId
        ? fetchJsonCached(
            `https://itunes.apple.com/lookup?id=${encodeURIComponent(resolvedItunesCollectionId)}`,
            { fetchImpl }
          )
        : Promise.resolve(null),
      deezerArtistId
        ? fetchJsonCached(
            `https://api.deezer.com/artist/${encodeURIComponent(deezerArtistId)}/related?limit=8`,
            { fetchImpl }
          )
        : Promise.resolve(null),
      deezerTrackId
        ? fetchJsonCached(
            `https://api.deezer.com/track/${encodeURIComponent(deezerTrackId)}`,
            { fetchImpl }
          )
        : Promise.resolve(null),
    ]);

  const rawBpm = Number(deezerTrackDetails?.bpm || 0);
  const bpmInfo = computeBpmMixInfo(rawBpm);
  const resolvedDurationMs =
    recordingData?.length ||
    matchedItunesTrack?.trackTimeMillis ||
    (deezerTrackDetails?.duration ? deezerTrackDetails.duration * 1000 : null) ||
    null;

  // Fallback label extraction from iTunes collection copyright when MusicBrainz had no label record
  if (labels.length === 0 && Array.isArray(itunesCollectionData?.results)) {
    const collectionObj = itunesCollectionData.results.find(
      (r) => r.wrapperType === 'collection' && r.copyright
    );
    const extractedLabel = extractLabelFromCopyright(collectionObj?.copyright);
    if (extractedLabel) {
      labels.push({
        id: '',
        name: extractedLabel,
        catalogNumber: '',
        disambiguation: 'Detected from release imprint metadata',
        urls: {},
        releases: [],
      });
    }
  }

  // Build "More From This Artist" tracks & releases
  const artistTracks = [];
  const seenArtistTracks = new Set([normalizeComparisonKey(title)]);
  const rawItunesSongs = Array.isArray(itunesArtistSongsData?.results)
    ? itunesArtistSongsData.results.filter((r) => r.wrapperType === 'track')
    : [];

  for (const song of rawItunesSongs) {
    if (!song?.trackName) continue;
    if (
      artist &&
      normalizeComparisonKey(song.artistName) !== normalizeComparisonKey(artist) &&
      !normalizeComparisonKey(song.artistName).includes(normalizeComparisonKey(artist))
    ) {
      continue;
    }
    const key = normalizeComparisonKey(song.trackName);
    if (seenArtistTracks.has(key)) continue;
    seenArtistTracks.add(key);

    artistTracks.push({
      id: `artist-song-${song.trackId}`,
      title: song.trackName,
      artist: song.artistName || artist,
      album: song.collectionName || '',
      year: (song.releaseDate || '').slice(0, 4),
      artworkUrl: upgradeItunesArtwork(song.artworkUrl100),
      previewUrl: song.previewUrl || '',
      appleMusicUrl: song.trackViewUrl || '',
      bandcampSearchUrl: `https://bandcamp.com/search?q=${encodeURIComponent(`${song.artistName || artist} ${song.trackName}`)}&item_type=t`,
    });
    if (artistTracks.length >= 8) break;
  }

  const artistReleases = [];
  const seenReleases = new Set();
  const mbReleaseGroups = Array.isArray(artistData?.['release-groups'])
    ? [...artistData['release-groups']].sort((a, b) =>
        String(b['first-release-date'] || '').localeCompare(String(a['first-release-date'] || ''))
      )
    : [];

  for (const rg of mbReleaseGroups) {
    if (!rg?.title) continue;
    const key = normalizeComparisonKey(rg.title);
    if (seenReleases.has(key)) continue;
    seenReleases.add(key);

    artistReleases.push({
      id: rg.id,
      title: rg.title,
      type: rg['primary-type'] || 'Release',
      year: (rg['first-release-date'] || '').slice(0, 4),
      bandcampSearchUrl: `https://bandcamp.com/search?q=${encodeURIComponent(`${artist} ${rg.title}`)}&item_type=a`,
      discogsSearchUrl: `https://www.discogs.com/search/?q=${encodeURIComponent(`${artist} ${rg.title}`)}&type=master`,
    });
    if (artistReleases.length >= 10) break;
  }

  // Build "Similar Artists / More Music Like It"
  const similarArtists = Array.isArray(deezerRelatedData?.data)
    ? deezerRelatedData.data.slice(0, 8).map((relArtist) => ({
        id: String(relArtist.id),
        name: relArtist.name,
        pictureUrl: relArtist.picture_medium || relArtist.picture || '',
        fans: relArtist.nb_fan || null,
        bandcampSearchUrl: `https://bandcamp.com/search?q=${encodeURIComponent(relArtist.name)}&item_type=b`,
        discogsSearchUrl: `https://www.discogs.com/search/?q=${encodeURIComponent(relArtist.name)}&type=artist`,
      }))
    : [];

  const activeLabel = labels[0] || null;
  const tagList = Array.from(collectedTags).slice(0, 8);

  const links = buildCrateDigLinks({
    title,
    artist,
    label: activeLabel?.name || '',
    tags: tagList,
    artistUrls,
    labelUrls: activeLabel?.urls || {},
    releaseUrls,
    appleMusicUrl: primaryAppleMusicUrl,
  });

  return {
    track: {
      title,
      artist,
      album: resolvedAlbum,
      recordingId: resolvedRecordingId,
      artistId: resolvedArtistId,
      releaseId: resolvedReleaseId,
      year:
        (releaseData?.date || matchedItunesTrack?.releaseDate || '').slice(0, 4),
      artworkUrl:
        primaryArtwork ||
        (resolvedReleaseId
          ? `https://coverartarchive.org/release/${resolvedReleaseId}/front-250`
          : ''),
      previewUrl: primaryPreviewUrl,
      appleMusicUrl: primaryAppleMusicUrl,
      durationMs: resolvedDurationMs,
      bpm: bpmInfo?.bpm || null,
      bpmInfo,
      tags: tagList,
    },
    artist: {
      id: resolvedArtistId,
      name: artistData?.name || artist,
      country: artistData?.country || '',
      disambiguation: artistData?.disambiguation || '',
      urls: artistUrls,
      aliases: artistAliases,
      topTracks: artistTracks,
      releases: artistReleases,
    },
    credits,
    relatedRecordings,
    labels,
    similarArtists,
    links,
  };
}

/**
 * Looks up a record label imprint by name or MusicBrainz ID and returns its
 * official URLs, tags, and catalog releases for DJ crate digging.
 */
export async function digLabelCatalog({ label = '', labelId = '', fetchImpl = fetch } = {}) {
  const cleanLabel = String(label || '').trim();
  let resolvedLabelId = String(labelId || '').trim();
  let resolvedName = cleanLabel;

  if (!resolvedLabelId && !cleanLabel) {
    return {
      label: null,
      releases: [],
      links: {},
    };
  }

  if (!resolvedLabelId && cleanLabel) {
    const searchUrl = `https://musicbrainz.org/ws/2/label/?query=${encodeURIComponent(
      `label:"${cleanLabel.replace(/"/g, '')}"`
    )}&limit=3&fmt=json`;
    const searchData = await fetchJsonCached(searchUrl, { fetchImpl });
    const firstMatch = Array.isArray(searchData?.labels) ? searchData.labels[0] : null;
    if (firstMatch) {
      resolvedLabelId = firstMatch.id || '';
      resolvedName = firstMatch.name || cleanLabel;
    }
  }

  let labelData = null;
  if (resolvedLabelId) {
    labelData = await fetchJsonCached(
      `https://musicbrainz.org/ws/2/label/${encodeURIComponent(
        resolvedLabelId
      )}?inc=url-rels+releases+tags&fmt=json`,
      { fetchImpl }
    );
  }

  const finalName = labelData?.name || resolvedName || cleanLabel;
  const urls = extractUrlRelations(labelData?.relations);
  const tags = Array.isArray(labelData?.tags)
    ? labelData.tags
        .sort((a, b) => (b.count || 0) - (a.count || 0))
        .map((t) => t.name)
        .filter(Boolean)
        .slice(0, 8)
    : [];

  const releases = [];
  const seenTitles = new Set();
  const rawReleases = Array.isArray(labelData?.releases) ? labelData.releases : [];
  for (const rel of rawReleases) {
    if (!rel?.title) continue;
    const norm = normalizeComparisonKey(rel.title);
    if (seenTitles.has(norm)) continue;
    seenTitles.add(norm);

    releases.push({
      id: rel.id,
      title: rel.title,
      date: (rel.date || '').slice(0, 4),
      country: rel.country || '',
      artworkUrl: rel.id ? `https://coverartarchive.org/release/${rel.id}/front-250` : '',
      bandcampSearchUrl: `https://bandcamp.com/search?q=${encodeURIComponent(`${finalName} ${rel.title}`)}`,
      discogsSearchUrl: `https://www.discogs.com/search/?q=${encodeURIComponent(`${finalName} ${rel.title}`)}&type=release`,
    });
    if (releases.length >= 15) break;
  }

  return {
    label: {
      id: resolvedLabelId,
      name: finalName,
      country: labelData?.country || '',
      type: labelData?.type || '',
      disambiguation: labelData?.disambiguation || '',
      tags,
      urls,
    },
    releases,
    links: {
      bandcamp:
        urls.bandcamp ||
        `https://bandcamp.com/search?q=${encodeURIComponent(finalName)}&item_type=b`,
      discogs:
        urls.discogs ||
        `https://www.discogs.com/search/?q=${encodeURIComponent(finalName)}&type=label`,
      beatport: `https://www.beatport.com/search/labels?q=${encodeURIComponent(finalName)}`,
    },
  };
}
