# Dig This — DJ Crate Discovery Roadmap & Architecture

This document specifies the three-phase enhancement roadmap for **Dig This** (`/dj-tools/dig-this`), Natural Selection's DJ crate-digging and music discovery engine.

---

## Current Architecture (v1 Baseline)

* **Engine**: `naturalselection-site/src/lib/digThis.js`
  * Aggregates MusicBrainz (recordings, releases, labels, artists, URL relations, tags), iTunes Search/Lookup (artwork, 30s previews, copyright fallback), and Deezer (related artists, preview fallback).
  * Builds verified and search-based links for Bandcamp, Discogs, Beatport, Traxsource, Juno Download, 1001Tracklists, SoundCloud, Spotify, and Apple Music.
* **API**: `naturalselection-site/src/app/api/dj-tools/dig-this/route.js` (`GET ?mode=search|dig`).
* **UI**: `naturalselection-site/src/components/DigThisTool.js` with candidate switching, 30s audio preview playback, section tabs, recent history (`localStorage`), and chain-digging.

---

## Phase 1: Core DJ Crate-Digging Upgrades (No API Key Required)

Focuses on practical booth and prep-workflow upgrades that work out of the box for every DJ.

### 1.1 BPM, Mix Range & Tempo Bridges
* Fetch full track details from Deezer (`GET https://api.deezer.com/track/{id}`) when a Deezer track match is found to extract `bpm`, `duration`, and `gain`.
* Compute DJ-ready tempo helpers when BPM is available:
  * **±6% and ±8% pitch mix window** (e.g. `124 BPM → 116.6–131.4 BPM at ±6%`)
  * **Half-time (0.5×) & double-time (2×)** crossover targets
* Provide a one-click **"Open in BPM Counter"** link (`/dj-tools/bpm-counter`) from the Active Dig header for tracks without catalog BPM metadata or live vinyl auditioning.

### 1.2 Producer, Remixer, Collaborator & Alias Lineage
* Expand MusicBrainz `recording` lookups (`inc=releases+artist-credits+tags+artist-rels+recording-rels`) and `artist` lookups (`inc=url-rels+release-groups+tags+aliases`).
* Extract structured **Credits & Lineage**:
  * Remixers, producers, mixers, engineers, and featured performers (each with a one-click **Dig** button and Bandcamp/Discogs search).
  * **Artist Aliases** (e.g., Richard D. James, Polygon Window, AFX) so DJs can dig side projects and white-label pseudonyms.
* Surface a dedicated **"Credits, Aliases & Samples"** panel/tab alongside Bandcamp, Artist, Label, and Similar Artists.

### 1.3 Expanded Underground Discovery Portals
* Add DJ-focused discovery & tracklist portals to `buildCrateDigLinks`:
  * **WhoSampled** — Sample, remix, and cover lineage
  * **NTS Radio** — Underground radio show tracklists
  * **MixesDB** — Deep club, rave, and archive setlists
  * **RateYourMusic** — Community genre & sub-style charts

### 1.4 Session "Crate Bag" & Exports
* Persistent client-side Crate Bag (`localStorage` key `ns-dig-this-crate`) with a collapsible drawer/bar showing saved tracks.
* Add **"+ Crate"** / **"In Crate ✓"** toggle buttons on:
  * Active Dig spotlight track
  * Artist top tracks
  * Label catalog releases
* One-click crate exports:
  * **Copy Tracklist** (plain text `Artist - Title [Label] (BPM)`)
  * **Download CSV** (columns: Artist, Title, Album, Label, Year, BPM, Tags, Bandcamp URL, Discogs URL)
  * **Download M3U** (standard `#EXTM3U` / `#EXTINF` crate sheet)

### 1.5 Interactive "Dig Trail" Breadcrumbs
* Track the active chain-dig path during the session (`Track A → Artist B → Track C`) so DJs exploring rabbit holes can step back to any previous node in one click.

---

## Phase 2: BYOK (Bring Your Own Key) AI Crate Partner

Adds an opt-in AI digging assistant where users supply their own LLM API key so there are zero server-side LLM costs and full user privacy.

### 2.1 Security & Provider Architecture
* Supported providers:
  * **OpenAI** (`gpt-4o-mini`, `gpt-4o`, custom model)
  * **Anthropic** (`claude-3-5-sonnet-latest`, `claude-3-5-haiku-latest`, custom model)
  * **Google Gemini** (`gemini-2.5-flash`, `gemini-2.5-pro`, custom model)
  * **OpenAI-Compatible** (OpenRouter, Groq, local Ollama, etc.)
* Key handling:
  * Stored strictly in browser storage (`sessionStorage` by default, optional `localStorage` opt-in).
  * Passed per-request via `x-llm-api-key` header to a stateless Next.js proxy (`POST /api/dj-tools/dig-this/ai`).
  * Never persisted, cached, or logged on the server.

### 2.2 AI Digging Modes
* **Before & After Transition Planner**: Suggests 3 warm-up lead-in tracks, 3 peak follow-ups, and 3 left-field pivots grounded in the active track's metadata—rendered as clickable **Dig** cards that resolve real links and audio previews.
* **Natural-Language Vibe / Room Search**: Converts DJ prompts (e.g., *"122 BPM dusty Chicago deep house for a 2am room"*) into curated track recommendations linked directly into `Dig This`.
* **Label & Scene Liner Notes**: Concise historical/musical briefing on the active label, city/scene lineage, and sister imprints.
* **Crate Gap Analyzer**: Reviews the DJ's current **Crate Bag** and recommends bridge tracks to smooth BPM, energy, or genre transitions.

---

## Phase 3: MCP Server & Agent Skills Exposure

Exposes `Dig This` programmatically so DJs and developers can dig crates directly from external AI agents (Claude Desktop, Cursor, Antigravity, Codex, etc.).

### 3.1 Streamable HTTP MCP Server (`/api/mcp/dig-this`)
* Implements MCP JSON-RPC 2.0 (`initialize`, `tools/list`, `tools/call`) in Next.js App Router using the existing `src/lib/digThis.js` engine.
* Exposed MCP tools:
  * `search_tracks` — Search by song title and optional artist.
  * `dig_track` — Full deep crate dig (label, catalog #, credits, aliases, BPM, discography, similar artists, store/Bandcamp links).
  * `build_crate_links` — Generate verified/search URLs across Bandcamp, Discogs, Beatport, Traxsource, Juno, WhoSampled, NTS, and 1001Tracklists.
  * `dig_label_catalog` — Retrieve a record label's catalog releases and Bandcamp/Discogs links.

### 3.2 Downloadable Agent Skill (`SKILL.md`)
* Serve a ready-to-use `SKILL.md` at `/dj-tools/dig-this/skill.md` (with download button in the UI) instructing any agent how to call the Dig This API / MCP tools and assemble formatted DJ crates.
* Add an in-app **"Connect to AI Agents (MCP & Skills)"** drawer with copy-pasteable config snippets for Claude Desktop, Cursor, and Antigravity.
