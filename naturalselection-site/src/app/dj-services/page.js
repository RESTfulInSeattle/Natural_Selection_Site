import Image from "next/image";
import Link from "next/link";
import { getDJEventPhotos } from "@/lib/djGallery";
import DJServicesTabs from "@/components/DJServicesTabs";

export const metadata = {
  title: "DJ Services | Natural Selection",
  description:
    "Professional event DJ services in Seattle for weddings, corporate events, nightclubs, fundraisers, and festivals. Explore event photos, sample DJ mixes, scalable audio & lighting equipment, and an interactive event planner.",
};

export default function DJServices() {
  const eventCategories = getDJEventPhotos();

  return (
    <div className="min-h-screen theme-page relative overflow-x-hidden">
      {/* Flowing Hero Ballroom Background */}
      <div className="absolute inset-x-0 top-0 h-[560px] sm:h-[640px] md:h-[720px] overflow-hidden pointer-events-none select-none">
        <Image
          src="/images/pages/dj-services/dj-ballroom-hero.jpg"
          alt="Natural Selection DJ looking out over ballroom and Puget Sound"
          fill
          priority
          sizes="100vw"
          className="object-cover object-[center_45%]"
          quality={90}
        />

        {/* Ambient Dark Scrim & Smooth Vertical Fade into Page Background */}
        <div className="absolute inset-0 bg-slate-950/45 dark:bg-black/55 backdrop-blur-[0.5px]" />
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/75 via-slate-950/20 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-48 sm:h-56 bg-gradient-to-t from-white via-white/65 to-transparent dark:from-[#07090d] dark:via-[#07090d]/65 dark:to-transparent" />
      </div>

      {/* Foreground Content */}
      <div className="relative z-10">
        {/* Hero Header */}
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center pt-12 pb-6 sm:pt-14 sm:pb-10">
          <h1 className="text-xl sm:text-2xl md:text-43l font-extrabold mb-4 tracking-tight text-white max-w-3xl mx-auto leading-tight drop-shadow-lg">
            A great DJ plays the right song at the right time
          </h1>
          <p className="text-base sm:text-lg text-slate-200 max-w-3xl mx-auto mb-7 font-normal leading-relaxed drop-shadow-md">
            With 28 years of experience across nightclubs, weddings, corporate events, fundraisers,
            lounges, casinos, and outdoor races, Dave Clayton brings the expertise and passion to make your event a success.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center items-center">
            <Link
              href="/contact"
              className="inline-block brand-btn-glass-hero px-8 py-3.5 rounded-xl font-semibold"
            >
              Get Quote
            </Link>
          </div>
        </div>

        {/* Main Content */}
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-2 pb-14">
          {/* Primary Tabbed Showcase: Image Gallery, Sample DJ Mixes, Equipment */}
          <DJServicesTabs eventCategories={eventCategories} />

          {/* Service Description & Yelp Link */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
            <div className="md:col-span-2 theme-card-glass rounded-2xl p-6 sm:p-8 flex flex-col justify-center">
              <h2 className="text-xl font-bold mb-3 theme-heading">Professional DJ Services</h2>
              <p className="theme-body leading-relaxed">
                No event and crowd are the same. You need a seasoned professional to both keep the event on schedule,
                and the crowd entertained with music that speaks to them.
              </p>
            </div>

            <div className="theme-card-glass rounded-2xl p-6 sm:p-8 flex flex-col items-center justify-center text-center">
              <p className="text-xs font-semibold uppercase tracking-wider theme-muted mb-2">
                Client Reviews
              </p>
              <a
                href="http://yelp.com/biz/natural-selection-seattle"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center theme-heading hover:opacity-75 font-semibold transition-opacity"
              >
                Check out Natural Selection on Yelp
                <svg className="w-4 h-4 ml-1.5 shrink-0" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                  <path
                    fillRule="evenodd"
                    d="M10.293 3.293a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-4.293-4.293a1 1 0 010-1.414z"
                    clipRule="evenodd"
                  />
                </svg>
              </a>
            </div>
          </div>

          {/* Call to Action */}
          <div className="theme-cta rounded-2xl p-6 sm:p-10 text-center border shadow-xl">
            <h2 className="text-2xl md:text-3xl font-bold mb-4 tracking-tight theme-heading">
              Ready to Book Your Event?
            </h2>
            <p className="text-base md:text-lg theme-muted mb-8 max-w-2xl mx-auto">
              Get a personalized quote for your event. Call, text, or use our contact form.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link
                href="/contact"
                className="inline-block brand-btn-glass px-8 py-3.5 rounded-xl font-bold"
              >
                Get Quote
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
