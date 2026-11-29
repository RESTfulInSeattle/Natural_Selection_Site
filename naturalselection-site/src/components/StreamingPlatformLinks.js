'use client';

const PLATFORM_CONFIG = [
  {
    key: 'soundcloud',
    label: 'SoundCloud',
    className: 'bg-[#ff5500]/12 text-[#d94800] dark:text-[#ff7733] border-[#ff5500]/25 hover:bg-[#ff5500]/20',
  },
  {
    key: 'spotify',
    label: 'Spotify',
    className: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25 hover:bg-emerald-500/20',
  },
  {
    key: 'appleMusic',
    label: 'Apple Music',
    className: 'bg-pink-500/12 text-pink-700 dark:text-pink-300 border-pink-500/25 hover:bg-pink-500/20',
  },
  {
    key: 'amazonMusic',
    label: 'Amazon Music',
    className: 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/25 hover:bg-sky-500/20',
  },
  {
    key: 'bandcamp',
    label: 'Bandcamp',
    className: 'bg-cyan-500/12 text-cyan-700 dark:text-cyan-300 border-cyan-500/25 hover:bg-cyan-500/20',
  },
];

export default function StreamingPlatformLinks({ links = {}, compact = false }) {
  const available = PLATFORM_CONFIG.filter((p) => Boolean(links[p.key]));
  if (available.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-2">
      {available.map((platform) => (
        <a
          key={platform.key}
          href={links[platform.key]}
          target="_blank"
          rel="noopener noreferrer"
          className={`inline-flex items-center gap-1.5 rounded-xl border font-semibold transition-colors ${
            compact ? 'px-2.5 py-1 text-xs' : 'px-3.5 py-1.5 text-xs sm:text-sm'
          } ${platform.className}`}
        >
          <span>{platform.label}</span>
          <svg className="w-3 h-3 opacity-75" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
          </svg>
        </a>
      ))}
    </div>
  );
}
