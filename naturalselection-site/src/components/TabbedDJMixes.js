'use client';

import { useState, useEffect, useMemo } from 'react';
import { AudioPlayer } from './AudioPlayer';
import { djMixData } from '@/data/djMixes';
import { useAudio } from '@/context/AudioContext';

export default function TabbedDJMixes() {
  const { playCollection, addToQueue, registerPageTracks, customTracks = [] } = useAudio();

  const mergedMixData = useMemo(() => {
    const customOverrides = new Map();
    for (const track of customTracks) {
      if (track?.sourceSection === 'clayton-mixes' && track.id) {
        customOverrides.set(track.id, track);
      }
    }

    const map = {};
    for (const [genre, items] of Object.entries(djMixData)) {
      const kept = [];
      for (const item of items) {
        const override = customOverrides.get(item.id);
        if (!override) {
          kept.push(item);
        } else if ((override.genre || genre) === genre) {
          kept.push({ ...item, ...override });
          customOverrides.delete(item.id);
        }
      }
      if (kept.length > 0) {
        map[genre] = kept;
      }
    }

    for (const track of customOverrides.values()) {
      const g = track.genre || 'House';
      if (!map[g]) map[g] = [];
      map[g] = [track, ...map[g]];
    }
    return map;
  }, [customTracks]);

  const mergedAllMixes = useMemo(() => Object.values(mergedMixData).flat(), [mergedMixData]);
  const tabs = Object.keys(mergedMixData);
  const defaultTab = mergedMixData['Drum & Bass'] ? 'Drum & Bass' : tabs[0] || 'House';
  const [activeTab, setActiveTab] = useState(defaultTab);
  const [loadedTabs, setLoadedTabs] = useState(new Set([defaultTab]));

  useEffect(() => {
    registerPageTracks?.({
      title: 'Clayton The Chemist — DJ Mixes',
      route: '/clayton-the-chemist#dj-mixes',
      tracks: mergedAllMixes,
    });
  }, [registerPageTracks, mergedAllMixes]);

  // Handle tab switching (does NOT interrupt currently playing audio)
  const handleTabSwitch = (tab) => {
    setActiveTab(tab);
    setLoadedTabs((prev) => new Set([...prev, tab]));
  };

  const activeMixes = mergedMixData[activeTab] || [];

  return (
    <div className="theme-card-glass rounded-2xl p-4 sm:p-8 overflow-hidden">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between mb-6 pb-4 border-b border-slate-200/80 dark:border-slate-800 gap-4">
        <div>
          <h3 className="text-2xl font-bold theme-heading tracking-tight flex items-center gap-2">
            Clayton The Chemist DJ Mixes
          </h3>
          <p className="text-sm theme-muted mt-1">
            Stream high-definition DJ sets directly or download for offline listening
          </p>
          <div className="flex flex-wrap items-center gap-2 mt-3">
            <button
              onClick={() => playCollection(activeMixes, 0)}
              className="px-3.5 py-1.5 rounded-xl text-xs font-semibold brand-btn-glass"
            >
              ▶ Play {activeTab} Sets
            </button>
            <button
              onClick={() => addToQueue(activeMixes)}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold theme-card-subtle theme-heading hover:bg-slate-900/10 dark:hover:bg-white/10 transition-colors"
            >
              + Queue {activeTab}
            </button>
          </div>
        </div>

        {/* Tab Selection */}
        <div className="flex flex-wrap gap-2 theme-card-subtle p-1.5 rounded-xl self-start lg:self-center">
          {tabs.map((tab) => {
            const count = mergedMixData[tab]?.length || 0;
            const isActive = activeTab === tab;
            return (
              <button
                key={tab}
                onClick={() => handleTabSwitch(tab)}
                className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all duration-200 flex items-center gap-2 ${
                  isActive
                    ? 'brand-pill-active'
                    : 'theme-muted hover:theme-heading hover:bg-white/60 dark:hover:bg-white/10'
                }`}
              >
                <span>{tab}</span>
                <span
                  className={`text-xs px-1.5 py-0.5 rounded-full ${
                    isActive
                      ? 'bg-white/25 text-white font-bold'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Mix List for Active Tab */}
      <div className="space-y-4">
        {loadedTabs.has(activeTab) &&
          activeMixes.map((mix, index) => (
            <AudioPlayer
              key={mix.id || `${activeTab}-${index}`}
              id={mix.id || `${activeTab}-${index}`}
              mixTitle={mix.mixTitle}
              artistName={mix.artistName}
              mp3Url={mix.mp3Url}
              artworkUrl={mix.artworkUrl}
              downloadUrl={mix.downloadUrl}
              downloadFilename={mix.downloadFilename}
              downloadable={mix.downloadable}
              waveformUrl={mix.waveformUrl}
              waveformPeaks={mix.waveformPeaks}
              cuePoints={mix.cuePoints}
              tracklist={mix.tracklist}
              description={mix.description}
              genre={mix.genre || activeTab}
              sourceSection={mix.sourceSection}
              sourceLabel={mix.sourceLabel}
              sourceRoute={mix.sourceRoute}
              collectionTitle={mix.collectionTitle}
              collectionTracks={activeMixes}
            />
          ))}
      </div>
    </div>
  );
}

// Reusable Mix Grid for any page
export function DJMixGrid({ mixes }) {
  return (
    <div className="grid gap-4 sm:gap-6">
      {mixes.map((mix, index) => (
        <AudioPlayer key={mix.id || index} {...mix} collectionTracks={mixes} />
      ))}
    </div>
  );
}
