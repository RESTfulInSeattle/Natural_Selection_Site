import { Suspense } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import DigThisTool from '@/components/DigThisTool';

export const metadata = {
  title: 'Dig This — DJ Crate Discovery | Natural Selection',
  description:
    'Enter any song title you love to dig deeper into the artist, record label catalog, official Bandcamp pages, and similar music across DJ stores.',
};

export default function DigThisPage() {
  return (
    <div className="min-h-screen theme-page relative overflow-x-hidden">
      {/* Flowing Hero Background */}
      <div className="absolute inset-x-0 top-0 h-[500px] sm:h-[560px] overflow-hidden pointer-events-none select-none">
        <Image
          src="/images/pages/clayton-the-chemist/clayton-seattle-panorama-hero.jpg"
          alt="Seattle skyline and Puget Sound backdrop for Dig This crate discovery tool"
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
          {/* Breadcrumb */}
          <div className="mb-6">
            <Link
              href="/dj-tools"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-semibold backdrop-blur-md border border-white/20 transition-colors"
            >
              <span aria-hidden="true">←</span>
              <span>DJ Tools</span>
            </Link>
          </div>

          {/* Header */}
          <div className="mb-8 text-center sm:text-left">
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-white drop-shadow-lg mb-2">
              Dig This
            </h1>
            <p className="text-sm sm:text-base text-slate-200 max-w-2xl drop-shadow-md">
              Enter a song you really like to dig deeper into the artist, uncover the record label catalog, jump to Bandcamp pages, and find more music in the same lane.
            </p>
          </div>

          {/* Tool Workspace */}
          <Suspense
            fallback={
              <div className="theme-card-glass rounded-2xl p-8 text-center theme-muted">
                Loading Dig This crate engine...
              </div>
            }
          >
            <DigThisTool />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
