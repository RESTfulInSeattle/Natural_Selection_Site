'use client';

import { useState, useEffect, useCallback } from 'react';
import Image from 'next/image';

const AUTOPLAY_INTERVAL_MS = 4500;

export default function TabbedEventGallery({ categories = {}, className = 'mb-14' }) {
  const categoryKeys = Object.keys(categories);
  const [activeTab, setActiveTab] = useState(categoryKeys[0] || 'weddings');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isHovered, setIsHovered] = useState(false);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [touchStartX, setTouchStartX] = useState(null);
  const [touchEndX, setTouchEndX] = useState(null);

  const activeCategory = categories[activeTab] || { images: [], title: '' };
  const currentImages = activeCategory.images || [];
  const totalImages = currentImages.length;
  const safeIndex = totalImages > 0 ? currentIndex % totalImages : 0;
  const currentPhoto = totalImages > 0 ? currentImages[safeIndex] : null;

  const goToNext = useCallback(() => {
    if (totalImages <= 1) return;
    setCurrentIndex((prev) => (prev + 1) % totalImages);
  }, [totalImages]);

  const goToPrev = useCallback(() => {
    if (totalImages <= 1) return;
    setCurrentIndex((prev) => (prev - 1 + totalImages) % totalImages);
  }, [totalImages]);

  const handleTabChange = (key) => {
    setActiveTab(key);
    setCurrentIndex(0);
    setIsLightboxOpen(false);
  };

  const closeLightbox = useCallback(() => {
    setIsLightboxOpen(false);
  }, []);

  // Automatic slide advancement
  useEffect(() => {
    if (!isPlaying || isHovered || isLightboxOpen || totalImages <= 1) {
      return undefined;
    }

    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % totalImages);
    }, AUTOPLAY_INTERVAL_MS);

    return () => clearInterval(timer);
  }, [isPlaying, isHovered, isLightboxOpen, totalImages, safeIndex]);

  // Keyboard navigation for lightbox
  useEffect(() => {
    if (!isLightboxOpen) return undefined;

    const handleKeyDown = (e) => {
      if (e.key === 'ArrowRight') {
        goToNext();
      } else if (e.key === 'ArrowLeft') {
        goToPrev();
      } else if (e.key === 'Escape') {
        closeLightbox();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isLightboxOpen, goToNext, goToPrev, closeLightbox]);

  // Keyboard navigation when slideshow region is focused
  const handleSlideshowKeyDown = (e) => {
    if (isLightboxOpen) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      goToNext();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goToPrev();
    }
  };

  // Handle touch gestures for mobile swipe
  const handleTouchStart = (e) => {
    setTouchStartX(e.targetTouches[0].clientX);
    setTouchEndX(null);
  };

  const handleTouchMove = (e) => {
    setTouchEndX(e.targetTouches[0].clientX);
  };

  const handleTouchEnd = () => {
    if (touchStartX === null || touchEndX === null) return;
    const distance = touchStartX - touchEndX;
    const minSwipeDistance = 50;

    if (distance > minSwipeDistance) {
      goToNext();
    } else if (distance < -minSwipeDistance) {
      goToPrev();
    }

    setTouchStartX(null);
    setTouchEndX(null);
  };

  return (
    <div className={className}>
      {/* Category Tabs */}
      <div
        className="flex flex-wrap justify-center gap-2 sm:gap-3 mb-6"
        role="tablist"
        aria-label="Event categories"
      >
        {categoryKeys.map((key) => {
          const category = categories[key];
          const isActive = activeTab === key;

          return (
            <button
              key={key}
              type="button"
              onClick={() => handleTabChange(key)}
              role="tab"
              aria-selected={isActive}
              className={`px-4 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 cursor-pointer ${
                isActive
                  ? 'brand-pill-active scale-[1.02]'
                  : 'theme-card-glass theme-body hover:theme-heading'
              }`}
            >
              <span>{category.title}</span>
            </button>
          );
        })}
      </div>

      {/* Slideshow or Empty State */}
      {totalImages > 0 && currentPhoto ? (
        <div
          className="theme-card-glass rounded-2xl p-4 sm:p-6 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
          role="region"
          aria-label={`${activeCategory.title} photo slideshow`}
          tabIndex={0}
          onKeyDown={handleSlideshowKeyDown}
        >
          {/* Slideshow Header Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-200/80 dark:border-white/10">
            <div className="flex items-center gap-3">
              <h3 className="text-lg sm:text-xl font-bold theme-heading">
                {activeCategory.title}
              </h3>
              <span className="theme-card-subtle theme-muted text-xs font-mono px-2.5 py-1 rounded-full">
                {safeIndex + 1} / {totalImages}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {totalImages > 1 && (
                <button
                  type="button"
                  onClick={() => setIsPlaying((prev) => !prev)}
                  aria-pressed={isPlaying}
                  aria-label={isPlaying ? 'Pause slideshow' : 'Play slideshow'}
                  title={isPlaying ? 'Pause automatic slideshow' : 'Start automatic slideshow'}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all duration-200 flex items-center gap-1.5 cursor-pointer ${
                    isPlaying
                      ? 'brand-pill-active'
                      : 'theme-card-subtle theme-body hover:theme-heading'
                  }`}
                >
                  {isPlaying ? (
                    <>
                      <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
                      </svg>
                      <span>Autoplay On</span>
                    </>
                  ) : (
                    <>
                      <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M8 5v14l11-7z" />
                      </svg>
                      <span>Autoplay Off</span>
                    </>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsLightboxOpen(true)}
                aria-label="Open fullscreen slideshow"
                title="Expand fullscreen"
                className="p-2 rounded-xl theme-card-subtle theme-body hover:theme-heading transition-colors cursor-pointer"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5v-4m0 4h-4m4 0l-5-5"
                  />
                </svg>
              </button>
            </div>
          </div>

          {/* Main Slide Viewport */}
          <div
            className="relative w-full aspect-[4/3] sm:aspect-[16/10] max-h-[520px] rounded-xl overflow-hidden bg-slate-950/90 shadow-lg select-none group"
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
          >
            <button
              type="button"
              onClick={() => setIsLightboxOpen(true)}
              aria-label={`View ${currentPhoto.title}`}
              className="absolute inset-0 w-full h-full z-0 cursor-zoom-in focus:outline-none"
            >
              <Image
                key={currentPhoto.id || currentPhoto.src}
                src={currentPhoto.src}
                alt={currentPhoto.title || `${activeCategory.title} photo`}
                fill
                priority={safeIndex === 0}
                sizes="(max-width: 768px) 100vw, (max-width: 1024px) 90vw, 896px"
                className="object-contain transition-opacity duration-300"
              />
            </button>

            {/* Bottom Gradient for Caption Readability */}
            <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-transparent pointer-events-none" />

            {/* Previous Slide Button */}
            {totalImages > 1 && (
              <button
                type="button"
                onClick={goToPrev}
                aria-label="Previous slide"
                title="Previous slide"
                className="absolute left-3 top-1/2 -translate-y-1/2 z-10 p-2.5 sm:p-3 rounded-full bg-black/60 hover:bg-black/85 text-white backdrop-blur-sm border border-white/15 transition-all opacity-85 group-hover:opacity-100 hover:scale-105 active:scale-95 cursor-pointer"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
                </svg>
              </button>
            )}

            {/* Next Slide Button */}
            {totalImages > 1 && (
              <button
                type="button"
                onClick={goToNext}
                aria-label="Next slide"
                title="Next slide"
                className="absolute right-3 top-1/2 -translate-y-1/2 z-10 p-2.5 sm:p-3 rounded-full bg-black/60 hover:bg-black/85 text-white backdrop-blur-sm border border-white/15 transition-all opacity-85 group-hover:opacity-100 hover:scale-105 active:scale-95 cursor-pointer"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            )}

            {/* Caption Overlay */}
            <div className="absolute bottom-3 left-4 right-4 z-10 flex items-end justify-between gap-3 pointer-events-none">
              <p className="text-white text-sm sm:text-base font-semibold truncate drop-shadow-md">
                {currentPhoto.title}
              </p>
              <span className="hidden sm:inline-flex items-center gap-1 text-slate-200 text-xs shrink-0 opacity-80 group-hover:opacity-100 transition-opacity">
                Click to enlarge
              </span>
            </div>
          </div>

          {/* Thumbnail Strip */}
          {totalImages > 1 && (
            <div className="mt-4 flex gap-2.5 overflow-x-auto pb-1">
              {currentImages.map((image, idx) => {
                const isCurrent = idx === safeIndex;
                return (
                  <button
                    key={image.id || `${activeTab}-${idx}`}
                    type="button"
                    onClick={() => setCurrentIndex(idx)}
                    aria-label={`Go to ${image.title}`}
                    aria-current={isCurrent ? 'true' : undefined}
                    title={image.title}
                    className={`relative shrink-0 w-16 h-12 sm:w-20 sm:h-14 rounded-lg overflow-hidden border-2 transition-all duration-200 cursor-pointer ${
                      isCurrent
                        ? 'border-slate-900 dark:border-white scale-[1.03] shadow-md opacity-100'
                        : 'border-transparent opacity-60 hover:opacity-100 hover:border-slate-400/60'
                    }`}
                  >
                    <Image
                      src={image.src}
                      alt={image.title || `${activeCategory.title} thumbnail ${idx + 1}`}
                      fill
                      sizes="80px"
                      className="object-cover"
                    />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Empty State */
        <div className="theme-card-subtle rounded-2xl p-10 sm:p-14 text-center border-2 border-dashed border-slate-300/80 dark:border-white/15 max-w-2xl mx-auto">
          <h3 className="text-lg font-bold theme-heading mb-1">
            {activeCategory.title} Gallery
          </h3>
          <p className="theme-muted text-sm mb-4 leading-relaxed">
            Photos for this category are being prepared and will be available soon.
          </p>
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-900/6 dark:bg-white/10 theme-muted text-xs font-mono">
            <span>Ready for images in: public/images/pages/dj-services/{activeTab}</span>
          </div>
        </div>
      )}

      {/* Lightbox Modal */}
      {isLightboxOpen && currentPhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/92 backdrop-blur-md flex items-center justify-center p-4 sm:p-6"
          onClick={closeLightbox}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          role="dialog"
          aria-modal="true"
          aria-label={currentPhoto.title}
        >
          {/* Top Bar with Counter and Close Button */}
          <div className="absolute top-4 inset-x-4 sm:inset-x-6 flex items-center justify-between text-white z-10 pointer-events-none">
            <div className="pointer-events-auto bg-black/60 backdrop-blur-md px-3.5 py-1.5 rounded-full text-xs font-semibold tracking-wide border border-white/10">
              {safeIndex + 1} / {totalImages} • {activeCategory.title}
            </div>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                closeLightbox();
              }}
              className="pointer-events-auto w-10 h-10 rounded-full bg-black/60 hover:bg-black/90 text-white flex items-center justify-center border border-white/20 transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer"
              title="Close (Esc)"
              aria-label="Close lightbox"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Previous Button */}
          {totalImages > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                goToPrev();
              }}
              className="hidden sm:flex absolute left-4 sm:left-6 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-black/60 hover:bg-black/90 text-white items-center justify-center border border-white/20 transition-all duration-200 hover:scale-110 active:scale-95 z-10 cursor-pointer"
              title="Previous Photo (Left Arrow)"
              aria-label="Previous photo"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
              </svg>
            </button>
          )}

          {/* Main Photo Container */}
          <div
            className="relative w-full max-w-5xl h-[75vh] sm:h-[80vh] flex items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            <Image
              src={currentPhoto.src}
              alt={currentPhoto.title || 'Event photo'}
              fill
              priority
              sizes="(max-width: 1280px) 100vw, 1280px"
              className="object-contain"
            />
          </div>

          {/* Next Button */}
          {totalImages > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                goToNext();
              }}
              className="hidden sm:flex absolute right-4 sm:right-6 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-black/60 hover:bg-black/90 text-white items-center justify-center border border-white/20 transition-all duration-200 hover:scale-110 active:scale-95 z-10 cursor-pointer"
              title="Next Photo (Right Arrow)"
              aria-label="Next photo"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
              </svg>
            </button>
          )}

          {/* Bottom Title Bar */}
          <div className="absolute bottom-4 inset-x-4 sm:inset-x-6 flex justify-center pointer-events-none">
            <div className="pointer-events-auto bg-black/70 backdrop-blur-md px-5 py-2 rounded-xl text-white text-sm font-medium border border-white/10 max-w-lg text-center truncate">
              {currentPhoto.title}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
