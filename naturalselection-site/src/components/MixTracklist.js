'use client';

import { useState, useMemo } from 'react';
import { normalizeCuePoints, getActiveCueIndex } from '@/lib/mixPlayerUtils';

export default function MixTracklist({
  cuePoints = null,
  currentTime = 0,
  isCurrent = false,
  isPlaying = false,
  onSelectCue,
  defaultExpanded = false,
}) {
  const cues = useMemo(() => normalizeCuePoints(cuePoints), [cuePoints]);
  const [expanded, setExpanded] = useState(defaultExpanded);

  if (cues.length === 0) return null;

  const activeIdx = isCurrent ? getActiveCueIndex(cues, currentTime) : -1;
  const activeCue = activeIdx >= 0 ? cues[activeIdx] : null;

  const handlePrevCue = () => {
    if (!onSelectCue) return;
    const prevIdx = activeIdx > 0 ? activeIdx - 1 : 0;
    onSelectCue(cues[prevIdx]);
  };

  const handleNextCue = () => {
    if (!onSelectCue) return;
    const nextIdx = activeIdx < cues.length - 1 ? activeIdx + 1 : cues.length - 1;
    onSelectCue(cues[nextIdx]);
  };

  return (
    <div
      className="mt-3 pt-3 border-t border-slate-200/70 dark:border-white/10"
      data-testid="mix-tracklist"
    >
      {/* Tracklist Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="inline-flex items-center gap-2 text-xs font-semibold theme-heading hover:opacity-80 transition-opacity cursor-pointer"
        >
          <span>Tracklist &amp; Cue Points</span>
          <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono bg-slate-900/8 dark:bg-white/10 theme-muted">
            {cues.length}
          </span>
          <span className="text-[10px] theme-muted" aria-hidden="true">
            {expanded ? '▲' : '▼'}
          </span>
        </button>

        <div className="flex items-center gap-1.5 min-w-0">
          {activeCue && (
            <span
              className="text-[11px] px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-700 dark:text-sky-300 font-medium truncate max-w-[200px] sm:max-w-[260px]"
              data-testid="active-cue-badge"
            >
              <span className="font-mono mr-1">{activeCue.timestamp}</span>
              {activeCue.title}
            </span>
          )}

          {cues.length > 1 && onSelectCue && (
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handlePrevCue}
                disabled={isCurrent && activeIdx <= 0}
                className="px-1.5 py-0.5 rounded text-[11px] font-medium theme-card-subtle theme-muted hover:theme-heading disabled:opacity-35 transition-colors cursor-pointer"
                title="Previous cue point"
                aria-label="Previous cue point"
              >
                ‹ Cue
              </button>
              <button
                type="button"
                onClick={handleNextCue}
                disabled={isCurrent && activeIdx >= cues.length - 1}
                className="px-1.5 py-0.5 rounded text-[11px] font-medium theme-card-subtle theme-muted hover:theme-heading disabled:opacity-35 transition-colors cursor-pointer"
                title="Next cue point"
                aria-label="Next cue point"
              >
                Cue ›
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Expandable Cue List */}
      {expanded && (
        <div
          className="mt-2.5 max-h-60 overflow-y-auto rounded-xl theme-card-subtle border border-slate-200/70 dark:border-white/10 divide-y divide-slate-200/60 dark:divide-white/10"
          role="list"
          aria-label="Timestamped mix tracklist"
        >
          {cues.map((cue, idx) => {
            const isActive = idx === activeIdx;
            return (
              <button
                key={cue.id}
                type="button"
                role="listitem"
                onClick={() => onSelectCue?.(cue)}
                aria-label={`Seek to ${cue.timestamp} - ${cue.artist ? `${cue.artist} - ` : ''}${cue.title}`}
                className={`w-full px-3 py-2 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-sky-500/12 dark:bg-sky-400/15'
                    : 'hover:bg-slate-900/5 dark:hover:bg-white/8'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <span
                    className={`font-mono text-[11px] px-1.5 py-0.5 rounded shrink-0 ${
                      isActive
                        ? 'bg-sky-600 text-white font-semibold'
                        : 'bg-slate-900/8 dark:bg-white/10 theme-muted'
                    }`}
                  >
                    {cue.timestamp}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-xs font-semibold truncate ${
                        isActive ? 'text-sky-700 dark:text-sky-300' : 'theme-heading'
                      }`}
                    >
                      {cue.title}
                    </p>
                    {(cue.artist || cue.label) && (
                      <p className="text-[11px] theme-muted truncate">
                        {cue.artist}
                        {cue.artist && cue.label ? ' · ' : ''}
                        {cue.label ? `[${cue.label}]` : ''}
                      </p>
                    )}
                  </div>
                </div>

                <span className="text-[11px] font-mono theme-muted shrink-0">
                  {isActive && isPlaying ? '▶ Playing' : 'Seek'}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
