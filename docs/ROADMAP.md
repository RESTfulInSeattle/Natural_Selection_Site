# Active Development Roadmap & Specifications

This document tracks upcoming architectural features, UI components, and domain integrations across the three web properties.

---

## 1. Site-Wide S3 Music Player & Transport Expansion
> Detailed architecture, S3 bucket setup, and content inventory: [MUSIC_PLAYER_PLAN.md](./MUSIC_PLAYER_PLAN.md), [S3_BUCKET_GUIDE.md](./S3_BUCKET_GUIDE.md), & [MEDIA_INVENTORY.md](./MEDIA_INVENTORY.md)

- [x] **AWS S3 Audio Streaming Migration**:
  - Initial DJ mix streaming and artwork delivery via legacy AWS S3 bucket `clayton-the-chemist-dj-mixes` in `us-west-2` (`src/data/djMixes.js`).
  - Native browser HTTP Range (`206 Partial Content`) seeking support and high-performance audio streaming.
  - Integrated with global top-bar transport (`NavbarTransport.js`) and persistent audio engine (`AudioContext.js`).
- [ ] **Unified S3 Bucket Cutover (`natural-selection-media`)**:
  - Complete migration of all 7 legacy mixes into `natural-selection-media` (`us-west-2`), populate album/EP tracklists in `src/data/albums.js` and `src/data/claytonReleases.js`, and retire `clayton-the-chemist-dj-mixes`.
  - Add `/mastering` Spotify playlist integration per `MEDIA_INVENTORY.md`.
- [x] **Top-Bar Transport & Library Controls**:
  - Upgraded `NavbarTransport.js` with idle launcher state, Previous/Next track controls, dynamic source links, and `TopLibraryDrawer.js` (`Browse Library`, `Up Next`, `On This Page`).
  - Upgraded `AudioContext.js` with queue management, shuffle, repeat (`off`/`all`/`one`), auto-advance on `ended`, and route-level track registration.
- [x] **Page-by-Page S3 Media & DSP Integration**:
  - **`/dj-services`**: Replaced Mixcloud embeds with S3-hosted sample mixes (`DJServicesMixes.js`) for Disco, 80s, 90s, and Top 40.
  - **`/music`**: Added `AlbumPlayerCard.js` & `StreamingPlatformLinks.js` for *The Soul Purpose* (2004) and *Songs From The Soul City* (2007) with SoundCloud, Spotify, Apple Music, and Amazon Music links (ready for individual track filenames in `src/data/albums.js`).
  - **`/clayton-the-chemist`**: Added S3 collection cards (*Introspectral EP*, *Any Means EP*) and Amazon Music links to `ClaytonReleases.js`, plus queue actions to `TabbedDJMixes.js`.
  - **`/` (Home)**: Added `HomeFeaturedListen.js` quick-listen strip feeding the global player.
  - **`/publishing`**: Retained embedded SoundCloud player per `MEDIA_INVENTORY.md`.
- [x] **Aggregated Music Player Page (`/music-player`)**:
  - Added `Music Player` to the `Music` navigation dropdown (`Navigation.js`) and built `/music-player` (`AggregatedMusicPlayer.js`) aggregating all catalog tracks, collections, filters, search, and live queue.
- [x] **Next-Gen Mix Player Feature Expansion**:
  - Implemented interactive cue points and timestamped tracklist seek navigation (`MixTracklist.js`, `src/lib/mixPlayerUtils.js`, and `AudioContext.js` `seekToCue` with pending-seek support on metadata load) across `AudioPlayer.js` and `/music-player` (`AggregatedMusicPlayer.js`).
  - Added interactive SVG waveform rendering via pre-computed `waveform.json` peaks (`WaveformScrubber.js` with in-memory caching, cue marker pins, keyboard scrubbing, and graceful timeline fallback) plus a Node.js generator CLI (`scripts/generate-waveform.mjs`).
  - Standardized direct download triggers with clean, filesystem-safe filenames (`getTrackDownloadProps`, `buildCleanDownloadFilename`, `sanitizeDownloadFilename`, and idempotent `buildEdgeDownloadUrl` in `src/data/mediaConfig.js`) across all S3-hosted audio and video components.

---

## 2. Interactive Slideshow Components
- [x] **Event Photos Slideshow & Experience Gallery (`naturalselectiondeejaying.com`)**:
  - Implemented via `TabbedEventGallery.js` component and dynamic filesystem loader `src/lib/djGallery.js`.
  - Organizes event photos across Weddings (`💒`), Corporate Events (`🏢`), Nightclubs (`🎵`), and Races & Festivals (`🏃`).
  - Automatically reads and formats images dynamically from `public/images/pages/dj-services/[category]/` without code changes.
  - Interactive modal lightbox with smooth backdrop blur, counter indicators, and title overlay captions.
  - Full mobile touch-swipe gesture support and keyboard accessibility (`ArrowLeft`, `ArrowRight`, `Escape`).
  - Empty state fallback with drop-in folder path instructions.
- [ ] **Thank You Cards Slideshow (`naturalselectiondeejaying.com`)**:
  - Dedicated gallery showcasing handwritten client thank-you cards, notes, and letters.
- [x] **Gigs & Performance Photography Slideshow (`claytonthechemist.com`)**:
  - Performance photography across notable club appearances, festival stages, and DJ booths (`PhotoSlideshow.js`).
- [ ] **Flyers & Archival Release Artwork Slideshow (`claytonthechemist.com`)**:
  - Vintage flyers, event posters, and album artwork from 2003–present.

---

## 3. Verified Yelp Reviews Integration (`naturalselectiondeejaying.com`)
- [x] **Client Testimonial Showcase**:
  - Implemented via `YelpReviewsGallery.js` and `src/data/yelpReviews.js` on `/dj-services` with 5-star ratings, client quotes, reviewer names, dates, and direct links to verify on [Natural Selection on Yelp](https://www.yelp.com/biz/natural-selection-seattle).
- [ ] **Structured Data SEO Enhancement**:
  - Add `Review` / `AggregateRating` schema.org JSON-LD markup for rich search snippets.

---

## 4. Audio Engineering, Mastering & Acoustic Consultation Section (`naturalselectionmusic.com`)
- [x] **Acoustics & Engineering Routes (`/acoustics`, `/acoustics/apartment-monitor-placement`, `/acoustics/subwoofer-design-study`)**:
  - Implemented dedicated acoustics overview and deep-dive technical case studies covering room acoustics, studio monitor placement, event sound optimization, and custom PA subwoofer enclosure design.

---

## 5. Multi-Domain Routing & Middleware
- [ ] **Next.js Host Middleware**:
  - Map incoming request `Host` headers (`naturalselectionmusic.com`, `naturalselectiondeejaying.com`, `claytonthechemist.com`) to property-specific layouts, SEO titles, and home landing pages.

---

## 6. Future Development: CloudFront CDN & Content Distribution Best Practices
> Full technical specifications and cutover steps: [S3_BUCKET_GUIDE.md](./S3_BUCKET_GUIDE.md)

While the initial rollout serves media directly from `https://natural-selection-media.s3.us-west-2.amazonaws.com`, future infrastructure development will introduce **Amazon CloudFront** and production content distribution best practices:

- [ ] **CloudFront Distribution & Custom Domain (`media.naturalselectionmusic.com`)**:
  - Provision an ACM TLS certificate (`us-east-1`) and CloudFront distribution in front of `natural-selection-media` (`us-west-2`), pointing `NEXT_PUBLIC_MEDIA_BASE_URL` to `https://media.naturalselectionmusic.com`.
- [ ] **Origin Access Control (OAC) & Private S3 Origin**:
  - Enable CloudFront OAC, restrict the S3 bucket policy strictly to the CloudFront distribution ARN, and re-enable **`Block all public access: ON`** on `natural-selection-media`.
- [ ] **Edge Caching & Range Request Optimization**:
  - Enable HTTP/2 & HTTP/3 delivery, cache `HTTP 206 Partial Content` byte ranges at global edge POPs, enable Brotli/Gzip compression for `waveform.json` / manifest JSON, and standardize long-lived `Cache-Control: public, max-age=31536000, immutable` headers.
- [ ] **Edge Response Headers & Clean Download Delivery**:
  - Add a CloudFront Response Headers Policy (CORS + security headers) and a lightweight CloudFront Function / query-parameter rule (`?download=1`) so cross-origin downloads return `Content-Disposition: attachment; filename="..."` with clean human-readable filenames.

---

## 7. Dig This DJ Crate Discovery Platform (`/dj-tools/dig-this`)
> Detailed multi-phase roadmap & technical specifications: [DIG_THIS_ROADMAP.md](./DIG_THIS_ROADMAP.md)

- [x] **Core Crate Discovery Engine (v1)**:
  - MusicBrainz, iTunes, and Deezer metadata aggregation (`src/lib/digThis.js`, `src/app/api/dj-tools/dig-this/route.js`, `src/components/DigThisTool.js`).
  - Record label imprint & catalog number lookup, verified Bandcamp links, DJ store searches, 30s audio previews, and one-click chain-digging.
- [x] **Phase 1 — Core DJ Crate-Digging Upgrades**:
  - **BPM, Tempo Range & BPM Counter Integration**: Fetch track BPM from Deezer's track endpoint, compute ±6% / ±8% turntable & CDJ mix windows plus half/double-time bridges, and add a direct link to `/dj-tools/bpm-counter`.
  - **Producer, Remixer, Alias & Sample Lineage**: Expand MusicBrainz relations (`artist-rels`, `recording-rels`, `aliases`) to surface remixers, producers, featured artists, aliases, and WhoSampled/sampling lookup paths.
  - **Session Crate Bag & Exports**: Client-side persistent Crate Bag (`localStorage`) with add/remove from any track or release card, copy tracklist, CSV export, and M3U export.
  - **Dig Trail Breadcrumbs**: Interactive rabbit-hole breadcrumb trail allowing DJs to jump back to earlier tracks in a chain-dig session.
  - **Expanded Underground Portals**: Add WhoSampled, NTS Radio, MixesDB, and RateYourMusic deep-search links alongside Bandcamp, Discogs, Beatport, Traxsource, Juno, and 1001Tracklists.
- [x] **Phase 2 — BYOK (Bring Your Own Key) AI Crate Partner**:
  - Stateless `/api/dj-tools/dig-this/ai` proxy supporting OpenAI, Anthropic, Google Gemini, and custom OpenAI-compatible endpoints (OpenRouter, Ollama).
  - Client-only key storage (`sessionStorage` / `localStorage`, never stored or logged server-side).
  - AI digging modes grounded in live `digData`: "Before & After" transition planner, natural-language Vibe/Room search, Label & Scene liner notes, and Crate Bag gap analyzer.
- [x] **Phase 3 — MCP Server & Agent Skills Exposure**:
  - Remote Streamable HTTP MCP JSON-RPC 2.0 endpoint (`/api/mcp/dig-this`) exposing `search_tracks`, `dig_track`, `build_crate_links`, and `dig_label_catalog`.
  - Downloadable `SKILL.md` Agent Skill (`/dj-tools/dig-this/skill.md`) and in-app "Connect Your AI Agent" configuration drawer for Claude Desktop, Cursor, Antigravity, and Codex.

---

## 8. Find on Bandcamp (`/dj-tools/find-on-bandcamp`)
*(Renamed and refocused from "Playlist to Crate"; `/dj-tools/playlist-to-crate` redirects cleanly to `/dj-tools/find-on-bandcamp` preserving `?url=`. See [`docs/FIND_ON_BANDCAMP_ROADMAP.md`](./FIND_ON_BANDCAMP_ROADMAP.md) for the full 3-phase roadmap.)*

- [x] **Streaming Input Support (Playlists, Albums & Single Songs)**:
  - Accepts public Spotify playlists, albums, and tracks (`open.spotify.com/playlist|album|track/...`, `spotify:playlist|album|track:...`), Apple Music playlists, albums, and songs (`music.apple.com/.../playlist|album|song/...` and `?i=<songId>`), SoundCloud sets and tracks, plus direct manual song/tracklist entry.
  - Preserves Spotify/Apple Music track artists on titles containing dashes (e.g., remix, re-rub, or original mix suffixes) while still splitting `Artist - Track` for SoundCloud channel uploads and manual tracklists.
- [x] **Bandcamp-First Discovery with Verified Fallback Stores**:
  - Prioritizes Bandcamp tracks, releases/albums, and artist Bandcamp storefronts (`src/lib/playlistToCrate.js`, `src/app/api/dj-tools/find-on-bandcamp/route.js`) so more of every purchase goes directly to independent labels and artists.
  - Uses open MusicBrainz release and artist URL relations alongside store lookups across Beatport, Traxsource, iTunes / Apple, Qobuz, 7digital, Amazon Music, Bleep, and Discogs.
  - Gracefully detects Bandcamp's server-side anti-bot Client Challenge (short-circuiting redundant blocked requests) and surfaces direct 1-click **Search Bandcamp** browser links alongside verified fallback store links.
- [x] **Bandcamp-First Workspace & Queue UX**:
  - Availability filters (**All**, **On Bandcamp**, **Other Stores Only**, **Not Found**), release-level Bandcamp callout banners for albums, 1-click Fast-Buy Queue, Batch Open Tabs, optional Beatport Partner API v4 cart sync, local bought tracking, and Bandcamp-first CSV/M3U/text exports.

---

## 9. Agentic Music Discovery Hub (`/dj-tools/agents`)
> Detailed multi-phase roadmap: [AGENTIC_MUSIC_DISCOVERY_ROADMAP.md](./AGENTIC_MUSIC_DISCOVERY_ROADMAP.md)

- [x] **Unified MCP Server, Open Discovery Manifests & CC0 Dataset**:
  - Streamable HTTP JSON-RPC 2.0 server at `/api/mcp/music-discovery` combining Dig This, Find on Bandcamp, and composite tools (`dig_and_find_on_bandcamp`, `extract_mix_tracklist`, `explore_label_tree`, `build_set_crate`).
  - Machine-readable manifests (`/.well-known/mcp.json`, `/llms.txt`, `/llms-full.txt`, `/dj-tools/agents/plugin.json`), downloadable `SKILL.md` guides, live MCP playground, and CORS-enabled CC0 Bandcamp directory feed (`/api/open-data/bandcamp-directory.json`).
