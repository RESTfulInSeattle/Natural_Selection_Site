import fs from 'fs';
import path from 'path';
import { getS3Config, getS3Json, putS3Json } from '@/lib/s3Client';
import {
  CURATED_BANDCAMP_DIRECTORY,
  registerBandcampDirectoryEntry,
  getRuntimeBandcampEntries,
  searchBandcampDirectory,
} from '@/data/bandcampDirectory';

export const DIRECTORY_S3_KEY = '_catalog/bandcamp-directory.json';
const LOCAL_DIRECTORY_PATH = path.join(process.cwd(), '.data', 'bandcamp-directory.json');
const CACHE_TTL_MS = 30_000;

let lastLoadedAt = 0;

function isTestRuntime() {
  return process.env.NODE_ENV === 'test' || Boolean(process.env.VITEST);
}

export function resetBandcampDirectoryStoreCache() {
  lastLoadedAt = 0;
}

/**
 * Loads persisted artist/label Bandcamp directory entries from AWS S3 (when configured)
 * or local `.data/bandcamp-directory.json` fallback, hydrating the runtime directory.
 */
export async function loadPersistedBandcampEntries({ force = false } = {}) {
  if (!force && lastLoadedAt > 0 && Date.now() - lastLoadedAt < CACHE_TTL_MS) {
    return getRuntimeBandcampEntries();
  }

  let persisted = [];
  const s3Cfg = getS3Config();

  if (s3Cfg?.configured) {
    try {
      const json = await getS3Json(DIRECTORY_S3_KEY);
      if (Array.isArray(json?.entries)) {
        persisted = json.entries;
      }
    } catch {
      // Fall back gracefully to runtime/curated entries
    }
  } else if (!isTestRuntime()) {
    try {
      if (fs.existsSync(LOCAL_DIRECTORY_PATH)) {
        const raw = fs.readFileSync(LOCAL_DIRECTORY_PATH, 'utf8');
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed?.entries)) {
          persisted = parsed.entries;
        }
      }
    } catch {
      // Ignore local file read errors
    }
  }

  for (const item of persisted) {
    registerBandcampDirectoryEntry(item);
  }

  lastLoadedAt = Date.now();
  return getRuntimeBandcampEntries();
}

/**
 * Validates, registers, and persists a new artist, label, or release Bandcamp entry
 * to AWS S3 (when configured) or local JSON fallback.
 */
export async function persistBandcampSubmission(submission) {
  await loadPersistedBandcampEntries();
  const result = registerBandcampDirectoryEntry(submission);
  if (!result.valid) return result;

  const entries = getRuntimeBandcampEntries();
  const payload = {
    schemaVersion: '1.0',
    updatedAt: new Date().toISOString(),
    entries,
  };

  let persistedTo = 'memory';
  const s3Cfg = getS3Config();

  if (s3Cfg?.configured) {
    try {
      await putS3Json(DIRECTORY_S3_KEY, payload);
      persistedTo = 's3';
    } catch {
      persistedTo = 'memory';
    }
  } else if (!isTestRuntime()) {
    try {
      fs.mkdirSync(path.dirname(LOCAL_DIRECTORY_PATH), { recursive: true });
      fs.writeFileSync(LOCAL_DIRECTORY_PATH, JSON.stringify(payload, null, 2), 'utf8');
      persistedTo = 'local-file';
    } catch {
      persistedTo = 'memory';
    }
  }

  return {
    valid: true,
    entry: result.entry,
    persistedTo,
  };
}

/**
 * Builds the public CC0 open-data JSON feed for `/api/open-data/bandcamp-directory.json`.
 */
export async function buildOpenBandcampDirectoryFeed({
  origin = 'https://naturalselectionmusic.com',
  query = '',
  kind = '',
} = {}) {
  await loadPersistedBandcampEntries();
  const cleanOrigin = String(origin || 'https://naturalselectionmusic.com').replace(/\/+$/, '');
  const cleanKind = ['artist', 'label', 'release'].includes(String(kind || '').toLowerCase())
    ? String(kind).toLowerCase()
    : '';

  const curatedUrls = new Set(CURATED_BANDCAMP_DIRECTORY.map((e) => `${e.kind}:${e.name.toLowerCase()}`));
  let entries = searchBandcampDirectory(query).map((entry) => ({
    kind: entry.kind,
    name: entry.name,
    ...(entry.trackTitle ? { trackTitle: entry.trackTitle } : {}),
    bandcampUrl: entry.bandcampUrl,
    genres: Array.isArray(entry.genres) ? entry.genres : [],
    isCustomDomain: Boolean(entry.isCustomDomain),
    source: curatedUrls.has(`${entry.kind}:${entry.name.toLowerCase()}`) ? 'curated' : 'community',
  }));

  if (cleanKind) {
    entries = entries.filter((e) => e.kind === cleanKind);
  }

  return {
    schemaVersion: '1.0',
    license: 'CC0-1.0',
    provider: {
      name: 'Natural Selection',
      url: cleanOrigin,
      mcpEndpoint: `${cleanOrigin}/api/mcp/music-discovery`,
    },
    updatedAt: new Date().toISOString(),
    count: entries.length,
    entries,
  };
}
