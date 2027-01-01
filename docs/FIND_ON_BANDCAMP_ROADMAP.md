# Find on Bandcamp — Roadmap & Architecture

This document specifies the three-phase enhancement roadmap for **Find on Bandcamp** (`/dj-tools/find-on-bandcamp`), Natural Selection's Bandcamp-first music purchasing tool built to help listeners and DJs buy music directly while maximizing payouts and discovery for independent artists and labels.

---

## Current Architecture (v1 Baseline)

* **Engine**: `naturalselection-site/src/lib/playlistToCrate.js`
  * Extracts public Spotify, Apple Music, and SoundCloud playlists, albums, and single songs, plus manual tracklists (up to 100 tracks).
  * Verifies track availability across Bandcamp, Beatport, Traxsource, iTunes / Apple, Qobuz, 7digital, Bleep, optional Amazon PA-API, and MusicBrainz release/artist URL relations.
  * Detects Bandcamp's server-side anti-bot Client Challenge and falls back cleanly to verified store links + direct browser Bandcamp search links.
* **API**: `naturalselection-site/src/app/api/dj-tools/find-on-bandcamp/route.js` (+ optional `/beatport-cart`).
* **UI**: `naturalselection-site/src/components/PlaylistToCrateTool.js` with availability filters, Fast-Buy Queue, Batch Open Tabs, local bought tracking, and Bandcamp-first CSV/M3U/text exports.

---

## Phase 1: Higher Bandcamp Match Rates, Artist/Label Discovery & Direct-Support Impact (No API Key Required) *(Implemented)*

Focuses on dramatically improving Bandcamp match rates (especially when server-side Bandcamp search is bot-challenged), surfacing artist/label storefronts, and making direct artist support tangible for buyers.

### 1.1 Songlink / Odesli Cross-Platform Resolution
* Add `lookupTrackOnOdesli(track, runtimeState)` using the free public Odesli API (`https://api.song.link/v1-alpha.1/links?url=...`) for tracks with Spotify, Apple Music, or SoundCloud source URLs.
* Resolves direct verified Bandcamp links (`linksByPlatform.bandcamp.url`) and fallback store links (`itunes`, `amazonStore`, etc.) without triggering Bandcamp's HTML search challenge.
* Includes polite pacing, in-memory caching, and graceful 429/rate-limit short-circuiting.

### 1.2 Record Label Bandcamp Storefronts & Custom Domains via MusicBrainz
* Expand `lookupTrackStoreLinksOnMusicBrainz` to request `inc=url-rels+labels` on matched releases.
* Extract the release's **Record Label** name and ID, and fetch the label's `url-rels` (cached by `labelId`) to uncover official **Label Bandcamp storefronts** (`bandcampLabel`)—crucial for electronic, hip-hop, and indie music where releases live on label pages rather than artist pages.
* Detect custom Bandcamp domains (e.g., `rel.type === 'bandcamp'` or `bandcamp.com` hosts) and populate `track.label` from MusicBrainz when Beatport does not provide a label.
* Preserve artist/label Bandcamp storefront metadata (`bandcampArtistUrl`, `bandcampLabelUrl`) separately on tracks so even if a specific track is only verified on another store, buyers can still follow or support the artist/label directly on Bandcamp.

### 1.3 Smart "Buy Full Release" Grouping & Multi-Track Album Detection
* Detect when 2+ tracks in a playlist belong to the same album/EP or share the same Bandcamp release URL.
* Surface a **"Multi-Track Releases on Bandcamp"** callout so buyers can purchase the complete release instead of individual tracks (saving money for buyers while increasing full-release sales for artists and labels).

### 1.4 Direct-Support Impact Summary & Bandcamp Friday Awareness
* Display a concise **Direct Artist Support** banner in the crate summary highlighting Bandcamp's ~82–85% direct artist/label revenue share (~93% on Bandcamp Fridays) and rough streaming-equivalent impact for the matched Bandcamp tracks.
* Add automatic **Bandcamp Friday** detection (`getBandcampFridayInfo`) that highlights when Bandcamp Friday is today or coming up within the next 7 days.

### 1.5 "By Artist & Label" View, Storefront Fallback Pills & Open Database Contribution
* Add a **Tracklist / By Artist & Label** view toggle in the workspace so buyers can see matched artists and labels grouped with their Bandcamp storefront links and track counts—turning single-track lookups into long-term Bandcamp followers and catalog discovery.
* Show a **"Support Artist/Label on Bandcamp ↗"** pill on tracks that are only verified on other stores when we found the artist's or label's Bandcamp page.
* For tracks not yet matched on Bandcamp, include a subtle **"Add link on MusicBrainz ↗"** deep link so artists, labels, and fans can permanently add the Bandcamp URL to the open music database.

### 1.6 Shareable "Find on Bandcamp" Buy-List Link
* Add a one-click **"Share Buy List"** button (copies `/dj-tools/find-on-bandcamp?url=...`) so DJs, radio hosts, playlist curators, artists, and labels can link directly to a Bandcamp-first purchase list from mix descriptions and social bios.

---

## Phase 2: Expanded Input Sources, Saved Crates & Progressive Deep Enrichment *(Implemented)*

Focuses on supporting every way listeners and DJs collect tracklists, plus removing batch-size enrichment ceilings.

### 2.1 Progressive / Streaming Enrichment (Beyond 12-Track Deep Cap)
* Stream track results progressively (SSE or client-batched background enrichment) so large 25–100 track playlists render immediately and continue resolving MusicBrainz + Odesli Bandcamp links across all tracks.

### 2.2 Expanded Input Sources
* **YouTube & YouTube Music** playlists and video URLs.
* **Discogs** release and wantlist URLs.
* **File Drop-In**: Drag-and-drop `.m3u`, `.csv`, Shazam CSV exports, and Rekordbox / Serato / Traktor history text files.

### 2.3 Named Saved Crates & Bandcamp Friday Wishlist
* Persist multiple named crates in `localStorage` (e.g., *"Bandcamp Friday Wishlist"*, *"Saturday Club Set"*) with purchase progress tracking across sessions.
* Highlight **version/remix confidence** (Exact Mix vs. Album/EP vs. Artist Storefront) and surface **physical edition** (Vinyl / CD / Cassette) and lossless format badges when available.

---

## Phase 3: Artist & Label Self-Service Directory, Embeds & Agent API *(Implemented)*

Focuses on empowering independent artists, labels, and curators to actively connect their catalogs to buyers.

### 3.1 Verified Artist & Label Link Submissions
* Provide a lightweight artist/label submission flow for linking custom Bandcamp domains or brand-new underground releases not yet indexed in MusicBrainz/Odesli.

### 3.2 Embeddable "Buy This Mix / Playlist on Bandcamp" Badge & Widget
* Generate copy-pasteable HTML/Markdown badges and compact embed cards for DJ mix pages, radio show archives, and artist websites that link directly into Find on Bandcamp.

### 3.3 Open JSON / MCP Endpoint
* Expose Find on Bandcamp resolution as a clean API / MCP tool so AI agents and music apps can turn any playlist or tracklist into a Bandcamp-first purchase list.
