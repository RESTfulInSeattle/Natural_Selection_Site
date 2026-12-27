import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  GET as authGet,
  POST as authPost,
  DELETE as authDelete,
} from '@/app/api/admin/auth/route';
import { POST as uploadUrlPost } from '@/app/api/admin/upload-url/route';
import {
  GET as tracksGet,
  POST as tracksPost,
  DELETE as tracksDelete,
} from '@/app/api/admin/tracks/route';
import { GET as adminStatsGet } from '@/app/api/admin/stats/route';
import { GET as publicCatalogGet } from '@/app/api/media-catalog/route';
import { ADMIN_COOKIE_NAME, createAdminSessionToken, resetAdminRateLimit } from '@/lib/adminAuth';
import { resetDynamicCatalogCache } from '@/lib/dynamicCatalogStore';
import { recordPlay, recordDownload, resetStatsStore } from '@/lib/audioStatsStore';

function authedRequest(url, { method = 'GET', body = null, token = null } = {}) {
  const headers = {};
  if (token) headers.cookie = `${ADMIN_COOKIE_NAME}=${token}`;
  if (body !== null) headers['Content-Type'] = 'application/json';
  return new Request(url, {
    method,
    headers,
    ...(body !== null ? { body: typeof body === 'string' ? body : JSON.stringify(body) } : {}),
  });
}

describe('Admin API Routes & Public Media Catalog Route', () => {
  let tempDir;

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ns-admin-routes-'));
    process.env.AUDIO_STATS_FILE = path.join(tempDir, 'stats.json');
    process.env.MEDIA_CATALOG_FILE = path.join(tempDir, 'catalog.json');
    process.env.AUDIO_STATS_DISABLE_S3 = '1';
    process.env.ADMIN_PASSWORD = 'correct-horse-battery';
    process.env.ADMIN_USERNAME = 'dave';
    process.env.AWS_ACCESS_KEY_ID = 'AKIAIOSFODNN7EXAMPLE';
    process.env.AWS_SECRET_ACCESS_KEY = 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY';
    process.env.AWS_REGION = 'us-west-2';
    resetAdminRateLimit();
    resetDynamicCatalogCache();
    resetStatsStore();
  });

  afterEach(() => {
    delete process.env.AUDIO_STATS_FILE;
    delete process.env.MEDIA_CATALOG_FILE;
    delete process.env.AUDIO_STATS_DISABLE_S3;
    delete process.env.ADMIN_PASSWORD;
    delete process.env.ADMIN_USERNAME;
    delete process.env.AWS_ACCESS_KEY_ID;
    delete process.env.AWS_SECRET_ACCESS_KEY;
    vi.restoreAllMocks();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('authenticates admin login, checks session status, and signs out', async () => {
    const initialRes = await authGet(authedRequest('http://localhost:3000/api/admin/auth'));
    const initialJson = await initialRes.json();
    expect(initialJson.authenticated).toBe(false);
    expect(initialJson.authConfigured).toBe(true);
    expect(initialJson.s3Configured).toBe(true);

    // Wrong password
    const badRes = await authPost(
      authedRequest('http://localhost:3000/api/admin/auth', {
        method: 'POST',
        body: { username: 'dave', password: 'wrong' },
      })
    );
    expect(badRes.status).toBe(401);

    // Valid login
    const okRes = await authPost(
      authedRequest('http://localhost:3000/api/admin/auth', {
        method: 'POST',
        body: { username: 'dave', password: 'correct-horse-battery' },
      })
    );
    expect(okRes.status).toBe(200);
    expect((await okRes.json()).authenticated).toBe(true);
    expect(okRes.headers.get('set-cookie')).toContain(ADMIN_COOKIE_NAME);

    const token = createAdminSessionToken();
    const authedStatus = await authGet(
      authedRequest('http://localhost:3000/api/admin/auth', { token })
    );
    expect((await authedStatus.json()).authenticated).toBe(true);

    const logoutRes = await authDelete();
    expect(logoutRes.status).toBe(200);
  });

  it('generates presigned S3 upload URLs for MP3 and JPG files and rejects unauthorized calls', async () => {
    const unauth = await uploadUrlPost(
      authedRequest('http://localhost:3000/api/admin/upload-url', {
        method: 'POST',
        body: { title: 'Test' },
      })
    );
    expect(unauth.status).toBe(401);

    const token = createAdminSessionToken();

    // Rejects invalid content type
    const badType = await uploadUrlPost(
      authedRequest('http://localhost:3000/api/admin/upload-url', {
        method: 'POST',
        token,
        body: {
          title: 'Test Mix',
          mp3ContentType: 'text/plain',
          artworkContentType: 'image/jpeg',
        },
      })
    );
    expect(badType.status).toBe(400);

    // Valid presigned request
    const okRes = await uploadUrlPost(
      authedRequest('http://localhost:3000/api/admin/upload-url', {
        method: 'POST',
        token,
        body: {
          title: 'Puget Sound Sunset',
          sourceSection: 'clayton-mixes',
          genre: 'House',
          mp3FileName: 'sunset.mp3',
          mp3ContentType: 'audio/mpeg',
          artworkFileName: 'cover.jpg',
          artworkContentType: 'image/jpeg',
        },
      })
    );
    expect(okRes.status).toBe(200);
    const data = await okRes.json();
    expect(data.bucket).toBe('natural-selection-media');
    expect(data.mp3.uploadUrl).toContain('X-Amz-Signature=');
    expect(data.artwork.uploadUrl).toContain('X-Amz-Signature=');
    expect(data.mp3.publicUrl).toContain('puget-sound-sunset/audio.mp3');

    // Video presigned upload request
    const videoRes = await uploadUrlPost(
      authedRequest('http://localhost:3000/api/admin/upload-url', {
        method: 'POST',
        token,
        body: {
          title: 'Seattle Rooftop Live Video',
          sourceSection: 'videos',
          mediaKind: 'video',
          genre: 'House',
          mediaFileName: 'rooftop.mp4',
          mediaContentType: 'video/mp4',
          artworkFileName: 'poster.jpg',
          artworkContentType: 'image/jpeg',
        },
      })
    );
    expect(videoRes.status).toBe(200);
    const videoData = await videoRes.json();
    expect(videoData.mediaKind).toBe('video');
    expect(videoData.media.publicUrl).toContain('videos/house/seattle-rooftop-live-video/video.mp4');

    const badVideoType = await uploadUrlPost(
      authedRequest('http://localhost:3000/api/admin/upload-url', {
        method: 'POST',
        token,
        body: {
          title: 'Bad Video',
          mediaKind: 'video',
          mediaContentType: 'audio/mpeg',
          artworkContentType: 'image/jpeg',
        },
      })
    );
    expect(badVideoType.status).toBe(400);
  });

  it('creates, lists, exposes publicly, compiles stats, and deletes custom tracks', async () => {
    // Disable AWS keys so dynamicCatalogStore uses temp file instead of network S3
    delete process.env.AWS_ACCESS_KEY_ID;
    delete process.env.AWS_SECRET_ACCESS_KEY;

    const token = createAdminSessionToken();

    // Reject unauthenticated track POST
    expect(
      (
        await tracksPost(
          authedRequest('http://localhost:3000/api/admin/tracks', {
            method: 'POST',
            body: {},
          })
        )
      ).status
    ).toBe(401);

    const createRes = await tracksPost(
      authedRequest('http://localhost:3000/api/admin/tracks', {
        method: 'POST',
        token,
        body: {
          mixTitle: 'Seattle Midnight Funk',
          artistName: 'Clayton The Chemist',
          genre: 'Funk & Soul',
          sourceSection: 'clayton-mixes',
          mp3Url: 'https://natural-selection-media.s3.us-west-2.amazonaws.com/funk/audio.mp3',
          artworkUrl: 'https://natural-selection-media.s3.us-west-2.amazonaws.com/funk/artwork.jpg',
        },
      })
    );
    expect(createRes.status).toBe(201);
    const created = await createRes.json();
    const newId = created.track.id;

    // Public catalog endpoint returns the new track
    const pubRes = await publicCatalogGet();
    const pubData = await pubRes.json();
    expect(pubData.tracks.some((t) => t.id === newId)).toBe(true);

    // Admin list tracks
    const listRes = await tracksGet(
      authedRequest('http://localhost:3000/api/admin/tracks', { token })
    );
    expect((await listRes.json()).tracks).toHaveLength(1);

    // Record plays and downloads, then query /api/admin/stats
    await recordPlay(newId, 'listener-1');
    await recordPlay('just-do-you', 'listener-2');
    await recordDownload(newId);

    const statsUnauth = await adminStatsGet(
      authedRequest('http://localhost:3000/api/admin/stats')
    );
    expect(statsUnauth.status).toBe(401);

    const statsRes = await adminStatsGet(
      authedRequest('http://localhost:3000/api/admin/stats', { token })
    );
    expect(statsRes.status).toBe(200);
    const statsJson = await statsRes.json();
    expect(statsJson.summary.totalPlays).toBe(2);
    expect(statsJson.summary.totalDownloads).toBe(1);
    expect(statsJson.summary.activeListeners).toBe(2);
    expect(statsJson.summary.customUploadedTracks).toBe(1);
    expect(statsJson.dailySeries).toHaveLength(14);

    // Delete custom track (also test missing id error & deleteFiles=1 S3 deletion branch)
    const missingIdRes = await tracksDelete(
      authedRequest('http://localhost:3000/api/admin/tracks', { method: 'DELETE', token })
    );
    expect(missingIdRes.status).toBe(400);

    const unauthDel = await tracksDelete(
      authedRequest(`http://localhost:3000/api/admin/tracks?id=${encodeURIComponent(newId)}`, {
        method: 'DELETE',
      })
    );
    expect(unauthDel.status).toBe(401);

    const unauthGet = await tracksGet(authedRequest('http://localhost:3000/api/admin/tracks'));
    expect(unauthGet.status).toBe(401);

    const badJsonPost = await tracksPost(
      authedRequest('http://localhost:3000/api/admin/tracks', {
        method: 'POST',
        token,
        body: 'invalid-json',
      })
    );
    expect(badJsonPost.status).toBe(400);

    const invalidTrackPost = await tracksPost(
      authedRequest('http://localhost:3000/api/admin/tracks', {
        method: 'POST',
        token,
        body: { mixTitle: '' },
      })
    );
    expect(invalidTrackPost.status).toBe(400);

    // Re-save with s3Bucket + mp3Key + artworkKey and test deleteFiles=1
    await tracksPost(
      authedRequest('http://localhost:3000/api/admin/tracks', {
        method: 'POST',
        token,
        body: {
          id: newId,
          mixTitle: 'Seattle Midnight Funk',
          artistName: 'Clayton The Chemist',
          genre: 'Funk & Soul',
          sourceSection: 'clayton-mixes',
          mp3Url: 'https://natural-selection-media.s3.us-west-2.amazonaws.com/funk/audio.mp3',
          artworkUrl: 'https://natural-selection-media.s3.us-west-2.amazonaws.com/funk/artwork.jpg',
          s3Bucket: 'natural-selection-media',
          mp3Key: 'funk/audio.mp3',
          artworkKey: 'funk/artwork.jpg',
        },
      })
    );

    process.env.AWS_ACCESS_KEY_ID = 'AKIAIOSFODNN7EXAMPLE';
    process.env.AWS_SECRET_ACCESS_KEY = 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY';
    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          tracks: [
            {
              id: newId,
              mixTitle: 'Seattle Midnight Funk',
              mp3Url: 'https://natural-selection-media.s3.us-west-2.amazonaws.com/funk/audio.mp3',
              artworkUrl: 'https://natural-selection-media.s3.us-west-2.amazonaws.com/funk/artwork.jpg',
              s3Bucket: 'natural-selection-media',
              mp3Key: 'funk/audio.mp3',
              artworkKey: 'funk/artwork.jpg',
            },
          ],
        }),
      })
      .mockResolvedValueOnce({ ok: true, status: 200 }) // putS3Json
      .mockResolvedValueOnce({ ok: true, status: 204 }) // delete mp3
      .mockResolvedValueOnce({ ok: true, status: 204 }); // delete artwork

    const delRes = await tracksDelete(
      authedRequest(
        `http://localhost:3000/api/admin/tracks?id=${encodeURIComponent(newId)}&deleteFiles=1`,
        {
          method: 'DELETE',
          token,
        }
      )
    );
    expect(delRes.status).toBe(200);
    expect((await delRes.json()).tracks).toHaveLength(0);
  });

  it('covers edge cases in admin auth and upload-url routes (unconfigured, rate-limit, validation)', async () => {
    const token = createAdminSessionToken();

    // upload-url validation branches
    expect(
      (
        await uploadUrlPost(
          authedRequest('http://localhost:3000/api/admin/upload-url', {
            method: 'POST',
            token,
            body: 'not-json',
          })
        )
      ).status
    ).toBe(400);

    expect(
      (
        await uploadUrlPost(
          authedRequest('http://localhost:3000/api/admin/upload-url', {
            method: 'POST',
            token,
            body: { title: '' },
          })
        )
      ).status
    ).toBe(400);

    expect(
      (
        await uploadUrlPost(
          authedRequest('http://localhost:3000/api/admin/upload-url', {
            method: 'POST',
            token,
            body: {
              title: 'Valid Title',
              mp3ContentType: 'audio/mpeg',
              artworkContentType: 'application/pdf',
            },
          })
        )
      ).status
    ).toBe(400);

    expect(
      (
        await uploadUrlPost(
          authedRequest('http://localhost:3000/api/admin/upload-url', {
            method: 'POST',
            token,
            body: {
              title: 'Valid Title',
              bucket: 'disallowed-bucket',
              mp3ContentType: 'audio/mpeg',
              artworkContentType: 'image/png',
            },
          })
        )
      ).status
    ).toBe(400);

    // Missing S3 config -> 503
    delete process.env.AWS_ACCESS_KEY_ID;
    expect(
      (
        await uploadUrlPost(
          authedRequest('http://localhost:3000/api/admin/upload-url', {
            method: 'POST',
            token,
            body: { title: 'Test' },
          })
        )
      ).status
    ).toBe(503);

    // Auth route: malformed JSON, rate limit, and unconfigured password
    expect(
      (
        await authPost(
          authedRequest('http://localhost:3000/api/admin/auth', {
            method: 'POST',
            body: 'bad-json',
          })
        )
      ).status
    ).toBe(400);

    for (let i = 0; i < 8; i += 1) {
      await authPost(
        authedRequest('http://localhost:3000/api/admin/auth', {
          method: 'POST',
          body: { password: 'wrong' },
        })
      );
    }
    const rateLimited = await authPost(
      authedRequest('http://localhost:3000/api/admin/auth', {
        method: 'POST',
        body: { password: 'wrong' },
      })
    );
    expect(rateLimited.status).toBe(429);

    delete process.env.ADMIN_PASSWORD;
    const unconfAuth = await authPost(
      authedRequest('http://localhost:3000/api/admin/auth', {
        method: 'POST',
        body: { password: 'any' },
      })
    );
    expect(unconfAuth.status).toBe(503);
  });
});
