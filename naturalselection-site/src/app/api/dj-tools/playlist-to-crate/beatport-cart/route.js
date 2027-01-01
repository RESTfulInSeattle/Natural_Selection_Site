import { NextResponse } from 'next/server';
import {
  batchAddTracksToBeatportCart,
  fetchBeatportCarts,
} from '@/lib/playlistToCrate';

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

  const action = typeof body?.action === 'string' ? body.action.trim() : '';
  const token =
    typeof body?.token === 'string' && body.token.trim()
      ? body.token.trim()
      : process.env.BEATPORT_ACCESS_TOKEN || '';

  if (!token) {
    return NextResponse.json(
      { error: 'A Beatport API Bearer token is required for direct cart operations.' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  try {
    if (action === 'list-carts') {
      const carts = await fetchBeatportCarts(token);
      return NextResponse.json({ carts }, { headers: NO_STORE_HEADERS });
    }

    if (action === 'batch-add') {
      const cartId = typeof body?.cartId === 'string' ? body.cartId.trim() : 'default';
      const tracks = Array.isArray(body?.tracks) ? body.tracks : [];
      if (tracks.length === 0) {
        return NextResponse.json(
          { error: 'Select at least one track to add to your Beatport cart.' },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }

      const result = await batchAddTracksToBeatportCart({
        beatportToken: token,
        cartId,
        tracks,
      });
      return NextResponse.json(result, { headers: NO_STORE_HEADERS });
    }

    return NextResponse.json(
      { error: 'Invalid action. Expected "list-carts" or "batch-add".' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Beatport API request failed.';
    const status = /401|403|rejected/i.test(message) ? 401 : 502;
    return NextResponse.json(
      { error: message },
      { status, headers: NO_STORE_HEADERS }
    );
  }
}
