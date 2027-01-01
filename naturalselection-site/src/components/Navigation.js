'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useState, useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { useAudio } from '@/context/AudioContext';
import ThemeToggle from './ThemeToggle';
import NavbarTransport from './NavbarTransport';
import TopLibraryDrawer from './TopLibraryDrawer';

export default function Navigation() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [pinnedDropdown, setPinnedDropdown] = useState(null); // 'music' | 'dj-tools' | 'acoustics' | null
  const [hoveredDropdown, setHoveredDropdown] = useState(null); // 'music' | 'dj-tools' | 'acoustics' | null
  const pathname = usePathname();
  const [prevPathname, setPrevPathname] = useState(pathname);
  const navRef = useRef(null);
  const { setLibraryOpen } = useAudio();

  // Close menus whenever route changes without needing an effect setState
  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    setIsMenuOpen(false);
    setPinnedDropdown(null);
    setHoveredDropdown(null);
  }

  const isMusicDropdownOpen = pinnedDropdown === 'music' || hoveredDropdown === 'music';
  const isDjToolsDropdownOpen = pinnedDropdown === 'dj-tools' || hoveredDropdown === 'dj-tools';
  const isAcousticsDropdownOpen = pinnedDropdown === 'acoustics' || hoveredDropdown === 'acoustics';

  const closeAllDropdowns = () => {
    setPinnedDropdown(null);
    setHoveredDropdown(null);
  };

  const handleDropdownMouseEnter = (menu) => {
    setHoveredDropdown(menu);
    if (pinnedDropdown && pinnedDropdown !== menu) {
      setPinnedDropdown(null);
    }
  };

  const handleDropdownMouseLeave = (menu) => {
    setHoveredDropdown((prev) => (prev === menu ? null : prev));
  };

  const handleMusicButtonClick = () => {
    setLibraryOpen?.(false);
    if (pinnedDropdown === 'music') {
      closeAllDropdowns();
    } else {
      setPinnedDropdown('music');
      setHoveredDropdown(null);
    }
  };

  const handleDropdownBlur = (e, menu) => {
    if (!e.currentTarget.contains(e.relatedTarget)) {
      setPinnedDropdown((prev) => (prev === menu ? null : prev));
      setHoveredDropdown((prev) => (prev === menu ? null : prev));
    }
  };

  const handleDropdownKeyDown = (e, menu) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setLibraryOpen?.(false);
      setPinnedDropdown(menu);
    }
  };

  useEffect(() => {
    const handlePointerDown = (e) => {
      if (navRef.current && !navRef.current.contains(e.target)) {
        setPinnedDropdown(null);
        setHoveredDropdown(null);
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setPinnedDropdown(null);
        setHoveredDropdown(null);
        setIsMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const getLogo = () => {
    if (pathname?.startsWith('/dj-services') || pathname?.startsWith('/dj-tools')) {
      return {
        src: '/images/ns-deejaying_header_white.png',
        alt: 'Natural Selection Deejaying',
        width: 400,
        height: 188,
      };
    }
    if (pathname?.startsWith('/mastering')) {
      return {
        src: '/images/ns-mastering_header_white.png',
        alt: 'Natural Selection Mastering',
        width: 407,
        height: 188,
      };
    }
    if (pathname?.startsWith('/music') || pathname?.startsWith('/publishing')) {
      return {
        src: '/images/ns-music_header_white.png',
        alt: 'Natural Selection Music',
        width: 399,
        height: 188,
      };
    }
    return {
      src: '/images/ns-white.png',
      alt: 'Natural Selection',
      width: 1000,
      height: 474,
    };
  };

  const currentLogo = getLogo();

  const leadingNavItems = [
    { name: 'Home', href: '/' },
    { name: 'DJ Services', href: '/dj-services' },
  ];

  const secondaryNavItems = [
    { name: 'About', href: '/about' },
    { name: 'Contact', href: '/contact' },
  ];

  const musicItems = [
    { name: 'Music Player', href: '/music-player' },
    { name: 'Natural Selection Music', href: '/music' },
    { name: 'Clayton the Chemist', href: '/clayton-the-chemist' },
    { name: 'Clayton & Fulcrum', href: '/clayton-and-fulcrum' },
    { name: 'Music Publishing', href: '/publishing' }
  ];

  const acousticsItems = [
    { name: 'Acoustics Overview', href: '/acoustics' },
    { name: 'Apartment Room Study', href: '/acoustics/apartment-monitor-placement' },
    { name: 'Subwoofer Design Study', href: '/acoustics/subwoofer-design-study' }
  ];

  const djToolsItems = [
    { name: 'Dig This', href: '/dj-tools/dig-this' },
    { name: 'BPM Counter', href: '/dj-tools/bpm-counter' },
    { name: 'Playlist to Crate', href: '/dj-tools/playlist-to-crate' },
  ];

  const desktopLinkClass =
    'px-2 lg:px-2.5 xl:px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors duration-200';
  const dropdownItemClass =
    'block px-4 py-2.5 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-900/5 dark:hover:bg-white/10 hover:text-slate-950 dark:hover:text-white transition-colors duration-200';
  const mobileLinkClass =
    'block px-3 py-2.5 rounded-lg text-base font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-900/5 dark:hover:bg-white/10 hover:text-slate-950 dark:hover:text-white transition-colors duration-200';
  const mobileSubLinkClass =
    'block px-4 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/10 hover:text-slate-950 dark:hover:text-white transition-colors duration-200';

  return (
    <nav
      ref={navRef}
      className="bg-white/80 dark:bg-[#07090d]/78 text-slate-800 dark:text-white sticky top-0 z-50 shadow-sm dark:shadow-2xl backdrop-blur-xl border-b border-slate-900/8 dark:border-white/12 transition-colors duration-200"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16 gap-2 sm:gap-4">
          {/* Logo & Transport Controls Group */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1 overflow-hidden">
            {/* Logo - Dynamic based on active page route & adapts brightness between Light and Dark mode */}
            <Link href="/" className="shrink-0 flex items-center space-x-2">
              <Image
                key={currentLogo.src}
                src={currentLogo.src}
                alt={currentLogo.alt}
                width={currentLogo.width}
                height={currentLogo.height}
                className="h-8 w-auto brightness-0 dark:brightness-100 hover:opacity-90 transition-all duration-200"
                priority
              />
            </Link>

            {/* Transport controls directly to the right of the logo */}
            <NavbarTransport />
          </div>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center space-x-2 lg:space-x-3 shrink-0">
            <div className="flex items-baseline space-x-0.5 lg:space-x-1 xl:space-x-1.5">
              {leadingNavItems.map((item) => (
                <Link
                  key={item.name}
                  href={item.href}
                  className={desktopLinkClass}
                >
                  {item.name}
                </Link>
              ))}

              {/* DJ Tools Dropdown */}
              <div
                className="relative"
                onMouseEnter={() => handleDropdownMouseEnter('dj-tools')}
                onMouseLeave={() => handleDropdownMouseLeave('dj-tools')}
                onBlur={(e) => handleDropdownBlur(e, 'dj-tools')}
                onKeyDown={(e) => handleDropdownKeyDown(e, 'dj-tools')}
              >
                <Link
                  href="/dj-tools"
                  onClick={closeAllDropdowns}
                  aria-expanded={isDjToolsDropdownOpen}
                  aria-haspopup="true"
                  className={`${desktopLinkClass} flex items-center gap-1`}
                >
                  DJ Tools
                  <svg
                    className={`w-4 h-4 transition-transform duration-200 ${isDjToolsDropdownOpen ? 'rotate-180' : ''}`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </Link>

                {/* Dropdown Menu (pt-1.5 acts as seamless hover bridge) */}
                {isDjToolsDropdownOpen && (
                  <div className="absolute right-0 top-full pt-1.5 w-52 z-[9999]">
                    <div className="bg-white dark:bg-[#0d1017] rounded-xl shadow-xl dark:shadow-2xl border border-slate-900/10 dark:border-white/15 ring-1 ring-black/5 dark:ring-white/10 overflow-hidden py-1.5">
                      {djToolsItems.map((item) => (
                        <Link
                          key={item.name}
                          href={item.href}
                          onClick={closeAllDropdowns}
                          className={dropdownItemClass}
                        >
                          {item.name}
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <Link
                href="/mastering"
                className={desktopLinkClass}
              >
                Mastering
              </Link>

              {/* Music Dropdown */}
              <div
                className="relative"
                onMouseEnter={() => handleDropdownMouseEnter('music')}
                onMouseLeave={() => handleDropdownMouseLeave('music')}
                onBlur={(e) => handleDropdownBlur(e, 'music')}
                onKeyDown={(e) => handleDropdownKeyDown(e, 'music')}
              >
                <button
                  type="button"
                  onClick={handleMusicButtonClick}
                  aria-expanded={isMusicDropdownOpen}
                  aria-haspopup="true"
                  className={`${desktopLinkClass} flex items-center gap-1 cursor-pointer`}
                >
                  Music
                  <svg
                    className={`w-4 h-4 transition-transform duration-200 ${isMusicDropdownOpen ? 'rotate-180' : ''}`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {/* Dropdown Menu (pt-1.5 acts as seamless hover bridge) */}
                {isMusicDropdownOpen && (
                  <div className="absolute right-0 top-full pt-1.5 w-56 z-[9999]">
                    <div className="bg-white dark:bg-[#0d1017] rounded-xl shadow-xl dark:shadow-2xl border border-slate-900/10 dark:border-white/15 ring-1 ring-black/5 dark:ring-white/10 overflow-hidden py-1.5">
                      {musicItems.map((item) => (
                        <Link
                          key={item.name}
                          href={item.href}
                          onClick={closeAllDropdowns}
                          className={dropdownItemClass}
                        >
                          {item.name}
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Acoustics Dropdown */}
              <div
                className="relative"
                onMouseEnter={() => handleDropdownMouseEnter('acoustics')}
                onMouseLeave={() => handleDropdownMouseLeave('acoustics')}
                onBlur={(e) => handleDropdownBlur(e, 'acoustics')}
                onKeyDown={(e) => handleDropdownKeyDown(e, 'acoustics')}
              >
                <Link
                  href="/acoustics"
                  onClick={closeAllDropdowns}
                  aria-expanded={isAcousticsDropdownOpen}
                  aria-haspopup="true"
                  className={`${desktopLinkClass} flex items-center gap-1`}
                >
                  Acoustics
                  <svg
                    className={`w-4 h-4 transition-transform duration-200 ${isAcousticsDropdownOpen ? 'rotate-180' : ''}`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </Link>

                {/* Dropdown Menu (pt-1.5 acts as seamless hover bridge) */}
                {isAcousticsDropdownOpen && (
                  <div className="absolute right-0 top-full pt-1.5 w-60 z-[9999]">
                    <div className="bg-white dark:bg-[#0d1017] rounded-xl shadow-xl dark:shadow-2xl border border-slate-900/10 dark:border-white/15 ring-1 ring-black/5 dark:ring-white/10 overflow-hidden py-1.5">
                      {acousticsItems.map((item) => (
                        <Link
                          key={item.name}
                          href={item.href}
                          onClick={closeAllDropdowns}
                          className={dropdownItemClass}
                        >
                          {item.name}
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {secondaryNavItems.map((item) => (
                <Link
                  key={item.name}
                  href={item.href}
                  className={desktopLinkClass}
                >
                  {item.name}
                </Link>
              ))}
            </div>

            {/* Desktop Theme Switch */}
            <div className="pl-2 border-l border-slate-900/10 dark:border-white/15">
              <ThemeToggle showLabel={false} />
            </div>
          </div>

          {/* Mobile menu and theme toggle */}
          <div className="flex items-center gap-2 md:hidden">
            <ThemeToggle showLabel={false} />
            <button
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="inline-flex items-center justify-center p-2 rounded-lg hover:bg-slate-900/5 dark:hover:bg-white/10 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-slate-400 dark:focus:ring-white/40 text-slate-700 dark:text-white"
              aria-expanded={isMenuOpen}
            >
              <span className="sr-only">Open main menu</span>
              {/* Hamburger icon */}
              <div className="w-6 h-6 flex flex-col justify-center items-center">
                <div className={`w-5 h-0.5 bg-slate-800 dark:bg-white transition-all duration-300 ${isMenuOpen ? 'rotate-45 translate-y-1.5' : ''}`}></div>
                <div className={`w-5 h-0.5 bg-slate-800 dark:bg-white transition-all duration-300 mt-1 ${isMenuOpen ? 'opacity-0' : ''}`}></div>
                <div className={`w-5 h-0.5 bg-slate-800 dark:bg-white transition-all duration-300 mt-1 ${isMenuOpen ? '-rotate-45 -translate-y-1.5' : ''}`}></div>
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Navigation Menu */}
      {isMenuOpen && (
        <div className="md:hidden border-t border-slate-900/10 dark:border-white/12 bg-white/95 dark:bg-[#07090d]/95 backdrop-blur-xl">
          <div className="px-3 pt-2 pb-4 space-y-1">
            {leadingNavItems.map((item) => (
              <Link
                key={item.name}
                href={item.href}
                className={mobileLinkClass}
                onClick={() => setIsMenuOpen(false)}
              >
                {item.name}
              </Link>
            ))}

            {/* Mobile DJ Tools Section */}
            <div className="border-t border-slate-900/10 dark:border-white/12 pt-3 mt-3">
              <div className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                DJ Tools
              </div>
              {djToolsItems.map((item) => (
                <Link
                  key={item.name}
                  href={item.href}
                  className={mobileSubLinkClass}
                  onClick={() => setIsMenuOpen(false)}
                >
                  {item.name}
                </Link>
              ))}
            </div>

            <div className="border-t border-slate-900/10 dark:border-white/12 pt-3 mt-3">
              <Link
                href="/mastering"
                className={mobileLinkClass}
                onClick={() => setIsMenuOpen(false)}
              >
                Mastering
              </Link>
            </div>

            {/* Mobile Music Section */}
            <div className="border-t border-slate-900/10 dark:border-white/12 pt-3 mt-3">
              <div className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Music Sections
              </div>
              {musicItems.map((item) => (
                <Link
                  key={item.name}
                  href={item.href}
                  className={mobileSubLinkClass}
                  onClick={() => setIsMenuOpen(false)}
                >
                  {item.name}
                </Link>
              ))}
            </div>

            {/* Mobile Acoustics Section */}
            <div className="border-t border-slate-900/10 dark:border-white/12 pt-3 mt-3">
              <div className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Acoustics
              </div>
              {acousticsItems.map((item) => (
                <Link
                  key={item.name}
                  href={item.href}
                  className={mobileSubLinkClass}
                  onClick={() => setIsMenuOpen(false)}
                >
                  {item.name}
                </Link>
              ))}
            </div>

            <div className="border-t border-slate-900/10 dark:border-white/12 pt-3 mt-3 space-y-1">
              {secondaryNavItems.map((item) => (
                <Link
                  key={item.name}
                  href={item.href}
                  className={mobileLinkClass}
                  onClick={() => setIsMenuOpen(false)}
                >
                  {item.name}
                </Link>
              ))}
            </div>

            {/* Mobile Theme Toggle Row */}
            <div className="border-t border-slate-900/10 dark:border-white/12 pt-3 mt-3 px-3 flex items-center justify-between">
              <span className="text-sm font-medium text-slate-700 dark:text-slate-300">Appearance</span>
              <ThemeToggle showLabel={true} />
            </div>
          </div>
        </div>
      )}

      {/* Top-Anchored Library & Queue Drawer */}
      <TopLibraryDrawer />
    </nav>
  );
}