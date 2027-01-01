import { Suspense } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import BPMCounterTool from '@/components/BPMCounterTool';

export const metadata = {
  title: 'BPM Counter — DJ Tap Tempo & Pitch Calculator | Natural Selection',
  description:
    'Precision DJ tap tempo counter, turntable & CDJ pitch fader percentage calculator, half-time/double-time bridges, and Beat FX delay millisecond chart.',
};

export default function BPMCounterPage() {
  return (
    <div className="min-h-screen theme-page relative overflow-x-clip">
      {/* Flowing Hero Background */}
      <div className="absolute inset-x-0 top-0 h-[420px] sm:h-[560px] overflow-hidden pointer-events-none select-none">
        <Image
          src="/images/pages/clayton-the-chemist/clayton-seattle-panorama-hero.jpg"
          alt="Seattle skyline and Puget Sound backdrop for Natural Selection BPM Counter"
          fill
          priority
          sizes="100vw"
          className="object-cover object-center"
          quality={90}
        />
        <div className="absolute inset-0 bg-slate-950/60 dark:bg-black/70 backdrop-blur-[0.5px]" />
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/80 via-slate-950/35 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-40 sm:h-56 bg-gradient-to-t from-white via-white/75 to-transparent dark:from-[#07090d] dark:via-[#07090d]/75 dark:to-transparent" />
      </div>

      {/* Foreground Content */}
      <div className="relative z-10">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 pt-3 sm:pt-8 lg:pt-10 pb-16 sm:pb-20">
          {/* Compact Breadcrumb + Header (keeps BPM + Tap Pad above the fold on mobile) */}
          <div className="mb-3 sm:mb-7">
            <div className="flex items-center justify-between gap-3 sm:block">
              <Link
                href="/dj-tools"
                className="inline-flex items-center gap-1.5 px-3 py-1 sm:px-3.5 sm:py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-semibold backdrop-blur-md border border-white/20 transition-colors shrink-0 sm:mb-5"
              >
                <span aria-hidden="true">←</span>
                <span>DJ Tools</span>
              </Link>
              <h1 className="text-xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-white drop-shadow-lg sm:mb-2 truncate">
                BPM Counter
              </h1>
            </div>

            <p className="hidden sm:block text-sm sm:text-base text-slate-200 max-w-2xl drop-shadow-md">
              Clock vinyl pressings and live club tracks with least-squares tap precision, compute exact turntable and CDJ pitch fader adjustments, and dial in Beat FX delay subdivisions.
            </p>
          </div>

          {/* Tool Workspace */}
          <Suspense
            fallback={
              <div className="theme-card-glass rounded-2xl p-8 text-center theme-muted">
                Loading BPM Counter console...
              </div>
            }
          >
            <BPMCounterTool />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
