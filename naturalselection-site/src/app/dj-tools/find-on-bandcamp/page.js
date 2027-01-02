import { Suspense } from 'react';
import Image from 'next/image';
import PlaylistToCrateTool from '@/components/PlaylistToCrateTool';

export const metadata = {
  title: 'Find on Bandcamp - Support Independent Artists & Labels | Natural Selection',
  description:
    'Enter playlists, albums, or songs from Spotify, Apple Music, SoundCloud, YouTube, or Discogs to find matching tracks and releases on Bandcamp where more of your purchase supports the artists and labels, with verified fallback links to other download stores.',
};

const CAPABILITY_PILLS = [
  'Playlists · Albums · Songs',
  'Spotify · Apple Music · SoundCloud',
  'Bandcamp Tracks & Releases First',
  'Direct Artist & Label Support',
  'Fallback to 8+ Other Stores',
  'Fast-Buy Queue & CSV/M3U Export',
];

export default function FindOnBandcampPage() {
  return (
    <div className="min-h-screen theme-page relative overflow-x-hidden">
      {/* Flowing Hero Background */}
      <div className="absolute inset-x-0 top-0 h-[500px] sm:h-[560px] overflow-hidden pointer-events-none select-none">
        <Image
          src="/images/pages/clayton-the-chemist/clayton-seattle-panorama-hero.jpg"
          alt="Seattle skyline and Puget Sound backdrop for Find on Bandcamp tool"
          fill
          priority
          sizes="100vw"
          className="object-cover object-center"
          quality={90}
        />
        <div className="absolute inset-0 bg-slate-950/60 dark:bg-black/70 backdrop-blur-[0.5px]" />
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/80 via-slate-950/35 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-48 sm:h-56 bg-gradient-to-t from-white via-white/75 to-transparent dark:from-[#07090d] dark:via-[#07090d]/75 dark:to-transparent" />
      </div>

      {/* Foreground Content */}
      <div className="relative z-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-20">
          {/* Header */}
          <div className="mb-7 text-center sm:text-left">
            <h1 className="text-xl sm:text-xl lg:text-2xl font-extrabold tracking-tight text-white drop-shadow-lg mb-2">
              Find on Bandcamp
            </h1>
            <p className="text-sm sm:text-base text-slate-200 max-w-3xl drop-shadow-md">
              Paste a Spotify, Apple Music, SoundCloud, YouTube, or Discogs link, or drop in a tracklist file, to find the songs and releases on Bandcamp, where more of every purchase goes directly to the labels and artists. If a track isn&apos;t on Bandcamp, verified links on other download stores are shown right alongside it.
            </p>

          </div>

          {/* Tool Workspace */}
          <Suspense
            fallback={
              <div className="theme-card-glass rounded-2xl p-8 text-center theme-muted">
                Loading Find on Bandcamp...
              </div>
            }
          >
            <PlaylistToCrateTool />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
