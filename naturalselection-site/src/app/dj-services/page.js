import Image from "next/image";
import Link from "next/link";
import { getDJEventPhotos } from "@/lib/djGallery";
import DJServicesTabs from "@/components/DJServicesTabs";
import YelpReviewsGallery from "@/components/YelpReviewsGallery";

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

          {/* Browsable Yelp Client Reviews Gallery */}
          <YelpReviewsGallery />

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
