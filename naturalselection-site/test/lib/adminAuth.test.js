import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  ADMIN_COOKIE_NAME,
  getAdminAuthConfig,
  verifyAdminCredentials,
  createAdminSessionToken,
  verifyAdminSessionToken,
  parseCookieHeader,
  getAdminSessionFromRequest,
  checkLoginRateLimit,
  recordFailedLoginAttempt,
  clearFailedLoginAttempts,
  resetAdminRateLimit,
  buildAdminCookieOptions,
} from '@/lib/adminAuth';

describe('adminAuth utilities', () => {
  const savedPassword = process.env.ADMIN_PASSWORD;
  const savedUser = process.env.ADMIN_USERNAME;
  const savedSecret = process.env.ADMIN_SESSION_SECRET;

  beforeEach(() => {
    process.env.ADMIN_PASSWORD = 'super-secret-password';
    process.env.ADMIN_USERNAME = 'dave';
    process.env.ADMIN_SESSION_SECRET = 'hmac-signing-secret-key';
    resetAdminRateLimit();
  });

  afterEach(() => {
    if (savedPassword === undefined) delete process.env.ADMIN_PASSWORD;
    else process.env.ADMIN_PASSWORD = savedPassword;
    if (savedUser === undefined) delete process.env.ADMIN_USERNAME;
    else process.env.ADMIN_USERNAME = savedUser;
    if (savedSecret === undefined) delete process.env.ADMIN_SESSION_SECRET;
    else process.env.ADMIN_SESSION_SECRET = savedSecret;
  });

  it('validates admin credentials with timing-safe comparison', () => {
    expect(getAdminAuthConfig().configured).toBe(true);
    expect(verifyAdminCredentials('dave', 'super-secret-password')).toBe(true);
    expect(verifyAdminCredentials('DAVE', 'super-secret-password')).toBe(true);
    expect(verifyAdminCredentials('', 'super-secret-password')).toBe(true);
    expect(verifyAdminCredentials('wronguser', 'super-secret-password')).toBe(false);
    expect(verifyAdminCredentials('dave', 'wrong-pass')).toBe(false);
  });

  it('signs and verifies HMAC session tokens and rejects expired or tampered tokens', () => {
    const t0 = 1_700_000_000_000;
    const token = createAdminSessionToken(t0);
    expect(token.split('.')).toHaveLength(2);

    const session = verifyAdminSessionToken(token, t0 + 5000);
    expect(session?.username).toBe('dave');

    // Expired
    expect(verifyAdminSessionToken(token, t0 + 1000 * 60 * 60 * 24 * 8)).toBeNull();
    // Tampered
    expect(verifyAdminSessionToken(`${token}x`, t0 + 1000)).toBeNull();
    expect(verifyAdminSessionToken('malformed', t0 + 1000)).toBeNull();
  });

  it('extracts sessions from Request cookie headers and NextRequest cookies', () => {
    const token = createAdminSessionToken();
    const parsed = parseCookieHeader(`foo=bar; ${ADMIN_COOKIE_NAME}=${encodeURIComponent(token)}`);
    expect(parsed[ADMIN_COOKIE_NAME]).toBe(token);

    const req = new Request('http://localhost:3000/api/admin/stats', {
      headers: { cookie: `${ADMIN_COOKIE_NAME}=${token}` },
    });
    expect(getAdminSessionFromRequest(req)?.username).toBe('dave');

    const mockNextReq = {
      cookies: {
        get: (name) => (name === ADMIN_COOKIE_NAME ? { value: token } : undefined),
      },
    };
    expect(getAdminSessionFromRequest(mockNextReq)?.username).toBe('dave');
    expect(buildAdminCookieOptions().httpOnly).toBe(true);
  });

  it('enforces brute-force login rate limiting', () => {
    const now = 1_000_000;
    for (let i = 0; i < 8; i += 1) {
      expect(checkLoginRateLimit('1.2.3.4', now).allowed).toBe(true);
      recordFailedLoginAttempt('1.2.3.4', now);
    }
    const blocked = checkLoginRateLimit('1.2.3.4', now + 1000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    clearFailedLoginAttempts('1.2.3.4');
    expect(checkLoginRateLimit('1.2.3.4', now + 2000).allowed).toBe(true);
  });
});
