import Image from "next/image";
import Link from "next/link";

export const metadata = {
  title: "Acoustics & Sound System Engineering - Natural Selection",
  description:
    "Room acoustic treatment, custom PA speaker & subwoofer design, and event sound optimization by Dave Clayton.",
};

const SERVICES = [
  {
    title: "Room Acoustics",
    description:
      "Critical listening geometry, studio monitor placement, bass trapping, and reflection control designed around real-world spaces.",
    points: [
      "38% sweet-spot listening position calculation",
      "Rigid fiberglass & rock wool bass traps",
      "Early reflection & ceiling cloud treatment",
    ],
  },
  {
    title: "PA Speaker & Subwoofer Design",
    description:
      "Custom loudspeaker and compact high-output subwoofer engineering modeled in WinISD and built for reliable live performance.",
    points: [
      "Driver selection & Thiele/Small alignment",
      "Vented & compact enclosure volume tuning",
      "Bracing, port velocity & power-handling optimization",
    ],
  },
  {
    title: "Event Sound Acoustics",
    description:
      "Venue-adapted PA deployment with digital signal processing, multi-zone audio coverage, and clean low-frequency reinforcement.",
    points: [
      "Room-calibrated digital audio processing (DSP)",
      "Multi-zone ceremony, cocktail & dancefloor systems",
      "Subwoofer placement & crossover integration",
    ],
  },
];

const CASE_STUDIES = [
  {
    href: "/acoustics/apartment-monitor-placement",
    tag: "Room Acoustics Study",
    date: "November 2019",
    title: "Apartment Room Sound Treatment & Monitor Placement",
    subtitle: "Studio Monitor Placement and Acoustical Treatment of a Bedroom",
    description:
      "A practical acoustic case study detailing how a 9' × 12' rectangular apartment bedroom was converted into a balanced mastering, production, and DJ studio using the 38% rule, equilateral monitor geometry, and rigid fiberglass bass traps.",
    image: "/images/blog/apartment-monitor-placement/studio_overview.jpg",
    imageAlt:
      "The Natural Selection Lab studio featuring treated walls, ceiling cloud, and reference monitors",
    specs: ["9' × 12' Room", "54.72\" Sweet Spot", "Rigid Fiberglass Traps"],
  },
  {
    href: "/acoustics/subwoofer-design-study",
    tag: "Speaker Design Study",
    date: "July 2020",
    title: "NSC15 Subwoofer Design & Build Study",
    subtitle: "Natural Selection Compact 15\" Subwoofer (1,000W RMS)",
    description:
      "Design, WinISD modeling, and cabinet build study for a compact 15-inch vented PA subwoofer tuned to 37 Hz in a 3.16 ft³ enclosure—built in collaboration with Shaun of Get Down Sound.",
    image:
      "/images/blog/subwoofer-design-study/92694920_10157788420928005_5214924822374514688_n.jpg",
    imageAlt:
      "Completed pair of Natural Selection NSC15 compact 15-inch subwoofers",
    specs: ["1,000W RMS / 8 Ω", "3.16 ft³ Enclosure", "37 Hz Vent Tuning"],
  },
];

export default function Acoustics() {
  return (
    <div className="min-h-screen theme-page relative overflow-x-hidden">
      {/* Flowing Hero Studio Background */}
      <div className="absolute inset-x-0 top-0 h-[620px] sm:h-[720px] md:h-[860px] overflow-hidden pointer-events-none select-none">
        <Image
          src="/images/blog/apartment-monitor-placement/studio_overview.jpg"
          alt="Natural Selection acoustically treated studio room with ceiling cloud and reference monitors"
          fill
          priority
          sizes="100vw"
          className="object-cover object-center"
          quality={90}
        />

        {/* Ambient Dark Scrim & Smooth Vertical Fade into Page Background */}
        <div className="absolute inset-0 bg-slate-950/50 dark:bg-black/60 backdrop-blur-[0.5px]" />
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/80 via-slate-950/25 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-48 sm:h-56 bg-gradient-to-t from-white via-white/65 to-transparent dark:from-[#07090d] dark:via-[#07090d]/65 dark:to-transparent" />
      </div>

      {/* Foreground Content */}
      <div className="relative z-10">
        {/* Hero Header */}
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center pt-16 pb-10 sm:pt-20 sm:pb-12">
          <h1 className="mb-6 text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-white max-w-3xl mx-auto leading-tight drop-shadow-lg">
            Acoustics &amp; Sound System Engineering
          </h1>
          <p className="text-base sm:text-lg text-slate-200 max-w-3xl mx-auto font-normal leading-relaxed drop-shadow-md">
            Studio design, custom loudspeaker engineering, and acoustic optimization—bridging
            practical room compromises with measurable audio performance.
          </p>
        </div>

        {/* Main Content */}
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-2 pb-16">
          {/* Services Overview */}
          <div className="mb-16">
            <h2 className="text-2xl md:text-3xl font-bold mb-8 text-center text-white drop-shadow-md">
              Acoustic Services &amp; Capabilities
            </h2>
            <div className="grid md:grid-cols-3 gap-6 sm:gap-8">
              {SERVICES.map((service) => (
                <div
                  key={service.title}
                  className="theme-card-glass rounded-2xl p-6 sm:p-7 flex flex-col"
                >
                  <h3 className="text-xl font-bold mb-3 theme-heading">
                    {service.title}
                  </h3>
                  <p className="text-sm theme-body leading-relaxed mb-5">
                    {service.description}
                  </p>
                  <ul className="space-y-2.5 text-sm theme-body mt-auto pt-4 border-t border-slate-900/10 dark:border-white/10">
                    {service.points.map((point) => (
                      <li key={point} className="flex items-start">
                        <span className="theme-heading mr-2.5 font-bold">✓</span>
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          {/* Case Studies */}
          <div className="mb-16">
            <div className="text-center mb-10">
              <h2 className="text-2xl md:text-3xl font-bold mb-3 theme-heading">
                Acoustics &amp; Design Studies
              </h2>
              <p className="theme-muted max-w-2xl mx-auto text-sm sm:text-base">
                Detailed technical walkthroughs from The Natural Selection Lab—covering bedroom
                studio treatment and custom compact subwoofer construction.
              </p>
            </div>

            <div className="grid md:grid-cols-2 gap-8">
              {CASE_STUDIES.map((study) => (
                <Link
                  key={study.href}
                  href={study.href}
                  className="group theme-card-glass rounded-2xl overflow-hidden flex flex-col hover:scale-[1.01] transition-all duration-200"
                >
                  <div className="relative h-64 sm:h-72 w-full overflow-hidden bg-slate-950">
                    <Image
                      src={study.image}
                      alt={study.imageAlt}
                      fill
                      sizes="(max-width: 768px) 100vw, 540px"
                      className="object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent" />
                    <div className="absolute top-4 left-4 flex items-center gap-2">
                      <span className="px-3 py-1 rounded-full bg-black/65 text-white text-xs font-semibold backdrop-blur-md border border-white/15">
                        {study.tag}
                      </span>
                    </div>
                  </div>

                  <div className="p-6 sm:p-8 flex flex-col flex-1">
                    <div className="text-xs font-mono theme-muted mb-2">
                      {study.date}
                    </div>
                    <h3 className="text-xl sm:text-2xl font-bold theme-heading mb-1.5 group-hover:opacity-80 transition-opacity">
                      {study.title}
                    </h3>
                    <p className="text-xs sm:text-sm font-medium theme-muted mb-4">
                      {study.subtitle}
                    </p>
                    <p className="text-sm theme-body leading-relaxed mb-6">
                      {study.description}
                    </p>

                    <div className="flex flex-wrap gap-2 mb-6 mt-auto">
                      {study.specs.map((spec) => (
                        <span
                          key={spec}
                          className="theme-card-subtle px-3 py-1 rounded-full text-xs font-mono theme-heading"
                        >
                          {spec}
                        </span>
                      ))}
                    </div>

                    <span className="inline-flex items-center gap-1.5 text-sm font-bold theme-heading group-hover:translate-x-1 transition-transform">
                      Read Full Study
                      <span aria-hidden="true">→</span>
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          {/* Call to Action */}
          <div className="theme-cta rounded-2xl p-6 sm:p-10 text-center border shadow-xl max-w-4xl mx-auto">
            <h2 className="text-2xl md:text-3xl font-bold mb-4 tracking-tight theme-heading">
              Need Acoustic Consultation or Sound System Design?
            </h2>
            <p className="text-base md:text-lg theme-muted mb-8 max-w-2xl mx-auto">
              Whether you are treating a home studio or planning sound reinforcement for a venue or
              event, let&apos;s discuss the right acoustic solution for your space.
            </p>
            <Link
              href="/contact"
              className="inline-block brand-btn-glass px-8 py-3.5 rounded-xl font-bold"
            >
              Schedule a Consultation
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
