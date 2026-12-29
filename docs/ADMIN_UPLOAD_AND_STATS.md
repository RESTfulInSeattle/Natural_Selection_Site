# Admin Music Studio, Direct-to-S3 Uploads & <$5/mo AWS Budget Guide

## 1. Overview

The **Natural Selection Music Studio** (`https://naturalselectionmusic.com/musicadmin`) lets you sign in privately, upload new **MP3** audio or **HD Video (`MP4` / `WebM` / `MOV`)** alongside **JPG** cover/poster artwork directly into your private AWS S3 buckets with full metadata, immediately publish them via **Amazon CloudFront (`https://media.naturalselectionmusic.com`)** to the site-wide audio & video players, and monitor real-time listening/viewing statistics.

> For the complete multi-phase cost-management & Well-Architected security design (Option B: CloudFront Free Flat-Rate Plan + Private S3 OAC + \$10/mo Budget Guardrail), see **[AWS_SECURE_MEDIA_PLATFORM.md](./AWS_SECURE_MEDIA_PLATFORM.md)**.

### Key Routes & Endpoints
- **Admin Login, Uploader & Listening Stats Dashboard**: `/musicadmin` (restricted to `naturalselectionmusic.com`; `/admin` and `/api/admin/*` return `404` with zero redirect hints)
- **Admin Auth Session API**: `GET / POST / DELETE /api/musicadmin/auth`
- **Presigned S3 Upload URL Generator**: `POST /api/musicadmin/upload-url`
- **Admin Catalog Management API**: `GET / POST / DELETE /api/musicadmin/tracks`
- **Admin Analytics Dashboard API**: `GET /api/musicadmin/stats`
- **Public Dynamic Catalog Feed**: `GET /api/media-catalog`
- **Public Listening Presence & Play/Download Counter**: `GET / POST /api/audio-stats`

### Hardened Security Controls
- **Domain Isolation**: `/musicadmin` and `/api/musicadmin/*` only respond on `naturalselectionmusic.com` (and `localhost` during development), returning `404` on `naturalselectiondeejaying.com`, `claytonthechemist.com`, or arbitrary hosts.
- **Credential & Session Security**: Mandatory `ADMIN_USERNAME` + `ADMIN_PASSWORD` ($\ge$ 12 characters, placeholder values rejected), timing-safe `scrypt` verification, HKDF-derived 256-bit HMAC session signing key, 12-hour session lifetime, server-side `jti` revocation on sign-out, and `__Host-ns_musicadmin_session` (`HttpOnly`, `Secure`, `SameSite=Strict`) cookies in production.
- **CSRF & Brute-Force Defense**: Validates Fetch Metadata (`Sec-Fetch-Site`), `Origin` / `Referer`, and `Content-Type: application/json` on mutating endpoints; enforces 5-attempt / 15-minute IP rate limiting with `Retry-After`; caps JSON bodies at 64 KB.
- **Zero Unauthenticated Infrastructure Disclosure & Anti-Indexing**: Unauthenticated `GET /api/musicadmin/auth` hides S3 bucket names and regions. HTTP headers enforce `X-Frame-Options: DENY`, `Content-Security-Policy: frame-ancestors 'none'`, `Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex, nofollow, noarchive`, and `Cache-Control: no-store`.

---

## 2. Keeping Total AWS Costs Under $5 / Month

To stay well under **$5/month** (typically **$0.15 – $1.25/month** in practice), the entire architecture uses **Amazon S3 (Standard) + optional Amazon CloudFront Free Tier** with **zero paid databases, zero Cognito user pools, and zero EC2/ECS servers**:

| AWS Service | Usage Pattern | Monthly Cost Estimate |
| :--- | :--- | :--- |
| **Amazon S3 Storage** (`us-west-2`) | ~10 GB – 50 GB of 320 kbps MP3s, JPG cover art, `_catalog/custom-tracks.json`, and `_analytics/audio-stats.json` ($0.023 / GB-month) | **$0.23 – $1.15 / mo** |
| **Amazon S3 Requests** | Presigned `PUT` uploads + immediate ETag-guarded (`If-Match` / `If-None-Match` CAS) play/download writes + 30s batched heartbeat flushes + 5s read TTL ($0.005 per 1,000 PUTs, $0.0004 per 1,000 GETs) | **$0.01 – $0.25 / mo** |
| **Amazon CloudFront CDN** *(Recommended for high traffic)* | AWS Always-Free Tier includes **1 TB / month of data transfer out** and **10,000,000 HTTP/HTTPS requests / month** at **$0.00** (vs. $0.09/GB direct S3 egress after 100 GB free tier) | **$0.00 / mo** (up to 1 TB/mo) |
| **Database / Auth** | Replaced DynamoDB/RDS/Cognito with signed HttpOnly HMAC cookies (`src/lib/adminAuth.js`) and conditional-write S3 JSON objects (`_catalog/custom-tracks.json` & `_analytics/audio-stats.json`) | **$0.00 / mo** |
| **Estimated Total** | Full 3-site catalog + admin uploads + listening dashboard | **~$0.25 – $1.30 / mo** (well below $5/mo) |

### AWS Cost Guardrail Tip (Recommended)
In the **AWS Billing and Cost Management Console → Budgets**, create a **Monthly Cost Budget** set to **$5.00** with email alerts at **50% ($2.50)** and **80% ($4.00)** so you are automatically notified long before reaching $5.

---

## 3. Environment Variables Setup

Create or update `naturalselection-site/.env.local` (and set the same variables in your production hosting dashboard):

```bash
# 1. Admin Login Credentials (Required for https://naturalselectionmusic.com/musicadmin)
ADMIN_USERNAME=dave
ADMIN_PASSWORD=replace-with-a-strong-12-plus-char-password
ADMIN_SESSION_SECRET=replace-with-openssl-rand-hex-32

# 2. AWS S3 Credentials for Direct Browser Uploads & S3 Manifest/Stats Sync
AWS_REGION=us-west-2
AWS_ACCESS_KEY_ID=AKIA...
AWS_SECRET_ACCESS_KEY=...

# 3. Bucket Names (Defaults match existing Natural Selection buckets)
AWS_S3_MEDIA_BUCKET=natural-selection-media
AWS_S3_CF_BUCKET=clayton-and-fulcrum-dj-mixes
# Optional comma-separated additional buckets:
# AWS_S3_EXTRA_BUCKETS=clayton-the-chemist-dj-mixes

# 4. Public Streaming Base URL (Direct S3 now, or CloudFront CDN domain)
NEXT_PUBLIC_MEDIA_BASE_URL=https://natural-selection-media.s3.us-west-2.amazonaws.com
```

---

## 4. Required S3 Configuration for Browser Uploads

### 4.1 S3 Bucket CORS Policy (Allow `PUT` from Admin Studio)
Because large 100+ MB DJ mix MP3s upload **directly from your browser to S3** using short-lived SigV4 presigned `PUT` URLs, update the CORS configuration on `natural-selection-media` (and `clayton-and-fulcrum-dj-mixes` if uploading C&F sets) to include `"PUT"` in `AllowedMethods`:

```json
[
  {
    "AllowedHeaders": ["*"],
    "AllowedMethods": ["GET", "HEAD", "PUT"],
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

### 4.2 Minimal IAM Policy for the App's AWS Access Key
Create a dedicated IAM user (e.g., `natural-selection-site-uploader`) with **only** S3 object permissions on your media buckets (keeping `_analytics/` and `_catalog/` private from public bucket policies while readable by the Next.js server):

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ManageMediaAndCatalogObjects",
      "Effect": "Allow",
      "Action": [
        "s3:PutObject",
        "s3:GetObject",
        "s3:DeleteObject"
      ],
      "Resource": [
        "arn:aws:s3:::natural-selection-media/*",
        "arn:aws:s3:::clayton-and-fulcrum-dj-mixes/*",
        "arn:aws:s3:::clayton-the-chemist-dj-mixes/*"
      ]
    }
  ]
}
```
> Note: Ensure your public S3 bucket policy (see `docs/S3_BUCKET_GUIDE.md`) only grants public `s3:GetObject` to streaming media prefixes (`clayton-the-chemist/*`, `dj-services/*`, `music/*`, `publishing/*`, `mastering/*`) so `_catalog/*`, `_analytics/*`, and `_archive/*` remain private.
