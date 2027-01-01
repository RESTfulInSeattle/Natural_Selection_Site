'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function PlaylistToCrateQuickLaunch() {
  const router = useRouter();
  const [url, setUrl] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = url.trim();
    if (!trimmed) {
      router.push('/dj-tools/find-on-bandcamp');
      return;
    }
    const params = new URLSearchParams({ url: trimmed });
    router.push(`/dj-tools/find-on-bandcamp?${params.toString()}`);
  };

  return (
    <div className="mt-6">
      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
        <label htmlFor="quick-playlist-url" className="sr-only">
          Spotify, Apple Music, or SoundCloud playlist, album, or song URL
        </label>
        <input
          id="quick-playlist-url"
          type="text"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="Paste a Spotify, Apple Music, or SoundCloud playlist, album, or song link..."
          className="flex-1 px-4 py-3 rounded-xl bg-white/80 dark:bg-black/40 border border-slate-900/15 dark:border-white/15 text-sm theme-heading placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-400 dark:focus:ring-white/35"
        />
        <button
          type="submit"
          className="px-5 py-3 rounded-xl brand-btn-glass font-bold text-sm shrink-0 cursor-pointer"
        >
          Find on Bandcamp
        </button>
      </form>
    </div>
  );
}
