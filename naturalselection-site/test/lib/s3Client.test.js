import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  encodeRfc3986,
  encodeS3KeyForUri,
  formatAmzDates,
  getS3Config,
  buildPublicObjectUrl,
  createPresignedS3Url,
  signS3Request,
  putS3Json,
  putS3JsonWithMeta,
  getS3Json,
  getS3JsonWithMeta,
  deleteS3Object,
} from '@/lib/s3Client';

describe('s3Client SigV4 utilities', () => {
  const savedEnv = {};

  beforeEach(() => {
    for (const k of [
      'AWS_ACCESS_KEY_ID',
      'AWS_SECRET_ACCESS_KEY',
      'AWS_SESSION_TOKEN',
      'AWS_REGION',
      'AWS_S3_MEDIA_BUCKET',
      'AWS_S3_EXTRA_BUCKETS',
    ]) {
      savedEnv[k] = process.env[k];
    }
    process.env.AWS_ACCESS_KEY_ID = 'AKIAIOSFODNN7EXAMPLE';
    process.env.AWS_SECRET_ACCESS_KEY = 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY';
    process.env.AWS_REGION = 'us-west-2';
    process.env.AWS_S3_MEDIA_BUCKET = 'natural-selection-media';
    process.env.AWS_S3_EXTRA_BUCKETS = 'custom-bucket-1';
    delete process.env.AWS_SESSION_TOKEN;
  });

  afterEach(() => {
    for (const [k, v] of Object.entries(savedEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    vi.restoreAllMocks();
  });

  it('encodes RFC3986 URI segments and builds public S3 URLs', () => {
    expect(encodeRfc3986("What You're (Feelin')!")).toBe('What%20You%27re%20%28Feelin%27%29%21');
    expect(encodeS3KeyForUri('/clayton-the-chemist/dj-mixes/Test Mix/audio.mp3')).toBe(
      'clayton-the-chemist/dj-mixes/Test%20Mix/audio.mp3'
    );

    const cfg = getS3Config();
    expect(cfg.configured).toBe(true);
    expect(cfg.allowedBuckets).toContain('natural-selection-media');
    expect(cfg.allowedBuckets).toContain('custom-bucket-1');

    const url = buildPublicObjectUrl('natural-selection-media', 'us-west-2', 'music/test/audio.mp3');
    expect(url).toBe('https://media.naturalselectionmusic.com/music/test/audio.mp3');

    const secondaryUrl = buildPublicObjectUrl('custom-bucket-1', 'us-west-2', 'music/test/audio.mp3');
    expect(secondaryUrl).toBe('https://custom-bucket-1.s3.us-west-2.amazonaws.com/music/test/audio.mp3');
  });

  it('generates deterministic AWS SigV4 presigned PUT URLs and signed REST requests', () => {
    const fixedDate = new Date('2026-12-24T12:00:00Z');
    const dates = formatAmzDates(fixedDate);
    expect(dates.amzDate).toBe('20261224T120000Z');
    expect(dates.dateStamp).toBe('20261224');

    process.env.AWS_SESSION_TOKEN = 'temp-session-token';
    const presigned = createPresignedS3Url({
      method: 'PUT',
      bucket: 'natural-selection-media',
      key: 'clayton-the-chemist/dj-mixes/house/deep-cut/audio.mp3',
      contentType: 'audio/mpeg',
      cacheControl: 'public, max-age=31536000, immutable',
      expiresIn: 1800,
      now: fixedDate,
    });

    expect(presigned.uploadUrl).toContain('X-Amz-Algorithm=AWS4-HMAC-SHA256');
    expect(presigned.uploadUrl).toContain('X-Amz-SignedHeaders=cache-control%3Bcontent-type%3Bhost');
    expect(presigned.uploadUrl).toContain('X-Amz-Security-Token=temp-session-token');
    expect(presigned.uploadUrl).toContain('X-Amz-Signature=');
    expect(presigned.headers['Content-Type']).toBe('audio/mpeg');
    expect(presigned.publicUrl).toContain('deep-cut/audio.mp3');

    const signedReq = signS3Request({
      method: 'PUT',
      bucket: 'natural-selection-media',
      key: '_catalog/custom-tracks.json',
      body: '{"tracks":[]}',
      contentType: 'application/json',
      cacheControl: 'no-cache',
      now: fixedDate,
    });

    expect(signedReq.headers.Authorization).toContain('AWS4-HMAC-SHA256 Credential=');
    expect(signedReq.headers['x-amz-security-token']).toBe('temp-session-token');
  });

  it('throws when credentials or key are missing', () => {
    delete process.env.AWS_ACCESS_KEY_ID;
    expect(() =>
      createPresignedS3Url({ bucket: 'natural-selection-media', key: 'a.mp3' })
    ).toThrow('AWS credentials are not configured');
    expect(() => signS3Request({ key: 'a.json' })).toThrow('AWS credentials are not configured');

    process.env.AWS_ACCESS_KEY_ID = 'AKIAIOSFODNN7EXAMPLE';
    expect(() => createPresignedS3Url({ bucket: 'natural-selection-media', key: '' })).toThrow(
      'S3 bucket and key are required'
    );
  });

  it('puts, gets, and deletes JSON objects in S3 via fetch', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce({ ok: true, status: 200 })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ tracks: [{ id: 't1' }] }),
      })
      .mockResolvedValueOnce({ ok: false, status: 404 })
      .mockResolvedValueOnce({ ok: true, status: 204 })
      .mockResolvedValueOnce({ ok: false, status: 500 })
      .mockResolvedValueOnce({ ok: false, status: 500 })
      .mockResolvedValueOnce({ ok: false, status: 500 });

    await expect(
      putS3Json({ bucket: 'natural-selection-media', key: '_catalog/test.json', data: { ok: true } })
    ).resolves.toBe(true);

    const data = await getS3Json({ bucket: 'natural-selection-media', key: '_catalog/test.json' });
    expect(data).toEqual({ tracks: [{ id: 't1' }] });

    const missing = await getS3Json({ bucket: 'natural-selection-media', key: '_catalog/missing.json' });
    expect(missing).toBeNull();

    await expect(
      deleteS3Object({ bucket: 'natural-selection-media', key: '_catalog/test.json' })
    ).resolves.toBe(true);

    await expect(
      putS3Json({ bucket: 'natural-selection-media', key: 'err.json', data: {} })
    ).rejects.toThrow('S3 PUT');
    await expect(
      getS3Json({ bucket: 'natural-selection-media', key: 'err.json' })
    ).rejects.toThrow('S3 GET');
    await expect(
      deleteS3Object({ bucket: 'natural-selection-media', key: 'err.json' })
    ).rejects.toThrow('S3 DELETE');

    expect(fetchSpy).toHaveBeenCalledTimes(7);
  });

  it('supports conditional If-Match / If-None-Match headers and reports 412 CAS conflicts', async () => {
    const fixedDate = new Date('2026-12-28T12:00:00Z');
    const condSigned = signS3Request({
      method: 'PUT',
      bucket: 'natural-selection-media',
      key: '_analytics/audio-stats.json',
      body: '{"plays":{}}',
      contentType: 'application/json',
      ifMatch: '"etag-v1"',
      now: fixedDate,
    });
    expect(condSigned.headers['If-Match']).toBe('"etag-v1"');
    expect(condSigned.headers.Authorization).toContain('SignedHeaders=content-type;host;if-match;');

    const createSigned = signS3Request({
      method: 'PUT',
      bucket: 'natural-selection-media',
      key: '_analytics/audio-stats.json',
      body: '{"plays":{}}',
      ifNoneMatch: '*',
      now: fixedDate,
    });
    expect(createSigned.headers['If-None-Match']).toBe('*');

    vi.spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers({ etag: '"etag-v1"' }),
        json: async () => ({ plays: { 'the-soul-purpose-1': 1 } }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 412,
        headers: new Headers(),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        headers: new Headers({ etag: '"etag-v2"' }),
      });

    const getMeta = await getS3JsonWithMeta({
      bucket: 'natural-selection-media',
      key: '_analytics/audio-stats.json',
    });
    expect(getMeta).toEqual({
      data: { plays: { 'the-soul-purpose-1': 1 } },
      etag: '"etag-v1"',
      exists: true,
      hasHeaders: true,
    });

    await expect(
      putS3JsonWithMeta({
        bucket: 'natural-selection-media',
        key: '_analytics/audio-stats.json',
        data: { plays: {} },
        ifMatch: '"stale-etag"',
      })
    ).rejects.toMatchObject({ status: 412, isPreconditionFailed: true });

    const putMeta = await putS3JsonWithMeta({
      bucket: 'natural-selection-media',
      key: '_analytics/audio-stats.json',
      data: { plays: { 'the-soul-purpose-1': 2 } },
      ifMatch: '"etag-v1"',
    });
    expect(putMeta).toEqual({ ok: true, etag: '"etag-v2"', hasHeaders: true });
  });
});
