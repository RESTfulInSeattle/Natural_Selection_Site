import { NextResponse } from 'next/server';
import { getCustomTracks } from '@/lib/dynamicCatalogStore';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
};

export async function GET() {
  try {
    const snapshot = await getCustomTracks();
    return NextResponse.json(snapshot, { headers: NO_STORE_HEADERS });
  } catch {
    return NextResponse.json(
      { tracks: [], updatedAt: null, storage: 'error' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
