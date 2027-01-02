# Natural Selection - Web Platform & AI-First SDLC

A unified Next.js 16, React 19, and Tailwind CSS v4 web platform powering three distinct web properties for Dave Clayton's **Natural Selection** brand, built and maintained with an **AI-First Software Development Life Cycle (AI-First SDLC)**.

This repository transitions a 20+ year web presence (founded October 2003 as static HTML, later WordPress, then Hugo) into a tested, CloudFront/S3-backed modern web application with interactive audio streaming, DJ tools, and open agentic music discovery endpoints.

---

## The Three Web Properties

### 1. `naturalselectionmusic.com` - Label, Mastering, Publishing & Acoustics
- **Music Releases (`/music`)**: Catalog showcase (*The Soul Purpose*, *Songs From The Soul City*) with S3/CloudFront streaming via `AlbumPlayerCard` and DSP links (SoundCloud, Spotify, Apple Music, Amazon Music).
- **Audio Mastering (`/mastering`)**: Mastering services, analog/digital chain details, delivery specs (MP3, WAV, FLAC, Apple Lossless, Redbook CD), and technical deep-dive articles (`/mastering/streaming-loudness-normalization`).
- **Publishing & Licensing (`/publishing`)**: Interactive sync licensing catalog (`PublishingCatalog`) with ASCAP IDs, inline streaming, downloads, and pre-populated licensing request emails.
- **Acoustics & Sound Engineering (`/acoustics`)**: Room acoustics, studio monitor placement (`/acoustics/apartment-monitor-placement`), event sound tuning, and custom PA/subwoofer engineering case studies (`/acoustics/subwoofer-design-study`).
- **Aggregated Music Player (`/music-player`)**: Unified site-wide catalog player with source filters, search, collections, queue management, shuffle, and repeat.
- **Admin Media Studio (`/musicadmin`)**: Authenticated upload and analytics dashboard (restricted to `naturalselectionmusic.com`) with direct-to-S3 audio/video uploads and listening/DJ tool stats.

### 2. `naturalselectiondeejaying.com` - Event DJ Services & DJ Tools
- **DJ Services (`/dj-services`)**: Tabbed experience covering Image Gallery (`TabbedEventGallery` backed by dynamic filesystem discovery in `src/lib/djGallery.js`), S3-hosted Sample DJ Mixes (`DJServicesMixes`), Equipment specs, Event Planner, and verified Yelp reviews (`YelpReviewsGallery`).
- **DJ Tools Hub (`/dj-tools`)**:
  - **Dig This (`/dj-tools/dig-this`)**: Crate discovery engine aggregating MusicBrainz, iTunes, and Deezer (labels, catalog numbers, BPM mix windows, credits, aliases, Crate Bag exports, BYOK AI Crate Partner, and MCP server).
  - **BPM Counter (`/dj-tools/bpm-counter`)**: Tap-tempo BPM counter (default focus on Tap Beat with instant Spacebar tapping), turntable/CDJ pitch calculator, virtual pitch fader, Beat FX delay timings, Web Audio click audition, and crate scratchpad.
  - **Find on Bandcamp (`/dj-tools/find-on-bandcamp`)**: Bandcamp-first discovery tool converting Spotify, Apple Music, SoundCloud, YouTube, Discogs links, or `.m3u`/`.csv`/`.txt` tracklists into direct-to-artist buy lists with release grouping, direct payout impact, verified fallback stores, and community directory submissions.
  - **Agentic Music Discovery Hub (`/dj-tools/agents`)**: Unified Streamable HTTP MCP server (`/api/mcp/music-discovery`), live JSON-RPC 2.0 playground, downloadable `SKILL.md` skills, `plugin.json`, `/.well-known/mcp.json`, `/llms.txt`, and CC0 open Bandcamp directory feed.

### 3. `claytonthechemist.com` - Artist Portfolios
- **Clayton The Chemist (`/clayton-the-chemist`)**: Tabbed artist portfolio with genre-tabbed S3/CloudFront DJ mixes (`TabbedDJMixes`), HD video sets (`VideoPlayerCard`), releases, performance photo slideshow (`PhotoSlideshow`), and EPK.
- **Clayton & Fulcrum (`/clayton-and-fulcrum`)**: Dedicated duo archive with Episode 1-4 S3 mixes, releases, photo gallery, and press profile.

---

## Repository Structure

```
Natural_Selection_Site/
├── .github/
│   └── workflows/
│       └── ci.yml                 # CI Quality Gate (ESLint + Vitest coverage + Next.js build)
├── docs/                          # Single source of truth for all technical documentation
│   ├── ARCHITECTURE.md            # System architecture, routing, APIs & subsystems
│   ├── TESTING_STRATEGY.md        # Testing standards, Vitest gates & best practices
│   ├── DEVELOPMENT_GUIDE.md       # Local setup, scripts, ESLint/Tailwind conventions
│   ├── CONTENT_GUIDE.md           # Markdown CMS frontmatter & image conventions
│   ├── AUDIO_STREAMING.md         # AudioContext engine, S3/CloudFront streaming & player UX
│   ├── AWS_SECURE_MEDIA_PLATFORM.md # CloudFront OAC, WAF & FinOps security architecture
│   ├── ADMIN_UPLOAD_AND_STATS.md  # /musicadmin auth, presigned uploads & analytics
│   ├── MUSIC_PLAYER_PLAN.md       # Site-wide music player & transport design
│   ├── S3_BUCKET_GUIDE.md         # S3 bucket structure, CORS & CloudFront cutover
│   ├── MEDIA_INVENTORY.md         # Media catalog inventory & metadata reference
│   ├── DIG_THIS_ROADMAP.md        # Dig This crate discovery roadmap & MCP specs
│   ├── FIND_ON_BANDCAMP_ROADMAP.md # Find on Bandcamp 3-phase roadmap
│   ├── AGENTIC_MUSIC_DISCOVERY_ROADMAP.md # Unified MCP, llms.txt & open data roadmap
│   ├── ROADMAP.md                 # Cross-property active roadmap
│   └── MIGRATION_HISTORY.md       # 2003-present migration timeline
├── legacy/                        # Archived WordPress & Hugo assets (isolated from runtime)
├── naturalselection-site/         # Active Next.js 16 application package
│   ├── content/                   # Markdown CMS (pages/ and blog/)
│   ├── public/                    # Static assets (images/, documents/, favicons)
│   ├── src/
│   │   ├── app/                   # Next.js App Router pages, API routes & MCP endpoints
│   │   ├── components/            # Reusable React 19 UI components
│   │   ├── context/               # Global React contexts (AudioContext)
│   │   ├── data/                  # Media catalogs, mixes, directory & review data
│   │   └── lib/                   # Core logic, stores, S3 client, auth & MCP servers
│   ├── test/                      # Vitest + Testing Library unit, API & component suites
│   ├── eslint.config.mjs          # ESLint 9 flat configuration
│   ├── next.config.mjs            # Next.js configuration
│   └── vitest.config.mjs          # Vitest & V8 coverage threshold configuration
├── agents.md                      # AI coding agent instructions & copywriting rules
├── CONTRIBUTING.md                # Contribution workflow, commit standards & PR checklist
├── package.json                   # Root script proxy (dev, lint, test, verify, build)
└── README.md                      # Project overview (this file)
```

---

## Quickstart & Verification

Prerequisites: **Node.js 24.x** (`>= 22.22.2`) and **npm 10+**.

All scripts can be run from the **repository root** (or inside `naturalselection-site/`):

```bash
# Install dependencies (inside naturalselection-site/)
npm --prefix naturalselection-site install

# Start local development server with Turbopack (http://localhost:3000)
npm run dev

# Run ESLint (ESLint 9 Flat Config)
npm run lint
npm run lint:fix

# Run Vitest unit, API, and component tests
npm test
npm run test:watch
npm run test:coverage

# Run full CI quality gate locally (lint + test:coverage + production build)
npm run verify

# Build and run production bundle
npm run build
npm start
```

---

## Documentation Index

### Core Engineering & Operations
- [Technical Architecture (`docs/ARCHITECTURE.md`)](./docs/ARCHITECTURE.md)
- [Testing Standards & Strategy (`docs/TESTING_STRATEGY.md`)](./docs/TESTING_STRATEGY.md)
- [Developer Guide & Workflows (`docs/DEVELOPMENT_GUIDE.md`)](./docs/DEVELOPMENT_GUIDE.md)
- [Content Management Guide (`docs/CONTENT_GUIDE.md`)](./docs/CONTENT_GUIDE.md)
- [Contributing & PR Checklist (`CONTRIBUTING.md`)](./CONTRIBUTING.md)
- [AI Agent Guidelines (`agents.md`)](./agents.md)

### Media, Cloud & Analytics
- [Audio Streaming Architecture (`docs/AUDIO_STREAMING.md`)](./docs/AUDIO_STREAMING.md)
- [AWS Secure Media Platform (`docs/AWS_SECURE_MEDIA_PLATFORM.md`)](./docs/AWS_SECURE_MEDIA_PLATFORM.md)
- [Admin Upload & Listening Stats (`docs/ADMIN_UPLOAD_AND_STATS.md`)](./docs/ADMIN_UPLOAD_AND_STATS.md)
- [S3 Bucket & CloudFront Guide (`docs/S3_BUCKET_GUIDE.md`)](./docs/S3_BUCKET_GUIDE.md)
- [Music Player Plan (`docs/MUSIC_PLAYER_PLAN.md`)](./docs/MUSIC_PLAYER_PLAN.md)
- [Media Inventory (`docs/MEDIA_INVENTORY.md`)](./docs/MEDIA_INVENTORY.md)

### Feature Roadmaps & History
- [Active Development Roadmap (`docs/ROADMAP.md`)](./docs/ROADMAP.md)
- [Dig This Roadmap (`docs/DIG_THIS_ROADMAP.md`)](./docs/DIG_THIS_ROADMAP.md)
- [Find on Bandcamp Roadmap (`docs/FIND_ON_BANDCAMP_ROADMAP.md`)](./docs/FIND_ON_BANDCAMP_ROADMAP.md)
- [Agentic Music Discovery Roadmap (`docs/AGENTIC_MUSIC_DISCOVERY_ROADMAP.md`)](./docs/AGENTIC_MUSIC_DISCOVERY_ROADMAP.md)
- [Migration History (`docs/MIGRATION_HISTORY.md`)](./docs/MIGRATION_HISTORY.md)

---

## License & Attribution

All music, audio mastering materials, acoustical designs, and branding are © 2003-Present Dave Clayton / Natural Selection. All rights reserved.
