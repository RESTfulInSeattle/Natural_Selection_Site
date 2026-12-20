'use client';

import { useState, useSyncExternalStore } from 'react';
import ClaytonAndFulcrumDJMixes from '@/components/ClaytonAndFulcrumDJMixes';
import ClaytonAndFulcrumReleases from '@/components/ClaytonAndFulcrumReleases';
import PhotoSlideshow from '@/components/PhotoSlideshow';
import ClaytonAndFulcrumProfile from '@/components/ClaytonAndFulcrumProfile';
import { claytonAndFulcrumPhotos } from '@/data/claytonAndFulcrumData';

const TABS = [
  { id: 'releases', label: 'Releases', description: 'Studio albums, remixes, and discography' },
  { id: 'dj-mixes', label: 'DJ Mixes', description: 'Live and studio DJ sets from S3' },
  { id: 'photos', label: 'Photos', description: 'Archival studio and Philadelphia photography' },
  { id: 'profile', label: 'Profile & Press', description: 'Artist bio, members, press, and credits' },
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

export default function ClaytonAndFulcrumTabs() {
  const hash = useSyncExternalStore(subscribeToHash, getHashSnapshot, getServerSnapshot);
  const [selectedTab, setSelectedTab] = useState(null);

  const activeTab = selectedTab || (TABS.some((t) => t.id === hash) ? hash : 'dj-mixes');

  const handleTabClick = (tabId) => {
    setSelectedTab(tabId);
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', `#${tabId}`);
    }
  };

  return (
    <div className="w-full space-y-6">
      {/* Tab Navigation Bar */}
      <div className="theme-card-glass rounded-2xl p-1.5 shadow-xl">
        <div className="grid grid-cols-4 gap-1 sm:gap-2">
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => handleTabClick(tab.id)}
                title={tab.description}
                className={`py-2 px-1 sm:px-3 rounded-xl text-center transition-all duration-200 flex items-center justify-center ${
                  isActive
                    ? 'brand-pill-active font-semibold'
                    : 'theme-muted hover:theme-heading hover:bg-slate-900/5 dark:hover:bg-white/10 font-medium'
                }`}
                aria-selected={isActive}
                role="tab"
              >
                <span className="text-[10px] sm:text-xs md:text-sm leading-tight">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Content Panels */}
      <div className="tab-content">
        {activeTab === 'dj-mixes' && <ClaytonAndFulcrumDJMixes />}
        {activeTab === 'releases' && <ClaytonAndFulcrumReleases />}
        {activeTab === 'photos' && (
          <PhotoSlideshow
            photos={claytonAndFulcrumPhotos}
            title="Clayton & Fulcrum Photo Gallery"
            subtitle="Archival studio sessions, outdoor sets, and Philadelphia portraits"
            ariaLabel="Clayton & Fulcrum Photo Slideshow"
            driveUrl={null}
          />
        )}
        {activeTab === 'profile' && <ClaytonAndFulcrumProfile />}
      </div>
    </div>
  );
}
