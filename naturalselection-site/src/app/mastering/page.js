import Image from "next/image";
import Link from "next/link";

const MASTERING_ARTICLES = [
  {
    href: "/mastering/streaming-loudness-normalization",
    tag: "Mastering Guide",
    title: "Automatic Volume Leveling & Your Master",
    subtitle: "How Spotify, Apple Music, and YouTube normalization affect the sound of your song",
    description:
      "Nearly every major streaming service ships with loudness normalization turned on by default. Learn why over-squashed masters actually sound smaller after leveling, how True Peak headroom prevents lossy codec clipping, and why blindly targeting -14 LUFS isn't the full answer.",
    image: "/images/pages/mastering/current-mastering-chain.png",
    imageAlt: "Natural Selection digital mastering signal chain",
  },
];

export default function Mastering() {
  return (
    <div className="min-h-screen theme-page relative overflow-x-hidden">
      {/* Flowing Hero Studio Background */}
      <div className="absolute inset-x-0 top-0 h-[620px] sm:h-[720px] md:h-[860px] overflow-hidden pointer-events-none select-none">
        <Image
          src="/images/pages/mastering/mastering-studio-hero.jpg"
          alt="Natural Selection audio mastering studio with acoustic treatment, reference monitors, and outboard gear"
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
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center pt-16 pb-10 sm:pt-20 sm:pb-12">
          <h1 className="mb-6 text-xl sm:text-xl md:text-xl lg:text-2xl font-extrabold  tracking-tight text-white max-w-3xl mx-auto leading-tight drop-shadow-lg">
            Professional Audio Mastering Services
          </h1>
          <p className="text-base sm:text-lg md:text-lg lg:text-lg text-slate-200 max-w-3xl mx-auto font-normal leading-relaxed drop-shadow-md">
            The final step to ensure your music translates perfectly on any system. 
            World-class digital mastering technology in an acoustically neutral environment.
          </p>
        </div>

        {/* Main Content */}
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-2 pb-14">
          
          {/* Service Introduction */}
          <div className="theme-card-glass rounded-2xl p-5 sm:p-8 mb-14">
            <p className="text theme-body mb-4 leading-relaxed">
              You&apos;ve completed that mix or album you live for, and now you need mastering to push your vision further. 
              Dave Clayton will assure your mix translates, and makes an impact, on any system played.
            </p>
            <p className="text theme-body leading-relaxed">
              Mastering is the last chance for your project before delivery. You get an un-biased critical ear 
              in an acoustically neutral environment with world-class digital mastering technology.
            </p>
          </div>

          {/* Mastering Chain */}
          <div className="theme-card-glass rounded-2xl p-5 sm:p-8 mb-14">
          <h2 className="text-xl md:text-xl font-bold mb-6 text-center theme-heading">Current Mastering Chain</h2>
          <div className="text-center mb-6">
            <Image
              src="/images/pages/mastering/current-mastering-chain.png"
              alt="Natural Selection Mastering Chain"
              width={960}
              height={512}
              className="mx-auto w-full max-w-2xl h-auto rounded-xl shadow-lg border border-slate-900/10 dark:border-white/15"
            />
          </div>
          <p className="text-center theme-muted text-sm max-w-xl mx-auto">
            Professional-grade digital processing chain optimized for clarity, punch, and translation across all playback systems.
          </p>
        </div>

        {/* Services Offered */}
        <div className="mb-14">
          <h2 className="text-2xl md:text-3xl font-bold mb-8 text-center theme-heading">What You Get</h2>
          <div className="grid md:grid-cols-2 gap-8">
            
            {/* Digital Formats */}
            <div className="theme-card-glass rounded-2xl p-6 sm:p-8">
              <h3 className="text-xl font-bold mb-4 theme-heading flex items-center">
                <div className="rounded-xl w-9 h-9 flex items-center justify-center mr-3">
                </div>
                Digital Delivery
              </h3>
              <ul className="space-y-3 theme-body">
                <li className="flex items-start">
                  <span className="theme-heading mr-3 font-bold">✓</span>
                  High quality MP3s optimized for compression
                </li>
                <li className="flex items-start">
                  <span className="theme-heading mr-3 font-bold">✓</span>
                  Lossless delivery (.WAV, FLAC, Apple Lossless)
                </li>
                <li className="flex items-start">
                  <span className="theme-heading mr-3 font-bold">✓</span>
                  Multiple format options for different platforms
                </li>
                <li className="flex items-start">
                  <span className="theme-heading mr-3 font-bold">✓</span>
                  Streaming platform optimization
                </li>
              </ul>
            </div>

            {/* CD Production */}
            <div className="theme-card-glass rounded-2xl p-6 sm:p-8">
              <h3 className="text-xl font-bold mb-4 theme-heading flex items-center">
                CD Production
              </h3>
              <ul className="space-y-3 theme-body">
                <li className="flex items-start">
                  <span className="theme-heading mr-3 font-bold">✓</span>
                  Full Redbook compliant CD creation
                </li>
                <li className="flex items-start">
                  <span className="theme-heading mr-3 font-bold">✓</span>
                  SRC codes and CD Text implementation
                </li>
                <li className="flex items-start">
                  <span className="theme-heading mr-3 font-bold">✓</span>
                  DDP 2.0 with CD Text Addendum
                </li>
                <li className="flex items-start">
                  <span className="theme-heading mr-3 font-bold">✓</span>
                  Professional disc preparation
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Process */}
        <div className="theme-card-glass rounded-2xl p-5 sm:p-8 mb-14">
          <h2 className="text-2xl md:text-3xl font-bold mb-10 text-center theme-heading">Mastering Process</h2>
          <div className="grid md:grid-cols-3 gap-8">
            
            <div className="text-center">
              <div className="brand-icon-glass rounded-2xl w-14 h-14 flex items-center justify-center mx-auto mb-4 text-xl font-bold">1</div>
              <h3 className="text-lg font-semibold mb-2 theme-heading">Critical Analysis</h3>
              <p className="theme-muted text-sm leading-relaxed">
                Unbiased evaluation of your mix in an acoustically neutral environment
              </p>
            </div>
            
            <div className="text-center">
              <div className="brand-icon-glass rounded-2xl w-14 h-14 flex items-center justify-center mx-auto mb-4 text-xl font-bold">2</div>
              <h3 className="text-lg font-semibold mb-2 theme-heading">Transparent Processing</h3>
              <p className="theme-muted text-sm leading-relaxed">
                Professional digital mastering technology that leaves no artifacts
              </p>
            </div>
            
            <div className="text-center">
              <div className="brand-icon-glass rounded-2xl w-14 h-14 flex items-center justify-center mx-auto mb-4 text-xl font-bold">3</div>
              <h3 className="text-lg font-semibold mb-2 theme-heading">Quality Delivery</h3>
              <p className="theme-muted text-sm leading-relaxed">
                Multiple format delivery for your needs
              </p>
            </div>
          </div>
        </div>

        {/* Technical Expertise */}
        <div className="mb-14">
          <h2 className="text-2xl md:text-3xl font-bold mb-8 text-center theme-heading">Technical Excellence</h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { 
                title: "EQ & Dynamics", 
                description: "Precise frequency balancing and dynamic control"
              },
              { 
                title: "Stereo Enhancement", 
                description: "Width and imaging optimization"
              },
              { 
                title: "Level Optimization", 
                description: "Competitive loudness with preserved dynamics"
              },
              { 
                title: "Format Conversion", 
                description: "High-quality sample rate and bit depth conversion"
              }
            ].map((service, index) => (
              <div key={index} className="text-center p-5 theme-card-glass rounded-2xl hover:scale-[1.02] transition-all duration-200">
                <div className="text-3xl mb-3">{service.icon}</div>
                <h3 className="text-lg font-semibold theme-heading mb-2">{service.title}</h3>
                <p className="text-sm theme-muted">{service.description}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Mastering Articles & Guides */}
        <div className="mb-14">
          <div className="text-center mb-8">
            <h2 className="text-2xl md:text-3xl font-bold mb-2 theme-heading">
              Mastering Articles &amp; Guides
            </h2>
            <p className="text-sm sm:text-base theme-muted max-w-2xl mx-auto">
              Deep dives into modern streaming delivery, dynamic range, and audio translation.
            </p>
          </div>

          <div className="grid gap-8">
            {MASTERING_ARTICLES.map((article) => (
              <Link
                key={article.href}
                href={article.href}
                className="group theme-card-glass rounded-2xl overflow-hidden flex flex-col md:flex-row hover:scale-[1.01] transition-all duration-200"
              >
                <div className="relative h-56 sm:h-64 md:h-auto md:w-2/5 shrink-0 overflow-hidden bg-slate-950">
                  <Image
                    src={article.image}
                    alt={article.imageAlt}
                    fill
                    sizes="(max-width: 768px) 100vw, 380px"
                    className="object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent" />
                  <div className="absolute top-4 left-4 flex items-center gap-2">
                    <span className="px-3 py-1 rounded-full bg-black/65 text-white text-xs font-semibold backdrop-blur-md border border-white/15">
                      {article.tag}
                    </span>
                  </div>
                </div>

                <div className="p-6 sm:p-8 flex flex-col flex-1 justify-center">
                  <h3 className="text-xl sm:text-2xl font-bold theme-heading mb-1.5 group-hover:opacity-80 transition-opacity">
                    {article.title}
                  </h3>
                  <p className="text-xs sm:text-sm font-medium theme-muted mb-4">
                    {article.subtitle}
                  </p>
                  <p className="text-sm theme-body leading-relaxed mb-6">
                    {article.description}
                  </p>

                  <span className="inline-flex items-center gap-1.5 text-sm font-bold theme-heading group-hover:translate-x-1 transition-transform">
                    Read Full Article
                    <span aria-hidden="true">→</span>
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>

        {/* Call to Action */}
        <div className="theme-cta rounded-2xl p-6 sm:p-10 text-center border shadow-xl">
          <h2 className="text-2xl md:text-3xl font-bold mb-4 tracking-tight theme-heading">Ready to Master Your Music?</h2>
          <p className="text-base md:text-lg theme-muted mb-8 max-w-2xl mx-auto">
            Let&apos;s discuss your project and how mastering can take your music to the next level.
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