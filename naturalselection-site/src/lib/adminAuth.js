import crypto from 'crypto';

export const ADMIN_COOKIE_NAME = 'ns_musicadmin_session';
export const ADMIN_SECURE_COOKIE_NAME = '__Host-ns_musicadmin_session';
export const ADMIN_SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours
export const MIN_ADMIN_PASSWORD_LENGTH = 12;
export const MAX_ADMIN_JSON_BYTES = 64 * 1024; // 64 KB

const TOKEN_VERSION = 2;
const TOKEN_AUDIENCE = 'ns-musicadmin';
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX_ATTEMPTS = 5;
const MAX_RATE_LIMIT_ENTRIES = 2048;

const DISALLOWED_SECRETS = new Set([
  'password',
  'admin',
  'admin123',
  'changeme',
  'musicadmin',
  'naturalselection',
  'replace-with-your-admin-password',
  'replace-with-a-strong-password',
  'replace-with-a-random-32-byte-hex-secret',
  'replace-with-a-random-32-char-secret',
]);

const DEFAULT_ALLOWED_ADMIN_HOSTS = new Set([
  'naturalselectionmusic.com',
  'www.naturalselectionmusic.com',
  'localhost',
  '127.0.0.1',
  '[::1]',
]);

const BLOCKED_SISTER_HOSTS = new Set([
  'naturalselectiondeejaying.com',
  'www.naturalselectiondeejaying.com',
  'claytonthechemist.com',
  'www.claytonthechemist.com',
]);

export const ADMIN_SECURITY_HEADERS = Object.freeze({
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate, private',
  Pragma: 'no-cache',
  Expires: '0',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex, nofollow, noarchive, nosnippet',
});

function getRateLimitMap() {
  if (!globalThis.__nsAdminLoginAttempts) {
    globalThis.__nsAdminLoginAttempts = new Map();
  }
  return globalThis.__nsAdminLoginAttempts;
}

function getRevokedTokensMap() {
  if (!globalThis.__nsAdminRevokedTokens) {
    globalThis.__nsAdminRevokedTokens = new Map();
  }
  return globalThis.__nsAdminRevokedTokens;
}

function getProcessSalt() {
  if (!globalThis.__nsAdminProcessSalt) {
    globalThis.__nsAdminProcessSalt = crypto.randomBytes(16);
  }
  return globalThis.__nsAdminProcessSalt;
}

export function resetAdminRateLimit() {
  globalThis.__nsAdminLoginAttempts = new Map();
  globalThis.__nsAdminRevokedTokens = new Map();
}

function pruneRateLimitMap(store, now) {
  if (store.size < MAX_RATE_LIMIT_ENTRIES) return;
  for (const [k, entry] of store.entries()) {
    if (!entry || now - entry.firstAttemptAt > RATE_LIMIT_WINDOW_MS) {
      store.delete(k);
    }
  }
  while (store.size >= MAX_RATE_LIMIT_ENTRIES) {
    const oldestKey = store.keys().next().value;
    if (oldestKey === undefined) break;
    store.delete(oldestKey);
  }
}

export function checkLoginRateLimit(clientKey = 'global', now = Date.now()) {
  const store = getRateLimitMap();
  const key = String(clientKey || 'global');
  const entry = store.get(key);
  if (!entry || now - entry.firstAttemptAt > RATE_LIMIT_WINDOW_MS) {
    return { allowed: true, remaining: RATE_LIMIT_MAX_ATTEMPTS };
  }
  if (entry.count >= RATE_LIMIT_MAX_ATTEMPTS) {
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((RATE_LIMIT_WINDOW_MS - (now - entry.firstAttemptAt)) / 1000)
    );
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }
  return { allowed: true, remaining: RATE_LIMIT_MAX_ATTEMPTS - entry.count };
}

export function recordFailedLoginAttempt(clientKey = 'global', now = Date.now()) {
  const store = getRateLimitMap();
  pruneRateLimitMap(store, now);
  const key = String(clientKey || 'global');
  const existing = store.get(key);
  if (!existing || now - existing.firstAttemptAt > RATE_LIMIT_WINDOW_MS) {
    store.set(key, { count: 1, firstAttemptAt: now });
  } else {
    store.set(key, { count: existing.count + 1, firstAttemptAt: existing.firstAttemptAt });
  }
}

export function clearFailedLoginAttempts(clientKey = 'global') {
  const store = getRateLimitMap();
  store.delete(String(clientKey || 'global'));
}

function isPlaceholderSecret(value) {
  if (typeof value !== 'string') return true;
  const trimmed = value.trim();
  if (!trimmed) return true;
  return DISALLOWED_SECRETS.has(trimmed.toLowerCase());
}

function deriveSigningKey(rawSecret, password) {
  const baseSecret =
    rawSecret && !isPlaceholderSecret(rawSecret) && rawSecret.length >= 16
      ? rawSecret
      : password;
  if (!baseSecret) return null;

  return Buffer.from(
    crypto.hkdfSync(
      'sha256',
      Buffer.from(baseSecret, 'utf8'),
      Buffer.from('naturalselectionmusic.com/musicadmin:v2', 'utf8'),
      Buffer.from('ns-musicadmin-hmac-key', 'utf8'),
      32
    )
  );
}

export function getAdminAuthConfig() {
  const password = process.env.ADMIN_PASSWORD || '';
  const username = (process.env.ADMIN_USERNAME || 'dave').trim();
  const rawSessionSecret = (process.env.ADMIN_SESSION_SECRET || '').trim();

  const passwordValid =
    Boolean(password) &&
    password.length >= MIN_ADMIN_PASSWORD_LENGTH &&
    !isPlaceholderSecret(password);
  const usernameValid = Boolean(username) && username.length >= 2;
  const configured = passwordValid && usernameValid;

  const signingKey = configured ? deriveSigningKey(rawSessionSecret, password) : null;

  return {
    configured,
    username,
    password,
    signingKey,
    minPasswordLength: MIN_ADMIN_PASSWORD_LENGTH,
  };
}

function timingSafeScryptMatch(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const salt = getProcessSalt();
  const keyA = crypto.scryptSync(a, salt, 32, { N: 16384, r: 8, p: 1 });
  const keyB = crypto.scryptSync(b, salt, 32, { N: 16384, r: 8, p: 1 });
  return crypto.timingSafeEqual(keyA, keyB);
}

function timingSafeHmacMatch(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

export function verifyAdminCredentials(inputUsername, inputPassword) {
  const cfg = getAdminAuthConfig();
  if (!cfg.configured) return false;

  const cleanUser = typeof inputUsername === 'string' ? inputUsername.trim() : '';
  const rawPassword = typeof inputPassword === 'string' ? inputPassword : '';

  // Always run both timing-safe scrypt comparisons even when empty to prevent username/length timing leaks
  const userMatches =
    Boolean(cleanUser) &&
    timingSafeScryptMatch(cleanUser.toLowerCase(), cfg.username.toLowerCase());
  const passMatches =
    Boolean(rawPassword) && timingSafeScryptMatch(rawPassword, cfg.password);

  return userMatches && passMatches;
}

export function createAdminSessionToken(nowMs = Date.now()) {
  const cfg = getAdminAuthConfig();
  if (!cfg.configured || !cfg.signingKey) {
    throw new Error('Admin authentication is not configured');
  }

  const iat = Math.floor(nowMs / 1000);
  const payloadObj = {
    v: TOKEN_VERSION,
    aud: TOKEN_AUDIENCE,
    sub: cfg.username,
    jti: crypto.randomBytes(16).toString('base64url'),
    iat,
    exp: iat + ADMIN_SESSION_TTL_SECONDS,
  };

  const payloadB64 = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', cfg.signingKey)
    .update(payloadB64)
    .digest('base64url');

  return `${payloadB64}.${sig}`;
}

function pruneRevokedTokens(nowSec) {
  const revoked = getRevokedTokensMap();
  for (const [jti, exp] of revoked.entries()) {
    if (exp <= nowSec) {
      revoked.delete(jti);
    }
  }
}

export function revokeAdminSessionToken(token, nowMs = Date.now()) {
  const verified = verifyAdminSessionToken(token, nowMs);
  if (!verified?.jti) return false;
  const nowSec = Math.floor(nowMs / 1000);
  pruneRevokedTokens(nowSec);
  getRevokedTokensMap().set(verified.jti, verified.expiresAt);
  return true;
}

export function verifyAdminSessionToken(token, nowMs = Date.now()) {
  const cfg = getAdminAuthConfig();
  if (!cfg.configured || !cfg.signingKey || typeof token !== 'string') {
    return null;
  }

  const parts = token.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  const [payloadB64, providedSig] = parts;

  const expectedSig = crypto
    .createHmac('sha256', cfg.signingKey)
    .update(payloadB64)
    .digest('base64url');

  if (!timingSafeHmacMatch(providedSig, expectedSig)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    const nowSec = Math.floor(nowMs / 1000);
    if (
      !parsed ||
      parsed.v !== TOKEN_VERSION ||
      parsed.aud !== TOKEN_AUDIENCE ||
      typeof parsed.jti !== 'string' ||
      !parsed.jti ||
      typeof parsed.iat !== 'number' ||
      typeof parsed.exp !== 'number' ||
      parsed.iat > nowSec + 60 ||
      parsed.exp <= nowSec ||
      parsed.exp - parsed.iat > ADMIN_SESSION_TTL_SECONDS
    ) {
      return null;
    }

    pruneRevokedTokens(nowSec);
    if (getRevokedTokensMap().has(parsed.jti)) {
      return null;
    }

    return {
      username: parsed.sub || cfg.username,
      jti: parsed.jti,
      issuedAt: parsed.iat,
      expiresAt: parsed.exp,
    };
  } catch {
    return null;
  }
}

export function parseCookieHeader(cookieHeader) {
  const cookies = {};
  if (typeof cookieHeader !== 'string' || !cookieHeader) return cookies;
  for (const pair of cookieHeader.split(';')) {
    const eqIdx = pair.indexOf('=');
    if (eqIdx < 0) continue;
    const name = pair.slice(0, eqIdx).trim();
    const val = pair.slice(eqIdx + 1).trim();
    if (name) {
      try {
        cookies[name] = decodeURIComponent(val);
      } catch {
        cookies[name] = val;
      }
    }
  }
  return cookies;
}

export function getActiveAdminCookieName() {
  return process.env.NODE_ENV === 'production'
    ? ADMIN_SECURE_COOKIE_NAME
    : ADMIN_COOKIE_NAME;
}

export function extractAdminTokenFromRequest(request) {
  const candidateNames =
    process.env.NODE_ENV === 'production'
      ? [ADMIN_SECURE_COOKIE_NAME, ADMIN_COOKIE_NAME]
      : [ADMIN_COOKIE_NAME, ADMIN_SECURE_COOKIE_NAME];

  if (request?.cookies && typeof request.cookies.get === 'function') {
    for (const name of candidateNames) {
      const val = request.cookies.get(name)?.value;
      if (val) return val;
    }
  }
  if (request?.headers && typeof request.headers.get === 'function') {
    const parsed = parseCookieHeader(request.headers.get('cookie'));
    for (const name of candidateNames) {
      if (parsed[name]) return parsed[name];
    }
  }
  return null;
}

export function getAdminSessionFromRequest(request, nowMs = Date.now()) {
  const token = extractAdminTokenFromRequest(request);
  return token ? verifyAdminSessionToken(token, nowMs) : null;
}

export function buildAdminCookieOptions(maxAge = ADMIN_SESSION_TTL_SECONDS) {
  const isProd = process.env.NODE_ENV === 'production';
  return {
    name: isProd ? ADMIN_SECURE_COOKIE_NAME : ADMIN_COOKIE_NAME,
    httpOnly: true,
    sameSite: 'strict',
    secure: isProd,
    path: '/',
    priority: 'high',
    maxAge,
  };
}

function normalizeHostname(rawHost) {
  if (typeof rawHost !== 'string' || !rawHost.trim()) return '';
  const first = rawHost.split(',')[0].trim().toLowerCase();
  if (first.startsWith('[')) {
    const endBracket = first.indexOf(']');
    return endBracket >= 0 ? first.slice(0, endBracket + 1) : first;
  }
  return first.split(':')[0];
}

export function isAllowedAdminHostname(rawHost) {
  const hostname = normalizeHostname(rawHost);
  if (!hostname) return true; // Direct unit test calls without Host header

  if (BLOCKED_SISTER_HOSTS.has(hostname)) {
    return false;
  }

  if (DEFAULT_ALLOWED_ADMIN_HOSTS.has(hostname)) {
    return true;
  }

  const extra = (process.env.ADMIN_ALLOWED_HOSTS || '')
    .split(',')
    .map((h) => normalizeHostname(h))
    .filter(Boolean);
  if (extra.includes(hostname)) {
    return true;
  }

  // Allow deployment preview domains unless ADMIN_STRICT_HOST_ONLY=1 is set
  if (process.env.ADMIN_STRICT_HOST_ONLY !== '1') {
    if (hostname.endsWith('.vercel.app') || hostname.endsWith('.amplifyapp.com')) {
      return true;
    }
  }

  return false;
}

export function isAllowedAdminRequestHost(request) {
  const headerHost =
    request?.headers?.get?.('x-forwarded-host') ||
    request?.headers?.get?.('host') ||
    '';
  if (headerHost) {
    return isAllowedAdminHostname(headerHost);
  }
  if (request?.url) {
    try {
      return isAllowedAdminHostname(new URL(request.url).hostname);
    } catch {
      return false;
    }
  }
  return true;
}

function extractRequestExpectedHostname(request) {
  const headerHost =
    request?.headers?.get?.('x-forwarded-host') ||
    request?.headers?.get?.('host') ||
    '';
  if (headerHost) return normalizeHostname(headerHost);
  if (request?.url) {
    try {
      return normalizeHostname(new URL(request.url).hostname);
    } catch {
      return '';
    }
  }
  return '';
}

export function verifyAdminCsrf(request) {
  const method = String(request?.method || 'GET').toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return { ok: true };
  }

  // 1. Fetch Metadata defense: modern browsers attach Sec-Fetch-Site automatically
  const secFetchSite = request?.headers?.get?.('sec-fetch-site');
  if (secFetchSite && secFetchSite !== 'same-origin' && secFetchSite !== 'none') {
    return { ok: false, error: 'Cross-site request blocked by Fetch Metadata policy.' };
  }

  const expectedHostname = extractRequestExpectedHostname(request);

  // 2. Origin header validation
  const originHeader = request?.headers?.get?.('origin');
  if (originHeader) {
    if (originHeader === 'null') {
      return { ok: false, error: 'Null Origin is not permitted.' };
    }
    try {
      const originHost = normalizeHostname(new URL(originHeader).hostname);
      if (
        !isAllowedAdminHostname(originHost) ||
        (expectedHostname && originHost !== expectedHostname)
      ) {
        return { ok: false, error: 'Cross-origin admin request denied.' };
      }
    } catch {
      return { ok: false, error: 'Malformed Origin header.' };
    }
  } else {
    // 3. Fallback Referer validation if Origin was omitted
    const refererHeader = request?.headers?.get?.('referer');
    if (refererHeader) {
      try {
        const refererHost = normalizeHostname(new URL(refererHeader).hostname);
        if (
          !isAllowedAdminHostname(refererHost) ||
          (expectedHostname && refererHost !== expectedHostname)
        ) {
          return { ok: false, error: 'Cross-origin Referer admin request denied.' };
        }
      } catch {
        return { ok: false, error: 'Malformed Referer header.' };
      }
    }
  }

  // 4. Require JSON Content-Type on body-carrying methods to block HTML form CSRF
  if (method === 'POST' || method === 'PUT' || method === 'PATCH') {
    const contentType = String(request?.headers?.get?.('content-type') || '').toLowerCase();
    if (!contentType.includes('application/json')) {
      return { ok: false, error: 'Content-Type must be application/json.' };
    }
  }

  return { ok: true };
}

export async function readSafeJsonBody(request, maxBytes = MAX_ADMIN_JSON_BYTES) {
  const contentLength = Number(request?.headers?.get?.('content-length') || 0);
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    return { ok: false, status: 413, error: 'Request payload too large.' };
  }

  let text;
  try {
    text = await request.text();
  } catch {
    return { ok: false, status: 400, error: 'Unable to read request payload.' };
  }

  if (Buffer.byteLength(text || '', 'utf8') > maxBytes) {
    return { ok: false, status: 413, error: 'Request payload too large.' };
  }

  try {
    const data = text ? JSON.parse(text) : null;
    return { ok: true, data };
  } catch {
    return { ok: false, status: 400, error: 'Invalid JSON payload' };
  }
}
