# Full-Featured Music Player & Site-Wide Media Plan

## 1. Executive Summary

This document defines the architecture, UI/UX design, data model, page-by-page integration, and phased implementation plan for upgrading the Natural Selection audio experience into a **full-featured, site-wide music player** with **transport and library controls in the top navigation bar**, powered by **AWS S3** as the central media storage layer.

### Core Objectives
1. **Always-Accessible Top Transport & Library Bar**: Expand `NavbarTransport.js` inside `Navigation.js` into a persistent top-bar transport and library controller—available both during active playback and in an idle quick-launch state.
2. **Unified AWS S3 Media Engine (`natural-selection-media` -> Future CloudFront CDN)**: Retire the legacy `clayton-the-chemist-dj-mixes` bucket in favor of a brand-neutral `natural-selection-media` bucket (`us-west-2`) with free visitor downloads enabled across all hosted media (`downloadable: true`). Direct S3 (`https://natural-selection-media.s3.us-west-2.amazonaws.com`) is used initially via `NEXT_PUBLIC_MEDIA_BASE_URL`, with **Amazon CloudFront** (`https://media.naturalselectionmusic.com`), OAC, and edge content-distribution best practices planned as the next infrastructure phase. See [S3_BUCKET_GUIDE.md](./S3_BUCKET_GUIDE.md) and [MEDIA_INVENTORY.md](./MEDIA_INVENTORY.md).
3. **Every Page Contributes to the Player**: Ensure each major route offers native S3 tracks, mixes, or albums directly into the global player and queue while preserving uninterrupted playback across route transitions.
4. **External Streaming Platform Parity**: On `/music` and `/clayton-the-chemist` (Releases), pair native S3 playback with direct links (and optional embeds) for **SoundCloud**, **Spotify**, **Apple Music**, and **Amazon Music**.
5. **Aggregated `/music-player` Hub**: Add a dedicated **Music Player** entry to the `Music` navigation dropdown that aggregates every playable album, release, DJ mix, event mix, and licensing track in one searchable, filterable player interface.

---

## 2. Current State vs. Target Architecture

### 2.1 Current Implementation Inventory
- **State Engine (`naturalselection-site/src/context/AudioContext.js`)**: Single persistent `<audio>` element supporting single-track playback (`playTrack`, `pauseTrack`, `togglePlayPause`, `seek`, `skip`, `setVolume`, `toggleMute`, `setPlaybackRate`, `closePlayer`) and Media Session metadata. **Gap**: No queue, previous/next track navigation, shuffle/repeat, auto-advance on `ended`, or route-contributed track registration.
- **Top Transport (`naturalselection-site/src/components/NavbarTransport.js` & `Navigation.js`)**: Mounted at the top of the viewport next to the brand logo. **Gap**: Returns `null` when `currentTrack` is `null` (so users cannot open a library or start music from the navbar), lacks Previous/Next buttons, lacks Shuffle/Repeat, lacks a Queue/Library drawer, and hardcodes the track link to `/clayton-the-chemist#dj-mixes`.
- **DJ Services (`naturalselection-site/src/app/dj-services/page.js`)**: Uses four `MixcloudPlayer` iframe embeds (`Natural Selection Disco`, `Natural Selection 80s`, `Natural Selection 90s`, `Natural Selection Top 40`). **Gap**: Not connected to S3 or the site's top transport bar.
- **Music (`naturalselection-site/src/app/music/page.js`)**: Displays *The Soul Purpose* and *Songs from the Soul City* via stacked SoundCloud, Spotify, and Apple Music iframes. **Gap**: No S3-hosted audio tracks for the global player, and no **Amazon Music** links.
- **Clayton the Chemist (`naturalselection-site/src/components/ClaytonTabs.js`, `TabbedDJMixes.js`, `ClaytonReleases.js`)**: `TabbedDJMixes` already streams 7 S3 mixes from `src/data/djMixes.js` (`House`, `Drum & Bass`, `Funk & Soul`). `ClaytonReleases.js` currently offers `all`, `spotify`, `apple`, and `soundcloud` embeds only. **Gap**: Releases lack S3-hosted versions and Amazon Music links; DJ Mixes lack queue-all / cue-point tracklists / waveform display.
- **Publishing (`naturalselection-site/src/app/publishing/page.js`)**: Displays a SoundCloud playlist iframe and 10 ASCAP track cards without native S3 playback.

### 2.2 Target System Architecture

```mermaid
flowchart TB
    subgraph S3 ["AWS S3 Media Storage (+ Optional CloudFront CDN)"]
        S3Mixes["clayton-the-chemist/dj-mixes/"]
        S3Releases["clayton-the-chemist/releases/"]
        S3DJ["dj-services/sample-mixes/"]
        S3Albums["music/albums/"]
        S3Pub["publishing/musica-de-ns/"]
    end

    subgraph DataLayer ["Unified Catalog Data Layer (src/data/)"]
        Catalog["mediaCatalog.js<br/>(Aggregated Search, Filters, Collections)"]
        MixData["djMixes.js"]
        DJData["djServicesMixes.js"]
        AlbumData["albums.js"]
        RelData["claytonReleases.js"]
        PubData["publishingTracks.js"]
        MixData & DJData & AlbumData & RelData & PubData --> Catalog
    end

    subgraph Engine ["Global Audio Engine (src/context/AudioContext.js)"]
        HTMLAudio["Persistent HTML5 Audio + MediaSession API"]
        QueueState["Queue, Index, Shuffle, Repeat, History, PageContext"]
    end

    subgraph TopBar ["Top Navigation & Player Controls (Navigation.js)"]
        Transport["NavbarTransport.js<br/>(Play/Pause, Prev/Next, Seek +/-10s, Scrubber, Vol, Speed)"]
        Drawer["TopLibraryDrawer.js<br/>(Tabs: Up Next Queue | Browse Library | On This Page)"]
    end

    subgraph Pages ["Route Contributions & Aggregated Hub"]
        P_Home["/ (Featured Spotlight)"]
        P_DJ["/dj-services (S3 Event Mixes)"]
        P_Music["/music (Albums S3 + SC/Spotify/Apple/Amazon)"]
        P_Clayton["/clayton-the-chemist (Mixes + S3 Releases + DSPs)"]
        P_Pub["/publishing (ASCAP S3 Audition Tracks)"]
        P_Hub["/music-player (Aggregated Full-Featured Player)"]
    end

    S3 --> DataLayer
    DataLayer --> Engine
    Engine <--> TopBar
    Pages -->|Play / Queue / Register Page Tracks| Engine
    TopBar -->|Deep Link| P_Hub
```

---

## 3. Top-Bar Transport & Library Controls Design

The top navigation bar (`Navigation.js`) remains the single persistent home for playback across every route, styled with the site's frosted-glass aesthetic (`bg-white/80 dark:bg-[#07090d]/78 backdrop-blur-xl`).

### 3.1 Dual-Mode Top Bar (`NavbarTransport.js`)

| Mode | Trigger Condition | Visible Controls |
| :--- | :--- | :--- |
| **Idle / Compact Launcher** | `currentTrack === null` | Compact pill button beside the logo: **Music Icon + "Player & Library" + Track Count Badge** + Quick-Play button (starts featured/last mix) + Drawer toggle chevron. Never hides completely (`return null` is removed). |
| **Active Transport Mode** | `currentTrack !== null` | Full compact transport bar right of the logo: Play/Pause, Previous Track, Rewind (-10s), Track Artwork + Title + Source/Collection subtitle (links dynamically to `currentTrack.sourceRoute` or `/music-player`), Forward (+10s), Next Track, Interactive Scrubber (`currentTime / duration`), Volume/Mute popover, Library/Queue Drawer toggle button, and Close (`×`) button (returns to Idle Launcher). |

### 3.2 Transport Controls Specification
- **Play / Pause**: Primary frosted glass circular button with loading spinner and error badge states.
- **Previous / Next Track**: Skips within the active `queue`. If `currentTime > 3` seconds on a short track (or `> 10` seconds on a long DJ mix), `Previous` restarts the current track before moving to the prior track.
- **Skip Back / Forward (`-10s` / `+10s`)**: Preserved for scrub convenience on 60–90 minute DJ mixes (desktop/tablet inline; accessible in drawer/mobile bar on small viewports).
- **Scrubber & Time Readout**: Click/drag seek bar with hover timestamp preview and `elapsed / total` formatted via `MM:SS` or `H:MM:SS`.
- **Playback Modes & Speed**: Accessible directly in the expanded transport popover or `/music-player` (Shuffle, Repeat `Off / All / One`, Playback Speed `1x / 1.25x / 1.5x`).
- **Volume Control**: Mute toggle button with hover/click vertical or horizontal volume slider popover so navbar width stays uncluttered.

### 3.3 Top Library & Queue Drawer (`TopLibraryDrawer.js`)
Clicking the **Library / Queue** button in the top transport opens a glassmorphic dropdown panel anchored directly beneath `<nav>` (desktop: `max-w-2xl` floating panel; mobile: full-width slide-down sheet):

1. **Tab 1 — Up Next (Queue)**:
   - Displays active track ("Now Playing") and upcoming queue items.
   - Controls: **Shuffle**, **Repeat (`Off / All / One`)**, **Clear Queue**, remove individual track, move up/down, click any item to play immediately.
2. **Tab 2 — Browse Library**:
   - Instant search input (`title`, `artist`, `album`, `genre`, `mood`).
   - Category pills: `All`, `Albums`, `Clayton Mixes`, `Clayton Releases`, `DJ Services`, `Publishing`.
   - Each row shows small S3 artwork, title, duration/type badge, **Play Now**, and **+ Queue** action.
3. **Tab 3 — On This Page**:
   - Context-aware list of tracks/collections offered by the route the user is currently viewing (e.g., on `/dj-services` shows the 4 event mixes with a one-click **"Queue All Page Tracks"** button).
4. **Footer Action Bar**:
   - **"Open Full Music Player →"** button linking straight to `/music-player`.

---

## 4. Global Audio Engine & Unified Media Schema

### 4.1 Upgrading `AudioContext.js`
Extend `AudioProvider` while keeping all existing `useAudio()` exports backward-compatible (`AudioPlayer.js` and existing tests continue to work without breakage):

```javascript
// Extended AudioContext state
{
  // Existing state
  currentTrack, isPlaying, isLoading, currentTime, duration,
  volume, isMuted, playbackRate, audioError,

  // New queue & library state
  queue,              // Array<MediaTrack>
  queueIndex,         // number (-1 when empty)
  shuffle,            // boolean
  repeatMode,         // 'off' | 'all' | 'one'
  pageCollection,     // { title: string, route: string, tracks: MediaTrack[] } | null
  isLibraryOpen,      // boolean (controls TopLibraryDrawer)

  // New actions
  playCollection,     // (tracks, startIndex = 0, meta = {}) => void
  addToQueue,         // (trackOrTracks) => void
  playNextInQueue,    // (track) => void
  removeFromQueue,    // (index) => void
  moveQueueItem,      // (fromIndex, toIndex) => void
  clearQueue,         // () => void
  nextTrack,          // () => void
  prevTrack,          // () => void
  toggleShuffle,      // () => void
  cycleRepeatMode,    // () => void
  registerPageTracks, // (collectionMeta) => void
  setLibraryOpen,     // (open: boolean) => void
}
```

#### Key Behavioral Rules
- **Auto-Advance on `ended`**:
  - If `repeatMode === 'one'`, seek to `0` and replay.
  - Otherwise advance to next track in `queue` (or random non-repeating index if `shuffle === true`).
  - At end of queue: wrap to index `0` if `repeatMode === 'all'`, or pause cleanly if `repeatMode === 'off'`.
- **Smart `playTrack(track)`**: If `playTrack(track)` is called without an explicit queue context and the track is not already in `queue`, append/replace cleanly or load its parent collection if provided so Next/Previous always work intuitively.
- **Media Session API**: Register `previoustrack`, `nexttrack`, `seekto`, `seekbackward`, `seekforward`, `play`, and `pause` handlers, updating `navigator.mediaSession.setPositionState` when `duration > 0`.
- **Keyboard Shortcuts (Global, when focus is not inside `<input>`/`<textarea>`)**: `Space` (play/pause when player active), `Shift+ArrowRight` (next track), `Shift+ArrowLeft` (previous track).

### 4.2 Unified Media Schema (`src/data/mediaCatalog.js`)

```javascript
/**
 * @typedef {Object} ExternalLinks
 * @property {string} [soundcloud]
 * @property {string} [spotify]
 * @property {string} [appleMusic]
 * @property {string} [amazonMusic]
 */

/**
 * @typedef {Object} CuePoint
 * @property {number} time        // Seconds into mix
 * @property {string} title       // Track title
 * @property {string} [artist]    // Track artist
 */

/**
 * @typedef {Object} MediaTrack
 * @property {string} id
 * @property {string} mixTitle          // Backward-compatible display title
 * @property {string} artistName
 * @property {string} [albumTitle]
 * @property {number} [trackNumber]
 * @property {string} sourceSection     // 'music' | 'dj-services' | 'clayton-mixes' | 'clayton-releases' | 'publishing'
 * @property {string} sourceRoute       // e.g. '/music', '/dj-services', '/clayton-the-chemist#releases'
 * @property {string} mediaType         // 'album-track' | 'single' | 'ep-track' | 'dj-mix' | 'event-mix' | 'licensing'
 * @property {string} genre
 * @property {string} [mood]
 * @property {string} [description]
 * @property {number} [durationSeconds] // Optional pre-populated duration for lists
 * @property {string} mp3Url            // Primary CloudFront / S3 stream URL
 * @property {string} artworkUrl        // CloudFront / S3 cover artwork URL
 * @property {string} [waveformUrl]     // Optional precomputed waveform.json URL
 * @property {string} downloadUrl       // Direct free download URL (enabled for all published S3 items)
 * @property {boolean} downloadable     // true (all S3-hosted tracks/mixes are cleared for free visitor download)
 * @property {CuePoint[]} [cuePoints]   // Optional timestamped tracklist for DJ mixes
 * @property {ExternalLinks} [externalLinks]
 */
```

---

## 5. Page-by-Page Integration Plan

Every route contributes content to the unified S3 player and maintains continuous playback across navigation.

### 5.1 DJ Services (`/dj-services` — `src/app/dj-services/page.js`)
- **Change**: Replace the four `MixcloudPlayer` iframe widgets (`Natural Selection Disco`, `Natural Selection 80s`, `Natural Selection 90s`, `Natural Selection Top 40`) with **S3-backed `AudioPlayer` cards** sourced from `src/data/djServicesMixes.js`.
- **Player Contribution**:
  - Registers the 4 event sets as `pageCollection` ("DJ Services — Sample Event Mixes").
  - Adds a **"Play All Event Mixes"** and **"Queue All"** header control above the 4 mix cards.
  - Each card supports instant S3 HTTP Range seeking, artwork display, and download (if enabled).
  - Keeps `MixcloudPlayer` exported in `MusicPlayers.js` only if backward compatibility is needed for tests/legacy, while `/dj-services` uses S3 exclusively.

### 5.2 Music (`/music` — `src/app/music/page.js`)
- **Albums Featured**:
  1. **The Soul Purpose** (Clayton and Fulcrum)
  2. **Songs From The Soul City** (Clayton and Fulcrum)
- **Dual Experience (Native S3 + External Streaming DSPs)**:
  - **Primary Native S3 Album Player (`AlbumPlayerCard.js`)**:
    - Displays album cover artwork (from S3), release metadata, **"Play Album"**, **"+ Queue Album"**, and per-track **Free Download** buttons, plus an interactive numbered tracklist.
    - Clicking any track loads the full album into `AudioContext.queue` starting at that track so the album plays continuously in the top transport bar while the user browses the site.
  - **External Platform Action Bar (`StreamingPlatformLinks.js`)**:
    - Prominent, cleanly styled links/buttons under each album for all four requested platforms:
      - **SoundCloud** (Playlist `296341` / `300979`)
      - **Spotify** (Album `35mVsGO3cS1LAL0PlwfIkg` / `2HI8vZKInuaab67WDTtidl`)
      - **Apple Music** (Album `49523137` / `256424222`)
      - **Amazon Music** (Album URLs to be supplied — see Section 9)
    - Optional collapsible **"Show Embedded Platform Players"** accordion/tabs so users can either stream directly via S3 or switch to an embedded Spotify/Apple/SoundCloud/Amazon player if preferred, without heavy stacked iframes slowing initial page load.

### 5.3 Clayton the Chemist (`/clayton-the-chemist` — `ClaytonTabs.js`, `TabbedDJMixes.js`, `ClaytonReleases.js`)
- **DJ Mixes Tab (`TabbedDJMixes.js`)**:
  - Retains the genre tabs (`House`, `Drum & Bass`, `Funk & Soul`) backed by `src/data/djMixes.js`.
  - Enhances each genre tab with **"Play All [Genre]"** / **"+ Add to Queue"**, optional collapsible **Tracklist & Cue Points** (clicking a track seeks directly to its timestamp in the mix), and optional **Waveform Progress Bar** (rendered from S3 `waveform.json`).
- **Releases Tab (`ClaytonReleases.js`)**:
  - Adds a primary **S3 Releases Player** section (`Introspectral EP (2023)`, `Original Songs`, `Remixes & Edits`) where tracks stream directly from S3 into the top transport & queue.
  - Updates platform filter tabs in `ClaytonReleases.js` from `['all', 'spotify', 'apple', 'soundcloud']` to **`['s3', 'all', 'spotify', 'apple', 'soundcloud', 'amazon']`** (or a unified card layout featuring **Play in S3 Player** + direct **SoundCloud / Spotify / Apple Music / Amazon Music** buttons and embeds).

### 5.4 Music Menu Dropdown & Aggregated Player Page (`/music-player`)
- **Navigation Update (`naturalselection-site/src/components/Navigation.js`)**:
  - Update `musicItems` to include the new aggregated player route:
    ```javascript
    const musicItems = [
      { name: 'Music Player', href: '/music-player' },
      { name: 'Natural Selection Music', href: '/music' },
      { name: 'Clayton the Chemist', href: '/clayton-the-chemist' },
      { name: 'Music Publishing', href: '/publishing' },
    ];
    ```
  - Automatically appears in both the desktop `Music` dropdown and the mobile `Music Sections` drawer.
- **Aggregated Music Player Page (`src/app/music-player/page.js` + `src/components/AggregatedMusicPlayer.js`)**:
  - **Now Playing Hero Stage**: Large album/mix artwork, active track title, artist, collection badge, full transport controls, waveform/scrubber, playback speed, shuffle/repeat, cue-point tracklist (when playing a mix), and external DSP links (`SoundCloud`, `Spotify`, `Apple Music`, `Amazon Music`) when applicable.
  - **Catalog Aggregation & Faceted Filtering**:
    - **Source Tabs**: `All Catalog`, `Albums` (*The Soul Purpose*, *Songs From The Soul City*), `Clayton Mixes`, `Clayton Releases`, `DJ Services Mixes`, `Publishing`.
    - **Secondary Filters**: Genre / Mood pills + real-time search input.
    - **Bulk Queue Actions**: `"Play Filtered"`, `"Shuffle All"`, `"Add Filtered to Queue"`.
  - **Collection Cards + Unified Track List**: Switchable between **Collection Grid** (grouped by album/EP/series) and **All Tracks Table** (dense, sortable list).
  - **Live Queue Panel**: Side-by-side (desktop) or collapsible panel showing `Up Next` with reorder/remove/clear controls.
  - **URL Query Deep-Linking**: Supports `/music-player?source=music&collection=the-soul-purpose` so any page or top-bar link can open the aggregated player pre-filtered to a specific section or album.

### 5.5 Additional Page Contributions (`/publishing`, `/mastering`, `/`)
- **Publishing (`/publishing`)**: Upgrade the 10 listed ASCAP catalog tracks (*No Reason Why ft Moqita*, *Loving the Sunshine ft Moqita*, *Beautiful World ft Moqita*, etc.) so each card has a **Play / + Queue** button streaming its S3 audio version directly into the top player, alongside its mood label and ASCAP ID.
- **Home (`/`)**: Add a sleek **"Listen Now — Featured Catalog"** strip linking featured S3 tracks from *Natural Selection Music*, *DJ Services*, and *Clayton The Chemist* directly to `playTrack()` and `/music-player`.
- **Mastering (`/mastering`)** *(Phase 2 / Optional)*: Add an **A/B Mastering Comparison Card** powered by S3 (`Unmastered` vs. `Mastered` synchronized toggle inside the player) to showcase mastering clarity.

---

## 6. Phased Implementation Plan

### Phase 1: Data Schema, Catalog & S3 Media Preparation
- **Deliverables**:
  - Confirm S3 bucket layout and upload new media assets per [S3_BUCKET_GUIDE.md](./S3_BUCKET_GUIDE.md).
  - Create modular catalog files in `naturalselection-site/src/data/`:
    - `djServicesMixes.js` (Disco, 80s, 90s, Top 40)
    - `albums.js` (*The Soul Purpose*, *Songs From The Soul City* + DSP links)
    - `claytonReleases.js` (*Introspectral EP*, *Original Songs*, *Remixes & Edits* + DSP links)
    - `publishingTracks.js` (10 ASCAP licensing tracks)
    - `mediaCatalog.js` (unified registry, search, filter, and collection helpers)
  - Add CloudFront domain (if configured) to `naturalselection-site/next.config.mjs` `images.remotePatterns`.

### Phase 2: Global Audio Engine & Top-Bar Transport / Library Controls
- **Deliverables**:
  - Upgrade `src/context/AudioContext.js` with `queue`, `queueIndex`, `shuffle`, `repeatMode`, `nextTrack`, `prevTrack`, `playCollection`, `addToQueue`, `playNextInQueue`, `removeFromQueue`, `moveQueueItem`, `clearQueue`, `registerPageTracks`, and auto-advance on `ended`.
  - Upgrade `src/components/NavbarTransport.js` to support both **Idle Launcher** and **Active Full Transport** states with Previous/Next, dynamic source links, volume popover, and library drawer trigger.
  - Create `src/components/TopLibraryDrawer.js` with **Up Next**, **Browse Library**, and **On This Page** tabs.
  - Update `src/components/Navigation.js` to include `Music Player` (`/music-player`) in `musicItems` and support the drawer container cleanly.

### Phase 3: Page-Level S3 Integrations
- **Deliverables**:
  - **`/dj-services`**: Replace the 4 `MixcloudPlayer` components with S3-backed `AudioPlayer` cards + "Play All Event Mixes" button (`src/app/dj-services/page.js`).
  - **`/music`**: Add `AlbumPlayerCard.js` and `StreamingPlatformLinks.js` (SoundCloud, Spotify, Apple Music, **Amazon Music** + optional embed toggle) for *The Soul Purpose* and *Songs From The Soul City* (`src/app/music/page.js`, `src/components/MusicPlayers.js`).
  - **`/clayton-the-chemist`**: Update `ClaytonReleases.js` with S3 releases + Amazon Music support; enhance `TabbedDJMixes.js` & `AudioPlayer.js` with `+ Queue`, optional cue points, and optional waveform visualization.
  - **`/publishing` & `/`**: Wire S3 play/queue triggers for publishing tracks and a featured listening strip on `/`.

### Phase 4: Aggregated `/music-player` Hub
- **Deliverables**:
  - Create `src/app/music-player/page.js` and `src/components/AggregatedMusicPlayer.js`.
  - Implement Now Playing Stage, Source/Genre/Search filters, Collection Grid & Track Table, Queue Panel, and URL query parameter deep-linking.

### Phase 5: Advanced Player Features (Waveforms & Cue Points)
- **Deliverables**:
  - Pre-compute `waveform.json` peak files for long DJ mixes and render interactive canvas/SVG waveform scrubbers in `AudioPlayer.js` and `AggregatedMusicPlayer.js`.
  - Add timestamped `cuePoints` tracklists for DJ mixes with active-track highlighting and click-to-seek.

### Phase 6: Testing, Coverage & Documentation Sync
- **Deliverables**:
  - Update and expand Vitest suites in `naturalselection-site/test/` to maintain the repository's $\ge 90\%$ line coverage requirement (`npm run test:coverage`).
  - Update `AudioContext.test.jsx`, `NavbarTransport.test.jsx`, `Navigation.test.jsx`, `ClaytonComponents.test.jsx`, `pages.test.jsx`, and add unit tests for `mediaCatalog.js`, `TopLibraryDrawer.js`, `AlbumPlayerCard.js`, and `/music-player`.
  - Run `npm run lint`, `npm run test:coverage`, and `npm run build`.

---

## 7. Verification & Testing Checklist

| Test Area | Key Scenarios to Verify |
| :--- | :--- |
| **`AudioContext`** | Queue initialization, `nextTrack` / `prevTrack` (including restart-current-track threshold), `shuffle`, `repeatMode` (`off`/`all`/`one`) on `ended`, `addToQueue`, `removeFromQueue`, `moveQueueItem`, MediaSession `nexttrack`/`previoustrack`. |
| **`NavbarTransport` & `TopLibraryDrawer`** | Renders idle launcher when `currentTrack` is `null`; switches to active transport when playing; opens/closes Library Drawer; switches between `Up Next`, `Browse Library`, and `On This Page` tabs; filters/searches tracks; dispatches play & queue actions. |
| **`Navigation`** | `Music` dropdown and mobile menu include `Music Player` linking to `/music-player`. |
| **Page Integrations** | `/dj-services` renders 4 S3 players instead of Mixcloud; `/music` renders S3 album players + SoundCloud, Spotify, Apple Music, and Amazon Music links; `/clayton-the-chemist` Releases tab includes S3 versions + Amazon Music; `/publishing` cards trigger S3 playback. |
| **`/music-player`** | Aggregates all catalog sections; filters by source/genre/search; deep-links via `?collection=`; plays and queues tracks continuously. |
| **Quality Gates** | `npm run lint` passes with 0 errors; `npm run test:coverage` meets thresholds ($\ge 90\%$ lines/statements/functions, $\ge 85\%$ branches); `npm run build` succeeds. |

---

## 8. Assets & Metadata Checklist

All existing catalog metadata and `[TBD]` placeholders for missing audio files, artwork, tracklists, and Amazon Music / DSP links are tracked in **[MEDIA_INVENTORY.md](./MEDIA_INVENTORY.md)**. Once those placeholders are filled in and uploaded to `natural-selection-media`, Phase 1 implementation can proceed immediately.
