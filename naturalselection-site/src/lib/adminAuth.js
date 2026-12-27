import crypto from 'crypto';

export const ADMIN_COOKIE_NAME = 'ns_admin_session';
export const ADMIN_SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX_ATTEMPTS = 8;

function getRateLimitMap() {
  if (!globalThis.__nsAdminLoginAttempts) {
    globalThis.__nsAdminLoginAttempts = new Map();
  }
  return globalThis.__nsAdminLoginAttempts;
}

export function resetAdminRateLimit() {
  globalThis.__nsAdminLoginAttempts = new Map();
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

export function getAdminAuthConfig() {
  const password = process.env.ADMIN_PASSWORD || '';
  const username = (process.env.ADMIN_USERNAME || 'dave').trim();
  const sessionSecret = process.env.ADMIN_SESSION_SECRET || (password ? `ns-admin-secret:${password}` : '');

  return {
    configured: Boolean(password && password.length >= 6),
    username,
    password,
    sessionSecret,
  };
}

function timingSafeStringMatch(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

export function verifyAdminCredentials(inputUsername, inputPassword) {
  const cfg = getAdminAuthConfig();
  if (!cfg.configured) return false;
  const cleanUser = typeof inputUsername === 'string' ? inputUsername.trim() : '';
  const userMatches = !cleanUser || timingSafeStringMatch(cleanUser.toLowerCase(), cfg.username.toLowerCase());
  const passMatches = timingSafeStringMatch(String(inputPassword || ''), cfg.password);
  return userMatches && passMatches;
}

export function createAdminSessionToken(nowMs = Date.now()) {
  const cfg = getAdminAuthConfig();
  if (!cfg.configured || !cfg.sessionSecret) {
    throw new Error('Admin authentication is not configured');
  }

  const payloadObj = {
    sub: cfg.username,
    iat: Math.floor(nowMs / 1000),
    exp: Math.floor(nowMs / 1000) + ADMIN_SESSION_TTL_SECONDS,
  };

  const payloadB64 = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', cfg.sessionSecret)
    .update(payloadB64)
    .digest('base64url');

  return `${payloadB64}.${sig}`;
}

export function verifyAdminSessionToken(token, nowMs = Date.now()) {
  const cfg = getAdminAuthConfig();
  if (!cfg.configured || !cfg.sessionSecret || typeof token !== 'string') {
    return null;
  }

  const parts = token.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  const [payloadB64, providedSig] = parts;

  const expectedSig = crypto
    .createHmac('sha256', cfg.sessionSecret)
    .update(payloadB64)
    .digest('base64url');

  if (!timingSafeStringMatch(providedSig, expectedSig)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    const nowSec = Math.floor(nowMs / 1000);
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp <= nowSec) {
      return null;
    }
    return {
      username: parsed.sub || cfg.username,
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

export function getAdminSessionFromRequest(request, nowMs = Date.now()) {
  let token = null;
  if (request?.cookies && typeof request.cookies.get === 'function') {
    token = request.cookies.get(ADMIN_COOKIE_NAME)?.value || null;
  }
  if (!token && request?.headers && typeof request.headers.get === 'function') {
    const parsed = parseCookieHeader(request.headers.get('cookie'));
    token = parsed[ADMIN_COOKIE_NAME] || null;
  }
  return token ? verifyAdminSessionToken(token, nowMs) : null;
}

export function buildAdminCookieOptions(maxAge = ADMIN_SESSION_TTL_SECONDS) {
  return {
    name: ADMIN_COOKIE_NAME,
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge,
  };
}
