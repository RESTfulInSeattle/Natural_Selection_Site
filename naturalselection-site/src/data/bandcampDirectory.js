/**
 * Curated & runtime-extensible directory of verified independent artist and record label
 * Bandcamp storefronts (including custom Bandcamp domains).
 *
 * Used by Find on Bandcamp as a zero-latency, zero-WAF lookup layer alongside
 * Odesli/Songlink and MusicBrainz.
 */

export const CURATED_BANDCAMP_DIRECTORY = [
  { kind: 'artist', name: 'Clayton The Chemist', bandcampUrl: 'https://claytonthechemist.bandcamp.com', genres: ['house', 'drum & bass', 'nu funk', 'nu jazz'] },
  { kind: 'label', name: 'Natural Selection', bandcampUrl: 'https://claytonthechemist.bandcamp.com', genres: ['house', 'bass', 'nu funk'] },
  { kind: 'label', name: 'Ninja Tune', bandcampUrl: 'https://ninjatune.bandcamp.com', genres: ['electronic', 'hip-hop', 'downtempo'] },
  { kind: 'label', name: 'Warp Records', bandcampUrl: 'https://warprecords.bandcamp.com', genres: ['electronic', 'idm', 'experimental'] },
  { kind: 'label', name: 'Hospital Records', bandcampUrl: 'https://hospitalrecords.bandcamp.com', genres: ['drum & bass', 'liquid dnb'] },
  { kind: 'label', name: 'Hyperdub', bandcampUrl: 'https://hyperdub.bandcamp.com', genres: ['dubstep', 'footwork', 'bass'] },
  { kind: 'label', name: 'Stones Throw', bandcampUrl: 'https://stonesthrow.bandcamp.com', genres: ['hip-hop', 'funk', 'soul'] },
  { kind: 'label', name: 'Stones Throw Records', bandcampUrl: 'https://stonesthrow.bandcamp.com', genres: ['hip-hop', 'funk', 'soul'] },
  { kind: 'label', name: 'Hessle Audio', bandcampUrl: 'https://hessleaudio.bandcamp.com', genres: ['uk bass', 'techno', 'house'] },
  { kind: 'label', name: 'Planet Mu', bandcampUrl: 'https://planetmu.bandcamp.com', genres: ['footwork', 'jungle', 'electronic'] },
  { kind: 'label', name: 'Brainfeeder', bandcampUrl: 'https://brainfeeder.bandcamp.com', genres: ['beats', 'jazz', 'electronic'] },
  { kind: 'label', name: 'Rush Hour', bandcampUrl: 'https://rushhour.bandcamp.com', genres: ['house', 'disco', 'boogie'] },
  { kind: 'label', name: 'Dekmantel', bandcampUrl: 'https://dekmantel.bandcamp.com', genres: ['house', 'techno', 'electro'] },
  { kind: 'label', name: 'Sub Pop', bandcampUrl: 'https://subpop.bandcamp.com', genres: ['indie', 'alternative', 'rock'] },
  { kind: 'label', name: 'Ghostly International', bandcampUrl: 'https://ghostly.bandcamp.com', genres: ['electronic', 'ambient', 'synthpop'] },
  { kind: 'label', name: 'Tru Thoughts', bandcampUrl: 'https://truthoughts.bandcamp.com', genres: ['nu jazz', 'soul', 'funk', 'broken beat'] },
  { kind: 'label', name: 'Defected', bandcampUrl: 'https://defectedrecords.bandcamp.com', genres: ['house', 'disco'] },
  { kind: 'label', name: 'Metalheadz', bandcampUrl: 'https://metalheadz.bandcamp.com', genres: ['drum & bass', 'jungle'] },
  { kind: 'label', name: 'Critical Music', bandcampUrl: 'https://criticalmusic.bandcamp.com', genres: ['drum & bass'] },
  { kind: 'label', name: 'Shogun Audio', bandcampUrl: 'https://shogunaudio.bandcamp.com', genres: ['drum & bass'] },
  { kind: 'label', name: 'Toy Tonics', bandcampUrl: 'https://toytonics.bandcamp.com', genres: ['house', 'nu disco', 'funk'] },
  { kind: 'label', name: 'Local Talk', bandcampUrl: 'https://localtalk.bandcamp.com', genres: ['deep house', 'house'] },
  { kind: 'label', name: 'Running Back', bandcampUrl: 'https://runningback.bandcamp.com', genres: ['house', 'disco'] },
  { kind: 'label', name: 'Soundway Records', bandcampUrl: 'https://soundwayrecords.bandcamp.com', genres: ['afrobeat', 'funk', 'global grooves'] },
  { kind: 'artist', name: 'Bicep', bandcampUrl: 'https://bicep.bandcamp.com', genres: ['house', 'breakbeat', 'electronic'] },
  { kind: 'artist', name: 'Kerri Chandler', bandcampUrl: 'https://kerrichandler.bandcamp.com', genres: ['deep house', 'house'] },
  { kind: 'artist', name: 'Four Tet', bandcampUrl: 'https://fourtet.bandcamp.com', genres: ['electronic', 'house', 'ambient'] },
  { kind: 'artist', name: 'Floating Points', bandcampUrl: 'https://floatingpoints.bandcamp.com', genres: ['electronic', 'jazz', 'house'] },
  { kind: 'artist', name: 'Bonobo', bandcampUrl: 'https://bonobo.bandcamp.com', genres: ['downtempo', 'electronic'] },
  { kind: 'artist', name: 'Caribou', bandcampUrl: 'https://caribouband.bandcamp.com', genres: ['electronic', 'house'] },
  { kind: 'artist', name: 'Khruangbin', bandcampUrl: 'https://khruangbin.bandcamp.com', genres: ['psychedelic', 'funk', 'soul'] },
  { kind: 'artist', name: 'Kaytranada', bandcampUrl: 'https://kaytranada.bandcamp.com', genres: ['house', 'hip-hop', 'r&b'] },
  { kind: 'artist', name: 'Overmono', bandcampUrl: 'https://overmono.bandcamp.com', genres: ['breakbeat', 'uk garage', 'techno'] },
  { kind: 'artist', name: 'Machinedrum', bandcampUrl: 'https://machinedrum.bandcamp.com', genres: ['footwork', 'drum & bass', 'electronic'] },
  { kind: 'artist', name: 'LTJ Bukem', bandcampUrl: 'https://goodlookingrecords.bandcamp.com', genres: ['drum & bass', 'jungle', 'atmospheric dnb'] },
  { kind: 'artist', name: 'Calibre', bandcampUrl: 'https://calibre.bandcamp.com', genres: ['drum & bass', 'liquid dnb'] },
];

const runtimeSubmissions = new Map();
const MAX_RUNTIME_SUBMISSIONS = 250;

export function normalizeDirectoryKey(value = '') {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function clearRuntimeBandcampDirectory() {
  runtimeSubmissions.clear();
}

/**
 * Validates an artist, label, or release Bandcamp link submission.
 * Enforces HTTPS and rejects private/localhost URLs.
 */
export function validateBandcampSubmission({
  kind = 'artist',
  name = '',
  bandcampUrl = '',
  trackTitle = '',
  genres = [],
} = {}) {
  const cleanKind = ['artist', 'label', 'release'].includes(kind) ? kind : 'artist';
  const cleanName = String(name || '').trim();
  const cleanTitle = String(trackTitle || '').trim();
  const rawUrl = String(bandcampUrl || '').trim();
  const cleanGenres = (Array.isArray(genres) ? genres : String(genres || '').split(','))
    .map((g) => String(g || '').trim().toLowerCase())
    .filter((g) => g.length >= 2 && g.length <= 40)
    .slice(0, 6);

  if (!cleanName || cleanName.length < 2) {
    return { valid: false, error: 'Enter an artist or record label name (at least 2 characters).' };
  }
  if (!rawUrl) {
    return { valid: false, error: 'Enter a valid Bandcamp URL (e.g. https://artist.bandcamp.com).' };
  }

  let parsed;
  try {
    const hasScheme = /^[a-z][a-z0-9+.-]*:/i.test(rawUrl);
    parsed = new URL(hasScheme ? rawUrl : `https://${rawUrl}`);
  } catch {
    return { valid: false, error: 'That does not look like a valid URL.' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { valid: false, error: 'Only HTTP/HTTPS Bandcamp URLs are supported.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host.endsWith('.local') ||
    /^(127\.|10\.|192\.168\.|169\.254\.|0\.|\[::1\])/.test(host)
  ) {
    return { valid: false, error: 'Local or private network URLs are not allowed.' };
  }

  const normalizedUrl = `https://${parsed.hostname}${parsed.pathname.replace(/\/+$/, '')}`;
  const isBandcampHost = host === 'bandcamp.com' || host.endsWith('.bandcamp.com');

  return {
    valid: true,
    entry: {
      kind: cleanKind,
      name: cleanName.slice(0, 120),
      trackTitle: cleanTitle ? cleanTitle.slice(0, 160) : null,
      bandcampUrl: normalizedUrl,
      genres: cleanGenres,
      isCustomDomain: !isBandcampHost,
      submittedAt: new Date().toISOString(),
    },
  };
}

export function getRuntimeBandcampEntries() {
  return Array.from(runtimeSubmissions.values());
}

/**
 * Registers a validated submission in the runtime directory cache.
 */
export function registerBandcampDirectoryEntry(submission) {
  const checked = validateBandcampSubmission(submission);
  if (!checked.valid) return checked;

  const { entry } = checked;
  const key =
    entry.kind === 'release' && entry.trackTitle
      ? `release:${normalizeDirectoryKey(entry.name)}::${normalizeDirectoryKey(entry.trackTitle)}`
      : `${entry.kind}:${normalizeDirectoryKey(entry.name)}`;

  if (runtimeSubmissions.size >= MAX_RUNTIME_SUBMISSIONS && !runtimeSubmissions.has(key)) {
    const oldestKey = runtimeSubmissions.keys().next().value;
    if (oldestKey) runtimeSubmissions.delete(oldestKey);
  }
  runtimeSubmissions.set(key, entry);

  return { valid: true, entry };
}

/**
 * Looks up verified Bandcamp storefront or release URLs from both runtime submissions
 * and the curated independent artist & label directory.
 */
export function lookupDirectoryBandcamp({ artist = '', label = '', title = '' } = {}) {
  const normArtist = normalizeDirectoryKey(artist);
  const normLabel = normalizeDirectoryKey(label);
  const normTitle = normalizeDirectoryKey(title);

  const result = {
    releaseUrl: null,
    labelUrl: null,
    artistUrl: null,
  };

  if (normArtist && normTitle) {
    const rel = runtimeSubmissions.get(`release:${normArtist}::${normTitle}`);
    if (rel?.bandcampUrl) result.releaseUrl = rel.bandcampUrl;
  }

  if (normLabel) {
    const rtLabel = runtimeSubmissions.get(`label:${normLabel}`);
    if (rtLabel?.bandcampUrl) {
      result.labelUrl = rtLabel.bandcampUrl;
    } else {
      const curatedLabel = CURATED_BANDCAMP_DIRECTORY.find(
        (item) => item.kind === 'label' && normalizeDirectoryKey(item.name) === normLabel
      );
      if (curatedLabel) result.labelUrl = curatedLabel.bandcampUrl;
    }
  }

  if (normArtist) {
    const rtArtist = runtimeSubmissions.get(`artist:${normArtist}`);
    if (rtArtist?.bandcampUrl) {
      result.artistUrl = rtArtist.bandcampUrl;
    } else {
      const curatedArtist = CURATED_BANDCAMP_DIRECTORY.find(
        (item) => item.kind === 'artist' && normalizeDirectoryKey(item.name) === normArtist
      );
      if (curatedArtist) result.artistUrl = curatedArtist.bandcampUrl;
    }
  }

  return result;
}

/**
 * Lists directory entries, optionally filtered by search query `q`.
 */
export function searchBandcampDirectory(query = '') {
  const normQ = normalizeDirectoryKey(query);
  const combined = [...Array.from(runtimeSubmissions.values()), ...CURATED_BANDCAMP_DIRECTORY];
  if (!normQ) return combined;
  return combined.filter(
    (entry) =>
      normalizeDirectoryKey(entry.name).includes(normQ) ||
      normalizeDirectoryKey(entry.trackTitle || '').includes(normQ) ||
      String(entry.bandcampUrl || '').toLowerCase().includes(normQ)
  );
}
