import { Suspense } from "react";
import Image from "next/image";
import AggregatedMusicPlayer from "@/components/AggregatedMusicPlayer";

export const metadata = {
  title: "Music Player | Natural Selection",
  description:
    "Play DJ mixes and releases from Clayton The Chemist and Clayton & Fulcrum",
};

export default function MusicPlayerPage() {
  return (
    <div className="min-h-screen theme-page relative overflow-x-hidden">
      {/* Flowing Hero Puget Sound Background */}
      <div className="absolute inset-x-0 top-0 h-[500px] sm:h-[580px] overflow-hidden pointer-events-none select-none">
        <Image
          src="/images/pages/music/music-sound-hero.jpg"
          alt="Puget Sound shoreline and sunlit clouds over the water"
          fill
          priority
          sizes="100vw"
          className="object-cover object-center"
          quality={90}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/80 via-slate-950/45 to-white/20 dark:from-black/85 dark:via-black/55 dark:to-black/40 backdrop-blur-[0.5px]" />
        <div className="absolute inset-x-0 bottom-0 h-52 bg-gradient-to-t from-white via-white/75 to-transparent dark:from-[#07090d] dark:via-[#07090d]/75 dark:to-transparent" />
      </div>

      {/* Foreground Content */}
      <div className="relative z-10">

        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
          <Suspense
            fallback={
              <div className="theme-card-glass rounded-2xl p-8 text-center theme-muted">
                Loading Music Player...
              </div>
            }
          >
            <AggregatedMusicPlayer />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
