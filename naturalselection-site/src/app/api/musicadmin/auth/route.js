import { NextResponse } from 'next/server';
import {
  ADMIN_COOKIE_NAME,
  ADMIN_SECURE_COOKIE_NAME,
  ADMIN_SECURITY_HEADERS,
  MIN_ADMIN_PASSWORD_LENGTH,
  buildAdminCookieOptions,
  checkLoginRateLimit,
  clearFailedLoginAttempts,
  createAdminSessionToken,
  extractAdminTokenFromRequest,
  getAdminAuthConfig,
  getAdminSessionFromRequest,
  isAllowedAdminRequestHost,
  readSafeJsonBody,
  recordFailedLoginAttempt,
  revokeAdminSessionToken,
  verifyAdminCredentials,
  verifyAdminCsrf,
} from '@/lib/adminAuth';
import { getS3Config } from '@/lib/s3Client';

export const dynamic = 'force-dynamic';

function getClientIp(request) {
  const forwarded = request?.headers?.get?.('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return request?.headers?.get?.('x-real-ip') || 'local';
}

export async function GET(request) {
  if (!isAllowedAdminRequestHost(request)) {
    return NextResponse.json({ error: 'Not Found' }, { status: 404, headers: ADMIN_SECURITY_HEADERS });
  }

  const authCfg = getAdminAuthConfig();
  const session = getAdminSessionFromRequest(request);

  if (!session) {
    // Do not disclose S3 bucket names, AWS regions, or infrastructure details to unauthenticated callers
    return NextResponse.json(
      {
        authenticated: false,
        username: null,
        expiresAt: null,
        authConfigured: authCfg.configured,
      },
      { headers: ADMIN_SECURITY_HEADERS }
    );
  }

  const s3Cfg = getS3Config();
  return NextResponse.json(
    {
      authenticated: true,
      username: session.username,
      expiresAt: session.expiresAt,
      authConfigured: authCfg.configured,
      s3Configured: s3Cfg.configured,
      s3Region: s3Cfg.region,
      primaryBucket: s3Cfg.primaryBucket,
      allowedBuckets: s3Cfg.allowedBuckets,
    },
    { headers: ADMIN_SECURITY_HEADERS }
  );
}

export async function POST(request) {
  if (!isAllowedAdminRequestHost(request)) {
    return NextResponse.json({ error: 'Not Found' }, { status: 404, headers: ADMIN_SECURITY_HEADERS });
  }

  const csrf = verifyAdminCsrf(request);
  if (!csrf.ok) {
    return NextResponse.json(
      { error: csrf.error },
      { status: 403, headers: ADMIN_SECURITY_HEADERS }
    );
  }

  const authCfg = getAdminAuthConfig();
  if (!authCfg.configured) {
    return NextResponse.json(
      {
        error: `ADMIN_PASSWORD is not configured or does not meet security requirements (minimum ${MIN_ADMIN_PASSWORD_LENGTH} characters, non-placeholder).`,
      },
      { status: 503, headers: ADMIN_SECURITY_HEADERS }
    );
  }

  const clientKey = getClientIp(request);
  const rate = checkLoginRateLimit(clientKey);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: `Too many login attempts. Please wait ${rate.retryAfterSeconds}s and try again.`,
      },
      {
        status: 429,
        headers: {
          ...ADMIN_SECURITY_HEADERS,
          'Retry-After': String(rate.retryAfterSeconds),
        },
      }
    );
  }

  const parsedBody = await readSafeJsonBody(request);
  if (!parsedBody.ok) {
    return NextResponse.json(
      { error: parsedBody.error },
      { status: parsedBody.status, headers: ADMIN_SECURITY_HEADERS }
    );
  }

  const username = parsedBody.data?.username || '';
  const password = parsedBody.data?.password || '';

  if (!verifyAdminCredentials(username, password)) {
    recordFailedLoginAttempt(clientKey);
    return NextResponse.json(
      { error: 'Invalid credentials' },
      { status: 401, headers: ADMIN_SECURITY_HEADERS }
    );
  }

  clearFailedLoginAttempts(clientKey);
  const token = createAdminSessionToken();
  const s3Cfg = getS3Config();
  const response = NextResponse.json(
    {
      authenticated: true,
      username: authCfg.username,
      s3Configured: s3Cfg.configured,
      primaryBucket: s3Cfg.primaryBucket,
      allowedBuckets: s3Cfg.allowedBuckets,
    },
    { headers: ADMIN_SECURITY_HEADERS }
  );

  const cookieOpts = buildAdminCookieOptions();
  response.cookies.set(cookieOpts.name, token, cookieOpts);
  return response;
}

export async function DELETE(request) {
  if (request && !isAllowedAdminRequestHost(request)) {
    return NextResponse.json({ error: 'Not Found' }, { status: 404, headers: ADMIN_SECURITY_HEADERS });
  }

  if (request) {
    const csrf = verifyAdminCsrf(request);
    if (!csrf.ok) {
      return NextResponse.json(
        { error: csrf.error },
        { status: 403, headers: ADMIN_SECURITY_HEADERS }
      );
    }
    const activeToken = extractAdminTokenFromRequest(request);
    if (activeToken) {
      revokeAdminSessionToken(activeToken);
    }
  }

  const response = NextResponse.json(
    { authenticated: false },
    { headers: ADMIN_SECURITY_HEADERS }
  );

  const clearOpts = {
    ...buildAdminCookieOptions(0),
    maxAge: 0,
  };
  response.cookies.set(clearOpts.name, '', clearOpts);

  // Also clear fallback cookie name if switching environments
  const altName =
    clearOpts.name === ADMIN_SECURE_COOKIE_NAME ? ADMIN_COOKIE_NAME : ADMIN_SECURE_COOKIE_NAME;
  if (altName === ADMIN_COOKIE_NAME) {
    response.cookies.set(ADMIN_COOKIE_NAME, '', {
      ...clearOpts,
      name: ADMIN_COOKIE_NAME,
      secure: false,
    });
  }

  return response;
}
