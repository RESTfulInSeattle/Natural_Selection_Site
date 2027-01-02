'use client';

import { useState, useEffect, useMemo } from 'react';
import { AudioPlayer } from './AudioPlayer';
import {
  claytonAndFulcrumMixData,
  CLAYTON_FULCRUM_MIXES_BUCKET,
  CLAYTON_FULCRUM_MIXES_REGION,
} from '@/data/claytonAndFulcrumMixes';
import { useAudio } from '@/context/AudioContext';

export default function ClaytonAndFulcrumDJMixes() {
  const { playCollection, addToQueue, registerPageTracks, customTracks = [] } = useAudio();

  const mergedCfMixData = useMemo(() => {
    const customOverrides = new Map();
    for (const track of customTracks) {
      if (track?.sourceSection === 'clayton-and-fulcrum-mixes' && track.id) {
        customOverrides.set(track.id, track);
      }
    }

    const map = {};
    for (const [ep, items] of Object.entries(claytonAndFulcrumMixData)) {
      const kept = [];
      for (const item of items) {
        const override = customOverrides.get(item.id);
        if (!override) {
          kept.push(item);
        } else if ((override.genre || ep) === ep) {
          kept.push({ ...item, ...override });
          customOverrides.delete(item.id);
        }
      }
      if (kept.length > 0) {
        map[ep] = kept;
      }
    }

    for (const track of customOverrides.values()) {
      const g = track.genre || 'Episode 1';
      if (!map[g]) map[g] = [];
      map[g] = [track, ...map[g]];
    }
    return map;
  }, [customTracks]);

  const mergedAllCfMixes = useMemo(() => Object.values(mergedCfMixData).flat(), [mergedCfMixData]);
  const tabs = Object.keys(mergedCfMixData);
  const [activeTab, setActiveTab] = useState(tabs[0] || '');
  const [loadedTabs, setLoadedTabs] = useState(() => new Set(tabs[0] ? [tabs[0]] : []));

  useEffect(() => {
    if (mergedAllCfMixes.length > 0) {
      registerPageTracks?.({
        title: 'Clayton & Fulcrum — DJ Mixes',
        route: '/clayton-and-fulcrum#dj-mixes',
        tracks: mergedAllCfMixes,
      });
    }
  }, [registerPageTracks, mergedAllCfMixes]);

  const handleTabSwitch = (tab) => {
    setActiveTab(tab);
    setLoadedTabs((prev) => new Set([...prev, tab]));
  };

  if (tabs.length === 0 || mergedAllCfMixes.length === 0) {
    return (
      <div className="theme-card-glass rounded-2xl p-6 sm:p-8 overflow-hidden">
        <div className="mb-4 pb-4 border-b border-slate-200/80 dark:border-slate-800">
          <h3 className="text-2xl font-bold theme-heading tracking-tight">
            Clayton &amp; Fulcrum DJ Mixes
          </h3>
          <p className="text-sm theme-muted mt-1">
            Stream live and studio DJ sets directly from AWS S3
          </p>
        </div>

        <div className="rounded-xl theme-card-subtle border border-dashed border-slate-300 dark:border-white/15 p-6 sm:p-8 text-center space-y-3">
          <p className="text-2xl" aria-hidden="true">🎧</p>
          <h4 className="text-base sm:text-lg font-semibold theme-heading">
            Ready to Stream from S3
          </h4>
          <p className="text-sm theme-body max-w-xl mx-auto leading-relaxed">
            Connected to bucket{' '}
            <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-slate-900/10 dark:bg-white/10">
              {CLAYTON_FULCRUM_MIXES_BUCKET}
            </code>{' '}
            ({CLAYTON_FULCRUM_MIXES_REGION}). Add the mix folder and file names in{' '}
            <code className="font-mono text-xs px-1.5 py-0.5 rounded bg-slate-900/10 dark:bg-white/10">
              src/data/claytonAndFulcrumMixes.js
            </code>{' '}
            to enable streaming players and downloads here.
          </p>
        </div>
      </div>
    );
  }

  const activeMixes = mergedCfMixData[activeTab] || [];

  return (
    <div className="theme-card-glass rounded-2xl p-4 sm:p-8 overflow-hidden">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between mb-6 pb-4 border-b border-slate-200/80 dark:border-slate-800 gap-4">
        <div>
          <h3 className="text-2xl font-bold theme-heading tracking-tight flex items-center gap-2">
            Clayton &amp; Fulcrum DJ Mixes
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
            const count = mergedCfMixData[tab]?.length || 0;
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
