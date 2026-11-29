'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { AudioPlayer } from './AudioPlayer';
import { djServicesMixes } from '@/data/djServicesMixes';
import { useAudio } from '@/context/AudioContext';

export default function DJServicesMixes() {
  const { playCollection, addToQueue, registerPageTracks } = useAudio();

  useEffect(() => {
    registerPageTracks?.({
      title: 'DJ Services — Sample Event Mixes',
      route: '/dj-services#sample-mixes',
      tracks: djServicesMixes,
    });
  }, [registerPageTracks]);

  return (
    <div id="sample-mixes" className="theme-card-glass rounded-2xl p-6 sm:p-8 mb-10">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6 pb-4 border-b border-slate-200/80 dark:border-white/10">
        <div>
          <h2 className="text-2xl font-bold theme-heading">Sample DJ Mixes</h2>
          <p className="theme-muted text-sm mt-1">
            Curated event sets across Disco, 80s, 90s, and Top 40 by Dave Clayton — stream or download free
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            onClick={() => playCollection(djServicesMixes, 0)}
            className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold brand-btn-glass"
          >
            ▶ Play All Sets
          </button>
          <button
            onClick={() => addToQueue(djServicesMixes)}
            className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold theme-card-subtle theme-heading hover:bg-slate-900/10 dark:hover:bg-white/10 transition-colors"
          >
            + Queue All
          </button>
          <Link
            href="/music-player?source=dj-services"
            className="px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold theme-muted hover:theme-heading transition-colors"
          >
            Full Player →
          </Link>
        </div>
      </div>

      <div className="space-y-4">
        {djServicesMixes.map((mix) => (
          <AudioPlayer
            key={mix.id}
            {...mix}
            collectionTracks={djServicesMixes}
          />
        ))}
      </div>
    </div>
  );
}
