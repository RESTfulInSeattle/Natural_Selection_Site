'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import {
  formatMixTime,
  normalizeWaveformData,
  fetchWaveformPeaks,
  generatePreviewWaveformPeaks,
  getCueProgressPercent,
  getActiveCueIndex,
} from '@/lib/mixPlayerUtils';

export default function WaveformScrubber({
  waveformUrl = null,
  waveformPeaks = null,
  waveformSeed = null,
  cuePoints = [],
  currentTime = 0,
  duration = 0,
  isCurrent = false,
  onSeek,
  onCueSelect,
  onStartPlayback,
  ariaLabel = 'Audio playback scrubber',
  heightClass = 'h-12 sm:h-14',
}) {
  const containerRef = useRef(null);
  const [fetchedWaveform, setFetchedWaveform] = useState(null);
  const [hoverState, setHoverState] = useState(null); // { ratio, time, x, cue }

  const inlineWaveform = useMemo(
    () => (waveformPeaks ? normalizeWaveformData(waveformPeaks, 96) : null),
    [waveformPeaks]
  );

  useEffect(() => {
    if (inlineWaveform || !waveformUrl) {
      return undefined;
    }

    let cancelled = false;
    fetchWaveformPeaks(waveformUrl, { targetBins: 96 }).then((data) => {
      if (!cancelled) {
        setFetchedWaveform(data);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [waveformUrl, inlineWaveform]);

  const activeWaveform = inlineWaveform || (waveformUrl ? fetchedWaveform : null);
  const previewPeaks = useMemo(
    () => (!activeWaveform && waveformSeed ? generatePreviewWaveformPeaks(waveformSeed, 96) : null),
    [activeWaveform, waveformSeed]
  );
  const peaks = activeWaveform?.peaks || previewPeaks || null;
  const waveformSource = activeWaveform?.peaks ? 'peaks' : previewPeaks ? 'preview' : 'none';
  const effectiveDuration =
    duration > 0 ? duration : activeWaveform?.duration || 0;

  const progressRatio =
    isCurrent && effectiveDuration > 0
      ? Math.max(0, Math.min(1, currentTime / effectiveDuration))
      : 0;
  const progressPercent = progressRatio * 100;

  const activeCueIndex = isCurrent ? getActiveCueIndex(cuePoints, currentTime) : -1;

  const positionedCues = useMemo(() => {
    if (!Array.isArray(cuePoints) || cuePoints.length === 0 || effectiveDuration <= 0) {
      return [];
    }
    return cuePoints
      .map((cue, idx) => {
        const percent = getCueProgressPercent(cue.time, effectiveDuration);
        if (percent === null) return null;
        return { ...cue, percent, idx };
      })
      .filter(Boolean);
  }, [cuePoints, effectiveDuration]);

  const handleTimelineClick = (e) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const width = rect.width || 1;
    const clickX = Math.max(0, Math.min(e.clientX - rect.left, width));
    const ratio = clickX / width;

    if (effectiveDuration > 0 && onSeek) {
      onSeek(ratio * effectiveDuration);
      return;
    }

    if (!isCurrent && onStartPlayback) {
      onStartPlayback();
    }
  };

  const handleMouseMove = (e) => {
    if (!containerRef.current || effectiveDuration <= 0) return;
    const rect = containerRef.current.getBoundingClientRect();
    const width = rect.width || 1;
    const moveX = Math.max(0, Math.min(e.clientX - rect.left, width));
    const ratio = moveX / width;
    const time = ratio * effectiveDuration;

    const nearestCue = positionedCues.find(
      (cue) => Math.abs(cue.percent - ratio * 100) <= 1.8
    );

    setHoverState({
      ratio,
      time,
      x: moveX,
      cue: nearestCue || null,
    });
  };

  const handleMouseLeave = () => {
    setHoverState(null);
  };

  const handleKeyDown = (e) => {
    if (!effectiveDuration || !onSeek) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      onSeek(Math.min(effectiveDuration, (isCurrent ? currentTime : 0) + 5));
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onSeek(Math.max(0, (isCurrent ? currentTime : 0) - 5));
    } else if (e.key === 'Home') {
      e.preventDefault();
      onSeek(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      onSeek(effectiveDuration);
    }
  };

  const handleCueMarkerClick = (e, cue) => {
    e.stopPropagation();
    if (onCueSelect) {
      onCueSelect(cue);
    } else if (onSeek) {
      onSeek(cue.time);
    }
  };

  return (
    <div className="relative select-none">
      {/* Hover time / cue tooltip */}
      {hoverState !== null && (isCurrent || Boolean(peaks)) && (
        <div
          className="absolute -top-8 z-20 transform -translate-x-1/2 bg-slate-900 dark:bg-slate-950 text-white text-[11px] px-2 py-0.5 rounded shadow-md pointer-events-none whitespace-nowrap max-w-[220px] truncate border border-white/10"
          style={{ left: `${hoverState.x}px` }}
          data-testid="waveform-hover-tooltip"
        >
          <span className="font-mono">{formatMixTime(hoverState.time)}</span>
          {hoverState.cue && (
            <span className="ml-1.5 opacity-85 font-sans">
              {hoverState.cue.title}
            </span>
          )}
        </div>
      )}

      {/* Interactive Scrubber Area (Waveform SVG or Fallback Bar) */}
      <div
        ref={containerRef}
        onClick={handleTimelineClick}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onKeyDown={handleKeyDown}
        role="slider"
        tabIndex={0}
        aria-label={ariaLabel}
        aria-valuemin={0}
        aria-valuemax={Math.floor(effectiveDuration)}
        aria-valuenow={Math.floor(isCurrent ? currentTime : 0)}
        aria-valuetext={`${formatMixTime(isCurrent ? currentTime : 0)} of ${formatMixTime(effectiveDuration)}`}
        className={`w-full cursor-pointer relative group focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/60 rounded-lg ${
          peaks ? `${heightClass} flex items-center` : 'py-1.5'
        }`}
      >
        {peaks ? (
          <svg
            viewBox={`0 0 ${peaks.length * 4} 100`}
            preserveAspectRatio="none"
            className="w-full h-full overflow-visible"
            aria-hidden="true"
            data-testid="waveform-bars"
            data-waveform-source={waveformSource}
          >
            {peaks.map((peak, index) => {
              const barRatio = (index + 0.5) / peaks.length;
              const isPlayed = isCurrent && barRatio <= progressRatio;
              const isHovered =
                hoverState !== null &&
                !isPlayed &&
                barRatio <= hoverState.ratio &&
                barRatio > progressRatio;
              const barHeight = Math.max(10, Math.round(peak * 92));
              const y = Math.round((100 - barHeight) / 2);

              return (
                <rect
                  key={index}
                  x={index * 4 + 0.6}
                  y={y}
                  width="2.6"
                  height={barHeight}
                  rx="1.3"
                  className={
                    isPlayed
                      ? 'fill-sky-600 dark:fill-sky-400 transition-colors duration-75'
                      : isHovered
                        ? 'fill-sky-400/75 dark:fill-sky-300/65 transition-colors duration-75'
                        : 'fill-slate-300 dark:fill-slate-600 transition-colors duration-75'
                  }
                />
              );
            })}
          </svg>
        ) : (
          <div
            className="w-full bg-slate-200 dark:bg-slate-800 rounded-full h-2.5 relative overflow-hidden"
            data-testid="fallback-scrubber"
          >
            <div
              className="brand-progress-fill h-full rounded-full transition-all duration-75 relative"
              style={{ width: `${progressPercent}%` }}
            >
              <div className="absolute right-0 top-1/2 -translate-y-1/2 w-3 h-3 bg-white rounded-full shadow-md opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
          </div>
        )}

        {/* Playhead indicator for waveform mode */}
        {peaks && isCurrent && progressPercent > 0 && (
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-sky-600 dark:bg-sky-400 pointer-events-none"
            style={{ left: `${progressPercent}%` }}
            aria-hidden="true"
          />
        )}

        {/* Interactive Cue Point Markers */}
        {positionedCues.map((cue) => {
          const isActiveCue = cue.idx === activeCueIndex;
          return (
            <button
              key={cue.id}
              type="button"
              onClick={(e) => handleCueMarkerClick(e, cue)}
              onMouseEnter={() =>
                setHoverState({
                  ratio: cue.percent / 100,
                  time: cue.time,
                  x: containerRef.current
                    ? (cue.percent / 100) * containerRef.current.getBoundingClientRect().width
                    : 0,
                  cue,
                })
              }
              style={{ left: `${cue.percent}%` }}
              title={`${cue.timestamp} - ${cue.artist ? `${cue.artist} - ` : ''}${cue.title}`}
              aria-label={`Jump to cue ${cue.timestamp}: ${cue.title}`}
              data-testid="cue-marker"
              className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 w-2.5 h-2.5 rounded-full border transition-transform hover:scale-125 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 ${
                isActiveCue
                  ? 'bg-sky-500 border-white dark:border-slate-950 scale-125 shadow-sm'
                  : 'bg-amber-500/90 hover:bg-sky-500 border-white dark:border-slate-900'
              }`}
            />
          );
        })}
      </div>
    </div>
  );
}
