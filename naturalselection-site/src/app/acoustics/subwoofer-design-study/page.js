import Image from "next/image";
import Link from "next/link";
import StudyImageGallery from "@/components/StudyImageGallery";

export const metadata = {
  title: "NSC15 Subwoofer Design Study - Natural Selection",
  description:
    "NSC15 Subwoofer Design and Build Study: Natural Selection Compact 15-inch vented subwoofer (1,000W RMS, 4-inch voice coil, 8 Ohms, 37 Hz tuning).",
};

const SUB_SPECS = [
  { label: "Driver", value: "Dayton 15\"", detail: "PA385S-8, 4\" VC, 8 Ω" },
  { label: "Power Handling", value: "1,000W RMS", detail: "2,000W bridged @ 4 Ω pair" },
  { label: "Enclosure Volume", value: "3.16 ft³", detail: "Vented, Ql = 7.00" },
  { label: "Tuning / HPF", value: "37 Hz / 40 Hz", detail: "18\" × 1.75\" × 12.01\" vent" },
];

const OVERVIEW_IMAGES = [
  {
    src: "/images/blog/subwoofer-design-study/92694920_10157788420928005_5214924822374514688_n.jpg",
    alt: "Finished pair of Natural Selection NSC15 compact 15-inch subwoofers",
    caption: "Completed pair of NSC15 compact 15-inch subwoofers.",
    aspectClass: "aspect-square",
  },
  {
    src: "/images/blog/subwoofer-design-study/3DConstruction.jpg",
    alt: "Three-angle plywood cabinet assembly showing driver cutout, slot vent, and internal bracing",
    caption: "Cabinet assembly showing internal bracing and front-firing slot vent.",
    aspectClass: "aspect-square",
  },
  {
    src: "/images/blog/subwoofer-design-study/3DModel.png",
    alt: "Transparent 3D CAD model of the NSC15 vented subwoofer enclosure",
    caption: "3D CAD visualization verifying internal volume and slot vent geometry.",
    aspectClass: "aspect-square",
  },
];

const WINISD_IMAGES = [
  {
    src: "/images/blog/subwoofer-design-study/ISDFrontChamber.png",
    alt: "WinISD Box tab showing 3.16 ft3 front chamber volume and 37 Hz tuning frequency for Dayton PA385S-8",
    caption: "WinISD Box modeling: 3.16 ft³ enclosure tuned to 37 Hz (Ql = 7.00).",
    aspectClass: "aspect-[4/3]",
  },
  {
    src: "/images/blog/subwoofer-design-study/ISDVentTuning.png",
    alt: "WinISD Vents tab showing 18 x 1.75 in vent dimensions, 12.01 in vent length, and 0.11 vent mach",
    caption: "WinISD Vents modeling: 18\" × 1.75\" slot port, 12.01\" length, 0.11 Mach.",
    aspectClass: "aspect-[4/3]",
  },
];

const BUILD_IMAGES = [
  {
    src: "/images/blog/subwoofer-design-study/rawwood-scaled.jpg",
    alt: "Raw plywood panels cut and assembled for the NSC15 enclosure",
    caption: "1. Raw birch/plywood cabinet assembly.",
    aspectClass: "aspect-[3/4]",
  },
  {
    src: "/images/blog/subwoofer-design-study/innerconstruction-scaled.jpg",
    alt: "Interior cabinet bracing and slot port shelf construction",
    caption: "2. Internal bracing and slot vent shelf.",
    aspectClass: "aspect-[3/4]",
  },
  {
    src: "/images/blog/subwoofer-design-study/RawTest-scaled.jpg",
    alt: "Dayton 15-inch woofer test-fitted in raw wood cabinet",
    caption: "3. Initial driver fit and raw cabinet test.",
    aspectClass: "aspect-[3/4]",
  },
  {
    src: "/images/blog/subwoofer-design-study/pregrill-scaled.jpg",
    alt: "NSC15 cabinet prepared with mounting blocks and corner hardware prior to grille installation",
    caption: "4. Grille standoffs, handles, and corner hardware.",
    aspectClass: "aspect-[3/4]",
  },
  {
    src: "/images/blog/subwoofer-design-study/duratex-scaled.jpg",
    alt: "Textured black Duratex protective coating applied to the NSC15 subwoofer cabinet",
    caption: "5. Textured Duratex road-ready finish.",
    aspectClass: "aspect-[3/4]",
  },
  {
    src: "/images/blog/subwoofer-design-study/completedtesting.jpeg",
    alt: "Completed NSC15 subwoofer with protective steel grille installed for final testing",
    caption: "6. Final grille installation and completed testing.",
    aspectClass: "aspect-[3/4]",
  },
];

export default function SubwooferDesignStudyPage() {
  return (
    <div className="min-h-screen theme-page relative overflow-x-hidden">
      {/* Flowing Hero Backdrop */}
      <div className="absolute inset-x-0 top-0 h-[620px] sm:h-[720px] md:h-[840px] overflow-hidden pointer-events-none select-none">
        <Image
          src="/images/blog/subwoofer-design-study/92694920_10157788420928005_5214924822374514688_n.jpg"
          alt="Pair of finished Natural Selection NSC15 compact 15-inch subwoofers"
          fill
          priority
          sizes="100vw"
          className="object-cover object-center"
          quality={90}
        />

        {/* Ambient Dark Scrim & Smooth Vertical Fade into Page Background */}
        <div className="absolute inset-0 bg-slate-950/60 dark:bg-black/70 backdrop-blur-[0.5px]" />
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/85 via-slate-950/35 to-transparent" />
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
              <span>Speaker Design Case Study</span>
              <span aria-hidden="true">•</span>
              <time dateTime="2020-07-03">July 3, 2020</time>
            </div>
            <h1 className="mb-4 text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-tight text-white max-w-3xl mx-auto leading-tight drop-shadow-lg">
              Subwoofer Design Study
            </h1>
            <p className="text-base sm:text-lg text-slate-200 max-w-2xl mx-auto font-normal leading-relaxed drop-shadow-md">
              NSC15 Subwoofer Design and Build Study — Natural Selection Compact 15&rdquo;
              Subwoofer (1,000 Watts RMS, 4&rdquo; Voice Coil, 8 Ohms)
            </p>
          </div>
        </div>

        {/* Main Content */}
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-2 pb-16 space-y-10">
          {/* Technical Specs Strip */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {SUB_SPECS.map((spec) => (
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

          {/* Overview Gallery */}
          <section className="theme-card-glass rounded-2xl p-5 sm:p-8 space-y-6">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold theme-heading mb-2">
                NSC15 Subwoofer Design and Build Study
              </h2>
              <p className="text-sm font-mono theme-muted">
                Natural Selection Compact 15&rdquo; Subwoofer • 1,000 Watts RMS • 4&rdquo; Voice
                Coil • 8 Ohms
              </p>
            </div>

            <StudyImageGallery columns={3} images={OVERVIEW_IMAGES} />
          </section>

          {/* Concept */}
          <section className="theme-card-glass rounded-2xl p-5 sm:p-8 space-y-4">
            <h2 className="text-xl sm:text-2xl font-bold theme-heading">Concept</h2>
            <p className="theme-body leading-relaxed">
              I remember coming across the webpage of a speaker aficionado&apos;s personal mission,
              to expose the frequency fraud of a high end manufacturer&apos;s Acoustimass home
              theater system. He proved that the subwoofer in the system wouldn&apos;t produce
              frequencies below 40Hz. That was definitely not low enough for home theater, but the
              system still sounded loud, even with its small 6&quot; woofers, and compact
              enclosure.
            </p>
            <p className="theme-body leading-relaxed">
              The NSC15 started with the concept of a small, but loud system. To maximize the
              loudness from the sub amp&apos;s power, it would be high-passed at 40 Hz. A Dayton
              Audio 15&quot; woofer, with the above specs, was selected. There would be two NSC15
              wired parallel to an amp that provides 2,000 Watts in bridged mono, to 4 Ohms.
            </p>
          </section>

          {/* Design & WinISD Modeling */}
          <section className="theme-card-glass rounded-2xl p-5 sm:p-8 space-y-6">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold theme-heading mb-4">Design</h2>
              <ul className="space-y-3 theme-body">
                <li className="flex items-start">
                  <span className="theme-heading mr-3 font-bold">•</span>
                  <span>A vented enclosure was chosen to maximize loudness.</span>
                </li>
                <li className="flex items-start">
                  <span className="theme-heading mr-3 font-bold">•</span>
                  <span>
                    The vent needs to be tuned at a certain frequency, and the lower that frequency,
                    the bigger the enclosure needs to be.
                  </span>
                </li>
                <li className="flex items-start">
                  <span className="theme-heading mr-3 font-bold">•</span>
                  <span>
                    The lower the frequency of a sound, the more energy is required to reproduce it
                    from an amplifier. The human ear&apos;s lowest audible frequency is 30 Hz.
                  </span>
                </li>
                <li className="flex items-start">
                  <span className="theme-heading mr-3 font-bold">•</span>
                  <span>
                    A relatively high frequency of 37 Hz was chosen to keep the enclosure smaller,
                    not surpass the mechanical limits of the chosen woofer, and put more of the
                    amplifier&apos;s energy into loudness.
                  </span>
                </li>
                <li className="flex items-start">
                  <span className="theme-heading mr-3 font-bold">•</span>
                  <span>
                    Freeware WinISD was used to calculate the volume, and port dimensions, based on
                    the Dayton woofer&apos;s specs.
                  </span>
                </li>
              </ul>
            </div>

            <StudyImageGallery columns={2} images={WINISD_IMAGES} />

            <p className="theme-body leading-relaxed">
              Calculating the required volume of the enclosure, 3.16 ft³, based on the tuning
              frequency of the port, 37 Hz. Then calculating the dimensions of the vent, and its
              distortion.
            </p>
          </section>

          {/* Building */}
          <section className="theme-card-glass rounded-2xl p-5 sm:p-8 space-y-6">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold theme-heading mb-4">Building</h2>
              <p className="theme-body leading-relaxed">
                The above 3D model was made to visualize the enclosure that would satisfy the
                calculated volume, have the correct vent dimensions, and be compact. For speaker
                design and building expertise, I turned to Shaun of Chico, CA&apos;s Get Down Sound.
                He made sure to add bracing, and utilized his experience to make the design a
                reality.
              </p>
            </div>

            <StudyImageGallery columns={3} images={BUILD_IMAGES} />
          </section>

          {/* Study Navigation & CTA */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
            <Link
              href="/acoustics/apartment-monitor-placement"
              className="theme-card-glass rounded-xl px-5 py-3 text-sm font-semibold theme-heading text-center hover:scale-[1.01] transition-transform"
            >
              ← Previous Study: Apartment Room Treatment
            </Link>
            <Link
              href="/acoustics"
              className="theme-card-glass rounded-xl px-5 py-3 text-sm font-semibold theme-heading text-center hover:scale-[1.01] transition-transform"
            >
              All Acoustics Studies
            </Link>
          </div>

          <div className="theme-cta rounded-2xl p-6 sm:p-10 text-center border shadow-xl">
            <h2 className="text-2xl md:text-3xl font-bold mb-4 tracking-tight theme-heading">
              Need Custom Sound System Engineering?
            </h2>
            <p className="text-base md:text-lg theme-muted mb-8 max-w-2xl mx-auto">
              Contact Natural Selection to discuss loudspeaker design, PA tuning, or acoustic
              consultation for your venue or project.
            </p>
            <Link
              href="/contact"
              className="inline-block brand-btn-glass px-8 py-3.5 rounded-xl font-bold"
            >
              Get In Touch
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
