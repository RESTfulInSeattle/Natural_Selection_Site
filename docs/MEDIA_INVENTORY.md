# Natural Selection — Media Catalog Inventory & Content Status

This document captures all audio, release, and streaming platform metadata verified in `s3://natural-selection-media` (`us-west-2`), paired with remaining placeholders (`[TBD: ...]`).

> **Bucket Policy**: All S3 media hosted in `natural-selection-media` is available for free visitor streaming and download (`downloadable: true`).

---

## Status Legend
- ✅ **Verified in S3 (`200 OK`)** — File present with full size and wired into the player
- ⚠️ **0-Byte Object in S3** — Key exists in S3 with `0` bytes (`Content-Length: 0`); audio file must be re-uploaded
- ⏳ **Needs Asset / Link** — Placeholder waiting for track/link/metadata

---

## 1. Music Page (`/music`) — Natural Selection Albums

### 1.1 Album: *The Soul Purpose*
- **Artist**: Clayton and Fulcrum
- **Release Year**: `2004`
- **S3 Folder Prefix**: `music/albums/the-soul-purpose/`
- **S3 Cover Artwork**: ✅ `music/albums/the-soul-purpose/artwork.jpg` (`446,131` bytes)

#### External Streaming Links
| Platform | Status | Current ID / URL |
| :--- | :--- | :--- |
| **SoundCloud** | ✅ Existing | Playlist ID `296341` |
| **Spotify** | ✅ Existing | `https://open.spotify.com/album/35mVsGO3cS1LAL0PlwfIkg` |
| **Apple Music** | ✅ Existing | `https://music.apple.com/us/album/the-soul-purpose/49523137` |
| **Amazon Music** | ✅ Existing | `https://music.amazon.com/albums/B0013R29W6?ref=dm_sh_QaGYEcpTEV3lUcMxqaPygGGXG` |

#### Tracklist (`music/albums/the-soul-purpose/...`)
| # | Track Title | S3 Key | Status |
| :---: | :--- | :--- | :---: |
| 01 | We Like It Hot | `01 We Like It Hot.mp3` | ✅ |
| 02 | For The People | `02 For The People.mp3` | ✅ |
| 03 | Summer Joy | `03 Summer Joy.mp3` | ✅ |
| 04 | 1981 | `04 1981.mp3` | ✅ |
| 05 | Soul Fan | `05 Soul Fan.mp3` | ✅ |
| 06 | What You're Feelin' | `06 What You're Feelin'.mp3` | ✅ |
| 07 | Move On | `07 Move On.mp3` | ✅ |
| 08 | The Truth | `08 The Truth.mp3` | ✅ |
| 09 | All You Give | `09 All You Give.mp3` | ✅ |
| 10 | Naudain Shuffle | `10 Naudain Shuffle.mp3` | ✅ |
| 11 | Healing Dub | `11 Healing Dub.mp3` | ✅ |

---

### 1.2 Album: *Songs From The Soul City*
- **Artist**: Clayton and Fulcrum
- **Release Year**: `2007`
- **S3 Folder Prefix**: `music/albums/songs-from-the-soul-city/`
- **S3 Cover Artwork**: ✅ `music/albums/songs-from-the-soul-city/artwork.jpg` (`2,288,355` bytes)

#### External Streaming Links
| Platform | Status | Current ID / URL |
| :--- | :--- | :--- |
| **SoundCloud** | ✅ Existing | Playlist ID `300979` |
| **Spotify** | ✅ Existing | `https://open.spotify.com/album/2HI8vZKInuaab67WDTtidl` |
| **Apple Music** | ✅ Existing | `https://music.apple.com/us/album/songs-from-the-soul-city/256424222` |
| **Amazon Music** | ✅ Existing | `https://music.amazon.com/albums/B0012PCLZY?ref=dm_sh_W1ePCXXqivJeoj0Gky5bGEgBJ` |

#### Tracklist (`music/albums/songs-from-the-soul-city/...`)
| # | Track Title | S3 Key | Status |
| :---: | :--- | :--- | :---: |
| 01 | Loving The Sunshine | `01 Loving The Sunshine.mp3` | ✅ |
| 02 | No Reason Why | `02 No Reason Why.mp3` | ✅ |
| 03 | The Heart Area | `03 The Heart Area.mp3` | ✅ |
| 04 | Holler | `04 Holler.mp3` | ✅ |
| 05 | Something Nice | `05 Something Nice.mp3` | ✅ |
| 06 | Too Slow | `06 Too Slow.mp3` | ✅ |
| 07 | Resistance | `07 Resistance.mp3` | ✅ |
| 08 | Some Funk | `08 Some Funk.mp3` | ✅ |
| 09 | Dub Of Reason | `09 Dub Of Reason.mp3` | ✅ |
| 10 | Beautiful World | `10 Beautiful World.mp3` | ✅ |
| 11 | Guaranteed Remix | `11 Guaranteed Remix.mp3` | ✅ |
| 12 | Make With The Names | `12 Make With The Names.mp3` | ✅ |
| 13 | It Comes To Me | `13 It Comes To Me.mp3` | ✅ |

---

## 2. DJ Services Page (`/dj-services`) — Sample Event Mixes

All 4 mixes are live in S3 under `dj-services/` (`audio.mp3` + `artwork.jpg`):

| ID | Mix Title | S3 Audio Key | S3 Artwork Key | Status |
| :--- | :--- | :--- | :--- | :---: |
| `natural-selection-disco` | Natural Selection Disco | `dj-services/natural-selection-disco/audio.mp3` | `dj-services/natural-selection-disco/artwork.jpg` | ✅ |
| `natural-selection-80s` | Natural Selection 80s | `dj-services/natural-selection-80s/audio.mp3` | `dj-services/natural-selection-80s/artwork.jpg` | ✅ |
| `natural-selection-90s` | Natural Selection 90s | `dj-services/natural-selection-90s/audio.mp3` | `dj-services/natural-selection-90s/artwork.jpg` | ✅ |
| `natural-selection-top-40` | Natural Selection Top 40 | `dj-services/natural-selection-top-40/audio.mp3` | `dj-services/natural-selection-top-40/artwork.jpg` | ✅ |

---

## 3. Clayton The Chemist Page (`/clayton-the-chemist`)

### 3.1 DJ Mixes Tab (`src/data/djMixes.js`)
All 7 mixes are live in `natural-selection-media` under `clayton-the-chemist/dj-mixes/<Folder>/`:

| Genre | ID | Mix Title | S3 Prefix | Status |
| :--- | :--- | :--- | :--- | :---: |
| House | `just-do-you` | Just Do You | `clayton-the-chemist/dj-mixes/Just Do You/` | ✅ |
| House | `purr-neitherworld-2024` | PURR Neitherworld 2024 | `clayton-the-chemist/dj-mixes/PURR Neitherworld 2024/` | ✅ |
| House | `moments-of-gratitude` | Moments of Gratitude | `clayton-the-chemist/dj-mixes/Moments of Gratitude/` | ✅ |
| Drum & Bass | `in-the-lab-podcast-003` | In The Lab Podcast 003 | `clayton-the-chemist/dj-mixes/In The Lab Podcast 003/` | ✅ |
| Drum & Bass | `sci-clone-tribute-mix` | Sci-Clone Tribute Mix | `clayton-the-chemist/dj-mixes/Sci Clone Tribute Mix/` | ✅ |
| Funk & Soul | `sister-soul` | Sister Soul | `clayton-the-chemist/dj-mixes/Sister Soul/` | ✅ |
| Funk & Soul | `winchester-goose-set` | Winchester Goose Set | `clayton-the-chemist/dj-mixes/Winchester Goose Set/` | ✅ |

### 3.2 Releases Tab (`src/data/claytonReleases.js`)

#### Artist-Level Streaming Profiles
- **Spotify Artist**: `https://open.spotify.com/artist/5JakVmGiAB3D9RRqkXn2PZ`
- **Apple Music Artist**: `https://music.apple.com/us/artist/clayton-the-chemist/942054999`
- **SoundCloud**: `https://soundcloud.com/claytonthechemist`
- **Bandcamp**: `https://claytonthechemist.bandcamp.com/`
- **Amazon Music**: `https://music.amazon.com/tracks/B0CRL5CMTR/?ref=dm_sh_PQBRElt3Rm8uHW2cY3XQ9is35`

#### A. *Introspectral EP* (`clayton-the-chemist/releases/introspectral-ep/`)
- **Artwork**: ✅ `artwork.jpg` (`1,593,770` bytes)
- **Tracks**:
  1. `Clayton the Chemist - Introspectral - 01 Introspectral (Original Mix).mp3` ✅
  2. `Clayton the Chemist - Introspectral - 02 Introspectral (Alex Hernandez Freestylin' Remix).mp3` ✅
  3. `Clayton the Chemist - Introspectral - 03 Introspectral (Scottie Soul Remix).mp3` ✅
  4. `Clayton the Chemist - Introspectral - 04 Introspectral (Dj Dennis & Scottie Soul Remix).mp3` ✅

#### B. *Any Means EP* (`clayton-the-chemist/releases/any-means-ep/`)
- **Artwork**: ✅ `artwork.jpg` (`205,889` bytes)
- **Tracks**:
  1. `Clayton_The_Chemist_-_Any_Means_320.mp3` ✅
  2. `Clayton_The_Chemist_-_Phillys_Guardian_Angel_320.mp3` ✅
  3. `Clayton_The_Chemist_-_Any_Means_(All_Good_Funk_Alliance_remix)_320.mp3` ✅
  4. `Clayton_The_Chemist_-_Any_Means_(Willyum___Jesse_Merlin_remix)_320.mp3` ✅

---

## 4. Publishing & Mastering
- **Publishing (`/publishing`)**: Keeps embedded SoundCloud player (`1538598`) for now.
- **Mastering (`/mastering`)**: Planned to embed a Spotify playlist (`[TBD: Spotify Playlist ID]`).
