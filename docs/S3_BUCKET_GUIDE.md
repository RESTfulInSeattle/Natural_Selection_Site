# AWS S3 Media Bucket Organization & Operations Guide

## 1. Overview & Current State

Currently, the Natural Selection site streams Clayton The Chemist DJ mixes from the AWS S3 bucket **`clayton-the-chemist-dj-mixes`** in **`us-west-2`** (`https://clayton-the-chemist-dj-mixes.s3.us-west-2.amazonaws.com`), configured in `naturalselection-site/src/data/djMixes.js`.

As the site expands to host **DJ Services event mixes**, **Natural Selection Music albums** (*The Soul Purpose*, *Songs From The Soul City*), **Clayton The Chemist releases** (*Introspectral EP*, *Original Songs*, *Remixes & Edits*), and **Publishing catalog tracks**, the S3 storage layout should evolve from flat root folders into a structured, scalable hierarchy.

---

## 2. Best-Practice Bucket Architecture (`natural-selection-media` + CloudFront)

### Decision: Retire `clayton-the-chemist-dj-mixes` in Favor of a Unified Bucket
Because `clayton-the-chemist-dj-mixes` is artist-specific and uses inconsistent legacy root folder names, the recommended best practice is to **create a clean, brand-neutral bucket and retire `clayton-the-chemist-dj-mixes`** after migrating the 7 existing mixes:

- **Canonical Bucket Name**: `natural-selection-media` (Region: `us-west-2`, matching the legacy bucket region)
- **Current Rollout Endpoint (Direct S3)**: `https://natural-selection-media.s3.us-west-2.amazonaws.com` (using `Block all public access: Off` + prefix-scoped `s3:GetObject` bucket policy + CORS).
- **Future Development Endpoint (CloudFront CDN)**: `https://media.naturalselectionmusic.com` backed by S3 **Origin Access Control (OAC)** with **`Block all public access: ON`** on the S3 bucket.
- **Free Visitor Downloads**: All media placed in the public streaming prefixes of `natural-selection-media` is **cleared for free visitor streaming and direct download** (`downloadable: true` across albums, releases, DJ mixes, and event sets).

### Rollout Phases & Best Practices
1. **Brand Neutrality Across All 3 Sites**: `naturalselectionmusic.com`, `naturalselectiondeejaying.com`, and `claytonthechemist.com` all stream from `natural-selection-media` (and later `media.naturalselectionmusic.com`) rather than an artist-specific bucket.
2. **Zero-Downtime Migration**: Copy the 7 existing mixes from `clayton-the-chemist-dj-mixes` into `natural-selection-media/clayton-the-chemist/dj-mixes/...`, verify the URLs, and decommission `clayton-the-chemist-dj-mixes`.
3. **Phase 1 (Current — Direct S3)**: Works immediately with `src/data/mediaConfig.js` without needing CloudFront DNS or certificates upfront.
4. **Phase 2 (Future Development — CloudFront CDN & Content Distribution Best Practices)**:
   - **Edge Performance & Lower Egress Cost**: CloudFront caches `HTTP 206 Partial Content` byte ranges at global edge POPs, delivers over HTTP/2 and HTTP/3, and compresses `waveform.json` / manifest JSON via Brotli/Gzip.
   - **Private S3 Origin Security (OAC)**: Turn `Block all public access: ON` on `natural-selection-media` and grant `s3:GetObject` exclusively to the CloudFront distribution ARN via OAC—while keeping lossless archival masters under `_archive/` out of public app manifests.
   - **Clean Download Headers at Edge**: Use a CloudFront Function / Response Headers Policy to attach `Content-Disposition: attachment; filename="..."` when `?download=1` is requested while preserving inline streaming by default.
   - **Single-Variable Cutover**: Switch `NEXT_PUBLIC_MEDIA_BASE_URL` to `https://media.naturalselectionmusic.com` in deployment environment settings without changing application code.

---

## 3. Recommended S3 Key & Folder Hierarchy

```text
s3://<bucket-name>/
│
├── clayton-the-chemist/
│   ├── dj-mixes/
│   │   ├── house/
│   │   │   ├── just-do-you/
│   │   │   │   ├── audio.mp3
│   │   │   │   ├── artwork.jpg
│   │   │   │   └── waveform.json
│   │   │   ├── purr-neitherworld-2024/
│   │   │   │   ├── audio.mp3
│   │   │   │   ├── artwork.jpg
│   │   │   │   └── waveform.json
│   │   │   └── moments-of-gratitude/
│   │   ├── drum-and-bass/
│   │   │   ├── in-the-lab-podcast-003/
│   │   │   └── sci-clone-tribute-mix/
│   │   └── funk-and-soul/
│   │       ├── sister-soul/
│   │       └── winchester-goose-set/
│   │
│   └── releases/
│       ├── introspectral-ep-2023/
│       │   ├── artwork.jpg
│       │   ├── 01-<track-slug>.mp3
│       │   ├── 02-<track-slug>.mp3
│       │   └── ...
│       ├── original-songs/
│       │   ├── artwork.jpg
│       │   └── 01-<track-slug>.mp3
│       └── remixes-and-edits/
│           ├── artwork.jpg
│           └── 01-<track-slug>.mp3
│
├── dj-services/
│   └── sample-mixes/
│       ├── natural-selection-disco/
│       │   ├── audio.mp3
│       │   ├── artwork.jpg
│       │   └── waveform.json
│       ├── natural-selection-80s/
│       │   ├── audio.mp3
│       │   ├── artwork.jpg
│       │   └── waveform.json
│       ├── natural-selection-90s/
│       │   ├── audio.mp3
│       │   ├── artwork.jpg
│       │   └── waveform.json
│       └── natural-selection-top-40/
│           ├── audio.mp3
│           ├── artwork.jpg
│           └── waveform.json
│
├── music/
│   └── albums/
│       ├── the-soul-purpose/
│       │   ├── artwork.jpg
│       │   ├── thumb-300.jpg              # Optional fast thumbnail for top bar & lists
│       │   ├── 01-<track-slug>.mp3
│       │   ├── 02-<track-slug>.mp3
│       │   └── ...
│       └── songs-from-the-soul-city/
│           ├── artwork.jpg
│           ├── thumb-300.jpg
│           ├── 01-<track-slug>.mp3
│           ├── 02-<track-slug>.mp3
│           └── ...
│
├── publishing/
│   └── musica-de-ns/
│       ├── artwork.jpg                    # Shared catalog cover (or per-track artwork)
│       ├── no-reason-why-ft-moqita.mp3
│       ├── loving-the-sunshine-ft-moqita.mp3
│       ├── beautiful-world-ft-moqita.mp3
│       ├── healing-dub-ft-moqita.mp3
│       ├── making-with.mp3
│       ├── what-youre-feeling-ft-moqita.mp3
│       ├── holler-ft-moqita.mp3
│       ├── resistance-ft-moqita.mp3
│       ├── the-heart-area-ft-moqita.mp3
│       └── too-slow-ft-moqita.mp3
│
├── mastering/                             # Phase 2: A/B Mastering Demos
│   └── demos/
│       └── <demo-slug>/
│           ├── unmastered.mp3
│           └── mastered.mp3
│
└── _archive/                              # PRIVATE prefix (blocked from public read)
    └── masters-lossless/                  # 24-bit WAV / FLAC archival backups
```

### Why This Structure Works Best
1. **Eliminates Naming Drift**: Previously, mixes had inconsistent casing and extensions (`Clayton The Chemist` vs `Clayton the Chemist`, `.JPG` vs `.jpg`, folder `Sci Clone Tribute Mix` vs filename `Sci-Clone Mix.mp3`). Using lowercase `kebab-case` folders with predictable filenames (`audio.mp3`, `artwork.jpg`, `01-track-slug.mp3`) removes per-entry override hacks in JS.
2. **Zero URL-Encoding Pitfalls**: No spaces or special characters in keys means clean URLs with no `%20` mismatches.
3. **Predictable Album Ordering**: Zero-padded prefixes (`01-`, `02-`, ..., `12-`) keep S3 Console / CLI listings in exact album track order.
4. **Access Control Boundary**: Keeping `_archive/` under its own top-level prefix allows a single S3 bucket policy to grant public `s3:GetObject` to streaming media while keeping lossless masters private.

---

## 4. Media Format, Artwork & Waveform Standards

### 4.1 Audio Encoding Standards
| Media Type | Recommended Format | Bitrate / Spec | Key Encoding Requirement |
| :--- | :--- | :--- | :--- |
| **DJ Mixes (60–90 min)** | MP3 | 320 kbps CBR (or 256 kbps CBR), 44.1 kHz | **CBR + LAME/Xing header** (`-b:a 320k`) so browser `HTMLAudioElement` duration calculation and `HTTP 206` byte-range seeking remain frame-accurate without VBR seek drift. |
| **Albums, Releases & Publishing Tracks** | MP3 (Primary) | 320 kbps CBR, 44.1 kHz | Embed ID3v2.4 metadata (`title`, `artist`, `album`, `track`) + cover art. |
| **Archival Masters (`_archive/`)** | WAV / FLAC | 24-bit / 44.1–96 kHz | Stored privately in `_archive/masters-lossless/` with S3 Intelligent-Tiering or Glacier Instant Retrieval for low cost. |

### 4.2 Cover Artwork Standards
- **Primary Cover (`artwork.jpg`)**: `1200 × 1200` px square, RGB progressive JPEG (`quality 85`, typically 150–350 KB).
- **Optional List Thumbnail (`thumb-300.jpg`)**: `300 × 300` px JPEG/WebP (~20–40 KB) for fast loading in the top navbar transport and `/music-player` track rows (Next.js `<Image>` also optimizes images when served through `/_next/image`).

### 4.3 Pre-Computed Waveforms (`waveform.json`)
Instead of forcing a mobile browser to download and decode a 150 MB MP3 via Web Audio API just to draw a waveform, generate a lightweight peak JSON file (~4–8 KB) during upload:
```json
{
  "version": 1,
  "duration": 4320.5,
  "bins": 240,
  "peaks": [0.18, 0.42, 0.67, 0.85, 0.74, ...]
}
```
- Normalized floats `0.0` to `1.0`.
- Renders instantaneously in both `AudioPlayer.js` and `/music-player`.

---

## 5. AWS S3 Configuration & Security

### 5.1 Required S3 CORS Policy
Configure this on the bucket so browsers can fetch `waveform.json`, read `Content-Range` headers for seeking, and support Web Audio / Media Session across all domains and local dev:

```json
[
  {
    "AllowedHeaders": ["*"],
    "AllowedMethods": ["GET", "HEAD"],
    "AllowedOrigins": [
      "https://naturalselectionmusic.com",
      "https://www.naturalselectionmusic.com",
      "https://naturalselectiondeejaying.com",
      "https://www.naturalselectiondeejaying.com",
      "https://claytonthechemist.com",
      "https://www.claytonthechemist.com",
      "http://localhost:3000"
    ],
    "ExposeHeaders": [
      "Accept-Ranges",
      "Content-Range",
      "Content-Length",
      "ETag"
    ],
    "MaxAgeSeconds": 86400
  }
]
```

### 5.2 Bucket Policy (CloudFront OAC vs. Direct S3 Public Read)

**Recommended (CloudFront OAC)**: Keep `Block all public access = ON` on `natural-selection-media` and grant `s3:GetObject` only to your CloudFront distribution ARN via Origin Access Control (OAC).

**Interim Direct S3 Option** (if serving directly from `natural-selection-media.s3.us-west-2.amazonaws.com` prior to CloudFront cutover): allow `s3:GetObject` only on streaming prefixes so `_archive/*` remains private:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "PublicReadStreamingMedia",
      "Effect": "Allow",
      "Principal": "*",
      "Action": "s3:GetObject",
      "Resource": [
        "arn:aws:s3:::natural-selection-media/clayton-the-chemist/*",
        "arn:aws:s3:::natural-selection-media/dj-services/*",
        "arn:aws:s3:::natural-selection-media/music/*",
        "arn:aws:s3:::natural-selection-media/publishing/*",
        "arn:aws:s3:::natural-selection-media/mastering/*"
      ]
    }
  ]
}
```

### 5.3 Cache-Control & Free Visitor Download Behavior
- **Audio & Artwork Objects**: Set `Cache-Control: public, max-age=31536000, immutable` when filenames/paths are stable (or `max-age=86400` if you occasionally replace an MP3 in-place at the same key).
- **JSON Files (`waveform.json`)**: Set `Cache-Control: public, max-age=3600` and `Content-Type: application/json`.
- **Enabling Free Downloads Without Breaking Streaming**:
  - Store MP3s with default inline playback (`Content-Type: audio/mpeg`) so `<audio>` streams smoothly with `HTTP 206 Partial Content`.
  - Every item published in `mediaCatalog.js` has `downloadable: true` so visitors can download tracks, albums, and DJ mixes directly from the player cards and `/music-player`.
  - For reliable cross-origin downloads with clean human-readable filenames (since browsers ignore `<a download="file.mp3">` across different origins unless forced via headers), either:
    1. Serve from CloudFront (`media.naturalselectionmusic.com`) and request `?response-content-disposition=attachment%3B%20filename%3D%22...%22` on the download button URL (or use a lightweight CloudFront Function that sets `Content-Disposition: attachment` when `?download=1` is present), OR
    2. Proxy/trigger fetch-blob downloads on small tracks while using `?response-content-disposition=attachment` for large 100+ MB DJ mixes.

---

## 6. Operational Upload & Verification Commands

### 6.1 Prepare a Frame-Accurate CBR MP3 with FFmpeg
```bash
ffmpeg -i input.wav -codec:a libmp3lame -b:a 320k -ar 44100 -id3v2_version 3 output.mp3
```

### 6.2 Generate Pre-Computed Waveforms (`waveform.json`)
Use the bundled Node.js script (requires `ffmpeg` on `PATH`) to generate a lightweight `waveform.json` matching Section 4.3 (`{ version: 1, duration, bins, peaks }`):

```bash
node scripts/generate-waveform.mjs ./audio.mp3 ./waveform.json --bins=240

# Upload alongside audio.mp3 with JSON content type and caching
aws s3 cp ./waveform.json \
  "s3://natural-selection-media/dj-services/natural-selection-disco/waveform.json" \
  --content-type "application/json" \
  --cache-control "public, max-age=3600"
```

Then enable `hasWaveform: true` (or set `waveformUrl`) on the track entry in `src/data/` or custom catalog metadata so `WaveformScrubber.js` renders the interactive SVG waveform automatically.

### 6.3 Migrate Legacy Mixes from `clayton-the-chemist-dj-mixes`
Once `natural-selection-media` is created, copy and normalize the 7 existing DJ mixes into the new canonical hierarchy:

```bash
# Example migration commands (repeat for each of the 7 legacy mixes)
aws s3 cp "s3://clayton-the-chemist-dj-mixes/Just Do You/Clayton the Chemist - Just Do You.mp3" \
  "s3://natural-selection-media/clayton-the-chemist/dj-mixes/house/just-do-you/audio.mp3" \
  --cache-control "public, max-age=31536000, immutable"

aws s3 cp "s3://clayton-the-chemist-dj-mixes/Just Do You/Clayton the Chemist - Just Do You.jpg" \
  "s3://natural-selection-media/clayton-the-chemist/dj-mixes/house/just-do-you/artwork.jpg" \
  --cache-control "public, max-age=31536000, immutable"
```

### 6.4 Upload New Media with Proper Cache Headers via AWS CLI
```bash
# Upload an album folder
aws s3 sync ./the-soul-purpose/ s3://natural-selection-media/music/albums/the-soul-purpose/ \
  --exclude "*.DS_Store" \
  --cache-control "public, max-age=86400"

# Upload DJ Services sample mixes
aws s3 sync ./dj-services-mixes/ s3://natural-selection-media/dj-services/sample-mixes/ \
  --exclude "*.DS_Store" \
  --cache-control "public, max-age=86400"
```

### 6.5 Verify HTTP 206 Byte-Range Seeking & CORS
```bash
curl -I -H "Origin: https://naturalselectionmusic.com" -H "Range: bytes=0-1023" \
  "https://media.naturalselectionmusic.com/dj-services/sample-mixes/natural-selection-disco/audio.mp3"
```
Expected response headers:
- `HTTP/1.1 206 Partial Content`
- `Accept-Ranges: bytes`
- `Content-Range: bytes 0-1023/...`
- `Access-Control-Allow-Origin: https://naturalselectionmusic.com`
