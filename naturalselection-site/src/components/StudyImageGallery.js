'use client';

import { useState, useEffect, useCallback } from 'react';
import Image from 'next/image';

const GRID_COLUMNS = {
  1: 'grid-cols-1 max-w-2xl mx-auto',
  2: 'grid-cols-1 sm:grid-cols-2',
  3: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
};

/**
 * Interactive figure gallery with click-to-enlarge lightbox and keyboard navigation.
 */
export default function StudyImageGallery({ images = [], columns = 2, className = '' }) {
  const [lightboxIndex, setLightboxIndex] = useState(null);

  const total = images.length;
  const isOpen = lightboxIndex !== null && lightboxIndex >= 0 && lightboxIndex < total;
  const activeImage = isOpen ? images[lightboxIndex] : null;

  const closeLightbox = useCallback(() => {
    setLightboxIndex(null);
  }, []);

  const goToNext = useCallback(() => {
    if (total <= 1) return;
    setLightboxIndex((prev) => (prev === null ? 0 : (prev + 1) % total));
  }, [total]);

  const goToPrev = useCallback(() => {
    if (total <= 1) return;
    setLightboxIndex((prev) => (prev === null ? 0 : (prev - 1 + total) % total));
  }, [total]);

  useEffect(() => {
    if (!isOpen) return undefined;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        closeLightbox();
      } else if (e.key === 'ArrowRight') {
        goToNext();
      } else if (e.key === 'ArrowLeft') {
        goToPrev();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, closeLightbox, goToNext, goToPrev]);

  if (total === 0) return null;

  const gridClass = GRID_COLUMNS[columns] || GRID_COLUMNS[2];

  return (
    <>
      <div className={`grid gap-4 sm:gap-6 ${gridClass} ${className}`}>
        {images.map((image, index) => (
          <figure
            key={image.src}
            className="theme-card-subtle rounded-2xl overflow-hidden flex flex-col group"
          >
            <button
              type="button"
              onClick={() => setLightboxIndex(index)}
              aria-label={`Enlarge ${image.caption || image.alt}`}
              className={`relative w-full ${image.aspectClass || 'aspect-[4/3]'} bg-slate-950/90 overflow-hidden cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400`}
            >
              <Image
                src={image.src}
                alt={image.alt}
                fill
                sizes={
                  columns === 1
                    ? '(max-width: 768px) 100vw, 672px'
                    : columns === 3
                    ? '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 320px'
                    : '(max-width: 640px) 100vw, 440px'
                }
                className="object-contain transition-transform duration-300 group-hover:scale-[1.02]"
              />
              <span className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-full bg-black/65 text-white text-[11px] font-medium opacity-0 group-hover:opacity-100 transition-opacity backdrop-blur-sm border border-white/15">
                Enlarge
              </span>
            </button>
            {image.caption && (
              <figcaption className="px-4 py-3 text-xs sm:text-sm theme-muted leading-snug border-t border-slate-900/8 dark:border-white/10">
                {image.caption}
              </figcaption>
            )}
          </figure>
        ))}
      </div>

      {isOpen && activeImage && (
        <div
          className="fixed inset-0 z-50 bg-black/92 backdrop-blur-md flex items-center justify-center p-4 sm:p-6"
          onClick={closeLightbox}
          role="dialog"
          aria-modal="true"
          aria-label={activeImage.caption || activeImage.alt}
        >
          <div className="absolute top-4 inset-x-4 sm:inset-x-6 flex items-center justify-between text-white z-10 pointer-events-none">
            <div className="pointer-events-auto bg-black/60 backdrop-blur-md px-3.5 py-1.5 rounded-full text-xs font-semibold tracking-wide border border-white/10">
              {lightboxIndex + 1} / {total}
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

          {total > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                goToPrev();
              }}
              className="hidden sm:flex absolute left-4 sm:left-6 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-black/60 hover:bg-black/90 text-white items-center justify-center border border-white/20 transition-all duration-200 hover:scale-110 active:scale-95 z-10 cursor-pointer"
              title="Previous Image (Left Arrow)"
              aria-label="Previous image"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
              </svg>
            </button>
          )}

          <div
            className="relative w-full max-w-5xl h-[75vh] sm:h-[80vh] flex items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            <Image
              src={activeImage.src}
              alt={activeImage.alt}
              fill
              priority
              sizes="(max-width: 1280px) 100vw, 1280px"
              className="object-contain"
            />
          </div>

          {total > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                goToNext();
              }}
              className="hidden sm:flex absolute right-4 sm:right-6 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-black/60 hover:bg-black/90 text-white items-center justify-center border border-white/20 transition-all duration-200 hover:scale-110 active:scale-95 z-10 cursor-pointer"
              title="Next Image (Right Arrow)"
              aria-label="Next image"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
              </svg>
            </button>
          )}

          {(activeImage.caption || activeImage.alt) && (
            <div className="absolute bottom-4 inset-x-4 sm:inset-x-6 flex justify-center pointer-events-none">
              <div className="pointer-events-auto bg-black/75 backdrop-blur-md px-5 py-2 rounded-xl text-white text-sm font-medium border border-white/10 max-w-xl text-center">
                {activeImage.caption || activeImage.alt}
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
