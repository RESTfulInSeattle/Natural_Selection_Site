import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  getTrackAnalyticsId,
  formatCompactCount,
  formatPlayCount,
  formatListenerLabel,
  formatListenDuration,
  createListenerSessionId,
} from '@/lib/audioStats';

describe('audioStats client helpers', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('extracts track analytics id from id or mp3Url', () => {
    expect(getTrackAnalyticsId(null)).toBeNull();
    expect(getTrackAnalyticsId({})).toBeNull();
    expect(getTrackAnalyticsId({ id: '  ' })).toBeNull();
    expect(getTrackAnalyticsId({ id: 'just-do-you', mp3Url: 'https://x.com/a.mp3' })).toBe('just-do-you');
    expect(getTrackAnalyticsId({ mp3Url: 'https://x.com/a.mp3' })).toBe('https://x.com/a.mp3');
  });

  it('formats compact counts and labels cleanly', () => {
    expect(formatCompactCount(0)).toBe('0');
    expect(formatCompactCount(-5)).toBe('0');
    expect(formatCompactCount(42)).toBe('42');
    expect(formatCompactCount(1000)).toBe('1K');
    expect(formatCompactCount(1250)).toBe('1.3K');
    expect(formatCompactCount(1_500_000)).toBe('1.5M');
    expect(formatCompactCount(2_000_000)).toBe('2M');

    expect(formatPlayCount(0)).toBe('0 plays');
    expect(formatPlayCount(1)).toBe('1 play');
    expect(formatPlayCount(12)).toBe('12 plays');
    expect(formatPlayCount(1500)).toBe('1.5K plays');

    expect(formatListenerLabel(0)).toBe('0 listening');
    expect(formatListenerLabel(3)).toBe('3 listening');

    expect(formatListenDuration(0)).toBe('0s');
    expect(formatListenDuration(45)).toBe('45s');
    expect(formatListenDuration(150)).toBe('2m');
    expect(formatListenDuration(3720)).toBe('1h 2m');
  });

  it('creates unique listener session ids with and without crypto.randomUUID', () => {
    const id1 = createListenerSessionId();
    expect(typeof id1).toBe('string');
    expect(id1.length).toBeGreaterThan(5);

    const originalCrypto = globalThis.crypto;
    Object.defineProperty(globalThis, 'crypto', {
      value: undefined,
      configurable: true,
    });
    const fallbackId = createListenerSessionId();
    expect(fallbackId.startsWith('ns-')).toBe(true);
    Object.defineProperty(globalThis, 'crypto', {
      value: originalCrypto,
      configurable: true,
    });
  });
});
