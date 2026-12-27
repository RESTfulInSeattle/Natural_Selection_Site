import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  slugifyMediaSegment,
  buildUploadStoragePlan,
  normalizeCustomTrack,
  getCustomTracks,
  upsertCustomTrack,
  removeCustomTrack,
  resetDynamicCatalogCache,
} from '@/lib/dynamicCatalogStore';

describe('dynamicCatalogStore', () => {
  let tempDir;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ns-catalog-'));
    process.env.MEDIA_CATALOG_FILE = path.join(tempDir, 'custom-tracks.json');
    delete process.env.AWS_ACCESS_KEY_ID;
    delete process.env.AWS_SECRET_ACCESS_KEY;
    resetDynamicCatalogCache();
  });

  afterEach(() => {
    delete process.env.MEDIA_CATALOG_FILE;
    delete process.env.AWS_ACCESS_KEY_ID;
    delete process.env.AWS_SECRET_ACCESS_KEY;
    vi.restoreAllMocks();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('slugifies media segments and plans canonical S3 keys across sections', () => {
    expect(slugifyMediaSegment("What You're Feelin' (2026)! ")).toBe('what-youre-feelin-2026');

    const mixPlan = buildUploadStoragePlan({
      title: 'Emerald City Sessions',
      sourceSection: 'clayton-mixes',
      genre: 'Drum & Bass',
    });
    expect(mixPlan.bucket).toBe('natural-selection-media');
    expect(mixPlan.mp3Key).toBe(
      'clayton-the-chemist/dj-mixes/drum-and-bass/emerald-city-sessions/audio.mp3'
    );
    expect(mixPlan.artworkKey).toBe(
      'clayton-the-chemist/dj-mixes/drum-and-bass/emerald-city-sessions/artwork.jpg'
    );

    const albumTrackPlan = buildUploadStoragePlan({
      title: 'Midnight Groove',
      sourceSection: 'music',
      collectionTitle: 'Soul Horizon',
      trackNumber: 3,
      artworkExtension: 'png',
    });
    expect(albumTrackPlan.mp3Key).toBe('music/albums/soul-horizon/03-midnight-groove.mp3');
    expect(albumTrackPlan.artworkKey).toBe('music/albums/soul-horizon/artwork.png');

    const cfPlan = buildUploadStoragePlan({
      title: 'Episode 5 Side A',
      sourceSection: 'clayton-and-fulcrum-mixes',
    });
    expect(cfPlan.bucket).toBe('natural-selection-media');
    expect(cfPlan.mp3Key).toBe('clayton-and-fulcrum/dj-mixes/episode-5-side-a/audio.mp3');

    const videoPlan = buildUploadStoragePlan({
      title: 'Live Club Session',
      sourceSection: 'videos',
      mediaKind: 'video',
      genre: 'House',
      videoExtension: 'mp4',
    });
    expect(videoPlan.mediaKind).toBe('video');
    expect(videoPlan.videoKey).toBe('videos/house/live-club-session/video.mp4');
    expect(videoPlan.artworkKey).toBe('videos/house/live-club-session/poster.jpg');

    const normalizedVideo = normalizeCustomTrack({
      mediaKind: 'video',
      mixTitle: 'Live Club Session',
      sourceSection: 'videos',
      videoUrl: 'https://media.naturalselectionmusic.com/videos/house/live-club-session/video.mp4',
      artworkUrl: 'https://media.naturalselectionmusic.com/videos/house/live-club-session/poster.jpg',
    });
    expect(normalizedVideo.mediaKind).toBe('video');
    expect(normalizedVideo.mediaType).toBe('video');

    expect(() =>
      buildUploadStoragePlan({
        title: 'Bad Bucket',
        bucketOverride: 'unauthorized-bucket',
      })
    ).toThrow('not in the allowed S3 buckets list');
  });

  it('validates, upserts, persists, caches, and removes custom tracks locally and via S3', async () => {
    expect(() => normalizeCustomTrack(null)).toThrow('Track metadata is required');
    expect(() => normalizeCustomTrack({ mixTitle: '' })).toThrow('Track title is required');
    expect(() => normalizeCustomTrack({ mixTitle: 'Test', mp3Url: 'bad' })).toThrow('Valid MP3 URL');
    expect(() =>
      normalizeCustomTrack({
        mixTitle: 'Test',
        mp3Url: 'https://example.com/a.mp3',
        artworkUrl: 'bad',
      })
    ).toThrow('Valid JPG/Artwork URL');

    const saved = await upsertCustomTrack({
      mixTitle: 'Sunset Rooftop Mix',
      artistName: 'Clayton The Chemist',
      genre: 'House',
      sourceSection: 'clayton-mixes',
      trackNumber: 1,
      releaseYear: 2026,
      mp3Url: 'https://natural-selection-media.s3.us-west-2.amazonaws.com/test/audio.mp3',
      artworkUrl: 'https://natural-selection-media.s3.us-west-2.amazonaws.com/test/artwork.jpg',
      externalLinks: {
        spotify: 'https://open.spotify.com/track/123',
        invalid: 'javascript:alert(1)',
      },
    });

    expect(saved.storage).toBe('file');
    expect(saved.track.id).toBe('clayton-mixes-sunset-rooftop-mix');
    expect(saved.track.externalLinks).toEqual({ spotify: 'https://open.spotify.com/track/123' });

    // Update existing track
    const updated = await upsertCustomTrack({
      id: saved.track.id,
      mixTitle: 'Sunset Rooftop Mix (VIP)',
      sourceSection: 'clayton-mixes',
      mp3Url: saved.track.mp3Url,
      artworkUrl: saved.track.artworkUrl,
    });
    expect(updated.tracks).toHaveLength(1);
    expect(updated.track.mixTitle).toBe('Sunset Rooftop Mix (VIP)');

    // Reload from disk after cache reset
    resetDynamicCatalogCache();
    const loaded = await getCustomTracks();
    expect(loaded.tracks).toHaveLength(1);
    expect(loaded.tracks[0].mixTitle).toBe('Sunset Rooftop Mix (VIP)');

    // Remove
    const removed = await removeCustomTrack(saved.track.id);
    expect(removed.removed.id).toBe(saved.track.id);
    expect(removed.tracks).toHaveLength(0);

    // S3 persistence path
    process.env.AWS_ACCESS_KEY_ID = 'AKIAEXAMPLE';
    process.env.AWS_SECRET_ACCESS_KEY = 'SECRETEXAMPLE';
    resetDynamicCatalogCache();

    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce({ ok: false, status: 404 }) // initial getS3Json
      .mockResolvedValueOnce({ ok: true, status: 200 }); // putS3Json

    const s3Saved = await upsertCustomTrack({
      mixTitle: 'S3 Cloud Mix',
      sourceSection: 'dj-services',
      mp3Url: 'https://natural-selection-media.s3.us-west-2.amazonaws.com/dj/audio.mp3',
      artworkUrl: 'https://natural-selection-media.s3.us-west-2.amazonaws.com/dj/artwork.jpg',
    });
    expect(s3Saved.storage).toBe('s3');
  });
});
