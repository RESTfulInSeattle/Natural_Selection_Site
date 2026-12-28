import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  ADMIN_COOKIE_NAME,
  ADMIN_SECURE_COOKIE_NAME,
  ADMIN_SESSION_TTL_SECONDS,
  getAdminAuthConfig,
  verifyAdminCredentials,
  createAdminSessionToken,
  verifyAdminSessionToken,
  revokeAdminSessionToken,
  parseCookieHeader,
  getAdminSessionFromRequest,
  checkLoginRateLimit,
  recordFailedLoginAttempt,
  clearFailedLoginAttempts,
  resetAdminRateLimit,
  buildAdminCookieOptions,
  getActiveAdminCookieName,
  isAllowedAdminHostname,
  isAllowedAdminRequestHost,
  verifyAdminCsrf,
  readSafeJsonBody,
} from '@/lib/adminAuth';

describe('adminAuth security utilities', () => {
  const savedPassword = process.env.ADMIN_PASSWORD;
  const savedUser = process.env.ADMIN_USERNAME;
  const savedSecret = process.env.ADMIN_SESSION_SECRET;
  const savedNodeEnv = process.env.NODE_ENV;
  const savedAllowedHosts = process.env.ADMIN_ALLOWED_HOSTS;
  const savedStrictHost = process.env.ADMIN_STRICT_HOST_ONLY;

  beforeEach(() => {
    process.env.ADMIN_PASSWORD = 'super-secret-password';
    process.env.ADMIN_USERNAME = 'dave';
    process.env.ADMIN_SESSION_SECRET = 'hmac-signing-secret-key-at-least-32-chars';
    resetAdminRateLimit();
  });

  afterEach(() => {
    if (savedPassword === undefined) delete process.env.ADMIN_PASSWORD;
    else process.env.ADMIN_PASSWORD = savedPassword;
    if (savedUser === undefined) delete process.env.ADMIN_USERNAME;
    else process.env.ADMIN_USERNAME = savedUser;
    if (savedSecret === undefined) delete process.env.ADMIN_SESSION_SECRET;
    else process.env.ADMIN_SESSION_SECRET = savedSecret;
    if (savedAllowedHosts === undefined) delete process.env.ADMIN_ALLOWED_HOSTS;
    else process.env.ADMIN_ALLOWED_HOSTS = savedAllowedHosts;
    if (savedStrictHost === undefined) delete process.env.ADMIN_STRICT_HOST_ONLY;
    else process.env.ADMIN_STRICT_HOST_ONLY = savedStrictHost;
    process.env.NODE_ENV = savedNodeEnv;
  });

  it('requires both username and strong non-placeholder password (>= 12 chars)', () => {
    expect(getAdminAuthConfig().configured).toBe(true);
    expect(verifyAdminCredentials('dave', 'super-secret-password')).toBe(true);
    expect(verifyAdminCredentials('DAVE', 'super-secret-password')).toBe(true);
    // Blank username bypass is strictly rejected
    expect(verifyAdminCredentials('', 'super-secret-password')).toBe(false);
    expect(verifyAdminCredentials('   ', 'super-secret-password')).toBe(false);
    expect(verifyAdminCredentials('wronguser', 'super-secret-password')).toBe(false);
    expect(verifyAdminCredentials('dave', 'wrong-pass')).toBe(false);
    expect(verifyAdminCredentials('dave', '')).toBe(false);

    // Rejects short (<12 chars) or placeholder passwords
    process.env.ADMIN_PASSWORD = 'shortpass';
    expect(getAdminAuthConfig().configured).toBe(false);
    expect(verifyAdminCredentials('dave', 'shortpass')).toBe(false);

    process.env.ADMIN_PASSWORD = 'replace-with-your-admin-password';
    expect(getAdminAuthConfig().configured).toBe(false);
  });

  it('signs, verifies, expires after 12h, and revokes HKDF-HMAC session tokens', () => {
    const t0 = 1_700_000_000_000;
    const token = createAdminSessionToken(t0);
    expect(token.split('.')).toHaveLength(2);

    const session = verifyAdminSessionToken(token, t0 + 5000);
    expect(session?.username).toBe('dave');
    expect(session?.jti).toBeTruthy();

    // Expired past 12 hours
    expect(
      verifyAdminSessionToken(token, t0 + (ADMIN_SESSION_TTL_SECONDS + 60) * 1000)
    ).toBeNull();
    // Tampered
    expect(verifyAdminSessionToken(`${token}x`, t0 + 1000)).toBeNull();
    expect(verifyAdminSessionToken('malformed', t0 + 1000)).toBeNull();

    // Explicit server-side token revocation on sign-out & pruning once expired
    expect(revokeAdminSessionToken('invalid-token', t0)).toBe(false);
    expect(revokeAdminSessionToken(token, t0 + 5000)).toBe(true);
    expect(verifyAdminSessionToken(token, t0 + 6000)).toBe(null);

    const token2 = createAdminSessionToken(t0 + (ADMIN_SESSION_TTL_SECONDS + 10) * 1000);
    expect(
      verifyAdminSessionToken(token2, t0 + (ADMIN_SESSION_TTL_SECONDS + 20) * 1000)?.username
    ).toBe('dave');
  });

  it('extracts sessions from cookies and applies __Host- SameSite=Strict in production', () => {
    const token = createAdminSessionToken();
    const parsed = parseCookieHeader(`foo=bar; ${ADMIN_COOKIE_NAME}=${encodeURIComponent(token)}`);
    expect(parsed[ADMIN_COOKIE_NAME]).toBe(token);

    const req = new Request('http://localhost:3000/api/musicadmin/stats', {
      headers: { cookie: `${ADMIN_COOKIE_NAME}=${token}` },
    });
    expect(getAdminSessionFromRequest(req)?.username).toBe('dave');

    const mockNextReq = {
      cookies: {
        get: (name) => (name === ADMIN_COOKIE_NAME ? { value: token } : undefined),
      },
    };
    expect(getAdminSessionFromRequest(mockNextReq)?.username).toBe('dave');

    const devCookie = buildAdminCookieOptions();
    expect(devCookie.httpOnly).toBe(true);
    expect(devCookie.sameSite).toBe('strict');
    expect(devCookie.name).toBe(ADMIN_COOKIE_NAME);

    process.env.NODE_ENV = 'production';
    expect(getActiveAdminCookieName()).toBe(ADMIN_SECURE_COOKIE_NAME);
    const prodCookie = buildAdminCookieOptions();
    expect(prodCookie.name).toBe('__Host-ns_musicadmin_session');
    expect(prodCookie.secure).toBe(true);
    expect(prodCookie.sameSite).toBe('strict');
    expect(prodCookie.path).toBe('/');
  });

  it('enforces brute-force login rate limiting (5 attempts per 15m window)', () => {
    const now = 1_000_000;
    for (let i = 0; i < 5; i += 1) {
      expect(checkLoginRateLimit('1.2.3.4', now).allowed).toBe(true);
      recordFailedLoginAttempt('1.2.3.4', now);
    }
    const blocked = checkLoginRateLimit('1.2.3.4', now + 1000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    clearFailedLoginAttempts('1.2.3.4');
    expect(checkLoginRateLimit('1.2.3.4', now + 2000).allowed).toBe(true);
  });

  it('restricts admin access to naturalselectionmusic.com and blocks sister domains', () => {
    expect(isAllowedAdminHostname('naturalselectionmusic.com')).toBe(true);
    expect(isAllowedAdminHostname('www.naturalselectionmusic.com:443')).toBe(true);
    expect(isAllowedAdminHostname('localhost:3000')).toBe(true);
    expect(isAllowedAdminHostname('[::1]:3000')).toBe(true);
    expect(isAllowedAdminHostname('my-preview.vercel.app')).toBe(true);
    expect(isAllowedAdminHostname('naturalselectiondeejaying.com')).toBe(false);
    expect(isAllowedAdminHostname('claytonthechemist.com')).toBe(false);
    expect(isAllowedAdminHostname('evil.example.com')).toBe(false);

    process.env.ADMIN_ALLOWED_HOSTS = 'admin-preview.naturalselectionmusic.com';
    expect(isAllowedAdminHostname('admin-preview.naturalselectionmusic.com')).toBe(true);

    process.env.ADMIN_STRICT_HOST_ONLY = '1';
    expect(isAllowedAdminHostname('my-branch.vercel.app')).toBe(false);

    const blockedReq = new Request('https://claytonthechemist.com/api/musicadmin/auth', {
      headers: { host: 'claytonthechemist.com' },
    });
    expect(isAllowedAdminRequestHost(blockedReq)).toBe(false);

    const allowedReq = new Request('https://naturalselectionmusic.com/api/musicadmin/auth', {
      headers: { host: 'naturalselectionmusic.com' },
    });
    expect(isAllowedAdminRequestHost(allowedReq)).toBe(true);
  });

  it('validates CSRF headers (Sec-Fetch-Site, Origin, Referer, JSON Content-Type) and payload bounds', async () => {
    expect(
      verifyAdminCsrf(
        new Request('https://naturalselectionmusic.com/api/musicadmin/auth', {
          method: 'POST',
          headers: {
            host: 'naturalselectionmusic.com',
            origin: 'https://naturalselectionmusic.com',
            'sec-fetch-site': 'same-origin',
            'content-type': 'application/json',
          },
        })
      ).ok
    ).toBe(true);

    // Cross-site Fetch Metadata blocked
    expect(
      verifyAdminCsrf(
        new Request('https://naturalselectionmusic.com/api/musicadmin/auth', {
          method: 'POST',
          headers: {
            host: 'naturalselectionmusic.com',
            'sec-fetch-site': 'cross-site',
            'content-type': 'application/json',
          },
        })
      ).ok
    ).toBe(false);

    // Mismatched Origin blocked
    expect(
      verifyAdminCsrf(
        new Request('https://naturalselectionmusic.com/api/musicadmin/auth', {
          method: 'POST',
          headers: {
            host: 'naturalselectionmusic.com',
            origin: 'https://attacker.example.com',
            'content-type': 'application/json',
          },
        })
      ).ok
    ).toBe(false);

    // Null Origin blocked
    expect(
      verifyAdminCsrf(
        new Request('https://naturalselectionmusic.com/api/musicadmin/auth', {
          method: 'POST',
          headers: {
            host: 'naturalselectionmusic.com',
            origin: 'null',
            'content-type': 'application/json',
          },
        })
      ).ok
    ).toBe(false);

    // Cross-origin Referer blocked
    expect(
      verifyAdminCsrf(
        new Request('https://naturalselectionmusic.com/api/musicadmin/tracks?id=1', {
          method: 'DELETE',
          headers: {
            host: 'naturalselectionmusic.com',
            referer: 'https://attacker.example.com/csrf.html',
          },
        })
      ).ok
    ).toBe(false);

    // Form Content-Type blocked on POST
    expect(
      verifyAdminCsrf(
        new Request('https://naturalselectionmusic.com/api/musicadmin/auth', {
          method: 'POST',
          headers: {
            host: 'naturalselectionmusic.com',
            'content-type': 'application/x-www-form-urlencoded',
          },
        })
      ).ok
    ).toBe(false);

    // Malformed Origin / Referer headers blocked
    expect(
      verifyAdminCsrf(
        new Request('https://naturalselectionmusic.com/api/musicadmin/auth', {
          method: 'POST',
          headers: {
            host: 'naturalselectionmusic.com',
            origin: ':::not-a-url',
            'content-type': 'application/json',
          },
        })
      ).ok
    ).toBe(false);

    expect(
      verifyAdminCsrf(
        new Request('https://naturalselectionmusic.com/api/musicadmin/tracks?id=1', {
          method: 'DELETE',
          headers: {
            host: 'naturalselectionmusic.com',
            referer: ':::not-a-url',
          },
        })
      ).ok
    ).toBe(false);

    // Payload size limit enforced (both Content-Length header and actual body bytes)
    const headerHugeReq = new Request('https://naturalselectionmusic.com/api/musicadmin/tracks', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'content-length': '999999' },
      body: JSON.stringify({ ok: true }),
    });
    expect((await readSafeJsonBody(headerHugeReq)).status).toBe(413);
    const hugeReq = new Request('https://naturalselectionmusic.com/api/musicadmin/tracks', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ pad: 'x'.repeat(70_000) }),
    });
    const parsedHuge = await readSafeJsonBody(hugeReq);
    expect(parsedHuge.ok).toBe(false);
    expect(parsedHuge.status).toBe(413);
  });
});
