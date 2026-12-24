import { NextResponse } from 'next/server';
import {
  ADMIN_COOKIE_NAME,
  buildAdminCookieOptions,
  checkLoginRateLimit,
  clearFailedLoginAttempts,
  createAdminSessionToken,
  getAdminAuthConfig,
  getAdminSessionFromRequest,
  recordFailedLoginAttempt,
  verifyAdminCredentials,
} from '@/lib/adminAuth';
import { getS3Config } from '@/lib/s3Client';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
};

function getClientIp(request) {
  const forwarded = request?.headers?.get?.('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return request?.headers?.get?.('x-real-ip') || 'local';
}

export async function GET(request) {
  const authCfg = getAdminAuthConfig();
  const s3Cfg = getS3Config();
  const session = getAdminSessionFromRequest(request);

  return NextResponse.json(
    {
      authenticated: Boolean(session),
      username: session?.username || null,
      expiresAt: session?.expiresAt || null,
      authConfigured: authCfg.configured,
      s3Configured: s3Cfg.configured,
      s3Region: s3Cfg.region,
      primaryBucket: s3Cfg.primaryBucket,
      allowedBuckets: s3Cfg.allowedBuckets,
    },
    { headers: NO_STORE_HEADERS }
  );
}

export async function POST(request) {
  const authCfg = getAdminAuthConfig();
  if (!authCfg.configured) {
    return NextResponse.json(
      {
        error:
          'ADMIN_PASSWORD is not configured on the server (must be at least 6 characters). Set ADMIN_PASSWORD in your environment variables.',
      },
      { status: 503, headers: NO_STORE_HEADERS }
    );
  }

  const clientKey = getClientIp(request);
  const rate = checkLoginRateLimit(clientKey);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: `Too many login attempts. Please wait ${rate.retryAfterSeconds}s and try again.`,
      },
      { status: 429, headers: NO_STORE_HEADERS }
    );
  }

  let body;
  try {
    const text = await request.text();
    body = text ? JSON.parse(text) : null;
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON payload' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const username = body?.username || '';
  const password = body?.password || '';

  if (!verifyAdminCredentials(username, password)) {
    recordFailedLoginAttempt(clientKey);
    return NextResponse.json(
      { error: 'Invalid credentials' },
      { status: 401, headers: NO_STORE_HEADERS }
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
    { headers: NO_STORE_HEADERS }
  );

  const cookieOpts = buildAdminCookieOptions();
  response.cookies.set(cookieOpts.name, token, cookieOpts);
  return response;
}

export async function DELETE() {
  const response = NextResponse.json(
    { authenticated: false },
    { headers: NO_STORE_HEADERS }
  );
  response.cookies.set(ADMIN_COOKIE_NAME, '', {
    ...buildAdminCookieOptions(0),
    maxAge: 0,
  });
  return response;
}
