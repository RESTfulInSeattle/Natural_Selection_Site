'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  recordTapTimestamp,
  calculateTapMetrics,
  classifyGenrePocket,
} from '@/lib/bpmCounter';
import { trackDjToolUsage } from '@/lib/djToolsStats';

export default function BPMCounterQuickLaunch() {
  const [timestamps, setTimestamps] = useState([]);

  const handleQuickTap = () => {
    const now =
      typeof performance !== 'undefined' && typeof performance.now === 'function'
        ? performance.now()
        : Date.now();
    setTimestamps((prev) => recordTapTimestamp(prev, now));
  };

  const handleQuickReset = () => {
    setTimestamps([]);
  };

  const metrics = calculateTapMetrics(timestamps, 16);
  const genre = classifyGenrePocket(metrics.bpm);
  const hasTrackedSessionRef = useRef(false);

  useEffect(() => {
    if (timestamps.length < 4) {
      hasTrackedSessionRef.current = false;
      return;
    }
    if (!hasTrackedSessionRef.current && metrics.bpm) {
      hasTrackedSessionRef.current = true;
      trackDjToolUsage('bpm-counter', 'tap-session', `${metrics.bpm.toFixed(1)} BPM`);
    }
  }, [timestamps.length, metrics.bpm]);
  const studioHref = metrics.bpm
    ? `/dj-tools/bpm-counter?bpm=${encodeURIComponent(metrics.bpm)}`
    : '/dj-tools/bpm-counter';

  return (
    <div className="mt-6">
      <div className="grid sm:grid-cols-12 gap-2.5 sm:gap-3 items-stretch">
        <div className="order-1 sm:order-2 sm:col-span-5 theme-card-subtle rounded-xl px-4 py-3 flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider theme-muted">
              {metrics.tapCount === 1 ? 'Keep Tapping...' : 'Measured Tempo'}
            </div>
            <div className="text-xl sm:text-2xl font-extrabold font-mono tabular-nums theme-heading">
              {metrics.bpm ? `${metrics.bpm.toFixed(1)} BPM` : '---.- BPM'}
            </div>
          </div>

          <div className="text-right">
            {genre ? (
              <span className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-cyan-500/15 text-cyan-800 dark:text-cyan-200 border border-cyan-500/30">
                {genre}
              </span>
            ) : (
              <span className="text-xs theme-muted font-mono tabular-nums">
                {metrics.tapCount} taps
              </span>
            )}
          </div>
        </div>

        <div className="order-2 sm:order-1 sm:col-span-5">
          <button
            type="button"
            onClick={handleQuickTap}
            className="w-full h-full min-h-[54px] px-5 py-3.5 rounded-xl brand-btn-glass font-extrabold text-sm sm:text-base tracking-wide select-none touch-manipulation cursor-pointer flex items-center justify-center gap-2"
          >
            <span>TAP BEAT</span>
            {metrics.beatInBar > 0 && (
              <span className="px-2 py-0.5 rounded-md bg-white/20 font-mono text-xs">
                {metrics.beatInBar}/4
              </span>
            )}
          </button>
        </div>

        <div className="order-3 sm:col-span-2 flex gap-2">
          <button
            type="button"
            onClick={handleQuickReset}
            disabled={timestamps.length === 0}
            className="w-full h-full min-h-[44px] px-4 py-3 rounded-xl theme-card-subtle text-xs sm:text-sm font-bold theme-heading hover:opacity-80 transition-opacity touch-manipulation cursor-pointer disabled:opacity-50"
          >
            Reset
          </button>
        </div>
      </div>

      {metrics.bpm && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="theme-muted">
            Nearest whole tempo: <strong className="theme-heading font-mono">{metrics.roundedBpm} BPM</strong>
            {' · '}Half-time: <strong className="theme-heading font-mono">{(metrics.bpm * 0.5).toFixed(1)}</strong>
            {' · '}Double-time: <strong className="theme-heading font-mono">{(metrics.bpm * 2).toFixed(1)}</strong>
          </span>
          <Link
            href={studioHref}
            className="font-bold text-cyan-700 dark:text-cyan-300 underline hover:opacity-80"
          >
            Calculate Pitch % &amp; Delay ms for {metrics.bpm} BPM →
          </Link>
        </div>
      )}
    </div>
  );
}
