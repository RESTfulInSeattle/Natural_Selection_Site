import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  formatMixTime,
  parseTimestampToSeconds,
  parseTracklistLine,
  normalizeCuePoints,
  getActiveCueIndex,
  getCueProgressPercent,
  normalizeWaveformData,
  fetchWaveformPeaks,
  generatePreviewWaveformPeaks,
  clearWaveformCache,
} from '@/lib/mixPlayerUtils';

describe('mixPlayerUtils', () => {
  beforeEach(() => {
    clearWaveformCache();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('formats mix timestamps cleanly for seconds, minutes, hours, and invalid values', () => {
    expect(formatMixTime(0)).toBe('0:00');
    expect(formatMixTime(65)).toBe('1:05');
    expect(formatMixTime(3661)).toBe('1:01:01');
    expect(formatMixTime(-5)).toBe('0:00');
    expect(formatMixTime(Number.NaN)).toBe('0:00');
    expect(formatMixTime(null)).toBe('0:00');
  });

  it('parses numeric and string timestamps into seconds and rejects invalid formats', () => {
    expect(parseTimestampToSeconds(0)).toBe(0);
    expect(parseTimestampToSeconds(125.5)).toBe(125.5);
    expect(parseTimestampToSeconds('00:00')).toBe(0);
    expect(parseTimestampToSeconds('14:22')).toBe(862);
    expect(parseTimestampToSeconds('[1:05:10]')).toBe(3910);
    expect(parseTimestampToSeconds('90')).toBe(90);

    expect(parseTimestampToSeconds(-1)).toBeNull();
    expect(parseTimestampToSeconds('14:75')).toBeNull();
    expect(parseTimestampToSeconds('1:75:00')).toBeNull();
    expect(parseTimestampToSeconds('invalid')).toBeNull();
    expect(parseTimestampToSeconds(null)).toBeNull();
  });

  it('parses timestamped tracklist lines with optional artist and record label', () => {
    expect(parseTracklistLine('00:00 Kerri Chandler - Rain [Nervous Records]')).toEqual({
      time: 0,
      artist: 'Kerri Chandler',
      title: 'Rain',
      label: 'Nervous Records',
    });
    expect(parseTracklistLine('[14:22] Deep Intro Breakdown')).toEqual({
      time: 862,
      artist: '',
      title: 'Deep Intro Breakdown',
      label: '',
    });
    expect(parseTracklistLine('No timestamp here')).toBeNull();
    expect(parseTracklistLine('')).toBeNull();
  });

  it('normalizes and sorts cue points from arrays or multi-line strings', () => {
    const fromArray = normalizeCuePoints([
      { time: '14:22', title: 'Track Two', artist: 'Artist B', recordLabel: 'Label B' },
      { startTime: 0, title: 'Opening Groove', artist: 'Artist A' },
      { time: 'bad', title: 'Ignored' },
      { time: 30, title: '' },
    ]);

    expect(fromArray).toHaveLength(2);
    expect(fromArray[0]).toMatchObject({
      index: 0,
      time: 0,
      timestamp: '0:00',
      title: 'Opening Groove',
      artist: 'Artist A',
    });
    expect(fromArray[1]).toMatchObject({
      index: 1,
      time: 862,
      timestamp: '14:22',
      title: 'Track Two',
      label: 'Label B',
    });

    const fromString = normalizeCuePoints(
      '05:00 Bicep - Glue [Ninja Tune]\n00:00 Moodymann - Shades of Jae'
    );
    expect(fromString).toHaveLength(2);
    expect(fromString[0].title).toBe('Shades of Jae');
    expect(fromString[1].title).toBe('Glue');
    expect(fromString[1].label).toBe('Ninja Tune');

    expect(normalizeCuePoints(null)).toEqual([]);
    expect(normalizeCuePoints(42)).toEqual([]);
  });

  it('computes active cue index and cue progress percentage', () => {
    const cues = normalizeCuePoints([
      { time: 0, title: 'Intro' },
      { time: 300, title: 'Mid' },
      { time: 900, title: 'Outro' },
    ]);

    expect(getActiveCueIndex(cues, 0)).toBe(0);
    expect(getActiveCueIndex(cues, 299)).toBe(0);
    expect(getActiveCueIndex(cues, 300)).toBe(1);
    expect(getActiveCueIndex(cues, 1200)).toBe(2);
    expect(getActiveCueIndex(cues, -1)).toBe(-1);
    expect(getActiveCueIndex([], 10)).toBe(-1);

    expect(getCueProgressPercent(300, 1200)).toBe(25);
    expect(getCueProgressPercent(1500, 1200)).toBeNull();
    expect(getCueProgressPercent(100, 0)).toBeNull();
  });

  it('normalizes and resamples waveform peak payloads', () => {
    const fromSchema = normalizeWaveformData(
      { version: 1, duration: 3600, bins: 4, peaks: [0.1, 0.5, 0.9, 0.4] },
      96
    );
    expect(fromSchema).toEqual({
      peaks: [0.1, 0.5, 0.9, 0.4],
      duration: 3600,
    });

    const resampled = normalizeWaveformData(
      Array.from({ length: 200 }, (_, i) => (i % 10) * 10),
      32
    );
    expect(resampled.peaks).toHaveLength(32);
    expect(Math.max(...resampled.peaks)).toBeLessThanOrEqual(1);
    expect(Math.min(...resampled.peaks)).toBeGreaterThanOrEqual(0.06);

    const fromDataField = normalizeWaveformData({ data: [0, 0, 0] }, 32);
    expect(fromDataField.peaks).toEqual([0.1, 0.1, 0.1]);

    expect(normalizeWaveformData(null)).toBeNull();
    expect(normalizeWaveformData({ peaks: [] })).toBeNull();
  });

  it('fetches, caches, and gracefully falls back on waveform.json requests', async () => {
    const fetchSpy = vi.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ version: 1, duration: 1800, peaks: [0.2, 0.8, 0.5] }),
    });

    const [first, second] = await Promise.all([
      fetchWaveformPeaks('https://media.naturalselectionmusic.com/test/waveform.json'),
      fetchWaveformPeaks('https://media.naturalselectionmusic.com/test/waveform.json'),
    ]);

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(first).toEqual({ peaks: [0.2, 0.8, 0.5], duration: 1800 });
    expect(second).toEqual(first);

    // Cached result should not re-fetch
    const third = await fetchWaveformPeaks(
      'https://media.naturalselectionmusic.com/test/waveform.json'
    );
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(third).toEqual(first);

    // 404 returns null without throwing
    fetchSpy.mockResolvedValueOnce({ ok: false, status: 404 });
    const missing = await fetchWaveformPeaks('https://media.naturalselectionmusic.com/404.json');
    expect(missing).toBeNull();

    // Network error returns null without throwing
    fetchSpy.mockRejectedValueOnce(new Error('Network down'));
    const failed = await fetchWaveformPeaks('https://media.naturalselectionmusic.com/err.json');
    expect(failed).toBeNull();

    expect(await fetchWaveformPeaks('')).toBeNull();
  });

  it('generates deterministic preview waveform peaks from a track seed', () => {
    const a1 = generatePreviewWaveformPeaks('just-do-you', 64);
    const a2 = generatePreviewWaveformPeaks('just-do-you', 64);
    const b1 = generatePreviewWaveformPeaks('winter-soulstice', 64);

    expect(a1).toHaveLength(64);
    expect(a1).toEqual(a2);
    expect(a1).not.toEqual(b1);
    expect(Math.min(...a1)).toBeGreaterThanOrEqual(0.12);
    expect(Math.max(...a1)).toBeLessThanOrEqual(0.98);
    expect(generatePreviewWaveformPeaks('')).toEqual([]);
  });
});
