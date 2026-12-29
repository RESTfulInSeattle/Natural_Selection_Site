import crypto from 'crypto';
import { MEDIA_BASE_URL } from '@/data/mediaConfig';
import { CLAYTON_FULCRUM_MIXES_BUCKET } from '@/data/claytonAndFulcrumMixes';

export const DEFAULT_MEDIA_BUCKET = 'natural-selection-media';
export const LEGACY_CLAYTON_BUCKET = 'clayton-the-chemist-dj-mixes';
export const DEFAULT_S3_REGION = 'us-west-2';

export function getAllowedBuckets() {
  const primary = (process.env.AWS_S3_MEDIA_BUCKET || DEFAULT_MEDIA_BUCKET).trim();
  const cfBucket = (process.env.AWS_S3_CF_BUCKET || CLAYTON_FULCRUM_MIXES_BUCKET).trim();
  const extra = (process.env.AWS_S3_EXTRA_BUCKETS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  return Array.from(new Set([primary, cfBucket, LEGACY_CLAYTON_BUCKET, ...extra].filter(Boolean)));
}

export function getS3Config() {
  const accessKeyId = (process.env.AWS_ACCESS_KEY_ID || '').trim();
  const secretAccessKey = (process.env.AWS_SECRET_ACCESS_KEY || '').trim();
  const sessionToken = (process.env.AWS_SESSION_TOKEN || '').trim();
  const region = (process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION || DEFAULT_S3_REGION).trim();
  const primaryBucket = (process.env.AWS_S3_MEDIA_BUCKET || DEFAULT_MEDIA_BUCKET).trim();
  const cfBucket = (process.env.AWS_S3_CF_BUCKET || CLAYTON_FULCRUM_MIXES_BUCKET).trim();

  return {
    configured: Boolean(accessKeyId && secretAccessKey),
    accessKeyId,
    secretAccessKey,
    sessionToken: sessionToken || null,
    region,
    primaryBucket,
    cfBucket,
    allowedBuckets: getAllowedBuckets(),
  };
}

export function encodeRfc3986(str) {
  return encodeURIComponent(str).replace(
    /[!'()*]/g,
    (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

export function encodeS3KeyForUri(key) {
  const clean = String(key || '').replace(/^\/+/, '');
  return clean
    .split('/')
    .map((segment) => encodeRfc3986(segment))
    .join('/');
}

export function buildPublicObjectUrl(bucket, region, key) {
  const config = getS3Config();
  const encodedKey = encodeS3KeyForUri(key);
  if (bucket === config.primaryBucket) {
    return `${MEDIA_BASE_URL}/${encodedKey}`;
  }
  return `https://${bucket}.s3.${region}.amazonaws.com/${encodedKey}`;
}

function sha256Hex(data) {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function hmacSha256(key, data) {
  return crypto.createHmac('sha256', key).update(data).digest();
}

function deriveSigningKey(secretAccessKey, dateStamp, region, service = 's3') {
  const kDate = hmacSha256(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, service);
  return hmacSha256(kService, 'aws4_request');
}

export function formatAmzDates(date = new Date()) {
  const iso = date.toISOString().replace(/[:-]|\.\d{3}/g, '');
  return {
    amzDate: iso, // YYYYMMDDTHHMMSSZ
    dateStamp: iso.slice(0, 8), // YYYYMMDD
  };
}

/**
 * Create an AWS SigV4 presigned URL (e.g., for direct browser PUT/GET to S3).
 */
export function createPresignedS3Url({
  method = 'PUT',
  bucket,
  key,
  region,
  accessKeyId,
  secretAccessKey,
  sessionToken,
  expiresIn = 900,
  contentType = null,
  cacheControl = null,
  now = new Date(),
}) {
  const cfg = getS3Config();
  const resolvedBucket = bucket || cfg.primaryBucket;
  const resolvedRegion = region || cfg.region;
  const resolvedAccessKey = accessKeyId ?? cfg.accessKeyId;
  const resolvedSecretKey = secretAccessKey ?? cfg.secretAccessKey;
  const resolvedSessionToken = sessionToken !== undefined ? sessionToken : cfg.sessionToken;

  if (!resolvedAccessKey || !resolvedSecretKey) {
    throw new Error('AWS credentials are not configured');
  }
  if (!resolvedBucket || !key) {
    throw new Error('S3 bucket and key are required');
  }

  const clampedExpires = Math.max(1, Math.min(Number(expiresIn) || 900, 604800));
  const { amzDate, dateStamp } = formatAmzDates(now);
  const host = `${resolvedBucket}.s3.${resolvedRegion}.amazonaws.com`;
  const canonicalUri = `/${encodeS3KeyForUri(key)}`;
  const credentialScope = `${dateStamp}/${resolvedRegion}/s3/aws4_request`;

  const signedHeaderMap = { host };
  if (contentType) {
    signedHeaderMap['content-type'] = contentType;
  }
  if (cacheControl) {
    signedHeaderMap['cache-control'] = cacheControl;
  }

  const sortedHeaderNames = Object.keys(signedHeaderMap).sort();
  const canonicalHeaders = sortedHeaderNames
    .map((name) => `${name}:${String(signedHeaderMap[name]).trim()}\n`)
    .join('');
  const signedHeaders = sortedHeaderNames.join(';');

  const queryParams = {
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${resolvedAccessKey}/${credentialScope}`,
    'X-Amz-Date': amzDate,
    'X-Amz-Expires': String(clampedExpires),
    'X-Amz-SignedHeaders': signedHeaders,
  };

  if (resolvedSessionToken) {
    queryParams['X-Amz-Security-Token'] = resolvedSessionToken;
  }

  const canonicalQueryString = Object.keys(queryParams)
    .sort()
    .map((k) => `${encodeRfc3986(k)}=${encodeRfc3986(queryParams[k])}`)
    .join('&');

  const canonicalRequest = [
    method.toUpperCase(),
    canonicalUri,
    canonicalQueryString,
    canonicalHeaders,
    signedHeaders,
    'UNSIGNED-PAYLOAD',
  ].join('\n');

  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const signingKey = deriveSigningKey(resolvedSecretKey, dateStamp, resolvedRegion, 's3');
  const signature = hmacSha256(signingKey, stringToSign).toString('hex');

  const uploadHeaders = {};
  if (contentType) uploadHeaders['Content-Type'] = contentType;
  if (cacheControl) uploadHeaders['Cache-Control'] = cacheControl;

  return {
    uploadUrl: `https://${host}${canonicalUri}?${canonicalQueryString}&X-Amz-Signature=${signature}`,
    publicUrl: buildPublicObjectUrl(resolvedBucket, resolvedRegion, key),
    headers: uploadHeaders,
    bucket: resolvedBucket,
    region: resolvedRegion,
    key: String(key).replace(/^\/+/, ''),
    expiresIn: clampedExpires,
  };
}

/**
 * Build signed headers for a server-side S3 REST call (PUT/GET/DELETE).
 */
export function signS3Request({
  method = 'GET',
  bucket,
  key,
  body = '',
  contentType = null,
  cacheControl = null,
  ifMatch = null,
  ifNoneMatch = null,
  now = new Date(),
}) {
  const cfg = getS3Config();
  if (!cfg.configured) {
    throw new Error('AWS credentials are not configured');
  }
  const resolvedBucket = bucket || cfg.primaryBucket;
  const host = `${resolvedBucket}.s3.${cfg.region}.amazonaws.com`;
  const canonicalUri = `/${encodeS3KeyForUri(key)}`;
  const { amzDate, dateStamp } = formatAmzDates(now);
  const payloadBuffer = Buffer.isBuffer(body) ? body : Buffer.from(String(body || ''), 'utf8');
  const payloadHash = sha256Hex(payloadBuffer);

  const headerMap = {
    host,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
  };
  if (contentType) headerMap['content-type'] = contentType;
  if (cacheControl) headerMap['cache-control'] = cacheControl;
  if (ifMatch) headerMap['if-match'] = ifMatch;
  if (ifNoneMatch) headerMap['if-none-match'] = ifNoneMatch;
  if (cfg.sessionToken) headerMap['x-amz-security-token'] = cfg.sessionToken;

  const sortedNames = Object.keys(headerMap).sort();
  const canonicalHeaders = sortedNames.map((n) => `${n}:${String(headerMap[n]).trim()}\n`).join('');
  const signedHeaders = sortedNames.join(';');
  const credentialScope = `${dateStamp}/${cfg.region}/s3/aws4_request`;

  const canonicalRequest = [
    method.toUpperCase(),
    canonicalUri,
    '',
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const signingKey = deriveSigningKey(cfg.secretAccessKey, dateStamp, cfg.region, 's3');
  const signature = hmacSha256(signingKey, stringToSign).toString('hex');

  const requestHeaders = {
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
    Authorization: `AWS4-HMAC-SHA256 Credential=${cfg.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  };
  if (contentType) requestHeaders['Content-Type'] = contentType;
  if (cacheControl) requestHeaders['Cache-Control'] = cacheControl;
  if (ifMatch) requestHeaders['If-Match'] = ifMatch;
  if (ifNoneMatch) requestHeaders['If-None-Match'] = ifNoneMatch;
  if (cfg.sessionToken) requestHeaders['x-amz-security-token'] = cfg.sessionToken;

  return {
    url: `https://${host}${canonicalUri}`,
    headers: requestHeaders,
    body: payloadBuffer,
  };
}

export async function putS3JsonWithMeta({
  bucket,
  key,
  data,
  cacheControl = 'no-cache',
  ifMatch = null,
  ifNoneMatch = null,
}) {
  const payload = JSON.stringify(data, null, 2);
  const signed = signS3Request({
    method: 'PUT',
    bucket,
    key,
    body: payload,
    contentType: 'application/json; charset=utf-8',
    cacheControl,
    ifMatch,
    ifNoneMatch,
  });

  const response = await fetch(signed.url, {
    method: 'PUT',
    headers: signed.headers,
    body: signed.body,
    cache: 'no-store',
  });

  if (response.status === 412 || response.status === 409) {
    const err = new Error(`S3 PUT ${key} precondition failed with status ${response.status}`);
    err.status = response.status;
    err.isPreconditionFailed = true;
    throw err;
  }

  if (!response.ok) {
    const err = new Error(`S3 PUT ${key} failed with status ${response.status}`);
    err.status = response.status;
    throw err;
  }

  const hasHeaders = Boolean(response.headers && typeof response.headers.get === 'function');
  const etag = hasHeaders ? response.headers.get('etag') : null;
  return { ok: true, etag: etag || null, hasHeaders };
}

export async function putS3Json({
  bucket,
  key,
  data,
  cacheControl = 'no-cache',
  ifMatch = null,
  ifNoneMatch = null,
}) {
  await putS3JsonWithMeta({
    bucket,
    key,
    data,
    cacheControl,
    ifMatch,
    ifNoneMatch,
  });
  return true;
}

export async function getS3JsonWithMeta({ bucket, key }) {
  const signed = signS3Request({
    method: 'GET',
    bucket,
    key,
  });

  const response = await fetch(signed.url, {
    method: 'GET',
    headers: signed.headers,
    cache: 'no-store',
  });

  const hasHeaders = Boolean(response.headers && typeof response.headers.get === 'function');
  const etag = hasHeaders ? response.headers.get('etag') : null;

  if (response.status === 404) {
    return { data: null, etag: null, exists: false, hasHeaders };
  }
  if (!response.ok) {
    const err = new Error(`S3 GET ${key} failed with status ${response.status}`);
    err.status = response.status;
    throw err;
  }

  const data = typeof response.json === 'function' ? await response.json() : null;
  return { data, etag: etag || null, exists: true, hasHeaders };
}

export async function getS3Json({ bucket, key }) {
  const result = await getS3JsonWithMeta({ bucket, key });
  return result.exists ? result.data : null;
}

export async function deleteS3Object({ bucket, key }) {
  const signed = signS3Request({
    method: 'DELETE',
    bucket,
    key,
  });

  const response = await fetch(signed.url, {
    method: 'DELETE',
    headers: signed.headers,
    cache: 'no-store',
  });

  if (!response.ok && response.status !== 204 && response.status !== 404) {
    throw new Error(`S3 DELETE ${key} failed with status ${response.status}`);
  }
  return true;
}
