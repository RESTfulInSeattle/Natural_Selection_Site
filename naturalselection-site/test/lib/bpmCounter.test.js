import { describe, it, expect } from 'vitest';
import {
  recordTapTimestamp,
  calculateTapMetrics,
  calculatePitchAdjustment,
  applyPitchPercent,
  getTempoMultipliers,
  getDelayTimings,
  classifyGenrePocket,
} from '@/lib/bpmCounter';

describe('bpmCounter library', () => {
  describe('recordTapTimestamp', () => {
    it('starts a sequence, appends monotonic taps, and ignores non-finite or duplicate timestamps', () => {
      expect(recordTapTimestamp([], NaN)).toEqual([]);
      const first = recordTapTimestamp([], 1000);
      expect(first).toEqual([1000]);

      // Duplicate or older timestamp ignored
      expect(recordTapTimestamp(first, 1000)).toEqual([1000]);
      expect(recordTapTimestamp(first, 950)).toEqual([1000]);

      const second = recordTapTimestamp(first, 1500);
      expect(second).toEqual([1000, 1500]);
    });

    it('resets sequence when gap exceeds resetTimeoutMs and enforces maxTaps cap', () => {
      const seq = [1000, 1500, 2000];
      // Gap of 3500ms > 3000ms default auto-resets
      expect(recordTapTimestamp(seq, 5500, 3000)).toEqual([5500]);

      // Disabled auto-reset (0) keeps previous history
      expect(recordTapTimestamp(seq, 5500, 0)).toEqual([1000, 1500, 2000, 5500]);

      // maxTaps cap trims oldest
      expect(recordTapTimestamp([1000, 1500, 2000], 2500, 3000, 3)).toEqual([
        1500,
        2000,
        2500,
      ]);
    });
  });

  describe('calculateTapMetrics', () => {
    it('handles empty and single-tap states cleanly', () => {
      expect(calculateTapMetrics([])).toEqual({
        tapCount: 0,
        bpm: null,
        roundedBpm: null,
        avgIntervalMs: null,
        stability: null,
        beatInBar: 0,
        barCount: 0,
        elapsedSeconds: 0,
      });

      expect(calculateTapMetrics([1000])).toEqual({
        tapCount: 1,
        bpm: null,
        roundedBpm: null,
        avgIntervalMs: null,
        stability: null,
        beatInBar: 1,
        barCount: 1,
        elapsedSeconds: 0,
      });
    });

    it('calculates exact OLS BPM, 100% stability, beatInBar, and barCount for steady 120 BPM taps', () => {
      // 500ms intervals = 120 BPM across 5 taps (entering bar 2, beat 1)
      const taps = [1000, 1500, 2000, 2500, 3000];
      const metrics = calculateTapMetrics(taps, 16);

      expect(metrics.tapCount).toBe(5);
      expect(metrics.bpm).toBe(120);
      expect(metrics.roundedBpm).toBe(120);
      expect(metrics.avgIntervalMs).toBe(500);
      expect(metrics.stability).toBe(100);
      expect(metrics.beatInBar).toBe(1);
      expect(metrics.barCount).toBe(2);
      expect(metrics.elapsedSeconds).toBe(2);
    });

    it('respects rolling windowSize and rejects out-of-bounds tempos', () => {
      // First two taps slow (1000ms = 60 BPM), last four taps at 150 BPM (400ms)
      const taps = [0, 1000, 2000, 2400, 2800, 3200];
      const rolling4 = calculateTapMetrics(taps, 4);
      expect(rolling4.bpm).toBe(150);

      // Too fast (> 300 BPM, e.g. 50ms interval = 1200 BPM)
      const tooFast = calculateTapMetrics([1000, 1050]);
      expect(tooFast.bpm).toBeNull();
    });
  });

  describe('calculatePitchAdjustment & applyPitchPercent', () => {
    it('computes pitch fader percentage, vinyl semitone shift, and deck range tiers', () => {
      // 125 -> 128 BPM = +2.40% (within ±6%)
      const match6 = calculatePitchAdjustment(125, 128);
      expect(match6.percent).toBe(2.4);
      expect(match6.formattedPercent).toBe('+2.40%');
      expect(match6.bpmDelta).toBe(3);
      expect(match6.recommendedRange).toBe('±6%');

      // 120 -> 128.4 BPM = +7.00% (Technics ±8%)
      expect(calculatePitchAdjustment(120, 128.4).recommendedRange).toBe(
        '±8% (Technics SL-1200)'
      );

      // 100 -> 109 BPM = +9.00% (±10%)
      expect(calculatePitchAdjustment(100, 109).recommendedRange).toBe('±10%');

      // 100 -> 114 BPM = +14.00% (±16%)
      expect(calculatePitchAdjustment(100, 114).recommendedRange).toBe('±16%');

      // 100 -> 130 BPM = +30.00% (±50% Wide)
      expect(calculatePitchAdjustment(100, 130).recommendedRange).toBe('±50% (Wide)');

      // 100 -> 170 BPM = +70.00% (Out of range)
      expect(calculatePitchAdjustment(100, 170).recommendedRange).toBe(
        'Out of standard pitch range'
      );

      expect(calculatePitchAdjustment(0, 128)).toBeNull();
      expect(calculatePitchAdjustment('abc', 128)).toBeNull();
    });

    it('applies pitch percentage to a source BPM', () => {
      const pitched = applyPitchPercent(120, 5);
      expect(pitched.pitchedBpm).toBe(126);
      expect(pitched.semitones).toBeGreaterThan(0.8);

      expect(applyPitchPercent(120, -100)).toBeNull();
      expect(applyPitchPercent(-10, 4)).toBeNull();
    });
  });

  describe('getTempoMultipliers, getDelayTimings & classifyGenrePocket', () => {
    it('returns tempo multipliers for cross-genre mixing', () => {
      expect(getTempoMultipliers(0)).toEqual([]);
      const mults = getTempoMultipliers(170);
      expect(mults.find((m) => m.id === 'half').bpm).toBe(85);
      expect(mults.find((m) => m.id === 'original').bpm).toBe(170);
      expect(mults.find((m) => m.id === 'double').bpm).toBe(340);
    });

    it('calculates straight, dotted, triplet ms and LFO Hz subdivisions', () => {
      expect(getDelayTimings(null)).toEqual([]);
      const delays = getDelayTimings(120);
      const quarter = delays.find((d) => d.id === '1-4');
      expect(quarter.straightMs).toBe(500);
      expect(quarter.dottedMs).toBe(750);
      expect(quarter.tripletMs).toBe(333.3);
      expect(quarter.hz).toBe(2);
    });

    it('classifies BPMs into genre pockets', () => {
      expect(classifyGenrePocket(null)).toBeNull();
      expect(classifyGenrePocket(62)).toMatch(/Ambient/i);
      expect(classifyGenrePocket(88)).toMatch(/Hip-Hop/i);
      expect(classifyGenrePocket(105)).toMatch(/Nu Funk/i);
      expect(classifyGenrePocket(116)).toMatch(/Disco/i);
      expect(classifyGenrePocket(124)).toMatch(/House/i);
      expect(classifyGenrePocket(132)).toMatch(/Techno/i);
      expect(classifyGenrePocket(140)).toMatch(/Dubstep/i);
      expect(classifyGenrePocket(160)).toMatch(/Footwork/i);
      expect(classifyGenrePocket(174)).toMatch(/Drum & Bass/i);
      expect(classifyGenrePocket(195)).toMatch(/Fast Core/i);
    });
  });
});
