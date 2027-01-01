import { NextResponse } from 'next/server';
import { enrichTracksDeepBatch } from '@/lib/playlistToCrate';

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

  const rawTracks = Array.isArray(body?.tracks) ? body.tracks : [];
  if (rawTracks.length === 0) {
    return NextResponse.json(
      { error: 'Provide at least one track to enrich.' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const tracks = rawTracks.slice(0, 12).map((t, idx) => ({
    index: Number(t?.index) || idx + 1,
    id: String(t?.id || `batch-${idx + 1}`),
    title: String(t?.title || '').trim(),
    artist: String(t?.artist || '').trim(),
    searchTitle: String(t?.searchTitle || t?.title || '').trim(),
    searchArtist: String(t?.searchArtist || t?.artist || '').trim(),
    searchQuery: String(t?.searchQuery || `${t?.artist || ''} ${t?.title || ''}`).trim(),
    album: typeof t?.album === 'string' ? t.album : null,
    label: typeof t?.label === 'string' ? t.label : null,
    releaseYear: typeof t?.releaseYear === 'string' ? t.releaseYear : null,
    durationMs: typeof t?.durationMs === 'number' ? t.durationMs : null,
    artworkUrl: typeof t?.artworkUrl === 'string' ? t.artworkUrl : null,
    previewUrl: typeof t?.previewUrl === 'string' ? t.previewUrl : null,
    sourceUrl: typeof t?.sourceUrl === 'string' ? t.sourceUrl : null,
    directPurchaseUrl: typeof t?.directPurchaseUrl === 'string' ? t.directPurchaseUrl : null,
  }));

  const beatportToken =
    typeof body?.beatportToken === 'string' && body.beatportToken.trim()
      ? body.beatportToken.trim()
      : process.env.BEATPORT_ACCESS_TOKEN || null;

  try {
    const result = await enrichTracksDeepBatch(tracks, { beatportToken });
    return NextResponse.json(result, { headers: NO_STORE_HEADERS });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to enrich tracks right now.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
