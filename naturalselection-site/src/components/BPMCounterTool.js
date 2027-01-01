'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  MIN_BPM,
  MAX_BPM,
  DEFAULT_RESET_TIMEOUT_MS,
  recordTapTimestamp,
  calculateTapMetrics,
  calculatePitchAdjustment,
  applyPitchPercent,
  getTempoMultipliers,
  getDelayTimings,
  classifyGenrePocket,
} from '@/lib/bpmCounter';
import { trackDjToolUsage } from '@/lib/djToolsStats';

const BPM_LOG_STORAGE_KEY = 'ns-bpm-counter-log';

const PRESET_BPMS = [
  { bpm: 90, tag: 'Boom Bap' },
  { bpm: 110, tag: 'Nu Funk' },
  { bpm: 124, tag: 'House' },
  { bpm: 128, tag: 'Techno' },
  { bpm: 140, tag: 'Bass / Dubstep' },
  { bpm: 174, tag: 'Drum & Bass' },
];

const WINDOW_OPTIONS = [
  { value: 8, label: 'Rolling 8' },
  { value: 16, label: 'Rolling 16' },
  { value: 0, label: 'All Taps' },
];

const FADER_RANGES = [6, 8, 10, 16, 50];

function readStoredBpmLog() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(BPM_LOG_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, 12) : [];
  } catch {
    return [];
  }
}

function parseInitialBpm(paramValue) {
  if (!paramValue) return '120';
  const num = Number(paramValue);
  if (Number.isFinite(num) && num >= MIN_BPM && num <= MAX_BPM) {
    return String(Math.round(num * 100) / 100);
  }
  return '120';
}

export default function BPMCounterTool() {
  const searchParams = useSearchParams();
  const initialQueryBpm = searchParams?.get('bpm') || '';

  const [tapTimestamps, setTapTimestamps] = useState([]);
  const [windowSize, setWindowSize] = useState(16);
  const [autoResetEnabled, setAutoResetEnabled] = useState(true);
  const [referenceBpmInput, setReferenceBpmInput] = useState(() =>
    parseInitialBpm(initialQueryBpm)
  );
  const [isPulseActive, setIsPulseActive] = useState(false);

  // Pitch calculator & virtual pitch fader state
  const [customSourceInput, setCustomSourceInput] = useState('');
  const [targetBpmInput, setTargetBpmInput] = useState('128');
  const [faderRange, setFaderRange] = useState(8);
  const [faderPercent, setFaderPercent] = useState(0);

  // Crate BPM scratchpad & clipboard state
  const [trackNoteInput, setTrackNoteInput] = useState('');
  const [bpmLog, setBpmLog] = useState(() => readStoredBpmLog());
  const [copiedState, setCopiedState] = useState(false);

  // Optional Web Audio metronome click state
  const [isMetronomeOn, setIsMetronomeOn] = useState(false);
  const [metronomeBeat, setMetronomeBeat] = useState(0);
  const [isConsoleInView, setIsConsoleInView] = useState(true);

  const pulseTimeoutRef = useRef(null);
  const copyTimeoutRef = useRef(null);
  const audioCtxRef = useRef(null);
  const logSeqRef = useRef(0);
  const primaryConsoleRef = useRef(null);
  const tapPadRef = useRef(null);

  const tapMetrics = calculateTapMetrics(tapTimestamps, windowSize);
  const parsedReferenceBpm = Number(referenceBpmInput);
  const validReferenceBpm =
    Number.isFinite(parsedReferenceBpm) &&
    parsedReferenceBpm >= MIN_BPM &&
    parsedReferenceBpm <= MAX_BPM
      ? Math.round(parsedReferenceBpm * 100) / 100
      : null;

  const activeBpm = tapMetrics.bpm ?? validReferenceBpm;
  const genrePocket = classifyGenrePocket(activeBpm);
  const multipliers = getTempoMultipliers(activeBpm);
  const delayTimings = getDelayTimings(activeBpm);
  const hasTrackedTapSessionRef = useRef(false);

  useEffect(() => {
    if (tapTimestamps.length < 4) {
      hasTrackedTapSessionRef.current = false;
      return;
    }
    if (!hasTrackedTapSessionRef.current && tapMetrics.bpm) {
      hasTrackedTapSessionRef.current = true;
      trackDjToolUsage('bpm-counter', 'tap-session', `${tapMetrics.bpm.toFixed(1)} BPM`);
    }
  }, [tapTimestamps.length, tapMetrics.bpm]);

  const effectiveSourceBpm =
    customSourceInput.trim() !== '' ? Number(customSourceInput) : activeBpm;
  const pitchMatch = calculatePitchAdjustment(
    effectiveSourceBpm,
    Number(targetBpmInput)
  );
  const faderResult = applyPitchPercent(effectiveSourceBpm, faderPercent);

  const triggerPulse = useCallback(() => {
    setIsPulseActive(true);
    if (pulseTimeoutRef.current) {
      clearTimeout(pulseTimeoutRef.current);
    }
    pulseTimeoutRef.current = setTimeout(() => {
      setIsPulseActive(false);
    }, 130);
  }, []);

  const handleTap = useCallback(() => {
    const now =
      typeof performance !== 'undefined' && typeof performance.now === 'function'
        ? performance.now()
        : Date.now();
    const timeoutMs = autoResetEnabled ? DEFAULT_RESET_TIMEOUT_MS : 0;

    setTapTimestamps((prev) => recordTapTimestamp(prev, now, timeoutMs));
    triggerPulse();
  }, [autoResetEnabled, triggerPulse]);

  const focusTapPad = useCallback(() => {
    tapPadRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    focusTapPad();
  }, [focusTapPad]);

  const handleReset = useCallback(() => {
    setTapTimestamps([]);
    setIsPulseActive(false);
    setIsMetronomeOn(false);
    setMetronomeBeat(0);
    focusTapPad();
  }, [focusTapPad]);

  // Global keyboard shortcuts: Space or T to tap, R or Escape to reset
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = e.target?.tagName;
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        e.target?.isContentEditable
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if ((e.code === 'Space' || e.key === ' ' || e.key === 't' || e.key === 'T') && !e.repeat) {
        // Do not double-fire if user has focus on another button and presses Space
        if (
          tag === 'BUTTON' &&
          e.target !== tapPadRef.current &&
          (e.code === 'Space' || e.key === ' ')
        ) {
          return;
        }
        e.preventDefault();
        handleTap();
      } else if ((e.key === 'r' || e.key === 'R' || e.key === 'Escape') && !e.repeat) {
        handleReset();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTap, handleReset]);

  // Web Audio metronome pulse generator
  const playMetronomeClick = useCallback((isDownbeat) => {
    if (typeof window === 'undefined') return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;

    try {
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioContextClass();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        ctx.resume();
      }

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = isDownbeat ? 1120 : 760;

      const now = ctx.currentTime;
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.06);
    } catch {
      // Gracefully ignore audio context errors in restricted environments
    }
  }, []);

  useEffect(() => {
    if (!isMetronomeOn || !activeBpm) {
      return undefined;
    }

    let step = 0;
    const intervalMs = 60000 / activeBpm;

    const tick = () => {
      const nextBeat = (step % 4) + 1;
      step += 1;
      setMetronomeBeat(nextBeat);
      playMetronomeClick(nextBeat === 1);
    };

    const initialTimer = setTimeout(tick, 0);
    const intervalId = setInterval(tick, intervalMs);

    return () => {
      clearTimeout(initialTimer);
      clearInterval(intervalId);
    };
  }, [isMetronomeOn, activeBpm, playMetronomeClick]);

  useEffect(() => {
    const el = primaryConsoleRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsConsoleInView(entry.isIntersecting);
      },
      { threshold: 0.15, rootMargin: '-64px 0px 0px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    return () => {
      if (pulseTimeoutRef.current) clearTimeout(pulseTimeoutRef.current);
      if (copyTimeoutRef.current) clearTimeout(copyTimeoutRef.current);
      if (audioCtxRef.current && typeof audioCtxRef.current.close === 'function') {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  const handlePresetSelect = (presetBpm) => {
    setTapTimestamps([]);
    setReferenceBpmInput(String(presetBpm));
  };

  const handleReferenceInputChange = (e) => {
    setReferenceBpmInput(e.target.value);
    if (tapTimestamps.length > 0) {
      setTapTimestamps([]);
    }
  };

  const handleCopyBpm = async () => {
    if (!activeBpm) return;
    const valueText = String(activeBpm);
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(valueText);
      }
    } catch {
      // Ignore clipboard permission errors
    }
    setCopiedState(true);
    trackDjToolUsage('bpm-counter', 'copy-bpm', `${valueText} BPM`);
    if (copyTimeoutRef.current) clearTimeout(copyTimeoutRef.current);
    copyTimeoutRef.current = setTimeout(() => setCopiedState(false), 1600);
  };

  const handleLogBpm = (e) => {
    e.preventDefault();
    if (!activeBpm) return;

    logSeqRef.current += 1;
    const cleanLabel =
      trackNoteInput.trim() || `Crate Check #${bpmLog.length + 1}`;
    const entry = {
      id: `bpm-log-${logSeqRef.current}-${activeBpm}`,
      label: cleanLabel,
      bpm: activeBpm,
      roundedBpm: Math.round(activeBpm),
      genre: genrePocket || 'Custom Tempo',
    };

    setBpmLog((prev) => {
      const next = [entry, ...prev].slice(0, 12);
      try {
        window.localStorage.setItem(BPM_LOG_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota issues
      }
      return next;
    });
    trackDjToolUsage('bpm-counter', 'log-bpm', `${entry.bpm} BPM (${entry.label})`);
    setTrackNoteInput('');
  };

  const handleRemoveLogItem = (id) => {
    setBpmLog((prev) => {
      const next = prev.filter((item) => item.id !== id);
      try {
        window.localStorage.setItem(BPM_LOG_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage issues
      }
      return next;
    });
  };

  const handleClearLog = () => {
    setBpmLog([]);
    try {
      window.localStorage.removeItem(BPM_LOG_STORAGE_KEY);
    } catch {
      // Ignore storage issues
    }
  };

  const handleFaderRangeChange = (nextRange) => {
    setFaderRange(nextRange);
    setFaderPercent((prev) => Math.max(-nextRange, Math.min(nextRange, prev)));
  };

  const displayedBeat = isMetronomeOn ? metronomeBeat : tapMetrics.beatInBar;

  const scrollToConsole = () => {
    primaryConsoleRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="space-y-5 sm:space-y-8">
      {/* Sticky Mini BPM + Tap Bar (appears when scrolled past primary console so BPM & Tap stay in view) */}
      {!isConsoleInView && (
        <div
          role="region"
          aria-label="Pinned BPM readout and quick tap"
          className="sticky top-[68px] z-30 -mx-1 px-1"
        >
          <div className="theme-card-glass rounded-2xl px-3.5 py-2.5 shadow-xl border border-slate-900/15 dark:border-white/20 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={scrollToConsole}
              className="flex items-baseline gap-2 min-w-0 text-left cursor-pointer"
              title="Jump back to top console"
            >
              <span className="text-2xl sm:text-3xl font-extrabold font-mono tabular-nums tracking-tight theme-heading">
                {activeBpm ? activeBpm.toFixed(2) : '---.--'}
              </span>
              <span className="text-xs font-bold uppercase tracking-wider theme-muted">
                BPM
              </span>
              {activeBpm && (
                <span className="hidden xs:inline text-[11px] font-mono theme-muted truncate">
                  ({Math.round(activeBpm)})
                </span>
              )}
            </button>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleTap}
                className={`px-4 py-2 min-h-[40px] rounded-xl text-xs sm:text-sm font-extrabold tracking-wide select-none touch-manipulation cursor-pointer transition-all ${
                  isPulseActive
                    ? 'scale-95 bg-cyan-500 text-slate-950 shadow-[0_0_18px_rgba(6,182,212,0.45)]'
                    : 'brand-btn-glass'
                }`}
              >
                TAP{displayedBeat > 0 ? ` · ${displayedBeat}/4` : ''}
              </button>
              <button
                type="button"
                onClick={handleReset}
                aria-label="Reset tempo from pinned bar"
                className="px-2.5 py-2 min-h-[40px] rounded-xl theme-card-subtle text-xs font-bold theme-heading hover:opacity-80 touch-manipulation cursor-pointer"
              >
                Reset
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Primary Tap Tempo Console & Live Telemetry */}
      <div
        ref={primaryConsoleRef}
        className="theme-card-glass rounded-2xl p-4 sm:p-6 lg:p-8 scroll-mt-20"
      >
        {/* Unified Instrument Deck: BPM Readout directly above Tap Pad on mobile, side-by-side on desktop */}
        <div className="grid lg:grid-cols-12 gap-3 sm:gap-5 lg:gap-6 items-stretch">
          {/* Live BPM Readout & Telemetry (First on mobile so thumb tapping below never obscures the BPM value) */}
          <div className="lg:col-span-7 lg:order-2 flex flex-col justify-between">
            <div className="theme-card-subtle rounded-2xl p-4 sm:p-6 h-full flex flex-col justify-between">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2 sm:mb-3">
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] sm:text-xs font-bold uppercase tracking-wider brand-icon-glass">
                      {tapMetrics.tapCount >= 2
                        ? 'Live Tap Measurement'
                        : tapMetrics.tapCount === 1
                          ? 'First Beat Captured...'
                          : 'Reference Tempo'}
                    </span>
                    {genrePocket && (
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] sm:text-xs font-semibold bg-cyan-500/15 text-cyan-800 dark:text-cyan-200 border border-cyan-500/30">
                        {genrePocket}
                      </span>
                    )}
                  </div>

                  {activeBpm && (
                    <span className="text-[11px] sm:text-xs font-mono font-bold theme-muted">
                      Nearest Whole: {Math.round(activeBpm)} BPM
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between gap-3 my-1">
                  <div className="flex items-baseline gap-2.5">
                    <div
                      data-testid="active-bpm-display"
                      className="text-5xl sm:text-6xl lg:text-7xl font-extrabold font-mono tabular-nums tracking-tight leading-none theme-heading"
                    >
                      {activeBpm ? activeBpm.toFixed(2) : '---.--'}
                    </div>
                    <div className="text-base sm:text-xl font-bold uppercase tracking-wider theme-muted">
                      BPM
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleReset}
                    className="px-4 sm:px-5 py-2.5 min-h-[44px] rounded-xl theme-card-glass border border-slate-900/15 dark:border-white/15 text-xs sm:text-sm font-bold theme-heading hover:opacity-80 transition-opacity touch-manipulation cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Reset
                  </button>
                </div>

                {tapMetrics.tapCount === 1 && (
                  <p className="text-xs text-cyan-700 dark:text-cyan-300 font-medium mt-1.5">
                    Tap at least one more beat to lock in the tempo...
                  </p>
                )}
              </div>

              {/* Compact 4-Column Telemetry Strip (single row even on iPhone 15 Pro) */}
              <div className="mt-3 sm:mt-5 pt-3 sm:pt-4 border-t border-slate-900/10 dark:border-white/10 grid grid-cols-4 gap-2 sm:gap-3">
                <div>
                  <div className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider theme-muted truncate">
                    Taps / Bars
                  </div>
                  <div className="text-xs sm:text-base font-bold font-mono tabular-nums theme-heading mt-0.5 truncate">
                    {tapMetrics.tapCount} {tapMetrics.barCount > 0 ? `(${tapMetrics.barCount} bar)` : ''}
                  </div>
                </div>

                <div>
                  <div className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider theme-muted truncate">
                    Beat Interval
                  </div>
                  <div className="text-xs sm:text-base font-bold font-mono tabular-nums theme-heading mt-0.5 truncate">
                    {tapMetrics.avgIntervalMs
                      ? `${tapMetrics.avgIntervalMs} ms`
                      : activeBpm
                        ? `${(60000 / activeBpm).toFixed(1)} ms`
                        : '—'}
                  </div>
                </div>

                <div>
                  <div className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider theme-muted truncate">
                    Tap Stability
                  </div>
                  <div className="text-xs sm:text-base font-bold font-mono tabular-nums theme-heading mt-0.5">
                    {tapMetrics.stability !== null ? `${tapMetrics.stability}%` : '—'}
                  </div>
                </div>

                <div>
                  <div className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider theme-muted truncate">
                    Elapsed
                  </div>
                  <div className="text-xs sm:text-base font-bold font-mono tabular-nums theme-heading mt-0.5">
                    {tapMetrics.elapsedSeconds > 0 ? `${tapMetrics.elapsedSeconds}s` : '—'}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Interactive Tap Pad & Transport Controls (Directly below BPM Readout on mobile) */}
          <div className="lg:col-span-5 lg:order-1 flex flex-col justify-between gap-2.5 sm:gap-3.5">
            <button
              ref={tapPadRef}
              type="button"
              onClick={handleTap}
              aria-label="Tap tempo pad"
              className={`group relative w-full min-h-[152px] sm:min-h-[210px] lg:min-h-[224px] rounded-2xl p-4 sm:p-6 flex flex-col items-center justify-center text-center select-none touch-manipulation cursor-pointer transition-all duration-150 border focus:outline-none focus:ring-2 focus:ring-cyan-500/70 dark:focus:ring-cyan-400/70 ${
                isPulseActive
                  ? 'scale-[0.985] bg-cyan-500/20 border-cyan-400/60 shadow-[0_0_36px_rgba(6,182,212,0.28)]'
                  : 'bg-slate-900/6 dark:bg-white/6 hover:bg-slate-900/10 dark:hover:bg-white/10 border-slate-900/15 dark:border-white/20 shadow-lg'
              }`}
            >
              {/* Concentric pulse ring */}
              <div
                className={`w-12 h-12 sm:w-16 sm:h-16 rounded-full flex items-center justify-center mb-2 sm:mb-3 border transition-all duration-150 ${
                  isPulseActive
                    ? 'scale-110 bg-cyan-500/25 border-cyan-400 text-cyan-700 dark:text-cyan-200'
                    : 'brand-icon-glass group-hover:scale-105'
                }`}
              >
                <svg
                  className="w-6 h-6 sm:w-8 sm:h-8"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="9" strokeWidth="1.75" />
                  <circle cx="12" cy="12" r="3.5" strokeWidth="1.75" />
                </svg>
              </div>

              <span className="text-lg sm:text-2xl font-extrabold tracking-tight theme-heading">
                TAP BEAT
              </span>
              <span className="text-[11px] sm:text-xs theme-muted mt-1">
                <span className="sm:hidden">Tap rhythmically on every beat</span>
                <span className="hidden sm:inline">
                  Click, tap, or press{' '}
                  <kbd className="px-1.5 py-0.5 rounded bg-slate-900/10 dark:bg-white/15 font-mono text-xs">
                    Space
                  </kbd>{' '}
                  /{' '}
                  <kbd className="px-1.5 py-0.5 rounded bg-slate-900/10 dark:bg-white/15 font-mono text-xs">
                    T
                  </kbd>{' '}
                  on every beat
                </span>
              </span>

              {/* 4/4 Bar Beat LEDs */}
              <div
                className="mt-3 sm:mt-4 flex items-center gap-2"
                aria-label="4/4 beat indicator"
              >
                {[1, 2, 3, 4].map((beatNum) => {
                  const isCurrentBeat = displayedBeat === beatNum;
                  return (
                    <div
                      key={beatNum}
                      className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center text-xs font-mono font-bold border transition-all ${
                        isCurrentBeat
                          ? beatNum === 1
                            ? 'bg-cyan-500 text-slate-950 border-cyan-300 shadow-sm scale-105'
                            : 'brand-pill-active scale-105'
                          : 'theme-card-subtle theme-muted'
                      }`}
                    >
                      {beatNum}
                    </div>
                  );
                })}
              </div>
            </button>

            {/* Pad Action Controls (Single compact thumb-friendly row on mobile) */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setIsMetronomeOn((prev) => !prev)}
                disabled={!activeBpm}
                className={`px-2.5 sm:px-3.5 py-2.5 min-h-[44px] rounded-xl text-xs sm:text-sm font-bold transition-all touch-manipulation cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                  isMetronomeOn
                    ? 'bg-cyan-500/20 text-cyan-800 dark:text-cyan-200 border border-cyan-500/40'
                    : 'theme-card-subtle theme-heading hover:opacity-80'
                }`}
              >
                {isMetronomeOn ? '■ Stop Click' : '▶ Audition Click'}
              </button>
              <button
                type="button"
                onClick={handleCopyBpm}
                disabled={!activeBpm}
                className="px-2.5 sm:px-3.5 py-2.5 min-h-[44px] rounded-xl theme-card-subtle text-xs sm:text-sm font-semibold theme-body hover:opacity-80 transition-opacity touch-manipulation cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {copiedState ? 'Copied BPM!' : 'Copy BPM'}
              </button>
            </div>
          </div>
        </div>

        {/* Lower Console Strip: Direct Reference, Sampling Window & Tempo Presets */}
        <div className="mt-4 sm:mt-6 pt-4 sm:pt-5 border-t border-slate-900/10 dark:border-white/10 space-y-4">
          <div className="grid sm:grid-cols-12 gap-3.5 sm:gap-4 items-end">
            <div className="sm:col-span-4">
              <label
                htmlFor="reference-bpm-input"
                className="block text-xs font-semibold uppercase tracking-wider theme-muted mb-1.5"
              >
                Direct Reference BPM
              </label>
              <input
                id="reference-bpm-input"
                type="number"
                inputMode="decimal"
                min={MIN_BPM}
                max={MAX_BPM}
                step="0.01"
                value={tapMetrics.bpm !== null ? String(tapMetrics.bpm) : referenceBpmInput}
                onChange={handleReferenceInputChange}
                placeholder="e.g. 120"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/85 dark:bg-black/45 border border-slate-900/15 dark:border-white/15 text-sm font-mono tabular-nums theme-heading focus:outline-none focus:ring-2 focus:ring-slate-500 dark:focus:ring-white/40"
              />
            </div>

            <div className="sm:col-span-8 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider theme-muted">
                  Averaging Window
                </span>
                <label className="inline-flex items-center gap-1.5 text-xs theme-body cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoResetEnabled}
                    onChange={(e) => setAutoResetEnabled(e.target.checked)}
                    className="rounded accent-slate-800 dark:accent-cyan-400"
                  />
                  <span>Auto-reset after 3s pause</span>
                </label>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {WINDOW_OPTIONS.map((opt) => {
                  const isSelected = windowSize === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setWindowSize(opt.value)}
                      className={`py-2 px-3 rounded-xl text-xs font-semibold transition-all touch-manipulation cursor-pointer ${
                        isSelected
                          ? 'brand-pill-active'
                          : 'theme-card-subtle theme-body hover:opacity-80'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Quick Genre Tempo Presets */}
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs">
            <span className="theme-muted font-semibold mr-1">Tempo presets:</span>
            {PRESET_BPMS.map((preset) => (
              <button
                key={preset.bpm}
                type="button"
                onClick={() => handlePresetSelect(preset.bpm)}
                className="px-2.5 sm:px-3 py-1.5 rounded-full theme-card-subtle theme-body hover:opacity-80 transition-opacity touch-manipulation cursor-pointer"
              >
                <span className="font-mono font-bold">{preset.bpm}</span> · {preset.tag}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Cross-Genre Tempo Multipliers (Half-Time / Poly / Double-Time) */}
      {multipliers.length > 0 && (
        <div className="theme-card-glass rounded-2xl p-4 sm:p-6 lg:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-xl font-bold theme-heading">
                Half-Time, Double-Time &amp; Polyrhythmic Equivalents
              </h2>
              <p className="text-sm theme-muted">
                Bridge genres seamlessly across half-time hip-hop, house, techno, footwork, and drum &amp; bass—click any card to send it to Target BPM
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {multipliers.map((item) => {
              const isOriginal = item.id === 'original';
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTargetBpmInput(String(item.bpm))}
                  className={`rounded-xl p-4 text-left transition-all cursor-pointer ${
                    isOriginal
                      ? 'brand-pill-active'
                      : 'theme-card-subtle hover:border-slate-900/25 dark:hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className={isOriginal ? 'text-slate-200 font-semibold' : 'theme-muted font-semibold'}>
                      {item.label}
                    </span>
                    <span className={`font-mono ${isOriginal ? 'text-cyan-300' : 'theme-muted'}`}>
                      {item.ratio}
                    </span>
                  </div>
                  <div
                    className={`text-xl sm:text-2xl font-extrabold font-mono ${
                      isOriginal ? 'text-white' : 'theme-heading'
                    }`}
                  >
                    {item.bpm}
                  </div>
                  <div className={`text-[11px] mt-0.5 ${isOriginal ? 'text-slate-300' : 'theme-muted'}`}>
                    BPM
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Two-Column DJ Pitch Calculator + Crate BPM Scratchpad */}
      <div className="grid lg:grid-cols-12 gap-5 sm:gap-8">
        {/* Turntable & CDJ Pitch Fader Calculator */}
        <div className="lg:col-span-7 theme-card-glass rounded-2xl p-4 sm:p-6 lg:p-8 space-y-5 sm:space-y-6">
          <div>
            <h2 className="text-xl font-bold theme-heading mb-1">
              Turntable &amp; CDJ Pitch Calculator
            </h2>
            <p className="text-sm theme-muted">
              Calculate exact pitch fader percentage, deck range, and vinyl key shift (without Master Tempo) to beatmatch two records
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="pitch-source-bpm"
                  className="text-xs font-semibold uppercase tracking-wider theme-muted"
                >
                  Incoming Record (Source BPM)
                </label>
                {customSourceInput !== '' && (
                  <button
                    type="button"
                    onClick={() => setCustomSourceInput('')}
                    className="text-[11px] font-semibold text-cyan-700 dark:text-cyan-300 underline cursor-pointer"
                  >
                    Sync Counter
                  </button>
                )}
              </div>
              <input
                id="pitch-source-bpm"
                type="number"
                min={1}
                max={400}
                step="0.01"
                value={
                  customSourceInput !== ''
                    ? customSourceInput
                    : activeBpm !== null
                      ? String(activeBpm)
                      : ''
                }
                onChange={(e) => setCustomSourceInput(e.target.value)}
                placeholder="Source BPM"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/85 dark:bg-black/45 border border-slate-900/15 dark:border-white/15 text-sm font-mono theme-heading focus:outline-none focus:ring-2 focus:ring-slate-500 dark:focus:ring-white/40"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="pitch-target-bpm"
                  className="text-xs font-semibold uppercase tracking-wider theme-muted"
                >
                  Master Deck (Target BPM)
                </label>
                {activeBpm && (
                  <button
                    type="button"
                    onClick={() => setTargetBpmInput(String(activeBpm))}
                    className="text-[11px] font-semibold theme-muted hover:opacity-80 underline cursor-pointer"
                  >
                    Use Counter
                  </button>
                )}
              </div>
              <input
                id="pitch-target-bpm"
                type="number"
                min={1}
                max={400}
                step="0.01"
                value={targetBpmInput}
                onChange={(e) => setTargetBpmInput(e.target.value)}
                placeholder="Target BPM"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/85 dark:bg-black/45 border border-slate-900/15 dark:border-white/15 text-sm font-mono theme-heading focus:outline-none focus:ring-2 focus:ring-slate-500 dark:focus:ring-white/40"
              />
            </div>
          </div>

          {pitchMatch && (
            <div className="grid sm:grid-cols-3 gap-3">
              <div className="theme-card-subtle rounded-xl p-4">
                <div className="text-xs font-semibold uppercase tracking-wider theme-muted">
                  Required Pitch %
                </div>
                <div
                  data-testid="required-pitch-percent"
                  className="text-2xl font-extrabold font-mono theme-heading mt-1"
                >
                  {pitchMatch.formattedPercent}
                </div>
                <div className="text-xs theme-muted mt-0.5">
                  {pitchMatch.bpmDelta >= 0 ? '+' : ''}
                  {pitchMatch.bpmDelta} BPM delta
                </div>
              </div>

              <div className="theme-card-subtle rounded-xl p-4">
                <div className="text-xs font-semibold uppercase tracking-wider theme-muted">
                  Vinyl Key Shift
                </div>
                <div className="text-2xl font-extrabold font-mono theme-heading mt-1">
                  {pitchMatch.formattedSemitones}
                </div>
                <div className="text-xs theme-muted mt-0.5">
                  Analog / Keylock Off
                </div>
              </div>

              <div className="theme-card-subtle rounded-xl p-4">
                <div className="text-xs font-semibold uppercase tracking-wider theme-muted">
                  Deck Range Needed
                </div>
                <div className="text-base font-extrabold theme-heading mt-1.5">
                  {pitchMatch.recommendedRange}
                </div>
                <div className="text-xs theme-muted mt-0.5">
                  Minimum fader scale
                </div>
              </div>
            </div>
          )}

          {/* Virtual Pitch Fader Audition */}
          <div className="pt-4 border-t border-slate-900/10 dark:border-white/10 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold uppercase tracking-wider theme-heading">
                Virtual Pitch Fader Simulator
              </div>
              <div className="flex items-center gap-1.5">
                {FADER_RANGES.map((rangeVal) => (
                  <button
                    key={rangeVal}
                    type="button"
                    onClick={() => handleFaderRangeChange(rangeVal)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-mono font-semibold cursor-pointer ${
                      faderRange === rangeVal
                        ? 'brand-pill-active'
                        : 'theme-card-subtle theme-muted hover:opacity-80'
                    }`}
                  >
                    ±{rangeVal}%
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <input
                type="range"
                aria-label="Virtual pitch fader percentage"
                min={-faderRange}
                max={faderRange}
                step="0.05"
                value={faderPercent}
                onChange={(e) => setFaderPercent(Number(e.target.value))}
                className="w-full accent-slate-900 dark:accent-cyan-400 cursor-pointer"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-mono theme-muted">
                  Fader: <strong className="theme-heading">{faderPercent >= 0 ? '+' : ''}{faderPercent.toFixed(2)}%</strong>
                </span>

                {faderResult && (
                  <span className="font-mono theme-body">
                    Resulting Tempo:{' '}
                    <strong className="theme-heading">{faderResult.pitchedBpm.toFixed(2)} BPM</strong>{' '}
                    ({faderResult.semitones >= 0 ? '+' : ''}
                    {faderResult.semitones.toFixed(2)} st)
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => setFaderPercent(0)}
                  className="px-2.5 py-1 rounded-lg theme-card-subtle font-semibold theme-heading hover:opacity-80 cursor-pointer"
                >
                  0% Quartz Lock
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Crate BPM Scratchpad / Session Log */}
        <div className="lg:col-span-5 theme-card-glass rounded-2xl p-4 sm:p-6 lg:p-8 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-xl font-bold theme-heading mb-1">
                  Crate BPM Scratchpad
                </h2>
                <p className="text-sm theme-muted">
                  Tag vinyl sleeves or tracks while prepping a set and load any logged tempo straight into Deck A or Deck B
                </p>
              </div>
            </div>

            <form onSubmit={handleLogBpm} className="flex gap-2">
              <label htmlFor="bpm-track-note" className="sr-only">
                Track or record label note
              </label>
              <input
                id="bpm-track-note"
                type="text"
                value={trackNoteInput}
                onChange={(e) => setTrackNoteInput(e.target.value)}
                placeholder="Record / track name (e.g. White Label A1)..."
                className="min-w-0 flex-1 px-3.5 py-2.5 rounded-xl bg-white/85 dark:bg-black/45 border border-slate-900/15 dark:border-white/15 text-sm theme-heading placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-500 dark:focus:ring-white/40"
              />
              <button
                type="submit"
                disabled={!activeBpm}
                className="px-4 py-2.5 rounded-xl brand-btn-glass text-xs sm:text-sm font-bold shrink-0 cursor-pointer disabled:opacity-50"
              >
                Log BPM
              </button>
            </form>

            {bpmLog.length === 0 ? (
              <div className="theme-card-subtle rounded-xl p-5 text-center text-xs theme-muted">
                No tempos logged yet. Tap a track’s beat and save it here to compare records across your crate.
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[290px] overflow-y-auto pr-1">
                {bpmLog.map((item) => (
                  <div
                    key={item.id}
                    className="theme-card-subtle rounded-xl p-3 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-bold theme-heading truncate">
                        {item.label}
                      </div>
                      <div className="text-xs font-mono theme-muted">
                        <strong className="theme-body">{item.bpm} BPM</strong> · {item.genre}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setCustomSourceInput(String(item.bpm))}
                        title="Load as Source BPM"
                        className="px-2 py-1 rounded-lg bg-slate-900/8 dark:bg-white/10 text-[11px] font-semibold theme-heading hover:opacity-80 cursor-pointer"
                      >
                        → Source
                      </button>
                      <button
                        type="button"
                        onClick={() => setTargetBpmInput(String(item.bpm))}
                        title="Load as Target BPM"
                        className="px-2 py-1 rounded-lg bg-slate-900/8 dark:bg-white/10 text-[11px] font-semibold theme-heading hover:opacity-80 cursor-pointer"
                      >
                        → Target
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveLogItem(item.id)}
                        aria-label={`Remove ${item.label}`}
                        className="px-1.5 py-1 text-xs theme-muted hover:opacity-80 cursor-pointer"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {bpmLog.length > 0 && (
            <div className="pt-3 border-t border-slate-900/10 dark:border-white/10 flex justify-end">
              <button
                type="button"
                onClick={handleClearLog}
                className="text-xs theme-muted underline hover:opacity-80 cursor-pointer"
              >
                Clear Scratchpad
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Beat FX, Delay & Loop Subdivision Timing Reference */}
      {delayTimings.length > 0 && (
        <div className="theme-card-glass rounded-2xl p-4 sm:p-6 lg:p-8">
          <div className="mb-5">
            <h2 className="text-xl font-bold theme-heading mb-1">
              Beat FX, Delay &amp; Loop Timing Chart ({activeBpm} BPM)
            </h2>
            <p className="text-sm theme-muted">
              Exact millisecond and LFO Hertz subdivisions for mixer Beat FX, dub echo pedals, hardware samplers, and DAW reverb pre-delay
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-900/12 dark:border-white/12 text-xs font-bold uppercase tracking-wider theme-muted">
                  <th className="py-2.5 pr-4">Subdivision</th>
                  <th className="py-2.5 px-4">Straight</th>
                  <th className="py-2.5 px-4">Dotted (1.5×)</th>
                  <th className="py-2.5 px-4">Triplet (2/3×)</th>
                  <th className="py-2.5 pl-4">LFO Cycle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-900/8 dark:divide-white/8 font-mono">
                {delayTimings.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-900/4 dark:hover:bg-white/4">
                    <td className="py-3 pr-4 font-sans font-bold theme-heading">
                      {row.label}
                    </td>
                    <td className="py-3 px-4 theme-body font-semibold">
                      {row.straightMs} ms
                    </td>
                    <td className="py-3 px-4 theme-muted">{row.dottedMs} ms</td>
                    <td className="py-3 px-4 theme-muted">{row.tripletMs} ms</td>
                    <td className="py-3 pl-4 theme-muted">{row.hz} Hz</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
