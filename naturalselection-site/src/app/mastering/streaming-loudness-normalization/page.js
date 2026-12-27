import Image from "next/image";
import Link from "next/link";
import StudyImageGallery from "@/components/StudyImageGallery";

export const metadata = {
  title:
    "Streaming Volume Leveling: How Spotify & Apple Music Affect Your Master - Natural Selection",
  description:
    "An engineering breakdown of automatic volume leveling (loudness normalization) on Spotify, Apple Music, YouTube, Tidal, and Amazon Music—and how to master for maximum punch across every system.",
};

const QUICK_SPECS = [
  {
    label: "Streaming Share",
    value: "~70% Global",
    detail: "Leveling ON by default on major DSPs",
  },
  {
    label: "Spotify Default",
    value: "-14 LUFS",
    detail: "Normal mode (-19 Quiet / -11 Loud)",
  },
  {
    label: "Apple Sound Check",
    value: "~-16 LUFS",
    detail: "Default ON across iOS & macOS",
  },
  {
    label: "True Peak Ceiling",
    value: "-1.0 dBTP",
    detail: "-2.0 dBTP for hot masters",
  },
];

const PLATFORM_TARGETS = [
  {
    platform: "Spotify",
    defaultState: "ON (\"Normal\")",
    target: "-14 LUFS",
    quietBehavior: "Boosts up to -1.0 dBTP ceiling (limiter active in -11 LUFS \"Loud\" mode)",
    truePeak: "-1.0 to -2.0 dBTP",
  },
  {
    platform: "Apple Music",
    defaultState: "ON (\"Sound Check\")",
    target: "~-16 LUFS (-18 Atmos)",
    quietBehavior: "Boosts conservatively within available peak headroom",
    truePeak: "-1.0 dBTP",
  },
  {
    platform: "YouTube / YT Music",
    defaultState: "Always ON",
    target: "-14 LUFS (Video)",
    quietBehavior: "Turns down only — never boosts quiet tracks",
    truePeak: "-1.0 dBTP",
  },
  {
    platform: "Amazon Music",
    defaultState: "ON (Track mode)",
    target: "-14 LUFS",
    quietBehavior: "Turns down only — never boosts quiet tracks",
    truePeak: "-1.0 to -2.0 dBTP",
  },
  {
    platform: "Tidal",
    defaultState: "ON (Album mode)",
    target: "-14 LUFS",
    quietBehavior: "Turns down only — preserves album dynamics by default",
    truePeak: "-1.0 dBTP",
  },
  {
    platform: "SoundCloud, Bandcamp & DJ Files",
    defaultState: "OFF (None)",
    target: "Raw File Level",
    quietBehavior: "Plays back at exact mastered level",
    truePeak: "-0.3 to -1.0 dBTP",
  },
];

const SOUND_IMPACTS = [
  {
    number: "1",
    title: "The \"Loudness Penalty\" Makes Over-Squashed Masters Sound Smaller",
    paragraphs: [
      "A common misconception is that Spotify or Apple Music runs an aggressive dynamic compressor over every upload. In standard playback modes, normalization is simply a clean, static gain offset—like turning a master fader down before the track begins. It does not alter your file's internal dynamic range; instead, it exposes every compromise made to chase raw volume.",
      "Pushing a mix to -6 LUFS forces a brickwall limiter to shave off drum transients, choke low-end weight, and flatten micro-dynamics. When Spotify turns that file down by 8 dB (and Apple Music by 10 dB), you lose the raw loudness advantage and keep all of the transient damage. Played back-to-back at the exact same normalized level against an open, punchy master at -10 to -13 LUFS, the hyper-compressed track actually sounds smaller, thinner, and less impactful.",
    ],
  },
  {
    number: "2",
    title: "Codec Clipping Stays Baked In—Even After Being Turned Down",
    paragraphs: [
      "Streaming platforms transcode lossless WAV masters into lossy delivery codecs (such as AAC and Ogg Vorbis). Lossy encoding reconstructs waveforms slightly differently than uncompressed PCM audio, creating inter-sample peaks (ISPs) that can overshoot 0.0 dBFS by 0.5 to 1.5 dB or more.",
      "If a master is slammed right up to -0.1 dBFS, the platform's encoder clips those transients during transcoding—before playback normalization ever turns the volume down. The resulting graininess, vocal harshness, and smeared hi-hats remain baked into the stream. Leaving -1.0 dBTP (or -2.0 dBTP on denser masters) of True Peak headroom keeps lossy transcoding clean across every streaming tier.",
    ],
  },
  {
    number: "3",
    title: "Hidden Platform Limiters & \"Turn-Down-Only\" Services",
    paragraphs: [
      "If a Spotify Premium user selects the \"Loud\" (-11 LUFS) setting—frequently used in noisy cars, gyms, or on phone speakers—Spotify boosts dynamic masters and engages its own built-in safety limiter to stop clipping. You never want a streaming app's generic peak limiter shaping the envelope of your kick and vocal instead of a dedicated mastering chain.",
      "Conversely, YouTube, Tidal, and Amazon Music only turn loud songs down and never turn quiet songs up—while SoundCloud, Bandcamp, the Spotify Web Player, and club CDJs play raw file levels with zero normalization. Mastering too quietly (e.g., -17 LUFS) leaves a track noticeably softer across every non-boosting platform.",
    ],
  },
  {
    number: "4",
    title: "Album Cohesion vs. Algorithmic Playlist Shuffle",
    paragraphs: [
      "When a listener plays an album front-to-back on Spotify, Apple Music, or Tidal, Album Normalization applies one uniform gain adjustment across the entire record—preserving the intentional contrast between an intimate intro and a high-energy climax.",
      "The moment a song lands on an algorithmic playlist or Shuffle, Track Normalization takes over and evaluates each song in isolation. Tracks with long, sparse intros followed by massive drops require careful dynamic pacing so integrated LUFS meters don't misread the core energy of the arrangement.",
    ],
  },
];

const REFERENCES = [
  {
    label: "ITU-R BS.1770-4 — Algorithms to Measure Audio Programme Loudness and True-Peak Level",
    site: "International Telecommunication Union (ITU)",
    href: "https://www.itu.int/rec/R-REC-BS.1770",
  },
  {
    label: "Loudness Normalization & Mastering Tips for Spotify",
    site: "Spotify for Artists",
    href: "https://artists.spotify.com/help/article/loudness-normalization",
  },
  {
    label: "Apple Digital Masters — Sound Check & True Peak Guidelines",
    site: "Apple Music",
    href: "https://www.apple.com/apple-music/apple-digital-masters/",
  },
  {
    label: "Streaming Loudness Penalty Analyzer & Reference",
    site: "Loudness Penalty",
    href: "https://www.loudnesspenalty.com/",
  },
];

export default function StreamingLoudnessNormalizationPage() {
  return (
    <div className="min-h-screen theme-page relative overflow-x-hidden">
      {/* Flowing Hero Studio Background */}
      <div className="absolute inset-x-0 top-0 h-[620px] sm:h-[720px] md:h-[840px] overflow-hidden pointer-events-none select-none">
        <Image
          src="/images/pages/mastering/mastering-studio-hero.jpg"
          alt="Natural Selection audio mastering studio with acoustic treatment and reference monitors"
          fill
          priority
          sizes="100vw"
          className="object-cover object-[center_45%]"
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
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center pt-16 pb-10 sm:pt-20 sm:pb-12">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-black/55 text-slate-200 text-xs font-semibold backdrop-blur-md border border-white/15 mb-5">
            Mastering Guide • Streaming Audio Engineering
          </div>
          <h1 className="mb-5 text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight text-white max-w-3xl mx-auto leading-tight drop-shadow-lg">
            Automatic Volume Leveling: How Spotify &amp; Apple Music Affect the Sound of Your Song
          </h1>
          <p className="text-base sm:text-lg text-slate-200 max-w-3xl mx-auto font-normal leading-relaxed drop-shadow-md">
            Why louder isn&apos;t louder anymore—and why blindly mastering to -14 LUFS isn&apos;t
            the answer either.
          </p>
        </div>

        {/* Main Content */}
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-2 pb-16 space-y-10">
          {/* Quick Specs Bar */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {QUICK_SPECS.map((spec) => (
              <div
                key={spec.label}
                className="theme-card-glass rounded-2xl p-4 sm:p-5 text-center"
              >
                <div className="text-xs font-semibold uppercase tracking-wider theme-muted mb-1">
                  {spec.label}
                </div>
                <div className="text-lg sm:text-xl font-extrabold font-mono theme-heading mb-1">
                  {spec.value}
                </div>
                <div className="text-xs theme-muted leading-snug">{spec.detail}</div>
              </div>
            ))}
          </div>

          {/* Section 1: Prevalence of Loudness Normalization */}
          <section className="theme-card-glass rounded-2xl p-5 sm:p-8 space-y-5">
            <h2 className="text-xl sm:text-2xl font-bold theme-heading">
              How Prevalent Is Automatic Volume Leveling?
            </h2>
            <p className="theme-body leading-relaxed">
              Streaming accounts for roughly <strong>70% of global recorded music revenue</strong>{" "}
              (over 920 million paid subscribers alongside hundreds of millions of ad-supported
              listeners), and nearly every major streaming player now ships with{" "}
              <strong>loudness normalization turned ON by default</strong>. Because the vast
              majority of listeners never alter their default playback settings, most people hear
              your music automatically level-matched.
            </p>
            <p className="theme-body leading-relaxed">
              Instead of looking only at digital peak spikes, platforms measure perceived loudness
              across your entire song using the <strong>ITU-R BS.1770-4</strong> standard—expressed
              in <strong>LUFS</strong> (<em>Loudness Units Full Scale</em>, weighted toward human
              midrange hearing sensitivity)—and apply a playback gain offset before the song plays.
            </p>

            {/* Platform Comparison Table */}
            <div className="overflow-x-auto pt-2">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-900/15 dark:border-white/15">
                    <th className="py-3 pr-4 font-bold theme-heading">Platform</th>
                    <th className="py-3 px-3 font-bold theme-heading">Default Status</th>
                    <th className="py-3 px-3 font-bold theme-heading">Target Level</th>
                    <th className="py-3 px-3 font-bold theme-heading">Quiet-Track Behavior</th>
                    <th className="py-3 pl-3 font-bold theme-heading">True Peak</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-900/10 dark:divide-white/10">
                  {PLATFORM_TARGETS.map((row) => (
                    <tr key={row.platform}>
                      <td className="py-3.5 pr-4 font-semibold theme-heading">{row.platform}</td>
                      <td className="py-3.5 px-3 theme-body">{row.defaultState}</td>
                      <td className="py-3.5 px-3 font-mono text-xs sm:text-sm theme-heading">
                        {row.target}
                      </td>
                      <td className="py-3.5 px-3 theme-body">{row.quietBehavior}</td>
                      <td className="py-3.5 pl-3 font-mono text-xs sm:text-sm theme-muted">
                        {row.truePeak}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Section 2: Four Ways Normalization Impacts Sound */}
          <section className="theme-card-glass rounded-2xl p-5 sm:p-8 space-y-6">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold theme-heading mb-2">
                Four Ways Volume Leveling Affects the Sound of Your Song
              </h2>
              <p className="text-sm theme-muted">
                What happens under the hood when your master hits Spotify, Apple Music, and YouTube.
              </p>
            </div>

            <div className="space-y-6">
              {SOUND_IMPACTS.map((item) => (
                <div key={item.number} className="theme-card-subtle rounded-xl p-5 sm:p-6 space-y-3">
                  <div className="flex items-start gap-3.5">
                    <div className="brand-icon-glass rounded-xl w-9 h-9 shrink-0 flex items-center justify-center font-bold text-sm">
                      {item.number}
                    </div>
                    <h3 className="text-lg sm:text-xl font-bold theme-heading leading-snug pt-1">
                      {item.title}
                    </h3>
                  </div>
                  {item.paragraphs.map((paragraph, idx) => (
                    <p key={idx} className="theme-body leading-relaxed text-sm sm:text-base">
                      {paragraph}
                    </p>
                  ))}
                </div>
              ))}
            </div>
          </section>

          {/* Section 3: Mastering Strategy & Chain */}
          <section className="theme-card-glass rounded-2xl p-5 sm:p-8 space-y-6">
            <div className="space-y-4">
              <h2 className="text-xl sm:text-2xl font-bold theme-heading">
                Why &ldquo;Just Master Everything to -14 LUFS&rdquo; Is Also a Myth
              </h2>
              <p className="theme-body leading-relaxed">
                Seeing <code className="font-mono text-sm px-1.5 py-0.5 rounded bg-slate-900/10 dark:bg-white/10">-14 LUFS</code>{" "}
                published on streaming spec sheets convinces many producers to simply lower their
                limiter until an integrated meter reads <code className="font-mono text-sm px-1.5 py-0.5 rounded bg-slate-900/10 dark:bg-white/10">-14.0</code>.
                While acoustic, jazz, ambient, and orchestral releases often breathe naturally
                around -14 to -16 LUFS, genres like House, Drum &amp; Bass, Hip-Hop, Pop, and Rock
                rely on intentional bus compression, harmonic density, and controlled limiting
                (often landing organically between -8.5 and -11.5 LUFS) for their musical glue and
                energy.
              </p>
              <p className="theme-body leading-relaxed">
                Modern mastering isn&apos;t about chasing an arbitrary number on a meter—it&apos;s
                about finding each song&apos;s <strong>dynamic sweet spot</strong>: dense and
                cohesive enough to hit with authority on SoundCloud, car systems, and club PAs, yet
                punchy and True-Peak-safe enough to outperform brickwalled releases once Spotify and
                Apple Music level the volume. When a project spans both streaming DSPs and DJ, vinyl,
                or Redbook CD distribution, delivering dedicated{" "}
                <strong>Streaming-Optimized Masters</strong> alongside{" "}
                <strong>Club / CD Masters</strong> ensures zero compromise on any system.
              </p>
            </div>

            <StudyImageGallery
              columns={1}
              images={[
                {
                  src: "/images/pages/mastering/current-mastering-chain.png",
                  alt: "Natural Selection digital audio mastering signal chain",
                  caption:
                    "The Natural Selection mastering chain — calibrated for True Peak headroom, preserved transient punch, and translation across normalized streaming apps and full-range sound systems.",
                  aspectClass: "aspect-[16/9]",
                },
              ]}
            />
          </section>

          {/* References */}
          <section className="theme-card-glass rounded-2xl p-5 sm:p-8">
            <h2 className="text-xl sm:text-2xl font-bold theme-heading mb-4">
              Standards &amp; References
            </h2>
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

          {/* Article Navigation & CTA */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
            <Link
              href="/mastering"
              className="theme-card-glass rounded-xl px-5 py-3 text-sm font-semibold theme-heading text-center hover:scale-[1.01] transition-transform"
            >
              ← Back to Mastering Services
            </Link>
            <Link
              href="/acoustics"
              className="theme-card-glass rounded-xl px-5 py-3 text-sm font-semibold theme-heading text-center hover:scale-[1.01] transition-transform"
            >
              Explore Studio Acoustics Studies →
            </Link>
          </div>

          <div className="theme-cta rounded-2xl p-6 sm:p-10 text-center border shadow-xl">
            <h2 className="text-2xl md:text-3xl font-bold mb-3 tracking-tight theme-heading">
              Want Your Next Release Mastered for Every Platform?
            </h2>
            <p className="text-base theme-muted mb-7 max-w-2xl mx-auto">
              Get a master engineered for preserved punch, True Peak streaming safety, and full-range
              impact from headphones to club sound systems.
            </p>
            <Link
              href="/contact"
              className="inline-block brand-btn-glass px-8 py-3.5 rounded-xl font-bold"
            >
              Get Mastering Quote
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
