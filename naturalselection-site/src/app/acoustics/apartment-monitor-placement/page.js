import Image from "next/image";
import Link from "next/link";
import StudyImageGallery from "@/components/StudyImageGallery";

export const metadata = {
  title: "Apartment Room Sound Treatment & Monitor Placement - Natural Selection",
  description:
    "Monitor placement and acoustical treatment study for a 9' x 12' rectangular apartment bedroom studio (The Natural Selection Lab).",
};

const STUDIO_SPECS = [
  { label: "Room Footprint", value: "9' × 12'", detail: "110.2 ft² (144\" length)" },
  { label: "Sweet Spot", value: "38% Rule", detail: "54.72\" from front wall" },
  { label: "Speaker Geometry", value: "Equilateral", detail: "Tweeters matched to chair" },
  { label: "Absorption", value: "Rigid Fiberglass", detail: "Corner & front bass traps" },
];

const REFERENCES = [
  {
    label: "Discussion on finding the sweet spot in the room",
    site: "Gearspace / Gearslutz",
    href: "https://www.gearslutz.com/board/studio-building-acoustics/681979-finding-sweet-spot-room.html",
  },
  {
    label: "Room Monitor Placement",
    site: "Arqen Acoustics 101",
    href: "http://arqen.com/acoustics-101/room-setup-speaker-placement/",
  },
  {
    label: "Equilateral Triangles Calculator",
    site: "CalculatorSoup",
    href: "https://www.calculatorsoup.com/calculators/geometry-plane/triangles-equilateral.php",
  },
  {
    label: "Acoustic Treatment Resources",
    site: "RealTraps",
    href: "https://realtraps.com/art_basics.htm",
  },
];

export default function ApartmentMonitorPlacementPage() {
  return (
    <div className="min-h-screen theme-page relative overflow-x-hidden">
      {/* Flowing Hero Studio Background */}
      <div className="absolute inset-x-0 top-0 h-[620px] sm:h-[720px] md:h-[840px] overflow-hidden pointer-events-none select-none">
        <Image
          src="/images/blog/apartment-monitor-placement/studio_overview.jpg"
          alt="The Natural Selection Lab apartment bedroom studio overview"
          fill
          priority
          sizes="100vw"
          className="object-cover object-center"
          quality={90}
        />

        {/* Ambient Dark Scrim & Smooth Vertical Fade into Page Background */}
        <div className="absolute inset-0 bg-slate-950/55 dark:bg-black/65 backdrop-blur-[0.5px]" />
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/85 via-slate-950/30 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-48 sm:h-56 bg-gradient-to-t from-white via-white/65 to-transparent dark:from-[#07090d] dark:via-[#07090d]/65 dark:to-transparent" />
      </div>

      {/* Foreground Content */}
      <div className="relative z-10">
        {/* Hero Header */}
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14 pb-10">
          <div className="mb-6">
            <Link
              href="/acoustics"
              className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-slate-200 hover:text-white bg-black/35 hover:bg-black/55 px-3.5 py-1.5 rounded-full border border-white/15 backdrop-blur-md transition-colors"
            >
              <span aria-hidden="true">←</span>
              Back to Acoustics
            </Link>
          </div>

          <div className="text-center">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-black/45 text-slate-200 text-xs font-semibold border border-white/15 backdrop-blur-md mb-4">
              <span>Room Acoustics Case Study</span>
              <span aria-hidden="true">•</span>
              <time dateTime="2019-11-03">November 3, 2019</time>
            </div>
            <h1 className="mb-4 text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-tight text-white max-w-3xl mx-auto leading-tight drop-shadow-lg">
              Studio Monitor Placement and Acoustical Treatment of a Bedroom
            </h1>
            <p className="text-base sm:text-lg text-slate-200 max-w-2xl mx-auto font-normal leading-relaxed drop-shadow-md">
              Monitor Placement Study — The Natural Selection Lab
            </p>
          </div>
        </div>

        {/* Main Content */}
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-2 pb-16 space-y-10">
          {/* Room Specs Strip */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {STUDIO_SPECS.map((spec) => (
              <div key={spec.label} className="theme-card-glass rounded-2xl p-4 text-center">
                <div className="text-xs font-semibold uppercase tracking-wider theme-muted mb-1">
                  {spec.label}
                </div>
                <div className="text-lg sm:text-xl font-extrabold theme-heading">
                  {spec.value}
                </div>
                <div className="text-xs theme-muted mt-0.5">{spec.detail}</div>
              </div>
            ))}
          </div>

          {/* Section 1: Introduction & Compromises */}
          <section className="theme-card-glass rounded-2xl p-5 sm:p-8 space-y-6">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold theme-heading mb-4">
                Monitor Placement Study
              </h2>
              <p className="theme-body leading-relaxed">
                Compromises are a part of life, and the best strategy is not to avoid them, but to
                make ones that give you the most benefit, for the least tradeoff. There are so many
                incredible producers out there, and a lot don&apos;t have the resources to design a
                critical listening room from scratch. This study details monitor placement, and
                acoustical treatment, of a rectangular apartment bedroom, which is being devoted
                fully to music production, mastering, and DJing.
              </p>
            </div>

            <StudyImageGallery
              columns={1}
              images={[
                {
                  src: "/images/blog/apartment-monitor-placement/studio_overview.jpg",
                  alt: "Overview of The Natural Selection Lab bedroom studio showing desk, reference monitors, ceiling cloud, and wall treatment",
                  caption:
                    "The Natural Selection Lab — rectangular apartment bedroom configured for music production, mastering, and DJing.",
                  aspectClass: "aspect-square",
                },
              ]}
            />
          </section>

          {/* Section 2: The 38% Rule & Floorplan */}
          <section className="theme-card-glass rounded-2xl p-5 sm:p-8 space-y-6">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold theme-heading mb-4">
                The 38% Sweet Spot &amp; Room Dimensions
              </h2>
              <p className="theme-body leading-relaxed">
                The theoretical &lsquo;sweet spot&rsquo; of a listening position in a room, proposed
                by Wes Lachot, is at 38% the length of the room, in the center of the width of the
                room. The tweeters of the monitors should also be in an equilateral triangle with
                the listening position. These should not be compromised, and if possible, the
                highest priority.
              </p>
            </div>

            <StudyImageGallery
              columns={1}
              images={[
                {
                  src: "/images/blog/apartment-monitor-placement/floorplan.png",
                  alt: "Measured 9ft by 12ft apartment bedroom studio floorplan (110.2 sq ft)",
                  caption:
                    "Measured room footprint: 9 ft × 12 ft (110.2 ft², 144 inches in length).",
                  aspectClass: "aspect-[3/4]",
                },
              ]}
            />
          </section>

          {/* Section 3: Wall Clearance & Equilateral Triangle */}
          <section className="theme-card-glass rounded-2xl p-5 sm:p-8 space-y-6">
            <div className="space-y-4">
              <h2 className="text-xl sm:text-2xl font-bold theme-heading">
                Wall Clearance &amp; Equilateral Geometry
              </h2>
              <p className="theme-body leading-relaxed">
                Another thing that cannot be compromised, is that the monitors should not be close
                to the walls. If that&apos;s not possible, some monitors have EQ profiles that
                reduce the effect of the wall. Creating an equilateral triangle from the listening
                position, which was calculated to be 54.72&quot;, for a length of 144&quot;, to
                wall, gives us an idea of each monitor tweeter&apos;s path to the wall, and lets us
                start to move them towards or away from the listening position, to find a good
                medium of where the monitors should be, in respect to the wall, and the other
                furniture and equipment. This is when the compromises start.
              </p>
              <p className="theme-body leading-relaxed">
                Accounting for the desk dimensions, and location of the office chair at the sweet
                spot, an equilateral triangle with the tweeters was dimensioned.
              </p>
            </div>

            <StudyImageGallery
              columns={1}
              images={[
                {
                  src: "/images/blog/apartment-monitor-placement/IMG_8539-768x1024.jpeg",
                  alt: "Floor tape marking the equilateral triangle between the reference monitor stands and the listening sweet spot",
                  caption:
                    "Taped equilateral triangle geometry from the monitor tweeters back to the 38% sweet spot (54.72\" from the front wall).",
                  aspectClass: "aspect-[3/4]",
                },
              ]}
            />
          </section>

          {/* Section 4: Bass Traps & Acoustic Treatment */}
          <section className="theme-card-glass rounded-2xl p-5 sm:p-8 space-y-6">
            <div className="space-y-4">
              <h2 className="text-xl sm:text-2xl font-bold theme-heading">
                Bass Trapping &amp; Rigid Fiberglass Treatment
              </h2>
              <p className="theme-body leading-relaxed">
                Bass traps were utilized for the front two corners, and due to the bedroom entrance,
                and utility closet, placing bass traps in the rear two corners wasn&apos;t feasible,
                so those two were placed at the front of the listening position. The bass traps are
                made from rigid fiberglass, with rock wool being a cheaper alternative. The concept
                is that there are very small air bubbles in the fiberglass, that vibrate in response
                to sound waves passing through them, bouncing off the wall, and passing back
                through. The vibration of the air bubbles converts the energy in the sound waves to
                heat, thereby reducing the sound that is reflected back to the listener.
              </p>
              <p className="theme-body leading-relaxed">
                The thicker the stack of rigid fiberglass, the more the reduction of low end
                reflections. Mid-High frequency control panels can be made with less thickness.
                Rigid fiberglass panels are the most effective forms of acoustic treatment, however
                anything is better than nothing, and foam can help a room a lot. In this studio,
                The Natural Selection Lab, foam is being slowly phased out with panels.
              </p>
            </div>

            <StudyImageGallery
              columns={1}
              images={[
                {
                  src: "/images/blog/apartment-monitor-placement/B9A90A08-404D-4727-B603-252A7A14D05C-1024x1024.jpeg",
                  alt: "Rigid fiberglass bass traps positioned behind the studio monitors and in the front room corners",
                  caption:
                    "Rigid fiberglass bass traps installed along the front wall and front corners behind the studio monitors.",
                  aspectClass: "aspect-square",
                },
              ]}
            />
          </section>

          {/* References */}
          <section className="theme-card-glass rounded-2xl p-5 sm:p-8">
            <h2 className="text-xl sm:text-2xl font-bold theme-heading mb-4">References</h2>
            <ul className="space-y-3">
              {REFERENCES.map((ref) => (
                <li key={ref.href}>
                  <a
                    href={ref.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="theme-card-subtle rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 hover:scale-[1.01] transition-transform"
                  >
                    <div>
                      <div className="font-semibold theme-heading text-sm sm:text-base">
                        {ref.label}
                      </div>
                      <div className="text-xs theme-muted">{ref.site}</div>
                    </div>
                    <span className="text-xs font-semibold theme-heading shrink-0">
                      Visit Resource ↗
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </section>

          {/* Study Navigation & CTA */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
            <Link
              href="/acoustics"
              className="theme-card-glass rounded-xl px-5 py-3 text-sm font-semibold theme-heading text-center hover:scale-[1.01] transition-transform"
            >
              ← All Acoustics Studies
            </Link>
            <Link
              href="/acoustics/subwoofer-design-study"
              className="theme-card-glass rounded-xl px-5 py-3 text-sm font-semibold theme-heading text-center hover:scale-[1.01] transition-transform"
            >
              Next Study: NSC15 Subwoofer Design →
            </Link>
          </div>

          <div className="theme-cta rounded-2xl p-6 sm:p-10 text-center border shadow-xl">
            <h2 className="text-2xl md:text-3xl font-bold mb-4 tracking-tight theme-heading">
              Planning Your Own Room Treatment?
            </h2>
            <p className="text-base md:text-lg theme-muted mb-8 max-w-2xl mx-auto">
              Reach out to discuss monitor placement, room measurements, and practical acoustic
              treatment options for your studio.
            </p>
            <Link
              href="/contact"
              className="inline-block brand-btn-glass px-8 py-3.5 rounded-xl font-bold"
            >
              Get Acoustic Consultation
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
