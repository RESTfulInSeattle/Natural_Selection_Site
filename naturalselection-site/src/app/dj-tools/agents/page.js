import Image from 'next/image';
import AgentMusicHub from '@/components/AgentMusicHub';

export const metadata = {
  title: 'Agentic Music Discovery Hub (MCP & Skills) | Natural Selection',
  description:
    'Connect AI agents, MCP clients, and music apps to Natural Selection via Streamable HTTP MCP, downloadable SKILL.md files, and llms.txt for Bandcamp-first music discovery and deep DJ crate digging.',
};

const STRUCTURED_DATA = {
  '@context': 'https://schema.org',
  '@type': 'WebAPI',
  name: 'Natural Selection Unified Music Discovery MCP Server',
  description:
    'Open Streamable HTTP MCP server combining DJ crate digging (record labels, BPM mix windows, credits, aliases) with Bandcamp-first purchase resolution for independent artists and labels.',
  documentation: 'https://naturalselectionmusic.com/llms-full.txt',
  url: 'https://naturalselectionmusic.com/api/mcp/music-discovery',
  provider: {
    '@type': 'Organization',
    name: 'Natural Selection',
    url: 'https://naturalselectionmusic.com',
  },
};

export default function AgentMusicHubPage() {
  return (
    <div className="min-h-screen theme-page relative overflow-x-hidden">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(STRUCTURED_DATA) }}
      />

      {/* Flowing Hero Background */}
      <div className="absolute inset-x-0 top-0 h-[500px] sm:h-[560px] overflow-hidden pointer-events-none select-none">
        <Image
          src="/images/pages/clayton-the-chemist/clayton-seattle-panorama-hero.jpg"
          alt="Seattle skyline and Puget Sound backdrop for Natural Selection Agentic Music Discovery Hub"
          fill
          priority
          sizes="100vw"
          className="object-cover object-center"
          quality={90}
        />
        <div className="absolute inset-0 bg-slate-950/60 dark:bg-black/70 backdrop-blur-[0.5px]" />
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/80 via-slate-950/35 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-48 sm:h-56 bg-gradient-to-t from-white via-white/75 to-transparent dark:from-[#07090d] dark:via-[#07090d]/75 dark:to-transparent" />
      </div>

      {/* Foreground Content */}
      <div className="relative z-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-20">
          <div className="mb-7 text-center sm:text-left">
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight text-white drop-shadow-lg mb-2">
              Agentic Music Discovery Hub
            </h1>
            <p className="text-sm sm:text-base text-slate-200 max-w-3xl drop-shadow-md">
              Connect Claude, Antigravity, Cursor, Codex, or custom apps to Natural Selection&apos;s open MCP servers and Agent Skills to dig record labels, uncover credits, and buy music directly from independent artists on Bandcamp.
            </p>
          </div>

          <AgentMusicHub />
        </div>
      </div>
    </div>
  );
}
