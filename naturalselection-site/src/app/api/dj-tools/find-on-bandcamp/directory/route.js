import { NextResponse } from 'next/server';
import { searchBandcampDirectory } from '@/data/bandcampDirectory';
import {
  loadPersistedBandcampEntries,
  persistBandcampSubmission,
} from '@/lib/bandcampDirectoryStore';

export const dynamic = 'force-dynamic';

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
};

export async function GET(request) {
  await loadPersistedBandcampEntries();
  const url = new URL(request.url);
  const q = url.searchParams.get('q') || '';
  const entries = searchBandcampDirectory(q);
  return NextResponse.json(
    {
      count: entries.length,
      entries: entries.slice(0, 50),
    },
    { headers: NO_STORE_HEADERS }
  );
}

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

  const result = await persistBandcampSubmission({
    kind: body?.kind,
    name: body?.name,
    bandcampUrl: body?.bandcampUrl,
    trackTitle: body?.trackTitle,
    genres: body?.genres,
  });

  if (!result.valid) {
    return NextResponse.json(
      { error: result.error },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      entry: result.entry,
      persistedTo: result.persistedTo,
      message: `Added ${result.entry.name} (${result.entry.bandcampUrl}) to the Find on Bandcamp directory.`,
    },
    { status: 201, headers: NO_STORE_HEADERS }
  );
}
