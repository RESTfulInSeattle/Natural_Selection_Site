import Image from "next/image";
import Link from "next/link";
import ClaytonAndFulcrumTabs from "@/components/ClaytonAndFulcrumTabs";
import { CLAYTON_FULCRUM_LINKS } from "@/data/claytonAndFulcrumData";

export const metadata = {
  title: "Clayton & Fulcrum | Breakbeat Funk & Soul | Natural Selection",
  description:
    "Artist page for Clayton & Fulcrum — Philadelphia breakbeat funk, nu jazz, and nu soul duo. Stream DJ mixes, The Soul Purpose, Songs From The Soul City, archival photos, and press.",
};

export default function ClaytonAndFulcrum() {
  return (
    <div className="min-h-screen theme-page relative overflow-x-hidden">
      {/* Flowing Hero Backdrop */}
      <div className="absolute inset-x-0 top-0 h-[440px] sm:h-[500px] md:h-[560px] overflow-hidden pointer-events-none select-none">
        <Image
          src="/images/pages/clayton-and-fulcrum/hero-rooftop.jpg"
          alt="Black and white portrait of Clayton & Fulcrum on a rooftop overlooking Center City Philadelphia"
          fill
          priority
          sizes="100vw"
          className="object-cover object-[center_18%]"
          quality={90}
        />

        {/* Ambient Scrim & Smooth Vertical Fade into Page Background */}
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/80 via-slate-950/50 to-white/20 dark:from-black/80 dark:via-black/60 dark:to-black/45 backdrop-blur-[0.5px]" />
        <div className="absolute inset-x-0 bottom-0 h-56 sm:h-64 bg-gradient-to-t from-white via-white/75 to-transparent dark:from-[#07090d] dark:via-[#07090d]/75 dark:to-transparent" />
      </div>

      {/* Foreground Content */}
      <div className="relative z-10">
        {/* Hero Header */}
        <div className="py-10 sm:py-14">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col items-center gap-3 text-center">
              <div className="max-w-2xl">
                <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold tracking-tight text-white mb-2 drop-shadow-lg">
                  Clayton &amp; Fulcrum
                </h1>
                <p className="text-xs sm:text-sm text-slate-200 font-medium mb-4 drop-shadow-md">
                  Breakbeat Funk • Nu Funk • Nu Jazz • Nu Soul • House • Drum &amp; Bass
                </p>

                <blockquote className="text-sm sm:text-base text-slate-100 italic font-light drop-shadow-md">
                  &quot;Once we shed those constrictions, our creativity exploded... Now we let the feeling of the song dictate its tempo and structure.&quot;
                  <span className="text-slate-300 not-italic ml-2 font-medium">— The City Paper, 2003</span>
                </blockquote>
              </div>
            </div>
          </div>
        </div>

        {/* Main Content - Tabs & Sections */}
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-2 pb-8">
          <div className="mb-12">
            <ClaytonAndFulcrumTabs />
          </div>

          {/* Sound Philosophy */}
          <div className="theme-card-glass rounded-2xl p-5 sm:p-8 mb-10">
            <h2 className="text-xl sm:text-2xl font-bold mb-4 text-center theme-heading">
              Breakbeat Funk from the City of Soul
            </h2>
            <div className="text-center max-w-3xl mx-auto">
              <p className="text-sm sm:text-base theme-body leading-relaxed">
                Blending the warmth of classic funk, soul, jazz, Latin, Jamaican, Brazilian, and African music with electronic production and dub mixing techniques — Clayton &amp; Fulcrum brought their live and DJ sets from Philadelphia to New York City and Washington D.C., opening for De La Soul, Massive Attack, and DJ Krush.
              </p>
            </div>
          </div>

          {/* Call to Action */}
          <div className="theme-cta rounded-2xl p-6 sm:p-8 text-center border shadow-xl">
            <p className="text-sm sm:text-base theme-muted mb-6">
              Explore the archive, stream the albums, or reach out for bookings and licensing.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <a
                href={CLAYTON_FULCRUM_LINKS.soundcloud}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block bg-[#ff5500] hover:bg-[#e04b00] text-white px-6 py-2.5 rounded-xl text-sm font-semibold transition-colors duration-200 shadow-md shadow-orange-950/20"
              >
                Follow on SoundCloud
              </a>
              <Link
                href="/contact"
                className="inline-block brand-btn-glass px-6 py-2.5 rounded-xl text-sm font-bold"
              >
                Get In Touch
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
