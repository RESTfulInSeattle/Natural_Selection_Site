# Technical Architecture Specification

## Overview

The Natural Selection web platform is a unified Next.js 16 application engineered to power three distinct brand properties under Dave Clayton's Natural Selection umbrella:

1. **`naturalselectionmusic.com`** - Music label catalog, audio engineering and mastering, publishing & licensing representation, acoustic consultation, aggregated music player, and authenticated admin media studio.
2. **`naturalselectiondeejaying.com`** - Event, nightclub, and private DJ services, S3 sample sets, event photo galleries, verified Yelp reviews, and DJ tools (Dig This, BPM Counter, Find on Bandcamp, Agentic Music Discovery Hub).
3. **`claytonthechemist.com`** - Artist portfolio for Clayton The Chemist (and Clayton & Fulcrum), featuring DJ mix players, HD video sets, original releases, performance photography, and EPK.

---

## Technology Stack

| Layer | Technology | Version | Purpose |
| :--- | :--- | :--- | :--- |
| **Framework** | Next.js (App Router, Turbopack) | `16.0.7` | Hybrid static & server-side rendering, route handlers, asset optimization |
| **Runtime UI** | React | `19.0.0` | Component lifecycle, concurrent features, `useSyncExternalStore` |
| **Styling** | Tailwind CSS (PostCSS) | `v4` | Semantic design tokens, dark/light themes, responsive grid layouts |
| **Content CMS** | `gray-matter`, `remark`, `remark-html` | `^4` / `^15` / `^16` | Static Markdown parsing with YAML frontmatter |
| **Media & Storage** | AWS S3 + Amazon CloudFront | Cloud CDN | Audio/video streaming (`HTTP 206` range requests), cover artwork, dynamic catalog & stats JSON |
| **Testing & Coverage** | Vitest + Testing Library + V8 | `5.1` / `16.3` | Unit, API/MCP route, context, component & page tests with enforced coverage thresholds |
| **Quality & Linting** | ESLint (Flat Config) | `^9` | Static analysis, React 19 hook safety, Next.js core-web-vitals rules |
| **Agentic Protocols** | Streamable HTTP MCP (JSON-RPC 2.0) | `2025-03-26` | Open music discovery MCP servers, `/.well-known/mcp.json`, `/llms.txt`, `SKILL.md` |

---

## Directory Organization

```
Natural_Selection_Site/
├── .github/
│   └── workflows/
│       └── ci.yml                       # GitHub Actions CI gate (lint + test:coverage + build)
├── docs/                                # Comprehensive architectural & operational docs
│   ├── ARCHITECTURE.md                  # System design & component contracts (this file)
│   ├── TESTING_STRATEGY.md              # Testing standards, thresholds & debugging guide
│   ├── DEVELOPMENT_GUIDE.md             # Local workflows, env setup & coding conventions
│   ├── CONTENT_GUIDE.md                 # Markdown CMS & image conventions
│   ├── AUDIO_STREAMING.md               # AudioContext state machine & S3 streaming
│   ├── AWS_SECURE_MEDIA_PLATFORM.md     # FinOps (<$10/mo), CloudFront OAC/WAF & security
│   ├── ADMIN_UPLOAD_AND_STATS.md        # /musicadmin auth, uploads & analytics
│   ├── MUSIC_PLAYER_PLAN.md             # Top-bar player, library drawer & /music-player
│   ├── S3_BUCKET_GUIDE.md               # S3 bucket layout, naming, CORS & CloudFront
│   ├── MEDIA_INVENTORY.md               # Media metadata inventory
│   ├── DIG_THIS_ROADMAP.md              # Dig This crate discovery roadmap
│   ├── FIND_ON_BANDCAMP_ROADMAP.md      # Find on Bandcamp roadmap
│   ├── AGENTIC_MUSIC_DISCOVERY_ROADMAP.md # Unified MCP & open data roadmap
│   ├── ROADMAP.md                       # Active cross-property roadmap
│   └── MIGRATION_HISTORY.md             # 2003-present migration timeline
├── legacy/                              # Archived WordPress & Hugo assets (isolated from runtime)
├── naturalselection-site/               # Active Next.js 16 web application
│   ├── content/                         # Markdown CMS (pages/ and blog/)
│   ├── public/                          # Public assets (images/, documents/, favicons)
│   ├── src/
│   │   ├── app/                         # Next.js App Router pages, API routes & MCP endpoints
│   │   ├── components/                  # Modular React 19 UI components
│   │   ├── context/                     # Global React contexts (AudioContext.js)
│   │   ├── data/                        # Static catalogs, mixes, Bandcamp directory & reviews
│   │   └── lib/                         # Business logic, stores, S3 client, auth & MCP handlers
│   ├── test/                            # Vitest unit, API, component & page test suites
│   ├── eslint.config.mjs                # Native ESLint 9 flat configuration
│   ├── next.config.mjs                  # Next.js runtime configuration
│   ├── postcss.config.mjs               # Tailwind CSS v4 PostCSS configuration
│   └── vitest.config.mjs                # Vitest runner & V8 coverage threshold configuration
├── agents.md                            # AI coding agent ground-truth instructions
├── CONTRIBUTING.md                      # Contribution, commit & PR quality standards
├── package.json                         # Root script proxy (dev, lint, test, verify, build)
└── README.md                            # Project overview & documentation index
```

---

## Core Subsystems

### 1. Global Navigation, Transport Bar & Library Drawer
- **`Navigation.js`**: Responsive desktop navigation with brand dropdowns, mobile menu drawer, theme toggle, and persistent audio transport.
- **`NavbarTransport.js`**: Persistent top-bar transport synchronized across route changes with play/pause, +/-10s skip, previous/next track, scrubber, mute toggle, and library launcher.
- **`TopLibraryDrawer.js`**: Slide-down drawer offering `Browse Library`, `Up Next` queue reordering, and `On This Page` context tracks.

### 2. Audio State & Analytics Engine (`AudioContext.js`, `audioStatsStore.js`)
- Manages HTML5 audio playback, queue ordering, shuffle, repeat modes (`off`, `all`, `one`), playback rate, volume/mute state, and MediaSession API integration.
- Dynamically merges runtime uploads from `/api/media-catalog` with built-in catalog definitions (`src/data/mediaCatalog.js`).
- Reports play, heartbeat, download, and leave events to `/api/audio-stats`, persisted via AWS S3 (or Upstash Redis / local fallback).

### 3. Theme Engine (`ThemeProvider.js` & `globals.css`)
- Zero-flash dark/light mode using an inline `<head>` script in `src/app/layout.js` paired with `useSyncExternalStore`.
- Respects `prefers-color-scheme` and persists explicit selections in `localStorage` under `ns-theme`.

### 4. Content & Gallery Engines (`src/lib/content.js`, `src/lib/djGallery.js`)
- `content.js` parses YAML frontmatter and Markdown (`gray-matter`, `remark`, `remark-html`) and resolves relative image references to `/images/[pages|blog]/[slug]/`.
- `djGallery.js` scans `public/images/pages/dj-services/[category]` at render time across Weddings, Corporate Events, Nightclubs, and Races & Festivals for `TabbedEventGallery.js`.

### 5. DJ Tools & Agentic Music Discovery (`src/lib/digThis.js`, `src/lib/playlistToCrate.js`, `src/lib/musicDiscoveryMcp.js`)
- **Dig This**: Multi-source metadata aggregation (MusicBrainz, iTunes, Deezer) with BYOK LLM proxy (`/api/dj-tools/dig-this/ai`) and dedicated MCP server (`/api/mcp/dig-this`).
- **BPM Counter**: Deterministic tap-tempo timing, rolling average windows, turntable/CDJ pitch math, and Beat FX millisecond tables (`src/lib/bpmCounter.js`, `BPMCounterTool.js`).
- **Find on Bandcamp**: Multi-platform URL extraction (Spotify, Apple Music, SoundCloud, YouTube, Discogs), file imports (`.m3u`/`.csv`/`.txt`), curated + community Bandcamp storefront directory (`bandcampDirectory.js`, `bandcampDirectoryStore.js`), progressive deep enrichment (`/api/dj-tools/find-on-bandcamp/enrich`), and dedicated MCP server (`/api/mcp/find-on-bandcamp`).
- **Unified Discovery Hub**: Exposes all discovery & Bandcamp tools plus composite workflows (`dig_and_find_on_bandcamp`, `extract_mix_tracklist`, `explore_label_tree`, `build_set_crate`) via `/api/mcp/music-discovery`, `/.well-known/mcp.json`, `/llms.txt`, `/llms-full.txt`, and `/dj-tools/agents/plugin.json`.

### 6. Authenticated Admin Studio (`src/lib/adminAuth.js`, `src/lib/s3Client.js`, `AdminMusicStudio.js`)
- Domain-gated to `naturalselectionmusic.com` via `next/headers` host checks (returns `404` on sister domains).
- Supports signed session cookies, rate limiting, direct-to-S3 presigned PUT uploads, dynamic catalog overrides, and audio/DJ tool usage analytics.

---

## Application Routes

| Route | Primary Web Property | Functional Scope |
| :--- | :--- | :--- |
| `/` | Hub / All Properties | Brand portal, overview of label, DJ services, featured audio & artist links |
| `/about` | All Properties | Dave Clayton's background, history, and philosophy |
| `/music` | `naturalselectionmusic.com` | Music label releases, album audio cards & DSP links |
| `/music-player` | All Properties | Aggregated site-wide music player, filters, collections & live queue |
| `/mastering` | `naturalselectionmusic.com` | Audio mastering services, chain specs & delivery formats |
| `/mastering/streaming-loudness-normalization` | `naturalselectionmusic.com` | Technical guide on LUFS & streaming loudness normalization |
| `/publishing` | `naturalselectionmusic.com` | Interactive sync licensing catalog, ASCAP metadata & film credits |
| `/acoustics` | `naturalselectionmusic.com` | Room acoustics, event sound tuning & custom speaker consultation |
| `/acoustics/apartment-monitor-placement` | `naturalselectionmusic.com` | Studio monitor placement & room mode case study |
| `/acoustics/subwoofer-design-study` | `naturalselectionmusic.com` | Custom PA subwoofer enclosure design case study |
| `/dj-services` | `naturalselectiondeejaying.com` | Event gallery, sample DJ mixes, equipment, event planner & Yelp reviews |
| `/dj-tools` | `naturalselectiondeejaying.com` | DJ Tools hub with quick-launch widgets |
| `/dj-tools/dig-this` | `naturalselectiondeejaying.com` | Crate discovery engine, Crate Bag, BYOK AI partner & MCP drawer |
| `/dj-tools/bpm-counter` | `naturalselectiondeejaying.com` | Tap tempo BPM counter, pitch calculator, metronome & scratchpad |
| `/dj-tools/find-on-bandcamp` | `naturalselectiondeejaying.com` | Bandcamp-first playlist/album/song buy-list resolver (`/dj-tools/playlist-to-crate` redirects here) |
| `/dj-tools/agents` | All Properties | Agentic Music Discovery Hub, live MCP playground, skills & artist indexing |
| `/clayton-the-chemist` | `claytonthechemist.com` | Artist portfolio: DJ mixes, HD video sets, releases, photos & EPK |
| `/clayton-and-fulcrum` | `claytonthechemist.com` | Duo archive: Episode 1-4 mixes, releases, photos & press |
| `/contact` | All Properties | Unified inquiry and event booking pathways |
| `/musicadmin` | `naturalselectionmusic.com` | Authenticated media upload studio & analytics dashboard |

## API & Machine-Readable Endpoints

| Endpoint | Methods | Purpose |
| :--- | :--- | :--- |
| `/api/media-catalog` | `GET` | Public merged catalog of built-in and uploaded tracks/videos |
| `/api/audio-stats` | `GET`, `POST` | Live listener counts, play/download tracking & telemetry |
| `/api/musicadmin/auth` | `GET`, `POST`, `DELETE` | Admin login session management |
| `/api/musicadmin/tracks` | `GET`, `POST`, `DELETE` | Dynamic catalog track creation, editing & removal |
| `/api/musicadmin/upload-url` | `POST` | Presigned S3 upload URL generation for audio/video/artwork |
| `/api/musicadmin/stats` | `GET` | Aggregated audio & DJ tool analytics for the admin dashboard |
| `/api/dj-tools/dig-this` | `GET` | Track search, deep crate dig & label catalog lookup |
| `/api/dj-tools/dig-this/ai` | `POST` | Stateless BYOK LLM crate partner proxy (`Cache-Control: no-store`) |
| `/api/dj-tools/find-on-bandcamp` | `POST` | Playlist, album, song & tracklist Bandcamp-first resolution |
| `/api/dj-tools/find-on-bandcamp/enrich` | `POST` | Progressive batch deep enrichment for larger playlists |
| `/api/dj-tools/find-on-bandcamp/directory` | `GET`, `POST` | Search & submit verified independent Bandcamp storefronts |
| `/api/dj-tools/find-on-bandcamp/beatport-cart` | `POST` | Optional Beatport Partner API v4 cart list & batch-add proxy |
| `/api/dj-tools/stats` | `POST` | Anonymous DJ tool interaction tracking |
| `/api/mcp/music-discovery` | `GET`, `POST`, `OPTIONS` | Unified Streamable HTTP MCP JSON-RPC 2.0 server |
| `/api/mcp/find-on-bandcamp` | `GET`, `POST`, `OPTIONS` | Dedicated Find on Bandcamp MCP server |
| `/api/mcp/dig-this` | `GET`, `POST`, `OPTIONS` | Dedicated Dig This MCP server |
| `/api/open-data/bandcamp-directory.json` | `GET`, `OPTIONS` | CORS-enabled CC0 open-data Bandcamp directory feed |
| `/.well-known/mcp.json` | `GET` | Machine-readable MCP discovery manifest |
| `/llms.txt`, `/llms-full.txt` | `GET` | Concise and full LLM/agent documentation feeds |
| `/dj-tools/agents/plugin.json` | `GET` | Installable agent plugin manifest (`?download=1` supported) |
| `/dj-tools/{agents,find-on-bandcamp,dig-this}/skill.md` | `GET` | Downloadable Agent Skill Markdown specifications |
