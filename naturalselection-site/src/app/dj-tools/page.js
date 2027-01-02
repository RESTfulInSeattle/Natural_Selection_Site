import Image from 'next/image';
import Link from 'next/link';
import DigThisQuickLaunch from '@/components/DigThisQuickLaunch';
import BPMCounterQuickLaunch from '@/components/BPMCounterQuickLaunch';
import PlaylistToCrateQuickLaunch from '@/components/PlaylistToCrateQuickLaunch';

export const metadata = {
  title: 'DJ Tools | Natural Selection',
  description:
    'Practical crate-digging, Bandcamp track & release discovery, tempo measurement, and beatmatching tools for DJs — featuring Dig This, BPM Counter, and Find on Bandcamp.',
};

const DIG_THIS_HIGHLIGHTS = [
  {
    title: 'Label, Credits & Aliases',
    description:
      'Uncover record labels, catalog numbers, producers, remixers, and artist aliases—plus BPM ±6%/±8% pitch mix windows and 30-second previews.',
  },
  {
    title: 'Bandcamp & 12+ DJ Portals',
    description:
      'Jump to verified Bandcamp pages alongside Discogs, Beatport, Traxsource, Juno, WhoSampled, NTS Radio, MixesDB, and 1001Tracklists.',
  },
  {
    title: 'Crate Bag & BYOK AI Partner',
    description:
      'Save digs to a persistent Crate Bag with CSV/M3U export, or plug in your own OpenAI, Claude, Gemini, or OpenRouter/Ollama key for AI set transitions & vibe search.',
  },
  {
    title: 'MCP Server & Agent Skill',
    description:
      'Connect Antigravity, Cursor, Claude, or Codex directly to /api/mcp/dig-this or download SKILL.md to automate crate digging from any AI agent.',
  },
];

const BPM_COUNTER_HIGHLIGHTS = [
  {
    title: 'Precision Least-Squares Tap',
    description:
      'Fits every tap across rolling 8-beat, 16-beat, or full-bar windows with stability scoring, keyboard triggers, and a reference audition click.',
  },
  {
    title: 'Turntable & CDJ Pitch %',
    description:
      'Calculates exact pitch fader percentage, deck range (±6%, ±8% SL-1200, ±10%, ±16%, Wide), and analog vinyl semitone shift.',
  },
  {
    title: 'Half-Time & Double-Time Bridges',
    description:
      'Maps 0.5×, 0.75×, 1.33×, and 2× tempo equivalents for cross-genre transitions across hip-hop, house, footwork, and drum & bass.',
  },
  {
    title: 'Beat FX & Crate Scratchpad',
    description:
      'Outputs straight, dotted, and triplet delay milliseconds plus LFO Hz, alongside a local crate scratchpad for logging vinyl sleeves.',
  },
];

const FIND_ON_BANDCAMP_HIGHLIGHTS = [
  {
    title: 'Playlists, Albums & Single Songs',
    description:
      'Paste any public Spotify, Apple Music, or SoundCloud playlist, album, or song URL—or type tracks directly—to look up every song.',
  },
  {
    title: 'Bandcamp Tracks & Releases First',
    description:
      'Prioritizes direct Bandcamp song and album/release matches so more of every purchase goes directly to independent labels and artists.',
  },
  {
    title: 'Verified Fallback Stores',
    description:
      'If a song is not on Bandcamp, automatically surfaces verified download links on Beatport, Traxsource, Qobuz, iTunes, 7digital, Bleep, and more.',
  },
  {
    title: 'Fast-Buy Queue & Exports',
    description:
      'Filter by Bandcamp vs. other stores, step through a 1-click Fast-Buy Queue, track bought items locally, and export CSV or M3U lists.',
  },
];

export default function DJToolsPage() {
  return (
    <div className="min-h-screen theme-page relative overflow-x-hidden">
      {/* Flowing Hero Background */}
      <div className="absolute inset-x-0 top-0 h-[560px] sm:h-[640px] overflow-hidden pointer-events-none select-none">
        <Image
          src="/images/pages/clayton-the-chemist/clayton-seattle-panorama-hero.jpg"
          alt="Seattle skyline and Puget Sound backdrop for Natural Selection DJ Tools"
          fill
          priority
          sizes="100vw"
          className="object-cover object-center"
          quality={90}
        />
        <div className="absolute inset-0 bg-slate-950/55 dark:bg-black/65 backdrop-blur-[0.5px]" />
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/80 via-slate-950/30 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-48 sm:h-56 bg-gradient-to-t from-white via-white/70 to-transparent dark:from-[#07090d] dark:via-[#07090d]/70 dark:to-transparent" />
      </div>

      {/* Foreground Content */}
      <div className="relative z-10">
        {/* Hero Header */}
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center pt-16 pb-10 sm:pt-20 sm:pb-12">
          <h1 className="mb-4 text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight text-white max-w-3xl mx-auto leading-tight drop-shadow-lg">
            DJ Tools
          </h1>
        </div>

        {/* Main Section */}
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pb-20 space-y-12">
          {/* Featured Tool: Dig This */}
          <div className="theme-card-glass rounded-2xl p-6 sm:p-10">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-900/10 dark:border-white/10">
              <div>
                <div className="inline-flex items-center gap-2 mb-2">
                  <span className="text-xs font-mono theme-muted">Crate Discovery Engine</span>
                </div>
                <h2 className="text-xl sm:text-2xl font-extrabold theme-heading">
                  Dig This
                </h2>
                <p className="text-sm sm:text-base theme-body mt-1.5 max-w-2xl">
                  Start with a song you love and branch outward through the artist&apos;s catalog, the record label, Bandcamp pages, and DJ music stores.
                </p>
              </div>

              <Link
                href="/dj-tools/dig-this"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl brand-btn-glass font-bold text-sm shrink-0 self-start md:self-center"
              >
                <span>Open Full Tool</span>
                <span aria-hidden="true">→</span>
              </Link>
            </div>

            {/* Quick Launch Search Form */}
            <DigThisQuickLaunch />

            {/* Capabilities Grid */}
            <div className="mt-8 pt-8 border-t border-slate-900/10 dark:border-white/10 grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {DIG_THIS_HIGHLIGHTS.map((item) => (
                <div key={item.title} className="theme-card-subtle rounded-xl p-4">
                  <h3 className="text-sm font-bold theme-heading mb-1.5">
                    {item.title}
                  </h3>
                  <p className="text-xs theme-body leading-relaxed">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Featured Tool 02: BPM Counter */}
          <div className="theme-card-glass rounded-2xl p-6 sm:p-10">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-900/10 dark:border-white/10">
              <div>
                <div className="inline-flex items-center gap-2 mb-2">
                  <span className="text-xs font-mono theme-muted">Tap Tempo &amp; Pitch Calculator</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold theme-heading">
                  BPM Counter
                </h2>
                <p className="text-sm sm:text-base theme-body mt-1.5 max-w-2xl">
                  Tap out any record or live room beat to measure exact BPM, calculate turntable and CDJ pitch percentages, and look up Beat FX delay subdivisions.
                </p>
              </div>

              <Link
                href="/dj-tools/bpm-counter"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl brand-btn-glass font-bold text-sm shrink-0 self-start md:self-center"
              >
                <span>Open BPM Counter</span>
                <span aria-hidden="true">→</span>
              </Link>
            </div>

            {/* Quick Tap Pad */}
            <BPMCounterQuickLaunch />

            {/* Capabilities Grid */}
            <div className="mt-8 pt-8 border-t border-slate-900/10 dark:border-white/10 grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {BPM_COUNTER_HIGHLIGHTS.map((item) => (
                <div key={item.title} className="theme-card-subtle rounded-xl p-4">
                  <h3 className="text-sm font-bold theme-heading mb-1.5">
                    {item.title}
                  </h3>
                  <p className="text-xs theme-body leading-relaxed">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Featured Tool 03: Find on Bandcamp */}
          <div className="theme-card-glass rounded-2xl p-6 sm:p-10">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-900/10 dark:border-white/10">
              <div>
                <div className="inline-flex items-center gap-2 mb-2">
                  <span className="text-xs font-mono theme-muted">Bandcamp Track &amp; Release Finder</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold theme-heading">
                  Find on Bandcamp
                </h2>
                <p className="text-sm sm:text-base theme-body mt-1.5 max-w-2xl">
                  Enter playlists, albums, or songs from Spotify, Apple Music, or SoundCloud to find matching tracks and releases on Bandcamp, where it better supports independent labels and artists.
                  There are fallback links to other stores when a song isn&apos;t on Bandcamp.
                </p>
              </div>

              <Link
                href="/dj-tools/find-on-bandcamp"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl brand-btn-glass font-bold text-sm shrink-0 self-start md:self-center"
              >
                <span>Open Find on Bandcamp</span>
                <span aria-hidden="true">→</span>
              </Link>
            </div>

            {/* Quick Launch Input */}
            <PlaylistToCrateQuickLaunch />

            {/* Capabilities Grid */}
            <div className="mt-8 pt-8 border-t border-slate-900/10 dark:border-white/10 grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {FIND_ON_BANDCAMP_HIGHLIGHTS.map((item) => (
                <div key={item.title} className="theme-card-subtle rounded-xl p-4">
                  <h3 className="text-sm font-bold theme-heading mb-1.5">
                    {item.title}
                  </h3>
                  <p className="text-xs theme-body leading-relaxed">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Featured Tool 04: Agentic Music Discovery Hub */}
          <div className="theme-card-glass rounded-2xl p-6 sm:p-10">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-2 mb-2">
                  <span className="text-xs font-mono theme-muted">MCP Servers, Agent Skills &amp; Live Playground</span>
                </div>
                <h2 className="text-xl sm:text-2xl font-extrabold theme-heading">
                  Agentic Music Discovery Hub
                </h2>
                <p className="text-sm sm:text-base theme-body mt-1.5 max-w-2xl">
                  Connect Antigravity, Claude, Cursor, Codex, or custom music apps to Natural Selection&apos;s unified Streamable HTTP MCP server, downloadable SKILL.md files, and llms.txt endpoints.
                </p>
              </div>

              <Link
                href="/dj-tools/agents"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl brand-btn-glass font-bold text-sm shrink-0 self-start md:self-center"
              >
                <span>Open Agent Hub</span>
                <span aria-hidden="true">→</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
