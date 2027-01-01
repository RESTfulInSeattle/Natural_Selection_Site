'use client';

import { useState, useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import TabbedEventGallery from '@/components/TabbedEventGallery';
import DJServicesMixes from '@/components/DJServicesMixes';
import DJServicesEventPlanner from '@/components/DJServicesEventPlanner';
import { djServicesMixes } from '@/data/djServicesMixes';
import { mergeCatalogTracks } from '@/data/mediaCatalog';
import { useAudio } from '@/context/AudioContext';

const TABS = [
  {
    id: 'gallery',
    label: 'Image Gallery',
    description: 'Event photography across weddings, corporate events, nightclubs, and festivals',
  },
  {
    id: 'sample-mixes',
    label: 'Sample DJ Mixes',
    description: 'Stream curated Disco, 80s, 90s, and Top 40 sample sets',
  },
  {
    id: 'equipment',
    label: 'Equipment',
    description: 'Scalable audio systems, wireless microphones, and dance lighting',
  },
  {
    id: 'event-planner',
    label: 'Event Planner',
    description: 'Interactive event checklist, sample timelines, and planning resources',
  },
];

const AUDIO_FEATURES = [
  '2 Simultaneous wireless microphones (handheld, lapel, or combination)',
  '3 Separate audio zones for ceremony, cocktail, and reception',
  'Subwoofer reinforced venue sound system',
  'Digital audio processing adapted to venue acoustics',
];

const LIGHTING_FEATURES = [
  'Dance lighting that moves to the beat of the music',
  'Static or color-changing up-lighting',
  'Atmosphere enhancement for any venue',
  'Scalable to venue size and requirements',
];

function subscribeToHash(callback) {
  window.addEventListener('hashchange', callback);
  return () => window.removeEventListener('hashchange', callback);
}

function getHashSnapshot() {
  return typeof window !== 'undefined' ? window.location.hash.replace('#', '') : '';
}

function getServerSnapshot() {
  return '';
}

function DJServicesEquipment() {
  return (
    <div className="theme-card-glass rounded-2xl p-5 sm:p-8">
      <div className="mb-6 pb-4 border-b border-slate-200/80 dark:border-white/10 text-center sm:text-left">
        <h2 className="text-2xl font-bold theme-heading">Equipment &amp; Capabilities</h2>
        <p className="theme-muted text-sm mt-1">
          Sound and lighting can be scaled up and down to your needs and venue size.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
        {/* Audio Equipment */}
        <div className="theme-card-subtle rounded-xl p-5 sm:p-6">
          <h3 className="text-lg font-bold mb-4 theme-heading">Audio Systems</h3>
          <ul className="space-y-3 theme-body text-sm sm:text-base">
            {AUDIO_FEATURES.map((item) => (
              <li key={item} className="flex items-start">
                <span className="theme-heading mr-3 font-bold" aria-hidden="true">
                  ✓
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Lighting */}
        <div className="theme-card-subtle rounded-xl p-5 sm:p-6">
          <h3 className="text-lg font-bold mb-4 theme-heading">Lighting Systems</h3>
          <ul className="space-y-3 theme-body text-sm sm:text-base">
            {LIGHTING_FEATURES.map((item) => (
              <li key={item} className="flex items-start">
                <span className="theme-heading mr-3 font-bold" aria-hidden="true">
                  ✓
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

export default function DJServicesTabs({ eventCategories = {} }) {
  const hash = useSyncExternalStore(subscribeToHash, getHashSnapshot, getServerSnapshot);
  const [selectedTab, setSelectedTab] = useState(null);
  const tabRefs = useRef({});
  const { registerPageTracks, customTracks = [] } = useAudio();

  useEffect(() => {
    const handleHashChange = () => setSelectedTab(null);
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const mergedDjServicesMixes = useMemo(() => {
    const customDj = customTracks.filter((t) => t?.sourceSection === 'dj-services');
    return mergeCatalogTracks(djServicesMixes, customDj);
  }, [customTracks]);

  useEffect(() => {
    registerPageTracks?.({
      title: 'DJ Services — Sample Event Mixes',
      route: '/dj-services#sample-mixes',
      tracks: mergedDjServicesMixes,
    });
  }, [registerPageTracks, mergedDjServicesMixes]);

  const activeTab = selectedTab || (TABS.some((t) => t.id === hash) ? hash : 'gallery');

  const activateTab = (tabId) => {
    setSelectedTab(tabId);
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', `#${tabId}`);
    }
  };

  const handleTabKeyDown = (event, index) => {
    let nextIndex = null;

    if (event.key === 'ArrowRight') {
      nextIndex = (index + 1) % TABS.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + TABS.length) % TABS.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = TABS.length - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      const nextTab = TABS[nextIndex];
      activateTab(nextTab.id);
      tabRefs.current[nextTab.id]?.focus();
    }
  };

  return (
    <section className="w-full space-y-6 mb-10" aria-label="DJ Services Showcase">
      {/* Primary Section Tab Bar */}
      <div className="theme-card-glass rounded-2xl p-1.5 shadow-xl">
        <div
          className="grid grid-cols-2 sm:grid-cols-4 gap-1 sm:gap-2"
          role="tablist"
          aria-label="DJ Services sections"
        >
          {TABS.map((tab, index) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[tab.id] = el;
                }}
                id={`dj-services-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-controls={`dj-services-panel-${tab.id}`}
                tabIndex={isActive ? 0 : -1}
                title={tab.description}
                onClick={() => activateTab(tab.id)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
                className={`py-2.5 px-2 sm:px-4 rounded-xl text-center transition-all duration-200 flex items-center justify-center cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 ${
                  isActive
                    ? 'brand-pill-active font-semibold'
                    : 'theme-muted hover:theme-heading hover:bg-slate-900/5 dark:hover:bg-white/10 font-medium'
                }`}
              >
                <span className="text-xs sm:text-sm md:text-base leading-tight">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Tab Panel */}
      <div
        id={`dj-services-panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`dj-services-tab-${activeTab}`}
        tabIndex={0}
        className="focus:outline-none"
      >
        {activeTab === 'gallery' && (
          <TabbedEventGallery categories={eventCategories} className="mb-0" />
        )}
        {activeTab === 'sample-mixes' && <DJServicesMixes className="mb-0" />}
        {activeTab === 'equipment' && <DJServicesEquipment />}
        {activeTab === 'event-planner' && (
          <DJServicesEventPlanner onSelectTab={activateTab} />
        )}
      </div>
    </section>
  );
}
