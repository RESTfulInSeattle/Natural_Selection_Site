import { describe, it, expect, vi } from 'vitest';
import {
  validateCustomBaseUrl,
  buildDigAiPrompt,
  parseAiCrateResponse,
  runDigThisAi,
} from '@/lib/digThisAi';

describe('digThisAi library', () => {
  describe('validateCustomBaseUrl', () => {
    it('accepts https URLs and localhost http URLs', () => {
      expect(validateCustomBaseUrl('https://openrouter.ai/api/v1/')).toEqual({
        valid: true,
        url: 'https://openrouter.ai/api/v1',
      });
      expect(validateCustomBaseUrl('http://localhost:11434/v1')).toEqual({
        valid: true,
        url: 'http://localhost:11434/v1',
      });
    });

    it('rejects insecure remote http URLs, invalid schemes, and metadata IPs', () => {
      expect(validateCustomBaseUrl('http://example.com/v1').valid).toBe(false);
      expect(validateCustomBaseUrl('file:///etc/passwd').valid).toBe(false);
      expect(validateCustomBaseUrl('https://169.254.169.254/latest').valid).toBe(false);
      expect(validateCustomBaseUrl('').valid).toBe(false);
    });
  });

  describe('buildDigAiPrompt', () => {
    it('builds transitions, vibe, liner-notes, and crate-gaps prompts', () => {
      const transitions = buildDigAiPrompt({
        mode: 'transitions',
        track: { title: 'Good Life', artist: 'Inner City', year: '1988', bpm: 124 },
        labels: ['KMS'],
        tags: ['House', 'Detroit'],
      });
      expect(transitions.userPrompt).toContain('Inner City – Good Life');
      expect(transitions.userPrompt).toContain('Warm-Up Lead-In');

      const vibe = buildDigAiPrompt({
        mode: 'vibe',
        prompt: '122 BPM smoky Chicago house',
      });
      expect(vibe.userPrompt).toContain('122 BPM smoky Chicago house');

      const liner = buildDigAiPrompt({
        mode: 'liner-notes',
        track: { title: 'Strings of Life', artist: 'Rhythim Is Rhythim' },
        labels: ['Transmat'],
      });
      expect(liner.userPrompt).toContain('Transmat');

      const gaps = buildDigAiPrompt({
        mode: 'crate-gaps',
        crateItems: [{ artist: 'Kerri Chandler', title: 'Rain', bpm: 124, label: 'Nervous' }],
      });
      expect(gaps.userPrompt).toContain('Kerri Chandler – Rain');
    });
  });

  describe('parseAiCrateResponse', () => {
    it('parses fenced JSON responses and attaches Bandcamp & Discogs search links', () => {
      const raw = [
        '```json',
        JSON.stringify({
          summary: 'Classic Detroit house lineage.',
          notes: ['Mix cleanly around 124 BPM.'],
          recommendations: [
            {
              category: 'Peak Follow-Up',
              artist: 'Derrick May',
              title: 'Strings of Life',
              label: 'Transmat',
              year: '1987',
              bpmEstimate: 126,
              why: 'Maintains Detroit piano energy.',
            },
          ],
        }),
        '```',
      ].join('\n');

      const parsed = parseAiCrateResponse(raw);
      expect(parsed.summary).toBe('Classic Detroit house lineage.');
      expect(parsed.notes).toEqual(['Mix cleanly around 124 BPM.']);
      expect(parsed.recommendations).toHaveLength(1);
      expect(parsed.recommendations[0]).toMatchObject({
        artist: 'Derrick May',
        title: 'Strings of Life',
        bpmEstimate: 126,
      });
      expect(parsed.recommendations[0].bandcampSearchUrl).toContain('bandcamp.com/search');
    });

    it('falls back to plain text summary when output is not JSON', () => {
      const parsed = parseAiCrateResponse('Try digging Transmat and KMS Records.');
      expect(parsed).toEqual({
        summary: 'Try digging Transmat and KMS Records.',
        notes: [],
        recommendations: [],
      });
    });
  });

  describe('runDigThisAi', () => {
    const sampleJson = JSON.stringify({
      summary: 'Deep underground picks.',
      notes: ['Stay around 122 BPM.'],
      recommendations: [
        {
          category: 'Vibe Pick',
          artist: 'Larry Heard',
          title: 'Can You Feel It',
          label: 'Trax',
          year: '1986',
          bpmEstimate: 121,
          why: 'Essential smoky Chicago foundation.',
        },
      ],
    });

    it('dispatches to OpenAI with Bearer header', async () => {
      const mockFetch = vi.fn(async (url, opts) => {
        expect(url).toBe('https://api.openai.com/v1/chat/completions');
        expect(opts.headers.Authorization).toBe('Bearer sk-test');
        return {
          ok: true,
          json: async () => ({ choices: [{ message: { content: sampleJson } }] }),
        };
      });

      const res = await runDigThisAi({
        provider: 'openai',
        apiKey: 'sk-test',
        mode: 'vibe',
        prompt: 'Chicago house',
        fetchImpl: mockFetch,
      });
      expect(res.recommendations[0].title).toBe('Can You Feel It');
    });

    it('dispatches to Anthropic with x-api-key header', async () => {
      const mockFetch = vi.fn(async (url, opts) => {
        expect(url).toBe('https://api.anthropic.com/v1/messages');
        expect(opts.headers['x-api-key']).toBe('sk-ant-test');
        return {
          ok: true,
          json: async () => ({ content: [{ type: 'text', text: sampleJson }] }),
        };
      });

      const res = await runDigThisAi({
        provider: 'anthropic',
        apiKey: 'sk-ant-test',
        mode: 'vibe',
        prompt: 'Chicago house',
        fetchImpl: mockFetch,
      });
      expect(res.provider).toBe('anthropic');
      expect(res.recommendations).toHaveLength(1);
    });

    it('dispatches to Gemini with x-goog-api-key header', async () => {
      const mockFetch = vi.fn(async (url, opts) => {
        expect(url).toContain('generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash');
        expect(opts.headers['x-goog-api-key']).toBe('AIza-test');
        return {
          ok: true,
          json: async () => ({
            candidates: [{ content: { parts: [{ text: sampleJson }] } }],
          }),
        };
      });

      const res = await runDigThisAi({
        provider: 'gemini',
        apiKey: 'AIza-test',
        mode: 'vibe',
        prompt: 'Chicago house',
        fetchImpl: mockFetch,
      });
      expect(res.provider).toBe('gemini');
      expect(res.recommendations[0].artist).toBe('Larry Heard');
    });

    it('dispatches to OpenAI-compatible custom endpoint and surfaces upstream errors', async () => {
      const mockFetch = vi.fn(async () => ({
        ok: false,
        status: 401,
        json: async () => ({ error: { message: 'Invalid API key' } }),
      }));

      await expect(
        runDigThisAi({
          provider: 'openai-compatible',
          baseUrl: 'https://openrouter.ai/api/v1',
          apiKey: 'bad-key',
          mode: 'vibe',
          prompt: 'Dub techno',
          fetchImpl: mockFetch,
        })
      ).rejects.toThrow('Invalid API key');
    });

    it('covers liner-notes, crate-gaps, transition modes, validation errors, and Anthropic/Gemini error paths', async () => {
      const sampleDig = {
        track: { title: 'Good Life', artist: 'Inner City', bpm: 124, year: '1988', genre: 'House' },
        labels: [{ name: 'KMS', catalogNumber: 'KMS022', country: 'US' }],
        artist: { name: 'Inner City', country: 'US', type: 'Group', aliases: ['Kevin Saunderson'] },
        credits: [{ role: 'Producer', name: 'Kevin Saunderson' }],
        tags: ['detroit techno', 'house'],
      };

      const okFetch = vi.fn(async () => ({
        ok: true,
        json: async () => ({
          choices: [{ message: { content: '```json\n{"summary":"Great arc","notes":["Tip 1"],"recommendations":[{"artist":"Derrick May","title":"Strings of Life","why":"Classic"}]}\n```' } }],
        }),
      }));

      const linerRes = await runDigThisAi({
        provider: 'openai',
        apiKey: 'sk-test',
        mode: 'liner-notes',
        digData: sampleDig,
        fetchImpl: okFetch,
      });
      expect(linerRes.summary).toBe('Great arc');

      const gapsRes = await runDigThisAi({
        provider: 'openai',
        apiKey: 'sk-test',
        mode: 'crate-gaps',
        crateItems: [{ artist: 'Inner City', title: 'Good Life', bpm: 124, label: 'KMS' }],
        fetchImpl: okFetch,
      });
      expect(gapsRes.recommendations[0].artist).toBe('Derrick May');

      const transRes = await runDigThisAi({
        provider: 'openai',
        apiKey: 'sk-test',
        mode: 'transitions',
        digData: sampleDig,
        fetchImpl: okFetch,
      });
      expect(transRes.mode).toBe('transitions');

      // Validation & provider error paths
      await expect(runDigThisAi({ provider: 'openai', apiKey: '', mode: 'vibe', prompt: 'x' })).rejects.toThrow(/API key/i);
      await expect(runDigThisAi({ provider: 'unknown', apiKey: 'sk', mode: 'vibe', prompt: 'x' })).rejects.toThrow(/Unsupported/i);
      await expect(runDigThisAi({ provider: 'openai-compatible', apiKey: 'sk', baseUrl: 'http://evil.example.com', mode: 'vibe', prompt: 'x' })).rejects.toThrow(/HTTPS/i);

      const errFetch = vi.fn(async () => ({ ok: false, status: 500, json: async () => ({ error: { message: 'Boom' } }) }));
      await expect(
        runDigThisAi({ provider: 'anthropic', apiKey: 'sk', mode: 'vibe', prompt: 'House', fetchImpl: errFetch })
      ).rejects.toThrow('Boom');
      await expect(
        runDigThisAi({ provider: 'gemini', apiKey: 'sk', mode: 'vibe', prompt: 'House', fetchImpl: errFetch })
      ).rejects.toThrow('Boom');
    });
  });
});
