#!/usr/bin/env node
/**
 * Generate a pre-computed `waveform.json` peak file for an MP3/WAV audio file
 * matching the Natural Selection S3 media schema:
 *   { version: 1, duration: <seconds>, bins: <number>, peaks: [0.0..1.0] }
 *
 * Usage:
 *   node scripts/generate-waveform.mjs <input-audio-file> [output-json-file] [--bins=240]
 *
 * Requires `ffmpeg` on PATH.
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

function parseArgs(argv) {
  const positional = [];
  let bins = 240;

  for (const arg of argv.slice(2)) {
    if (arg.startsWith('--bins=')) {
      const parsed = Number(arg.slice('--bins='.length));
      if (Number.isFinite(parsed) && parsed >= 32 && parsed <= 1000) {
        bins = Math.floor(parsed);
      }
    } else if (!arg.startsWith('-')) {
      positional.push(arg);
    }
  }

  return {
    inputPath: positional[0] || '',
    outputPath: positional[1] || '',
    bins,
  };
}

function generateWaveform({ inputPath, outputPath, bins }) {
  if (!inputPath) {
    console.error(
      'Usage: node scripts/generate-waveform.mjs <input-audio> [output.json] [--bins=240]'
    );
    process.exit(1);
  }

  const resolvedInput = path.resolve(inputPath);
  if (!fs.existsSync(resolvedInput)) {
    console.error(`Input audio file not found: ${resolvedInput}`);
    process.exit(1);
  }

  const resolvedOutput = outputPath
    ? path.resolve(outputPath)
    : path.join(path.dirname(resolvedInput), 'waveform.json');

  // Decode mono 8kHz signed 16-bit PCM via ffmpeg (fast even for 90-minute mixes)
  const sampleRate = 8000;
  const pcmBuffer = execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-i',
      resolvedInput,
      '-ac',
      '1',
      '-ar',
      String(sampleRate),
      '-f',
      's16le',
      'pipe:1',
    ],
    { maxBuffer: 512 * 1024 * 1024 }
  );

  const sampleCount = Math.floor(pcmBuffer.length / 2);
  if (sampleCount === 0) {
    console.error('Decoded audio contained 0 samples.');
    process.exit(1);
  }

  const duration = Number((sampleCount / sampleRate).toFixed(2));
  const rawPeaks = new Array(bins).fill(0);
  const samplesPerBin = sampleCount / bins;

  let globalMax = 0;
  for (let i = 0; i < bins; i += 1) {
    const start = Math.floor(i * samplesPerBin);
    const end = Math.min(sampleCount, Math.max(start + 1, Math.floor((i + 1) * samplesPerBin)));
    let binMax = 0;
    for (let s = start; s < end; s += 1) {
      const val = Math.abs(pcmBuffer.readInt16LE(s * 2)) / 32768;
      if (val > binMax) binMax = val;
    }
    rawPeaks[i] = binMax;
    if (binMax > globalMax) globalMax = binMax;
  }

  const peaks = rawPeaks.map((val) => {
    const normalized = globalMax > 0 ? val / globalMax : 0;
    return Number(Math.max(0.05, Math.min(1, normalized)).toFixed(4));
  });

  const payload = {
    version: 1,
    duration,
    bins: peaks.length,
    peaks,
  };

  fs.mkdirSync(path.dirname(resolvedOutput), { recursive: true });
  fs.writeFileSync(resolvedOutput, `${JSON.stringify(payload)}\n`, 'utf8');
  console.log(
    `Generated ${resolvedOutput} (${peaks.length} bins, duration ${duration}s, ${Buffer.byteLength(
      JSON.stringify(payload)
    )} bytes)`
  );
}

generateWaveform(parseArgs(process.argv));
