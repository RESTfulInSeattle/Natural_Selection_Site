import { describe, it, expect, vi, afterEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import VideoPlayerCard from '@/components/VideoPlayerCard';
import ClaytonVideos from '@/components/ClaytonVideos';
import { AudioProvider } from '@/context/AudioContext';
import { buildEdgeDownloadUrl } from '@/data/mediaConfig';

describe('VideoPlayerCard, ClaytonVideos & CloudFront edge download URLs', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('appends ?download=1&filename=... on CloudFront URLs while leaving direct S3 URLs clean', () => {
    expect(buildEdgeDownloadUrl('')).toBe('');
    expect(
      buildEdgeDownloadUrl(
        'https://natural-selection-media.s3.us-west-2.amazonaws.com/music/test.mp3',
        'Test.mp3'
      )
    ).toBe('https://natural-selection-media.s3.us-west-2.amazonaws.com/music/test.mp3');

    expect(
      buildEdgeDownloadUrl(
        'https://media.naturalselectionmusic.com/videos/live-set/video.mp4',
        'Live Set.mp4'
      )
    ).toBe(
      'https://media.naturalselectionmusic.com/videos/live-set/video.mp4?download=1&filename=Live%20Set.mp4'
    );

    expect(
      buildEdgeDownloadUrl('https://d111111abcdef8.cloudfront.net/audio.mp3?v=1', 'Mix.mp3')
    ).toBe('https://d111111abcdef8.cloudfront.net/audio.mp3?v=1&download=1&filename=Mix.mp3');
  });

  it('renders VideoPlayerCard, records video play & download events, and renders inside ClaytonVideos', async () => {
    const events = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init = {}) => {
      if (String(url).includes('/api/media-catalog')) {
        return {
          ok: true,
          json: async () => ({
            tracks: [
              {
                id: 'videos-live-club-set',
                mediaKind: 'video',
                mediaType: 'video',
                sourceSection: 'videos',
                mixTitle: 'Live Rooftop Video Set',
                artistName: 'Clayton The Chemist',
                genre: 'Deep House Video',
                releaseYear: 2026,
                description: 'Recorded live in Seattle in 1080p.',
                videoUrl: 'https://media.naturalselectionmusic.com/videos/rooftop/video.mp4',
                artworkUrl: 'https://media.naturalselectionmusic.com/videos/rooftop/poster.jpg',
                downloadUrl: 'https://media.naturalselectionmusic.com/videos/rooftop/video.mp4',
                downloadable: true,
              },
            ],
          }),
        };
      }
      if (init.method === 'POST') {
        events.push(JSON.parse(init.body));
      }
      return { ok: true, json: async () => ({ activeListeners: 1, plays: {} }) };
    });

    const { container } = render(
      <AudioProvider>
        <ClaytonVideos />
      </AudioProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Direct HD Video Sets & Downloads')).toBeInTheDocument();
      expect(screen.getByText('Live Rooftop Video Set')).toBeInTheDocument();
    });

    const videoEl = container.querySelector('video');
    expect(videoEl).not.toBeNull();
    await act(async () => {
      fireEvent.play(videoEl);
      fireEvent.ended(videoEl);
    });

    const downloadLink = screen.getByRole('link', { name: /Download Video/i });
    expect(downloadLink.getAttribute('href')).toContain('download=1');
    await act(async () => {
      fireEvent.click(downloadLink);
    });

    await waitFor(() => {
      expect(events.some((e) => e.action === 'play' && e.trackId === 'videos-live-club-set')).toBe(
        true
      );
    });

    // Null guard check
    const { container: emptyContainer } = render(<VideoPlayerCard video={null} />);
    expect(emptyContainer.querySelector('video')).toBeNull();
  });
});
