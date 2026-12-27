'use client';

import { useRef } from 'react';
import { useAudioOptional } from '@/context/AudioContext';
import { buildEdgeDownloadUrl } from '@/data/mediaConfig';

export default function VideoPlayerCard({ video }) {
  const audioCtx = useAudioOptional();
  const { pauseTrack, isPlaying, recordVideoPlay, trackDownload } = audioCtx || {};
  const countedPlayRef = useRef(false);

  if (!video || !video.videoUrl) return null;

  const downloadHref = buildEdgeDownloadUrl(
    video.downloadUrl || video.videoUrl,
    `${video.mixTitle || 'video'}.mp4`
  );

  const handleVideoPlay = () => {
    // Pause background audio mix automatically when a video starts playing
    if (isPlaying) {
      pauseTrack?.();
    }
    if (!countedPlayRef.current) {
      countedPlayRef.current = true;
      recordVideoPlay?.(video);
    }
  };

  return (
    <div className="theme-card rounded-2xl p-4 sm:p-6 space-y-4 border border-slate-200/80 dark:border-white/10 overflow-hidden">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-700 dark:text-sky-300">
              HD Video
            </span>
            {video.genre && <span className="text-xs theme-muted">{video.genre}</span>}
            {video.releaseYear && (
              <span className="text-xs font-mono theme-muted">• {video.releaseYear}</span>
            )}
          </div>
          <h4 className="text-lg sm:text-xl font-bold theme-heading">{video.mixTitle}</h4>
          <p className="text-xs sm:text-sm font-semibold theme-muted">{video.artistName}</p>
          {video.description && (
            <p className="text-xs sm:text-sm theme-body mt-1.5 leading-relaxed">
              {video.description}
            </p>
          )}
        </div>

        {video.downloadable !== false && downloadHref && (
          <a
            href={downloadHref}
            onClick={() => trackDownload?.(video.id || video.videoUrl)}
            download={`${video.mixTitle}.mp4`}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2 rounded-xl text-xs font-semibold brand-btn-glass shrink-0 self-start"
            title="Free HD Video Download"
          >
            ⬇ Download Video
          </a>
        )}
      </div>

      <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-black shadow-lg border border-slate-200 dark:border-slate-800">
        <video
          src={video.videoUrl}
          poster={video.artworkUrl || undefined}
          controls
          playsInline
          preload="metadata"
          onPlay={handleVideoPlay}
          onEnded={() => {
            countedPlayRef.current = false;
          }}
          className="w-full h-full object-contain bg-black"
        >
          Your browser does not support HTML5 video playback.
        </video>
      </div>
    </div>
  );
}
