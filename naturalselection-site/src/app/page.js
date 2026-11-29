import Image from "next/image";
import Link from "next/link";
import HomeFeaturedListen from "@/components/HomeFeaturedListen";

export default function Home() {
  return (
    <div className="min-h-screen theme-page relative overflow-x-hidden">
      {/* Flowing Hero Ballroom Background */}
      <div className="absolute inset-x-0 top-0 h-[620px] sm:h-[720px] md:h-[860px] overflow-hidden pointer-events-none select-none">
        <Image
          src="/images/pages/home/dj-ballroom-hero.jpg"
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
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-10 sm:pt-14 sm:pb-12 text-center">
          <Image
            src="/images/ns-mark-white.png"
            alt="Natural Selection"
            width={1000}
            height={1000}
            priority
            className="w-16 h-16 sm:w-20 sm:h-20 mx-auto mb-5 drop-shadow-lg"
          />
          <h1 className="text-xl sm:text-xl md:text-xl lg:text-2xl font-bold mb-6 tracking-tight text-white max-w-4xl mx-auto leading-tight drop-shadow-lg">
            Bridging the art of music and the science of sound.
          </h1>
 
        </div>

        {/* Services Section */}
        <div className="pt-4 pb-14">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
            {[
              {
                href: "/dj-services",
                title: "DJ Services",
                description: "Event DJ for clubs, weddings, and corporate events",
                logo: "ns-deejaying",
                alt: "Natural Selection Deejaying",
                width: 1008,
                height: 474,
              },
              {
                href: "/mastering",
                title: "Audio Mastering",
                description: "Professional mastering services for your best sound",
                logo: "ns-mastering",
                alt: "Natural Selection Mastering",
                width: 1025,
                height: 474,
              },
              {
                href: "/music",
                title: "Music & Production",
                description: "Original music compositions for release and licensing",
                logo: "ns-music",
                alt: "Natural Selection Music",
                width: 1006,
                height: 474,
              },
              {
                href: "/about",
                title: "Acoustics",
                description: "Studio design, speaker design, and sound system optimization",
                logo: "ns",
                alt: "Natural Selection",
                width: 1000,
                height: 474,
              },
            ].map((service) => (
              <Link key={service.title} href={service.href} className="group">
                <div className="theme-card-glass rounded-2xl p-6 text-center h-full hover:scale-[1.02] transition-all duration-200">
                  <div className="h-16 flex items-center justify-center mx-auto mb-4 group-hover:scale-105 transition-transform duration-200">
                    <Image
                      src={`/images/${service.logo}-black.png`}
                      alt={service.alt}
                      width={service.width}
                      height={service.height}
                      className="h-14 w-auto object-contain dark:hidden"
                    />
                    <Image
                      src={`/images/${service.logo}-white.png`}
                      alt={service.alt}
                      width={service.width}
                      height={service.height}
                      className="h-14 w-auto object-contain hidden dark:block"
                    />
                  </div>
                  <h3 className="text-xl font-semibold mb-2 theme-heading group-hover:opacity-75 transition-opacity">
                    {service.title}
                  </h3>
                  <p className="theme-muted text-sm leading-relaxed">{service.description}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Call to Action */}
      <div className="py-5 theme-cta border-t">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <p className="text-lg md:text-xl theme-muted mb-8 max-w-2xl mx-auto">
            Contact us to discuss your needs and how we can help.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link 
              href="/contact" 
              className="inline-block brand-btn-glass px-8 py-4 rounded-xl font-bold"
            >
              Get Your Quote
            </Link>
          </div>
        </div>
      </div>
      </div>
    </div>
  );
}