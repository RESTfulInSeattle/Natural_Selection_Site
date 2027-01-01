'use client';

import { useState, useCallback } from 'react';
import {
  yelpReviews as defaultReviews,
  YELP_PROFILE_URL,
  YELP_BUSINESS_SUMMARY,
} from '@/data/yelpReviews';

function StarRating({ rating = 5, sizeClass = 'w-4 h-4' }) {
  return (
    <div
      className="inline-flex items-center gap-0.5"
      role="img"
      aria-label={`${rating} out of 5 stars`}
    >
      {Array.from({ length: 5 }, (_, idx) => {
        const filled = idx < rating;
        return (
          <svg
            key={idx}
            className={`${sizeClass} ${
              filled ? 'text-amber-400' : 'text-slate-300 dark:text-slate-600'
            }`}
            fill="currentColor"
            viewBox="0 0 20 20"
            aria-hidden="true"
          >
            <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
          </svg>
        );
      })}
    </div>
  );
}

function getInitials(name = '') {
  return name
    .replace(/[^a-zA-Z\s]/g, '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

export default function YelpReviewsGallery({
  reviews = defaultReviews,
  yelpUrl = YELP_PROFILE_URL,
  className = 'mb-10',
}) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [touchStartX, setTouchStartX] = useState(null);
  const [touchEndX, setTouchEndX] = useState(null);

  const totalReviews = reviews.length;
  const safeIndex = totalReviews > 0 ? currentIndex % totalReviews : 0;
  const activeReview = totalReviews > 0 ? reviews[safeIndex] : null;

  const goToNext = useCallback(() => {
    if (totalReviews <= 1) return;
    setCurrentIndex((prev) => (prev + 1) % totalReviews);
  }, [totalReviews]);

  const goToPrev = useCallback(() => {
    if (totalReviews <= 1) return;
    setCurrentIndex((prev) => (prev - 1 + totalReviews) % totalReviews);
  }, [totalReviews]);

  const handleKeyDown = (event) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      goToNext();
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      goToPrev();
    }
  };

  const handleTouchStart = (event) => {
    setTouchStartX(event.targetTouches[0].clientX);
    setTouchEndX(null);
  };

  const handleTouchMove = (event) => {
    setTouchEndX(event.targetTouches[0].clientX);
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

  if (!activeReview) {
    return null;
  }

  return (
    <section
      className={`theme-card-glass rounded-2xl p-5 sm:p-8 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 ${className}`}
      aria-label="Client Yelp Reviews Gallery"
      tabIndex={0}
      onKeyDown={handleKeyDown}
    >
      {/* Header: Rating Summary, Controls, and Yelp Link */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 mb-6 border-b border-slate-200/80 dark:border-white/10">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider theme-muted mb-1">
            Client Reviews
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-xl sm:text-2xl font-bold theme-heading">
              Natural Selection on Yelp
            </h2>
            <div className="inline-flex items-center gap-1.5 theme-card-subtle px-2.5 py-1 rounded-full">
              <StarRating rating={5} sizeClass="w-3.5 h-3.5" />
              <span className="text-xs font-bold theme-heading">
                {YELP_BUSINESS_SUMMARY.rating.toFixed(1)}
              </span>
              <span className="text-xs theme-muted">({totalReviews} reviews)</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Counter & Prev/Next */}
          {totalReviews > 1 && (
            <div className="inline-flex items-center gap-1.5">
              <span className="theme-card-subtle theme-muted text-xs font-mono px-2.5 py-1.5 rounded-full">
                {safeIndex + 1} / {totalReviews}
              </span>
              <button
                type="button"
                onClick={goToPrev}
                aria-label="Previous review"
                className="theme-card-subtle hover:bg-slate-900/10 dark:hover:bg-white/15 theme-heading p-2 rounded-xl transition-colors cursor-pointer"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              <button
                type="button"
                onClick={goToNext}
                aria-label="Next review"
                className="theme-card-subtle hover:bg-slate-900/10 dark:hover:bg-white/15 theme-heading p-2 rounded-xl transition-colors cursor-pointer"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>
          )}

          {/* Direct Yelp Link */}
          <a
            href={yelpUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 brand-btn-glass px-4 py-2 rounded-xl text-sm font-semibold transition-all"
          >
            <span>View on Yelp</span>
            <svg className="w-4 h-4 shrink-0" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
              <path
                fillRule="evenodd"
                d="M10.293 3.293a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-4.293-4.293a1 1 0 010-1.414z"
                clipRule="evenodd"
              />
            </svg>
          </a>
        </div>
      </div>

      {/* Featured Active Review Stage */}
      <article
        className="theme-card-subtle rounded-2xl p-6 sm:p-8 mb-6 transition-all"
        aria-live="polite"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-3">
            <div
              className="w-11 h-11 rounded-full bg-slate-900/10 dark:bg-white/10 border border-slate-300/60 dark:border-white/15 flex items-center justify-center font-bold text-sm theme-heading shrink-0"
              aria-hidden="true"
            >
              {getInitials(activeReview.author)}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base sm:text-lg font-bold theme-heading">
                  {activeReview.author}
                </h3>
                {activeReview.badge && (
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25">
                    {activeReview.badge}
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-sm theme-muted">
                {[activeReview.location, activeReview.date].filter(Boolean).join(' · ')}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {activeReview.eventType && (
              <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-slate-900/5 dark:bg-white/10 theme-muted">
                {activeReview.eventType}
              </span>
            )}
            <StarRating rating={activeReview.rating} sizeClass="w-4 h-4" />
          </div>
        </div>

        <blockquote className="relative">
          <span
            className="text-4xl leading-none font-serif text-slate-300 dark:text-white/20 select-none block -mb-2"
            aria-hidden="true"
          >
            &ldquo;
          </span>
          <p className="theme-body text-base sm:text-lg leading-relaxed">
            {activeReview.quote}
          </p>
        </blockquote>
      </article>

      {/* Browsable Review Gallery Strip */}
      {totalReviews > 1 && (
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider theme-muted mb-3">
            Browse All Reviews
          </p>
          <div
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5"
            role="list"
            aria-label="Yelp review selector"
          >
            {reviews.map((review, index) => {
              const isSelected = index === safeIndex;
              return (
                <button
                  key={review.id}
                  type="button"
                  onClick={() => setCurrentIndex(index)}
                  aria-current={isSelected ? 'true' : undefined}
                  aria-label={`Read review by ${review.author}`}
                  className={`text-left rounded-xl p-3.5 transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 ${
                    isSelected
                      ? 'brand-pill-active shadow-md'
                      : 'theme-card-subtle hover:bg-slate-900/5 dark:hover:bg-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span
                      className={`text-sm font-bold truncate ${
                        isSelected ? '' : 'theme-heading'
                      }`}
                    >
                      {review.author}
                    </span>
                    <span
                      className={`text-[11px] shrink-0 ${
                        isSelected ? 'opacity-80' : 'theme-muted'
                      }`}
                    >
                      {review.date}
                    </span>
                  </div>
                  <p
                    className={`text-xs line-clamp-2 leading-snug ${
                      isSelected ? 'opacity-90' : 'theme-muted'
                    }`}
                  >
                    {review.quote}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
