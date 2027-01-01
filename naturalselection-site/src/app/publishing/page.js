import Image from "next/image";
import Link from "next/link";
import PublishingCatalog from "@/components/PublishingCatalog";
import { PUBLISHER_INFO } from "@/data/publishingTracks";

const FEATURED_PLACEMENTS = [
  {
    title: "Kind of a Blur",
    format: "Short Film",
    year: "2005",
    credits: "Directed by Jon Goldman • Starring Sandra Oh & John Wright",
    description:
      "A 9-minute comedy-romance following two ravers waking up after an all-night mountain party with only one clue from the night before.",
    song: "All You Give",
    artist: "Clayton & Fulcrum",
    poster: "/images/pages/publishing/kind-of-a-blur-poster.webp",
    posterAlt: "Poster artwork for the short film Kind of a Blur",
  },
  {
    title: "ONE: A Lucid Experience",
    format: "Action Sports DVD",
    year: "2007",
    credits: "On Point Productions • Directed by David Mucci",
    description:
      "An independent ski and snowboarding action sports documentary capturing backcountry lines, park sessions, and winter culture.",
    song: "Soul Fan",
    artist: "Clayton & Fulcrum",
    poster: "/images/pages/publishing/one-a-lucid-experience-poster.jpg",
    posterAlt: "Poster artwork for the action sports DVD ONE: A Lucid Experience by On Point Productions",
  },
];

export default function Publishing() {
  return (
    <div className="min-h-screen theme-page relative overflow-x-hidden">
      {/* Flowing Hero Mount Rainier Background */}
      <div className="absolute inset-x-0 top-0 h-[620px] sm:h-[720px] md:h-[860px] overflow-hidden pointer-events-none select-none">
        <Image
          src="/images/pages/publishing/publishing-rainier-hero.jpg"
          alt="Mount Rainier framed by cherry blossoms over the water in the Pacific Northwest"
          fill
          priority
          sizes="100vw"
          className="object-cover object-[center_45%]"
          quality={90}
        />

        {/* Ambient Scrim & Smooth Vertical Fade into Page Background */}
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/75 via-slate-950/35 to-transparent dark:from-black/80 dark:via-black/45 dark:to-black/30" />
        <div className="absolute inset-x-0 bottom-0 h-56 sm:h-64 bg-gradient-to-t from-white via-white/75 to-transparent dark:from-[#07090d] dark:via-[#07090d]/75 dark:to-transparent" />
      </div>

      {/* Foreground Content */}
      <div className="relative z-10">
        {/* Hero Header */}
        <header className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center pt-14 pb-10 sm:pt-18 sm:pb-12">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/20 text-white text-xs font-semibold tracking-wide mb-4">
            <span>{PUBLISHER_INFO.name}</span>
            <span className="opacity-60">•</span>
            <span className="font-mono">ASCAP ID: {PUBLISHER_INFO.ascapId}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold mb-4 tracking-tight text-white max-w-3xl mx-auto leading-tight drop-shadow-lg">
            Music Publishing &amp; Licensing
          </h1>
          <p className="text-base sm:text-lg text-slate-200 max-w-2xl mx-auto font-normal leading-relaxed drop-shadow-md mb-7">
            Original, sample-free compositions cleared for film, television, advertising, and commercial projects.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center items-center">
            <a
              href="#catalog"
              className="inline-block brand-btn-glass-hero px-7 py-3 rounded-xl font-semibold text-sm sm:text-base"
            >
              Browse &amp; Listen to Tracks
            </a>
            <a
              href={`mailto:${PUBLISHER_INFO.email}?subject=${encodeURIComponent("Sync Licensing Inquiry — Musica De NS")}`}
              className="inline-block px-7 py-3 rounded-xl font-semibold text-sm sm:text-base bg-white/10 hover:bg-white/20 text-white border border-white/25 backdrop-blur-md transition-all"
            >
              Email Licensing Desk
            </a>
          </div>
        </header>

        {/* Main Content */}
        <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-2 pb-16">
          {/* Publisher & Clearance Overview Strip */}
          <div className="grid sm:grid-cols-3 gap-4 mb-10">
            <div className="theme-card-glass rounded-2xl p-5 text-center sm:text-left">
              <p className="text-xs font-semibold uppercase tracking-wider theme-muted mb-1">
                Licensed Through
              </p>
              <p className="text-xl font-bold theme-heading">{PUBLISHER_INFO.name}</p>
              <p className="text-xs font-mono theme-muted mt-1 font-semibold">
                ASCAP ID: {PUBLISHER_INFO.ascapId}
              </p>
            </div>

            <div className="theme-card-glass rounded-2xl p-5 text-center sm:text-left">
              <p className="text-xs font-semibold uppercase tracking-wider theme-muted mb-1">
                Sync Clearance
              </p>
              <p className="text-xl font-bold theme-heading">100% Sample-Free</p>
              <p className="text-xs theme-muted mt-1">
                One-stop master &amp; publishing rights cleared in-house
              </p>
            </div>

            <div className="theme-card-glass rounded-2xl p-5 text-center sm:text-left flex flex-col justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider theme-muted mb-1">
                  Publishing Contact
                </p>
                <p className="text-xl font-bold theme-heading">{PUBLISHER_INFO.contactName}</p>
              </div>
              <div className="mt-3">
                <Link
                  href="/contact"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold brand-btn-glass"
                >
                  <span>Contact Licensing</span>
                  <span aria-hidden="true">→</span>
                </Link>
              </div>
            </div>
          </div>

          {/* Interactive Licensing Catalog (Play, Download, License Email) */}
          <PublishingCatalog />

          {/* Featured Works / Movie Poster Gallery */}
          <section className="mb-16">
            <div className="text-center mb-8">
              <h2 className="text-2xl md:text-3xl font-bold mb-2 theme-heading">
                Featured in Film &amp; Media
              </h2>
              <p className="text-sm theme-muted max-w-2xl mx-auto">
                Selected sync placements from the Natural Selection &amp; Clayton &amp; Fulcrum catalog.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-8 max-w-4xl mx-auto">
              {FEATURED_PLACEMENTS.map((work) => (
                <article
                  key={work.title}
                  className="group theme-card-glass rounded-2xl overflow-hidden shadow-xl flex flex-col transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl"
                >
                  {/* Movie Poster Frame */}
                  <div className="relative aspect-[3/4] w-full overflow-hidden bg-slate-950">
                    <Image
                      src={work.poster}
                      alt={work.posterAlt}
                      fill
                      sizes="(max-width: 640px) 100vw, 420px"
                      className="object-cover object-center transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/15 to-transparent" />
                    <div className="absolute top-3 left-3 flex items-center gap-2">
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-slate-950/80 text-white backdrop-blur-md border border-white/15">
                        {work.format}
                      </span>
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-950/70 text-slate-200 backdrop-blur-md border border-white/10">
                        {work.year}
                      </span>
                    </div>
                    <div className="absolute inset-x-0 bottom-0 p-5 text-white">
                      <h3 className="text-xl font-extrabold tracking-tight drop-shadow-md">
                        {work.title}
                      </h3>
                      <p className="text-xs text-slate-300 mt-1">{work.credits}</p>
                    </div>
                  </div>

                  {/* Poster Plaque / Music Placement Details */}
                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <p className="text-sm theme-body leading-relaxed">{work.description}</p>
                    <div className="theme-card-subtle rounded-xl px-4 py-3 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wider theme-muted">
                          Featured Song
                        </p>
                        <p className="text-sm font-bold theme-heading">
                          &ldquo;{work.song}&rdquo;
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[11px] font-semibold uppercase tracking-wider theme-muted">
                          Artist
                        </p>
                        <p className="text-sm font-semibold theme-heading">{work.artist}</p>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {/* Call to Action */}
          <section className="theme-cta rounded-2xl p-6 sm:p-10 text-center border shadow-xl">
            <h2 className="text-2xl md:text-3xl font-bold mb-4 tracking-tight theme-heading">
              Ready to License Our Music?
            </h2>
            <p className="text-base md:text-lg theme-muted mb-8 max-w-2xl mx-auto">
              Need custom edits, stems, or instrumental versions for your scene? Reach out to discuss your project.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link
                href="/contact"
                className="inline-block brand-btn-glass px-8 py-3.5 rounded-xl font-bold"
              >
                Start Licensing Process
              </Link>
              <a
                href={`mailto:${PUBLISHER_INFO.email}?subject=${encodeURIComponent("Custom Sync / Licensing Request — Musica De NS")}`}
                className="inline-block theme-card-subtle border px-8 py-3.5 rounded-xl font-bold theme-heading hover:bg-slate-900/8 dark:hover:bg-white/12 transition-all duration-200"
              >
                Email {PUBLISHER_INFO.contactName}
              </a>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
