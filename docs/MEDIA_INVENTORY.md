# Natural Selection — Media Catalog Inventory & Content Placeholders

This document captures **all existing audio, release, and streaming platform metadata** currently present in the codebase, paired with structured placeholders (`[TBD: ...]`) for the S3 media files, tracklists, artwork, and external DSP links needed to populate the unified music player.

> **Bucket Policy**: All S3 media hosted in the unified `natural-selection-media` bucket (served via `https://media.naturalselectionmusic.com`) will be **available for free visitor streaming and download** (`downloadable: true`). Only place tracks/mixes in S3 that are cleared for free visitor download.

---

## Status Legend
- ✅ **Existing in Codebase** — Verified in current source files
- 🔄 **Migrate to New Bucket** — Exists in legacy `clayton-the-chemist-dj-mixes` S3 bucket; copy to `natural-selection-media`
- ⏳ **Needs Asset / Link** — Placeholder waiting for audio file, artwork, tracklist, or DSP URL

---

## 1. Music Page (`/music`) — Natural Selection Albums

### 1.1 Album: *The Soul Purpose*
- **Artist**: Clayton and Fulcrum *(verify exact album artist credit)*
- **Release Year**: `[TBD: Year]`
- **S3 Folder Prefix**: `music/albums/the-soul-purpose/`
- **S3 Cover Artwork**: ⏳ `[TBD: music/albums/the-soul-purpose/artwork.jpg]`

#### External Streaming Links
| Platform | Status | Current ID / URL |
| :--- | :--- | :--- |
| **SoundCloud** | ✅ Existing | Playlist ID `296341` (`https://api.soundcloud.com/playlists/296341`) — `[TBD: Public SoundCloud URL]` |
| **Spotify** | ✅ Existing | Album ID `35mVsGO3cS1LAL0PlwfIkg` (`https://open.spotify.com/album/35mVsGO3cS1LAL0PlwfIkg`) |
| **Apple Music** | ✅ Existing | Album ID `49523137` (`https://music.apple.com/us/album/the-soul-purpose/49523137`) |
| **Amazon Music** | ⏳ Placeholder | `[TBD: Amazon Music Album URL]` |

#### Tracklist (S3 Streaming + Free Download)
| # | Track Title | Artist / Featuring | Duration | S3 Key (`music/albums/the-soul-purpose/...`) | Status |
| :---: | :--- | :--- | :---: | :--- | :---: |
| 01 | `[TBD: Track 01 Title]` | `[TBD]` | `[MM:SS]` | `01-[track-slug].mp3` | ⏳ |
| 02 | `[TBD: Track 02 Title]` | `[TBD]` | `[MM:SS]` | `02-[track-slug].mp3` | ⏳ |
| 03 | `[TBD: Track 03 Title]` | `[TBD]` | `[MM:SS]` | `03-[track-slug].mp3` | ⏳ |
| ... | *(Add remaining tracks as needed)* | | | | ⏳ |

---

### 1.2 Album: *Songs From The Soul City*
- **Artist**: Clayton and Fulcrum *(verify exact album artist credit)*
- **Release Year**: `[TBD: Year]`
- **S3 Folder Prefix**: `music/albums/songs-from-the-soul-city/`
- **S3 Cover Artwork**: ⏳ `[TBD: music/albums/songs-from-the-soul-city/artwork.jpg]`

#### External Streaming Links
| Platform | Status | Current ID / URL |
| :--- | :--- | :--- |
| **SoundCloud** | ✅ Existing | Playlist ID `300979` (`https://api.soundcloud.com/playlists/300979`) — `[TBD: Public SoundCloud URL]` |
| **Spotify** | ✅ Existing | Album ID `2HI8vZKInuaab67WDTtidl` (`https://open.spotify.com/album/2HI8vZKInuaab67WDTtidl`) |
| **Apple Music** | ✅ Existing | Album ID `256424222` (`https://music.apple.com/us/album/songs-from-the-soul-city/256424222`) |
| **Amazon Music** | ⏳ Placeholder | `[TBD: Amazon Music Album URL]` |

#### Tracklist (S3 Streaming + Free Download)
| # | Track Title | Artist / Featuring | Duration | S3 Key (`music/albums/songs-from-the-soul-city/...`) | Status |
| :---: | :--- | :--- | :---: | :--- | :---: |
| 01 | `[TBD: Track 01 Title]` | `[TBD]` | `[MM:SS]` | `01-[track-slug].mp3` | ⏳ |
| 02 | `[TBD: Track 02 Title]` | `[TBD]` | `[MM:SS]` | `02-[track-slug].mp3` | ⏳ |
| 03 | `[TBD: Track 03 Title]` | `[TBD]` | `[MM:SS]` | `03-[track-slug].mp3` | ⏳ |
| ... | *(Add remaining tracks as needed)* | | | | ⏳ |

---

## 2. DJ Services Page (`/dj-services`) — Sample Event Mixes

Currently rendered with `MixcloudPlayer` embeds in `naturalselection-site/src/app/dj-services/page.js`. These will be replaced by S3-backed player cards (`downloadable: true`).

| ID | Mix Title | Legacy Mixcloud URL | Genre / Event Focus | Description | Target S3 Key Prefix (`dj-services/sample-mixes/...`) | Artwork | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| `natural-selection-disco` | Natural Selection Disco | `https://www.mixcloud.com/ClaytontheChemist/natural-selection-disco/` | Disco / Nu-Disco | `[TBD: Description]` | `natural-selection-disco/audio.mp3` | `artwork.jpg` ⏳ | ⏳ |
| `natural-selection-80s` | Natural Selection 80s | `https://www.mixcloud.com/ClaytontheChemist/natural-selection-80s/` | 80s Classics / Retro | `[TBD: Description]` | `natural-selection-80s/audio.mp3` | `artwork.jpg` ⏳ | ⏳ |
| `natural-selection-90s` | Natural Selection 90s | `https://www.mixcloud.com/ClaytontheChemist/natural-selection-90s/` | 90s Hip-Hop / R&B / Pop | `[TBD: Description]` | `natural-selection-90s/audio.mp3` | `artwork.jpg` ⏳ | ⏳ |
| `natural-selection-top-40` | Natural Selection Top 40 | `https://www.mixcloud.com/ClaytontheChemist/natural-selection-top-40/` | Top 40 / Open Format | `[TBD: Description]` | `natural-selection-top-40/audio.mp3` | `artwork.jpg` ⏳ | ⏳ |

*Optional extras for each DJ Services mix:*
- `waveform.json` (`[TBD]`)
- `cuePoints` tracklist timestamps (`[TBD]`)

---

## 3. Clayton The Chemist Page (`/clayton-the-chemist`)

### 3.1 DJ Mixes Tab (`src/data/djMixes.js`)
These 7 mixes currently stream from the legacy bucket `clayton-the-chemist-dj-mixes.s3.us-west-2.amazonaws.com`. Migrate them into the new canonical `natural-selection-media` structure.

| Genre | ID | Mix Title | Artist Subtitle | Description | Legacy S3 Folder / Files | Target S3 Prefix (`clayton-the-chemist/dj-mixes/...`) | Cue Points / Waveform | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| House | `just-do-you` | Just Do You | Deep and Funky House | Nice deep, soulful, and funky flavors of house. | `Just Do You/Clayton the Chemist - Just Do You.mp3` & `.jpg` | `house/just-do-you/audio.mp3` & `artwork.jpg` | `[TBD]` | 🔄 |
| House | `purr-neitherworld-2024` | PURR Neitherworld 2024 | Deep and Funky House | Replay of Clayton's set for PURR's Neitherworld event in 2024. | `PURR Neitherworld 2024/Clayton The Chemist - PURR Neitherworld 2024.mp3` & `.JPG` | `house/purr-neitherworld-2024/audio.mp3` & `artwork.jpg` | `[TBD]` | 🔄 |
| House | `moments-of-gratitude` | Moments of Gratitude | Deep and Soulful House | Deep and Soulful romp through house music. | `Moments of Gratitude/Clayton the Chemist - Moments of Gratitude.mp3` & `.jpg` | `house/moments-of-gratitude/audio.mp3` & `artwork.jpg` | `[TBD]` | 🔄 |
| Drum & Bass | `in-the-lab-podcast-003` | In The Lab Podcast 003 | Drum & Bass | Soulful, deep, with rollers, reggae and dub influenced DnB. | `In The Lab Podcast 003/Clayton the Chemist - In The Lab Podcast 003.mp3` & `.jpg` | `drum-and-bass/in-the-lab-podcast-003/audio.mp3` & `artwork.jpg` | `[TBD]` | 🔄 |
| Drum & Bass | `sci-clone-tribute-mix` | Sci-Clone Tribute Mix | Drum & Bass | Sci Clone's catalog of Jazzy and Soulful DnB. | `Sci Clone Tribute Mix/Clayton The Chemist - Sci-Clone Mix.mp3` & `.jpg` | `drum-and-bass/sci-clone-tribute-mix/audio.mp3` & `artwork.jpg` | `[TBD]` | 🔄 |
| Funk & Soul | `sister-soul` | Sister Soul | Soul, Funk, RnB | Recorded for International Women's Day, a mix of classic soul and modern RnB. | `Sister Soul/Clayton the Chemist - Sister Soul.mp3` & `.jpg` | `funk-and-soul/sister-soul/audio.mp3` & `artwork.jpg` | `[TBD]` | 🔄 |
| Funk & Soul | `winchester-goose-set` | Winchester Goose Set | Funk & Soul | Clayton's set recorded at The Winchester Goose. | `Winchester Goose Set/Clayton the Chemist - Winchester Goose Set.mp3` & `.jpg` | `funk-and-soul/winchester-goose-set/audio.mp3` & `artwork.jpg` | `[TBD]` | 🔄 |

---

### 3.2 Releases Tab (`src/components/ClaytonReleases.js`)

#### Artist-Level Streaming Profiles
| Platform | Status | Existing Profile / URL |
| :--- | :--- | :--- |
| **Spotify Artist** | ✅ Existing | `https://open.spotify.com/artist/5JakVmGiAB3D9RRqkXn2PZ` (ID: `5JakVmGiAB3D9RRqkXn2PZ`) |
| **Apple Music Artist** | ✅ Existing | `https://music.apple.com/us/artist/clayton-the-chemist/942054999` (ID: `942054999`) |
| **SoundCloud Profile** | ✅ Existing | `https://soundcloud.com/claytonthechemist` |
| **Bandcamp** | ✅ Existing (in EPK) | `https://claytonthechemist.bandcamp.com/` |
| **Amazon Music Artist** | ⏳ Placeholder | `[TBD: Amazon Music Artist URL]` |

#### Release Collections & Tracks (S3 + DSP Links)

##### A. *Introspectral EP (2023)*
- **S3 Prefix**: `clayton-the-chemist/releases/introspectral-ep-2023/`
- **Cover Artwork**: ⏳ `[TBD: artwork.jpg]`
- **External Links**:
  - SoundCloud Playlist: ✅ `1614946756` (`https://api.soundcloud.com/playlists/soundcloud%3Aplaylists%3A1614946756`) — `[TBD: Public URL]`
  - Spotify: ⏳ `[TBD: Spotify EP/Album URL]`
  - Apple Music: ⏳ `[TBD: Apple Music EP/Album URL]`
  - Amazon Music: ⏳ `[TBD: Amazon Music EP/Album URL]`
- **Tracks**:
  | # | Track Title | Duration | S3 Key | Status |
  | :---: | :--- | :---: | :--- | :---: |
  | 01 | `[TBD: Track 01]` | `[MM:SS]` | `01-[track-slug].mp3` | ⏳ |
  | 02 | `[TBD: Track 02]` | `[MM:SS]` | `02-[track-slug].mp3` | ⏳ |
  | ... | *(Add remaining EP tracks)* | | | ⏳ |

##### B. *Original Songs*
- **S3 Prefix**: `clayton-the-chemist/releases/original-songs/`
- **Cover Artwork**: ⏳ `[TBD: artwork.jpg or per-track artwork]`
- **External Links**:
  - SoundCloud Playlist: ✅ `19050410`
  - Spotify / Apple Music / Amazon Music: `[TBD: Single/Album links per track or artist playlist]`
- **Tracks**:
  | # | Track Title | Genre / Notes | Duration | S3 Key | DSP Links (SC / Spotify / Apple / Amazon) | Status |
  | :---: | :--- | :--- | :---: | :--- | :--- | :---: |
  | 01 | `[TBD: Original Track 01]` | `[TBD]` | `[MM:SS]` | `[track-slug].mp3` | `[TBD]` | ⏳ |
  | 02 | `[TBD: Original Track 02]` | `[TBD]` | `[MM:SS]` | `[track-slug].mp3` | `[TBD]` | ⏳ |

##### C. *Remixes & Edits*
- **S3 Prefix**: `clayton-the-chemist/releases/remixes-and-edits/`
- **Cover Artwork**: ⏳ `[TBD: artwork.jpg or per-track artwork]`
- **External Links**:
  - SoundCloud Playlist: ✅ `527718`
- **Tracks**:
  | # | Track Title | Original Artist / Notes | Duration | S3 Key | Status |
  | :---: | :--- | :--- | :---: | :--- | :---: |
  | 01 | `[TBD: Remix / Edit 01]` | `[TBD]` | `[MM:SS]` | `[track-slug].mp3` | ⏳ |
  | 02 | `[TBD: Remix / Edit 02]` | `[TBD]` | `[MM:SS]` | `[track-slug].mp3` | ⏳ |

*(Additional singles/EPs released on labels listed in `ClaytonEPK.js` — Selekta Recordings, Emby, Om Records, Fort Knox Recordings, Funk Weapons, Super Hi Fi, IDR, Dae Recordings, Natural Selection — can be added as additional release collections under `clayton-the-chemist/releases/<release-slug>/`.)*

---

## 4. Publishing Page (`/publishing`) — *Musica De NS* Catalog

Currently rendered in `naturalselection-site/src/app/publishing/page.js` with SoundCloud playlist `1538598` (`https://soundcloud.com/naturalselection/sets/publishing-versions`, ASCAP Publisher ID: `88537`).

- **S3 Prefix**: `publishing/musica-de-ns/`
- **Shared Cover Artwork**: ⏳ `[TBD: publishing/musica-de-ns/artwork.jpg]`

| # | Track Title | ASCAP ID | Mood | Duration | Target S3 Key (`publishing/musica-de-ns/...`) | Status |
| :---: | :--- | :---: | :--- | :---: | :--- | :---: |
| 01 | No Reason Why ft Moqita | `882026142` | Uplifting, Inspirational | `[MM:SS]` | `no-reason-why-ft-moqita.mp3` | ⏳ |
| 02 | Loving the Sunshine ft Moqita | `882025133` | Warm, Positive | `[MM:SS]` | `loving-the-sunshine-ft-moqita.mp3` | ⏳ |
| 03 | Beautiful World ft Moqita | `882024415` | Cinematic, Hopeful | `[MM:SS]` | `beautiful-world-ft-moqita.mp3` | ⏳ |
| 04 | Healing Dub ft Moqita | `381004313` | Ambient, Meditative | `[MM:SS]` | `healing-dub-ft-moqita.mp3` | ⏳ |
| 05 | Making With | `882044503` | Creative, Energetic | `[MM:SS]` | `making-with.mp3` | ⏳ |
| 06 | What You're Feeling ft Moqita | `882025297` | Emotional, Introspective | `[MM:SS]` | `what-youre-feeling-ft-moqita.mp3` | ⏳ |
| 07 | Holler ft Moqita | `882026278` | Urban, Dynamic | `[MM:SS]` | `holler-ft-moqita.mp3` | ⏳ |
| 08 | Resistance ft Moqita | `882025892` | Powerful, Dramatic | `[MM:SS]` | `resistance-ft-moqita.mp3` | ⏳ |
| 09 | The Heart Area ft Moqita | `882026143` | Soulful, Deep | `[MM:SS]` | `the-heart-area-ft-moqita.mp3` | ⏳ |
| 10 | Too Slow ft Moqita | `882026410` | Laid-back, Groove | `[MM:SS]` | `too-slow-ft-moqita.mp3` | ⏳ |

---

## 5. Mastering Page (`/mastering`) — *Phase 2 A/B Reference Demos (Optional)*

| Demo Title | Genre / Notes | Unmastered S3 Key | Mastered S3 Key | Status |
| :--- | :--- | :--- | :--- | :---: |
| `[TBD: Demo 01 Title]` | `[TBD]` | `mastering/demos/[slug]/unmastered.mp3` | `mastering/demos/[slug]/mastered.mp3` | ⏳ |

---

## 6. External Video & Social Channels (Reference)
*(Verified in `ClaytonVideos.js` and `ClaytonEPK.js`)*
- **YouTube Playlist**: `PL5D7pwtwDqm59Fnb1ZsiniikD0S-LkyXe` (`https://youtube.com/playlist?list=PL5D7pwtwDqm59Fnb1ZsiniikD0S-LkyXe`)
- **YouTube Channel**: `https://www.youtube.com/claytonthechemist`
- **Mixcloud**: `https://www.mixcloud.com/ClaytontheChemist/`
- **SoundCloud (Natural Selection)**: `https://soundcloud.com/naturalselection`
- **SoundCloud (Clayton The Chemist)**: `https://soundcloud.com/claytonthechemist`
- **Bandcamp**: `https://claytonthechemist.bandcamp.com/`
