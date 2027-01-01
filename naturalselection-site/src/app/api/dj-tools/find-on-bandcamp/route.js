import { NextResponse } from 'next/server';
import { resolvePlaylistToCrate } from '@/lib/playlistToCrate';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
};

export async function POST(request) {
  let body;
  try {
    const text = await request.text();
    body = text ? JSON.parse(text) : null;
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON payload.' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const url = typeof body?.url === 'string' ? body.url.trim() : '';
  const tracklistText =
    typeof body?.tracklistText === 'string' ? body.tracklistText.trim() : '';
  const enrich = body?.enrich !== false;
  const beatportToken =
    typeof body?.beatportToken === 'string' && body.beatportToken.trim()
      ? body.beatportToken.trim()
      : process.env.BEATPORT_ACCESS_TOKEN || null;

  if (!url && !tracklistText) {
    return NextResponse.json(
      {
        error:
          'Provide a Spotify, Apple Music, or SoundCloud playlist, album, or song URL—or enter a song or tracklist.',
      },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const result = await resolvePlaylistToCrate({
      url,
      tracklistText,
      enrich,
      beatportToken,
    });
    return NextResponse.json(result, { headers: NO_STORE_HEADERS });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : 'Unable to look up tracks right now.';
    const isClientError =
      /unsupported|valid url|please paste|at least one track|only http/i.test(message);
    return NextResponse.json(
      { error: message },
      { status: isClientError ? 400 : 422, headers: NO_STORE_HEADERS }
    );
  }
}
