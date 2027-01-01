import { NextResponse } from 'next/server';
import { buildOpenBandcampDirectoryFeed } from '@/lib/bandcampDirectoryStore';

export const dynamic = 'force-dynamic';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept',
  'Cache-Control': 'public, max-age=300',
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(request) {
  const url = new URL(request.url);
  const q = url.searchParams.get('q') || '';
  const kind = url.searchParams.get('kind') || '';

  const feed = await buildOpenBandcampDirectoryFeed({
    origin: url.origin,
    query: q,
    kind,
  });

  return NextResponse.json(feed, { status: 200, headers: CORS_HEADERS });
}
