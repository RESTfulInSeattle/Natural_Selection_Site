# Secure AWS Media Platform & Phased Cost-Management Architecture

## 1. Purpose & Portfolio Context

The Natural Selection web platform powers three production properties (`naturalselectionmusic.com`, `naturalselectiondeejaying.com`, and `claytonthechemist.com`) and serves as a reference implementation of **AI-first agentic software engineering and AWS cloud FinOps / security best practices**.

Rather than over-provisioning expensive cloud middleware up front, the media delivery platform is engineered around **phased cost-and-performance tiers** with a strict **\$10.00 / month budget ceiling**, zero unauthenticated public S3 buckets, and zero-server edge delivery for both **high-bitrate MP3 audio** and **HD MP4/WebM/MOV video**.

---

## 2. System & Security Architecture

```mermaid
flowchart TB
    subgraph Clients ["Audience & Admin Clients (<= 100 Concurrent Users)"]
        Visitor["Web & Mobile Visitors<br/>(Audio Transport + HD Video + Free Downloads)"]
        Admin["Admin Music Studio (naturalselectionmusic.com/musicadmin)<br/>(__Host- HttpOnly HMAC Session + CSRF + Rate Limit)"]
    end

    subgraph App ["Next.js 16 Application Layer"]
        AuthAPI["/api/musicadmin/auth"]
        SignAPI["/api/musicadmin/upload-url<br/>(Zero-Dep AWS SigV4 Signer)"]
        CatalogAPI["/api/media-catalog & /api/musicadmin/tracks"]
        StatsAPI["/api/audio-stats & /api/musicadmin/stats"]
    end

    subgraph Edge ["Amazon CloudFront Edge (media.naturalselectionmusic.com)"]
        TLS["ACM TLS 1.3 Certificate<br/>(media.naturalselectionmusic.com)"]
        WAF["Bundled AWS WAF & Shield DDoS<br/>(CloudFront Free Flat-Rate Plan)"]
        SecHeaders["Managed SecurityHeadersPolicy + CORS<br/>(HSTS, nosniff, Content-Range)"]
        CFFunc["CloudFront Function (viewer-response)<br/>(?download=1 -> Content-Disposition: attachment)"]
        OAC["Origin Access Control (OAC)<br/>(SigV4 Origin Signing)"]
    end

    subgraph Storage ["Private Amazon S3 (us-west-2)"]
        PublicPrefixes["Public Media Prefixes (OAC Read-Only)<br/>clayton-the-chemist/* | dj-services/*<br/>music/* | publishing/* | videos/* | mastering/*"]
        PrivatePrefixes["Private System & Archival Prefixes (No Edge Read)<br/>_catalog/custom-tracks.json<br/>_analytics/audio-stats.json<br/>_archive/masters-lossless/*"]
    end

    Visitor -->|"HTTPS / HTTP3 + HTTP 206 Byte-Range"| TLS
    TLS --> WAF --> SecHeaders --> CFFunc --> OAC
    OAC -->|"s3:GetObject (aws:SourceArn Condition)"| PublicPrefixes

    Admin -->|"1. Login & Request Presigned PUT"| AuthAPI & SignAPI
    Admin -->|"2. Direct Browser PUT (TLS 1.2+)"| PublicPrefixes
    Admin -->|"3. Publish Metadata & View Stats"| CatalogAPI & StatsAPI
    CatalogAPI & StatsAPI <-->|"Server-Side SigV4"| PrivatePrefixes
```

---

## 3. Phased Cost & Performance Roadmap (FinOps Demonstration)

Designing infrastructure in explicit phases keeps baseline operating costs near **\$1–\$2/month** while providing a single-click upgrade path if concurrency or monthly bandwidth grows by 10x–50x.

| Phase | Architecture & AWS Tier | Capacity Profile | Security Controls | Monthly AWS Cost |
| :--- | :--- | :--- | :--- | :--- |
| **Phase 1 *(Legacy)*** | Direct Public S3 (`*.s3.us-west-2.amazonaws.com`) | Low traffic; S3 free egress capped at 100 GB/mo ($0.09/GB after) | Prefix-scoped public bucket policy; no edge WAF or CDN caching | **\$0.50 – \$9.00+ / mo** *(Unbounded egress risk)* |
| **Phase 2 *(Active — Option B)*** | **CloudFront Free Flat-Rate Plan (\$0/mo)** + Private S3 (`us-west-2`) + Custom Domain (`media.naturalselectionmusic.com`) | Ideal for **$\le$ 100 concurrent listeners/viewers**; **100 GB/mo** edge transfer + **1M requests/mo** + **5 GB S3 credit** | **Private S3 (`Block Public Access: ON`)**, CloudFront OAC (`aws:SourceArn`), **bundled AWS WAF & DDoS protection**, **zero overage charges** (blocked attacks never incur fees) | **~\$0.50 – \$2.50 / mo** *(S3 storage above 5 GB @ \$0.023/GB-mo only)* |
| **Phase 3 *(Growth < \$10/mo)*** | **CloudFront Pay-As-You-Go Always-Free Tier** + Optional Standalone WAF Rate Rule | Scales to **1 TB/mo** edge transfer + **10M requests/mo** + **2M CloudFront Function calls** free | Private S3 + OAC + Security Headers; optional standalone AWS WAF Web ACL (\$5/mo + \$1/mo rate rule) | **~\$1.50 / mo** *(no WAF)* or **~\$7.50 / mo** *(with dedicated WAF)* |
| **Phase 4 *(High-Scale Commercial)*** | **CloudFront Pro Flat-Rate Plan (\$15/mo)** + S3 Intelligent-Tiering + CloudWatch Omni | **50TB / 10M+ requests** predictable flat-rate bundle with full WAF Bot/Rate rules & Route 53 credits | Predictable flat bill with zero DDoS/traffic-spike overage exposure | **\$15.00 / mo flat** + S3 storage |

> **Pricing References**:
> - [Amazon CloudFront Pricing & Flat-Rate Plans](https://aws.amazon.com/cloudfront/pricing/)
> - [Amazon S3 Pricing (`us-west-2` S3 Standard = \$0.023/GB-month)](https://aws.amazon.com/s3/pricing/)
> - [AWS WAF Pricing](https://aws.amazon.com/waf/pricing/)
> - [AWS Budgets Pricing (First 2 action-free budgets are free; Cost Budget alerting is \$0.00)](https://aws.amazon.com/aws-cost-management/aws-budgets/pricing/)

---

## 4. AWS Well-Architected Security Controls Implemented

1. **Zero Public S3 Buckets (`Block Public Access = ON`)**:
   - `PublicAccessBlockConfiguration` is enabled (`BlockPublicAcls=true`, `IgnorePublicAcls=true`, `BlockPublicPolicy=true`, `RestrictPublicBuckets=true`).
   - `ObjectOwnership` is set to `BucketOwnerEnforced` (legacy S3 ACLs completely disabled).
2. **Confused-Deputy Protection on CloudFront OAC**:
   - The S3 bucket policy grants `s3:GetObject` exclusively to `cloudfront.amazonaws.com` with an explicit `Condition` matching `"StringEquals": { "AWS:SourceArn": "arn:aws:cloudfront::<ACCOUNT_ID>:distribution/<DIST_ID>" }`.
   - The `Resource` list is scoped strictly to public streaming prefixes (`clayton-the-chemist/*`, `dj-services/*`, `music/*`, `publishing/*`, `videos/*`, `mastering/*`), guaranteeing that `_catalog/*`, `_analytics/*`, and `_archive/*` can **never** be fetched through the CDN.
3. **Encryption at Rest & In Transit**:
   - **At Rest**: S3 Default Encryption (`SSE-S3` / `AES256`) enabled on all buckets.
   - **In Transit**: Bucket policy includes an explicit `Deny` when `"Bool": { "aws:SecureTransport": "false" }`. CloudFront enforces `redirect-to-https` with `TLSv1.2_2021` minimum protocol and free auto-renewing **AWS Certificate Manager (ACM)** TLS certificates for `media.naturalselectionmusic.com`.
4. **Data Protection & Cost Hygiene on S3**:
   - **S3 Versioning** enabled to protect against accidental overwrite of masters, mixes, or JSON manifests.
   - **Lifecycle Rule**: Automatically aborts incomplete multipart uploads after **7 days** and expires noncurrent object versions after **30 days** so storage costs never drift upward silently.
5. **Least-Privilege IAM Validated via Access Analyzer**:
   - Local CLI/MCP administration uses **`aws login`** short-term auto-rotating credentials (15-minute refresh) rather than long-lived root/admin keys.
   - Application runtime credentials grant only `s3:GetObject`, `s3:PutObject`, and `s3:DeleteObject` on the named media bucket ARNs — verified with `aws accessanalyzer validate-policy`.
6. **Edge Response Headers & Clean Audio/Video Downloads**:
   - CloudFront attaches `SecurityHeadersPolicy` (`Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`) + CORS (`Accept-Ranges`, `Content-Range`, `Content-Length`, `ETag`) for frame-accurate `HTTP 206` scrubbing on 90-minute DJ mixes and HD `.mp4` video sets.
   - `docs/aws/cloudfront-download-function.js` inspects `?download=1&filename=...` at the edge and injects `Content-Disposition: attachment`, giving visitors one-click downloads on both audio and video without duplicating files in S3.
7. **Automated \$10/Month AWS Budget Guardrail**:
   - An AWS Monthly Cost Budget (`$10.00`) sends proactive email alerts at **50% (\$5.00)**, **80% (\$8.00)**, and **100% forecasted** spend.

---

## 5. Provisioned Production AWS Resources (Account `659870297734`)

| Component | Identifier / Endpoint | Configuration |
| :--- | :--- | :--- |
| **Custom Edge CDN Domain** | `https://media.naturalselectionmusic.com` | HTTP/2 + HTTP/3, TLS 1.3 (`TLSv1.2_2021` min), IPv6, `PriceClass_100` |
| **CloudFront Distribution** | `E2LJUO5XE8D5L` (`d2w06kizpaotee.cloudfront.net`) | Origin Access Control (`E3RS5LKX3KYH05`), `redirect-to-https` |
| **ACM TLS Certificate** | `arn:aws:acm:us-east-1:659870297734:certificate/f5f7f0fd-f5a2-471d-b731-f7c6fe652ff2` | `ISSUED` via DNS validation (`us-east-1`), auto-renewing |
| **CloudFront Edge Headers** | `533f891f-1b5d-4b80-96f3-609010eebc41` | CORS (`Accept-Ranges`, `Content-Range`, `Content-Length`, `ETag`) + HSTS + `nosniff` |
| **CloudFront Download Function** | `natural-selection-download-header` (`LIVE`) | `viewer-response` (`cloudfront-js-2.0`) setting `Content-Disposition: attachment` on `?download=1` |
| **Private S3 Media Origin** | `natural-selection-media` (`us-west-2`) | `BlockPublicAccess=ALL ON` (Direct S3 returns `403`), `BucketOwnerEnforced`, `SSE-S3`, Versioning + 7-day Multipart Lifecycle |
| **Scoped Runtime IAM User** | `arn:aws:iam::659870297734:user/natural-selection-site-uploader` | Inline policy `NaturalSelectionScopedMediaS3Access` (`0` Access Analyzer findings) |
| **Monthly Cost Guardrail** | `NaturalSelection-Monthly-10USD` (`$10.00/mo`) | Email alerts to `clayton@naturalselectionmusic.com` at 50% actual, 80% actual, and 100% forecasted |

---

## 6. Custom Domain DNS Cutover (`media.naturalselectionmusic.com`)

Two DNS `CNAME` records on `naturalselectionmusic.com` activate the custom media CDN:

1. **ACM SSL Validation CNAME** *(one-time certificate verification in `us-east-1`)*:
   - **Host / Name**: `_<acm-validation-token>.media.naturalselectionmusic.com`
   - **Value / Target**: `_<acm-validation-value>.acm-validations.aws.`
2. **Media Subdomain CNAME** *(points traffic to CloudFront)*:
   - **Host / Name**: `media.naturalselectionmusic.com`
   - **Value / Target**: `<distribution-id>.cloudfront.net`

Once the DNS records propagate, set a single environment variable in `naturalselection-site/.env.local` (and production hosting):

```bash
NEXT_PUBLIC_MEDIA_BASE_URL=https://media.naturalselectionmusic.com
```

All audio players, HD video players, cover artwork, and one-click download buttons cut over to `https://media.naturalselectionmusic.com` automatically.
