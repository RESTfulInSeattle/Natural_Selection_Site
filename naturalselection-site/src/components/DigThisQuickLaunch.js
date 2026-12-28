'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

const QUICK_EXAMPLES = [
  { title: 'Good Life', artist: 'Inner City' },
  { title: 'Windowlicker', artist: 'Aphex Twin' },
  { title: 'Brown Paper Bag', artist: 'Roni Size' },
  { title: 'Strings of Life', artist: 'Rhythim Is Rhythim' },
];

export default function DigThisQuickLaunch() {
  const router = useRouter();
  const [songTitle, setSongTitle] = useState('');
  const [artistName, setArtistName] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmedTitle = songTitle.trim();
    if (!trimmedTitle) return;

    const params = new URLSearchParams({ q: trimmedTitle });
    if (artistName.trim()) {
      params.set('artist', artistName.trim());
    }
    router.push(`/dj-tools/dig-this?${params.toString()}`);
  };

  return (
    <div className="mt-6">
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid sm:grid-cols-12 gap-3">
          <div className="sm:col-span-7">
            <label htmlFor="quick-dig-song" className="sr-only">
              Song title
            </label>
            <input
              id="quick-dig-song"
              type="text"
              value={songTitle}
              onChange={(e) => setSongTitle(e.target.value)}
              placeholder="Enter a song title you love (e.g., Good Life)..."
              className="w-full px-4 py-3 rounded-xl bg-white/80 dark:bg-black/40 border border-slate-900/15 dark:border-white/15 text-sm theme-heading placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-400 dark:focus:ring-white/35"
            />
          </div>
          <div className="sm:col-span-3">
            <label htmlFor="quick-dig-artist" className="sr-only">
              Artist (optional)
            </label>
            <input
              id="quick-dig-artist"
              type="text"
              value={artistName}
              onChange={(e) => setArtistName(e.target.value)}
              placeholder="Artist (optional)"
              className="w-full px-4 py-3 rounded-xl bg-white/80 dark:bg-black/40 border border-slate-900/15 dark:border-white/15 text-sm theme-heading placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-400 dark:focus:ring-white/35"
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              className="w-full h-full px-5 py-3 rounded-xl brand-btn-glass font-bold text-sm cursor-pointer"
            >
              Dig This
            </button>
          </div>
        </div>
      </form>

      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
        <span className="theme-muted font-medium">Try digging:</span>
        {QUICK_EXAMPLES.map((ex) => {
          const href = `/dj-tools/dig-this?q=${encodeURIComponent(ex.title)}&artist=${encodeURIComponent(ex.artist)}`;
          return (
            <Link
              key={`${ex.artist}-${ex.title}`}
              href={href}
              className="px-2.5 py-1 rounded-full theme-card-subtle theme-body hover:opacity-80 transition-opacity"
            >
              {ex.artist} – {ex.title}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
