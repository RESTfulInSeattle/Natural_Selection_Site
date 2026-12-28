import { NextResponse } from 'next/server';
import { searchTracks, digTrack } from '@/lib/digThis';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const mode = searchParams.get('mode') || 'search';

    if (mode === 'dig') {
      const title = (searchParams.get('title') || '').trim();
      const artist = (searchParams.get('artist') || '').trim();

      if (!title && !artist) {
        return NextResponse.json(
          { error: 'A song title or artist is required to dig.' },
          { status: 400 }
        );
      }

      const result = await digTrack({
        title,
        artist,
        album: (searchParams.get('album') || '').trim(),
        recordingId: (searchParams.get('recordingId') || '').trim(),
        artistId: (searchParams.get('artistId') || '').trim(),
        releaseId: (searchParams.get('releaseId') || '').trim(),
        itunesArtistId: (searchParams.get('itunesArtistId') || '').trim(),
        itunesCollectionId: (searchParams.get('itunesCollectionId') || '').trim(),
      });

      return NextResponse.json(result);
    }

    const q = (searchParams.get('q') || '').trim();
    const artist = (searchParams.get('artist') || '').trim();

    if (!q) {
      return NextResponse.json(
        { error: 'Please enter a song title to start digging.' },
        { status: 400 }
      );
    }

    const result = await searchTracks({ query: q, artist });
    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      { error: 'Unable to complete crate dig request right now.' },
      { status: 500 }
    );
  }
}
