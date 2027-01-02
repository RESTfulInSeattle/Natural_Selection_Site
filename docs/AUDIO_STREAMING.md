# Audio Streaming Architecture & Player Specifications

## Overview

High-fidelity audio playback is central to the Natural Selection web platform across all three web properties:
- **`claytonthechemist.com`**: Full-length DJ mixes, original tracks, remixes, and live sets.
- **`naturalselectionmusic.com`**: Studio releases, mastering comparisons, and label catalog.
- **`naturalselectiondeejaying.com`**: Genre-specific promotional DJ mixes for event and wedding clients.

---

## Current Audio Subsystems

### 1. Centralized Mix Data Store (`src/data/djMixes.js`)
Mix metadata is structured by genre category (`House`, `Drum & Bass`, `Funk & Soul`).
Audio files are hosted in an AWS S3 bucket: `clayton-the-chemist-dj-mixes` in `us-west-2`:

```javascript
const S3_BASE_URL = 'https://clayton-the-chemist-dj-mixes.s3.us-west-2.amazonaws.com';

export const djMixData = {
  'House': [
    {
      id: 'just-do-you',
      mixTitle: 'Just Do You',
      artistName: 'Deep and Funky House',
      description: 'Nice deep, soulful, and funky flavors of house.',
      genre: 'House',
      mp3Url: '...',
      artworkUrl: '...',
      downloadUrl: '...'
    },
    // ...
  ]
};
```

### 2. Audio State Engine (`src/context/AudioContext.js`)
An application-wide React Context that wraps the entire tree in `src/app/layout.js`.
- Maintains a single HTML5 `Audio` element instance in memory.
- Ensures playback continues uninterrupted when navigating between `/clayton-the-chemist`, `/music`, `/mastering`, etc.
- Synchronizes the current active track with both the in-page cards and the persistent `NavbarTransport`.

### 3. Audio UI Components
- **`AudioPlayer.js`**: Card-level player showing cover art, interactive waveform/timeline scrubber (`WaveformScrubber.js`), collapsible timestamped tracklist and cue points (`MixTracklist.js`), standardized clean-filename download triggers, and play/pause/speed/volume controls.
- **`WaveformScrubber.js`**: Interactive SVG waveform renderer backed by pre-computed `waveform.json` peak data (cached in memory via `src/lib/mixPlayerUtils.js`), featuring clickable cue-point pins, hover timestamp/cue tooltips, keyboard scrubbing (`ArrowLeft`/`ArrowRight`/`Home`/`End`), and automatic fallback to a sleek progress bar when `waveform.json` is unavailable.
- **`MixTracklist.js`**: Collapsible timestamped tracklist and cue-point navigator with active-track highlighting, `‹ Cue` / `Cue ›` quick-jump controls, and one-click direct seek (via `AudioContext.seekToCue`, including automatic pending seek when starting an inactive mix).
- **`NavbarTransport.js`**: Top-navigation persistent audio transport bar with seek scrubber, track details, and mute controls.
- **`TabbedDJMixes.js`**: Tabbed genre browser (`House`, `Drum & Bass`, `Funk & Soul`) rendering sets of mixes.
- **`MusicPlayers.js`**: Third-party embed components:
  - `MixcloudPlayer`: Embedded Mixcloud widget (`/username/mix-name/`) *(planned for replacement with S3 playback on `/dj-services` per [MUSIC_PLAYER_PLAN.md](./MUSIC_PLAYER_PLAN.md))*
  - `SoundCloudPlayer`: Embedded SoundCloud playlist or track iframe
  - `SpotifyPlayer`: Embedded Spotify album, playlist, or track iframe
  - `AppleMusicPlayer`: Embedded Apple Music player iframe

---

## AWS S3 Audio Streaming Architecture & Migration Summary

The DJ mix player originally began in legacy WordPress with Dropbox-shared MP3 links via `DropboxMP3Player.js`. It was subsequently migrated directly to **AWS S3** (`clayton-the-chemist-dj-mixes.s3.us-west-2.amazonaws.com`), providing a robust, high-performance streaming architecture:

### Why AWS S3 is the Production Audio Engine
1. **Native HTTP Range Support**: AWS S3 inherently responds to `HTTP 206 Partial Content` (Range headers), enabling instant scrub and seek navigation within large 60–90 minute mix MP3s without lag or re-buffering.
2. **No File Size Gates**: Avoids the 100MB virus scan interstitial pages associated with Google Drive, eliminating the need for an intermediate server-side streaming proxy.
3. **High Throughput & Reliability**: Low latency, high bandwidth delivery across global client connections with persistent CORS headers.
4. **Clean Asset Separation**:
   - **Audio MP3s & Mix Artwork**: Hosted in AWS S3 (`src/data/djMixes.js`).
   - **Artist Photography & EPK Downloads**: Hosted via Google Drive shared folders (`src/data/claytonPhotos.js` and `ClaytonEPK.js`).

### S3 URL Builder Utility (`src/data/djMixes.js`)
URLs for both the audio stream and high-resolution cover artwork are generated dynamically using `buildMixUrls()`:

```javascript
const S3_BASE_URL = 'https://clayton-the-chemist-dj-mixes.s3.us-west-2.amazonaws.com';

export function buildMixUrls(folderName, mixName, options = {}) {
  const encodedFolder = encodeURIComponent(folderName);
  const encodedMp3 = encodeURIComponent(options.mp3Name || `Clayton the Chemist - ${mixName}.mp3`);
  const encodedArtwork = encodeURIComponent(options.artworkName || `Clayton the Chemist - ${mixName}.${options.artworkExt || 'jpg'}`);
  return {
    mp3Url: `${S3_BASE_URL}/${encodedFolder}/${encodedMp3}`,
    artworkUrl: `${S3_BASE_URL}/${encodedFolder}/${encodedArtwork}`,
    downloadUrl: `${S3_BASE_URL}/${encodedFolder}/${encodedMp3}`
  };
}
```

---

## Listener Presence & Play Count Tracking

The unified music player tracks:
1. **Active listeners** (`activeListeners` and `activeByTrack`): anonymous heartbeat-based presence per playing browser tab (`HEARTBEAT_INTERVAL_MS = 20s`, `LISTENER_TTL_MS = 45s`). Pauses, track completion, closing the player, and `pagehide` / `beforeunload` send an immediate `leave` event via `navigator.sendBeacon`.
2. **Per-track play counts** (`plays[trackId]`): incremented once per playback start of an audio file (resuming from pause sends a `heartbeat` instead of double-counting; repeating a track via `repeatMode === 'one'` counts a new play).

### API Endpoint: `/api/audio-stats`
- `GET /api/audio-stats` — returns `{ activeListeners, plays, activeByTrack, updatedAt, storage }` (`Cache-Control: no-store`).
- `POST /api/audio-stats` — accepts JSON `{ action: 'play' | 'heartbeat' | 'leave', trackId?, sessionId? }`.

### Storage Backends (`src/lib/audioStatsStore.js`)
- **Zero-config local / Node server**: persists play counts to `.data/audio-stats.json` (or `AUDIO_STATS_FILE`) and holds active listener sessions in memory, automatically falling back to memory if the filesystem is read-only.
- **Serverless / Multi-instance production (optional)**: set `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` (or `KV_REST_API_URL` + `KV_REST_API_TOKEN`) to store play counts and active listener presence in Redis/Vercel KV via REST with no extra npm packages.

---

## Next-Gen Mix Player Capabilities (Implemented)

With AWS S3 + CloudFront (`media.naturalselectionmusic.com`) delivering stable audio streaming, the unified player supports full next-gen mix navigation and standardized downloads across every catalog surface (`AudioPlayer.js`, `AggregatedMusicPlayer.js`, `AlbumPlayerCard.js`, `TopLibraryDrawer.js`, `PublishingCatalog.js`, and `VideoPlayerCard.js`). See the supporting architecture and operations guides:
- **[Full-Featured Music Player Plan](./MUSIC_PLAYER_PLAN.md)**: Top-bar transport & library controls, queue/shuffle/repeat engine, page-by-page S3 contributions (`/dj-services`, `/music`, `/clayton-the-chemist`, `/publishing`), Amazon Music integration, and the aggregated `/music-player` page.
- **[AWS S3 Bucket Organization & Operations Guide](./S3_BUCKET_GUIDE.md)**: Best-practice `natural-selection-media` + CloudFront (`media.naturalselectionmusic.com`) architecture, migration from `clayton-the-chemist-dj-mixes`, canonical key hierarchy, naming/encoding standards, pre-computed waveforms, and CORS/OAC security.
- **[Media Catalog Inventory & Placeholders](./MEDIA_INVENTORY.md)**: Complete inventory of existing track/album/mix/ASCAP IDs and `[TBD]` placeholders for S3 files, tracklists, artwork, and Amazon Music links.

Implemented capabilities:
- **Top-Bar Transport & Library Drawer**: Always-available top-bar launcher/transport with queue management, shuffle, repeat (`off`/`all`/`one`), and catalog browsing.
- **Aggregated `/music-player` Hub**: Unified player page linked from the `Music` navigation dropdown aggregating albums, releases, DJ mixes, event sets, and HD videos.
- **Tracklist & Interactive Cue Points (`MixTracklist.js` & `src/lib/mixPlayerUtils.js`)**: Accepts structured `cuePoints` arrays (`{ time, title, artist, recordLabel }`) or raw timestamped tracklist text (`"00:00 Artist - Title [Label]"`). Clicking any track row or timeline cue marker invokes `AudioContext.seekToCue()` to jump directly to that timestamp (even when starting playback on a non-active mix).
- **Pre-Computed Waveform Visualization (`WaveformScrubber.js` & `scripts/generate-waveform.mjs`)**: Loads lightweight `waveform.json` peak payloads (`{ version: 1, duration, bins, peaks }`) with in-memory caching and renders an interactive SVG bar waveform with played/hover states, cue pins, and graceful fallback when `waveform.json` is not present. Generate `waveform.json` locally with `node scripts/generate-waveform.mjs <input.mp3> [output/waveform.json]`.
- **Standardized Clean-Filename Direct Downloads (`src/data/mediaConfig.js`)**: All S3-hosted audio and video download links use `getTrackDownloadProps()`, `buildCleanDownloadFilename()`, `sanitizeDownloadFilename()`, and idempotent `buildEdgeDownloadUrl()` to deliver clean, human-readable filenames via CloudFront `?download=1&filename=...` headers and `<a download>` attributes.
