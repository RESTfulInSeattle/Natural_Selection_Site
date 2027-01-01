'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { AudioPlayer } from './AudioPlayer';
import { djServicesMixes } from '@/data/djServicesMixes';
import { mergeCatalogTracks } from '@/data/mediaCatalog';
import { useAudio } from '@/context/AudioContext';

const TAB_LABELS = {
  'natural-selection-disco': 'Disco',
  'natural-selection-80s': '80s',
  'natural-selection-90s': '90s',
  'natural-selection-top-40': 'Top 40',
};

export default function DJServicesMixes({ className = 'mb-10' }) {
  const { playCollection, addToQueue, registerPageTracks, customTracks = [] } = useAudio();

  const mergedDjServicesMixes = useMemo(() => {
    const customDj = customTracks.filter((t) => t?.sourceSection === 'dj-services');
    return mergeCatalogTracks(djServicesMixes, customDj);
  }, [customTracks]);

  const [activeTab, setActiveTab] = useState(djServicesMixes[0]?.id || '');

  useEffect(() => {
    registerPageTracks?.({
      title: 'DJ Services — Sample Event Mixes',
      route: '/dj-services#sample-mixes',
      tracks: mergedDjServicesMixes,
    });
  }, [registerPageTracks, mergedDjServicesMixes]);

  const mixTabs = mergedDjServicesMixes.map((mix) => ({
    key: mix.id,
    label: TAB_LABELS[mix.id] || mix.mixTitle.replace(/^Natural Selection\s+/i, ''),
    mix,
  }));

  const activeEntry = mixTabs.find((tab) => tab.key === activeTab) || mixTabs[0];

  return (
    <div
      id="sample-mixes"
      className={`theme-card-glass rounded-2xl p-4 sm:p-8 overflow-hidden ${className}`.trim()}
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6 pb-4 border-b border-slate-200/80 dark:border-white/10">
        <div>
          <h2 className="text-2xl font-bold theme-heading">Sample DJ Mixes</h2>
          <p className="theme-muted text-sm mt-1">
            Curated genre sets you can stream or download
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => playCollection(mergedDjServicesMixes, 0)}
            className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold brand-btn-glass cursor-pointer"
          >
            ▶ Play All Sets
          </button>
          <button
            type="button"
            onClick={() => addToQueue(mergedDjServicesMixes)}
            className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold theme-card-subtle theme-heading hover:bg-slate-900/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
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

      {/* Mix Category Tabs */}
      <div
        className="flex flex-wrap justify-center gap-2 sm:gap-3 mb-6"
        role="tablist"
        aria-label="Sample DJ mix categories"
      >
        {mixTabs.map((tab) => {
          const isActive = activeEntry?.key === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.key)}
              className={`px-4 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 cursor-pointer ${
                isActive
                  ? 'brand-pill-active scale-[1.02]'
                  : 'theme-card-subtle theme-body hover:theme-heading'
              }`}
            >
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Active Mix Player */}
      {activeEntry && (
        <div role="tabpanel" aria-label={activeEntry.label}>
          <AudioPlayer
            key={activeEntry.mix.id}
            {...activeEntry.mix}
            collectionTracks={mergedDjServicesMixes}
          />
        </div>
      )}
    </div>
  );
}
