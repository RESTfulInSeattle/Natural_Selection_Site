import { describe, it, expect, afterEach, vi } from 'vitest';
import { GET as llmsGet } from '@/app/llms.txt/route';
import { GET as llmsFullGet } from '@/app/llms-full.txt/route';
import { GET as wellKnownMcpGet } from '@/app/.well-known/mcp.json/route';
import {
  GET as unifiedMcpGet,
  POST as unifiedMcpPost,
  OPTIONS as unifiedMcpOptions,
} from '@/app/api/mcp/music-discovery/route';
import { GET as unifiedSkillGet } from '@/app/dj-tools/agents/skill.md/route';
import { GET as pluginJsonGet } from '@/app/dj-tools/agents/plugin.json/route';
import {
  parseTimestampedMixTracklist,
  handleUnifiedMusicMcp,
} from '@/lib/musicDiscoveryMcp';
import {
  GET as openDataDirectoryGet,
  OPTIONS as openDataDirectoryOptions,
} from '@/app/api/open-data/bandcamp-directory.json/route';
import { clearRuntimeBandcampDirectory } from '@/data/bandcampDirectory';
import {
  resetBandcampDirectoryStoreCache,
  loadPersistedBandcampEntries,
  persistBandcampSubmission,
  buildOpenBandcampDirectoryFeed,
} from '@/lib/bandcampDirectoryStore';
import * as s3Client from '@/lib/s3Client';

describe('Agentic Music Discovery Phase 1: llms.txt, .well-known/mcp.json, Unified MCP & SKILL.md', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('serves /llms.txt and /llms-full.txt with origin-aware endpoints and tool schemas', async () => {
    const res = await llmsGet(new Request('https://naturalselectionmusic.com/llms.txt'));
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toContain('text/plain');
    const txt = await res.text();
    expect(txt).toContain('https://naturalselectionmusic.com/api/mcp/music-discovery');
    expect(txt).toContain('https://naturalselectionmusic.com/.well-known/mcp.json');
    expect(txt).not.toContain('—');

    const fullRes = await llmsFullGet(new Request('https://naturalselectionmusic.com/llms-full.txt'));
    expect(fullRes.status).toBe(200);
    const fullTxt = await fullRes.text();
    expect(fullTxt).toContain('dig_and_find_on_bandcamp');
    expect(fullTxt).toContain('find_on_bandcamp');
    expect(fullTxt).toContain('dig_track');
  });

  it('serves /.well-known/mcp.json discovery manifest listing all 3 MCP servers', async () => {
    const res = await wellKnownMcpGet(
      new Request('https://naturalselectionmusic.com/.well-known/mcp.json')
    );
    expect(res.status).toBe(200);
    const manifest = await res.json();
    expect(manifest.provider.name).toBe('Natural Selection');
    expect(manifest.servers.map((s) => s.id)).toEqual([
      'natural-selection-music-discovery',
      'natural-selection-find-on-bandcamp',
      'natural-selection-dig-this',
    ]);
    expect(manifest.servers[0].endpoint).toBe(
      'https://naturalselectionmusic.com/api/mcp/music-discovery'
    );
  });

  it('serves /api/mcp/music-discovery (GET, OPTIONS, JSON-RPC 2.0 batch, and composite dig_and_find_on_bandcamp)', async () => {
    const optRes = await unifiedMcpOptions();
    expect(optRes.status).toBe(204);

    const metaRes = await unifiedMcpGet(
      new Request('http://localhost:3000/api/mcp/music-discovery')
    );
    expect(metaRes.status).toBe(200);
    const meta = await metaRes.json();
    expect(meta.serverInfo.name).toBe('natural-selection-music-discovery');
    expect(meta.tools.map((t) => t.name)).toContain('dig_and_find_on_bandcamp');
    expect(meta.tools.map((t) => t.name)).toContain('find_on_bandcamp');
    expect(meta.tools.map((t) => t.name)).toContain('dig_track');

    // Batch JSON-RPC: initialize + tools/list + Bandcamp directory + Dig This build_crate_links + composite tool
    const batchRes = await unifiedMcpPost(
      new Request('http://localhost:3000/api/mcp/music-discovery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify([
          { jsonrpc: '2.0', id: 1, method: 'initialize', params: {} },
          { jsonrpc: '2.0', id: 2, method: 'tools/list' },
          {
            jsonrpc: '2.0',
            id: 3,
            method: 'tools/call',
            params: { name: 'lookup_bandcamp_directory', arguments: { query: 'Clayton The Chemist' } },
          },
          {
            jsonrpc: '2.0',
            id: 4,
            method: 'tools/call',
            params: { name: 'build_crate_links', arguments: { title: 'Glue', artist: 'Bicep' } },
          },
          {
            jsonrpc: '2.0',
            id: 5,
            method: 'tools/call',
            params: {
              name: 'dig_and_find_on_bandcamp',
              arguments: { title: 'Glue', artist: 'Bicep', enrich: false },
            },
          },
        ]),
      })
    );
    expect(batchRes.status).toBe(200);
    const batch = await batchRes.json();
    expect(batch).toHaveLength(5);
    expect(batch[0].result.serverInfo.name).toBe('natural-selection-music-discovery');
    expect(batch[2].result.structuredContent.entries[0].bandcampUrl).toBe(
      'https://claytonthechemist.bandcamp.com'
    );
    expect(batch[3].result.structuredContent.stores.length).toBeGreaterThan(0);
    expect(batch[4].result.structuredContent.crate.trackCount).toBe(1);
    expect(batch[4].result.structuredContent.bandcampFriday.checkUrl).toBe(
      'https://isitbandcampfriday.com'
    );

    // Invalid params error on composite tool
    const errRes = await unifiedMcpPost(
      new Request('http://localhost:3000/api/mcp/music-discovery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 9,
          method: 'tools/call',
          params: { name: 'dig_and_find_on_bandcamp', arguments: {} },
        }),
      })
    );
    const errData = await errRes.json();
    expect(errData.error.code).toBe(-32602);
  });

  it('serves /dj-tools/agents/skill.md inline and as downloadable SKILL.md', async () => {
    const res = await unifiedSkillGet(
      new Request('https://naturalselectionmusic.com/dj-tools/agents/skill.md?download=1')
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Disposition')).toContain('SKILL.md');
    const md = await res.text();
    expect(md).toContain('name: natural-selection-music-discovery');
    expect(md).toContain('https://naturalselectionmusic.com/api/mcp/music-discovery');
    expect(md).not.toContain('—');
  });

  it('serves CORS-enabled CC0 /api/open-data/bandcamp-directory.json with kind & query filtering', async () => {
    clearRuntimeBandcampDirectory();
    resetBandcampDirectoryStoreCache();

    const optRes = await openDataDirectoryOptions();
    expect(optRes.status).toBe(204);
    expect(optRes.headers.get('Access-Control-Allow-Origin')).toBe('*');

    const allRes = await openDataDirectoryGet(
      new Request('https://naturalselectionmusic.com/api/open-data/bandcamp-directory.json')
    );
    expect(allRes.status).toBe(200);
    const allData = await allRes.json();
    expect(allData.license).toBe('CC0-1.0');
    expect(allData.count).toBeGreaterThan(20);
    expect(allData.entries[0].genres.length).toBeGreaterThan(0);

    const labelRes = await openDataDirectoryGet(
      new Request('https://naturalselectionmusic.com/api/open-data/bandcamp-directory.json?kind=label&q=Ninja')
    );
    const labelData = await labelRes.json();
    expect(labelData.count).toBe(1);
    expect(labelData.entries[0]).toMatchObject({
      kind: 'label',
      name: 'Ninja Tune',
      source: 'curated',
    });
  });

  it('parses timestamped DJ mixes, executes Phase 4 composite MCP tools, and serves plugin.json', async () => {
    const parsedMix = parseTimestampedMixTracklist(
      '00:00 Bicep - Glue [Ninja Tune]\n[04:30] Kerri Chandler - Rain [Free DL]\n1:05:10 ID - ID\n1:09:00 Four Tet - Two Thousand and Seventeen'
    );
    expect(parsedMix).toHaveLength(3);
    expect(parsedMix[0]).toMatchObject({
      timestamp: '00:00',
      label: 'Ninja Tune',
      rawLine: 'Bicep - Glue',
    });
    expect(parsedMix[1]).toMatchObject({
      timestamp: '04:30',
      label: null,
    });
    expect(parsedMix[2].timestamp).toBe('1:09:00');

    // Execute extract_mix_tracklist, explore_label_tree, and build_set_crate via MCP batch
    const batchRes = await unifiedMcpPost(
      new Request('http://localhost:3000/api/mcp/music-discovery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify([
          {
            jsonrpc: '2.0',
            id: 10,
            method: 'tools/call',
            params: {
              name: 'extract_mix_tracklist',
              arguments: {
                mixText: '00:00 Bicep - Glue [Ninja Tune]\n04:30 Kerri Chandler - Rain',
                enrich: false,
              },
            },
          },
          {
            jsonrpc: '2.0',
            id: 11,
            method: 'tools/call',
            params: {
              name: 'explore_label_tree',
              arguments: { label: 'Ninja Tune', enrich: false },
            },
          },
          {
            jsonrpc: '2.0',
            id: 12,
            method: 'tools/call',
            params: {
              name: 'build_set_crate',
              arguments: { title: 'Glue', artist: 'Bicep', targetBpm: 130, enrich: false },
            },
          },
        ]),
      })
    );
    expect(batchRes.status).toBe(200);
    const batch = await batchRes.json();
    expect(batch[0].result.structuredContent.tracks[0]).toMatchObject({
      timestamp: '00:00',
      label: 'Ninja Tune',
    });
    expect(batch[1].result.structuredContent.bandcampStorefrontUrl).toBe(
      'https://ninjatune.bandcamp.com'
    );
    expect(batch[1].result.structuredContent.relatedIndependentLabels.length).toBeGreaterThan(0);
    expect(batch[2].result.structuredContent.bpmWindow.bpm).toBe(130);
    expect(batch[2].result.structuredContent.crate.trackCount).toBe(1);

    // Downloadable plugin.json manifest
    const pluginRes = await pluginJsonGet(
      new Request('https://naturalselectionmusic.com/dj-tools/agents/plugin.json?download=1')
    );
    expect(pluginRes.status).toBe(200);
    expect(pluginRes.headers.get('Content-Disposition')).toContain('plugin.json');
    const plugin = await pluginRes.json();
    expect(plugin.name).toBe('natural-selection-music-discovery');
    expect(plugin.mcpServers['natural-selection-music-discovery'].url).toBe(
      'https://naturalselectionmusic.com/api/mcp/music-discovery'
    );
    expect(plugin.tools).toContain('extract_mix_tracklist');
    expect(plugin.tools).toContain('explore_label_tree');
    expect(plugin.tools).toContain('build_set_crate');

    // Inline (non-download) skill.md and plugin.json responses
    const inlineSkill = await unifiedSkillGet(
      new Request('https://naturalselectionmusic.com/dj-tools/agents/skill.md')
    );
    expect(inlineSkill.status).toBe(200);
    expect(inlineSkill.headers.get('Content-Disposition')).toBeNull();

    const inlinePlugin = await pluginJsonGet(
      new Request('https://naturalselectionmusic.com/dj-tools/agents/plugin.json')
    );
    expect(inlinePlugin.status).toBe(200);
    expect(inlinePlugin.headers.get('Content-Disposition')).toBeNull();
  });

  it('handles JSON-RPC 2.0 protocol edge cases, notifications, and composite tool enrichment/errors', async () => {
    // Parse error on malformed JSON
    const badJsonRes = await unifiedMcpPost(
      new Request('http://localhost:3000/api/mcp/music-discovery', {
        method: 'POST',
        body: '{not-valid-json',
      })
    );
    expect(badJsonRes.status).toBe(400);
    expect((await badJsonRes.json()).error.code).toBe(-32700);

    // Single notification -> 202 empty
    const notifRes = await unifiedMcpPost(
      new Request('http://localhost:3000/api/mcp/music-discovery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
      })
    );
    expect(notifRes.status).toBe(202);

    // Batch of only notifications -> 202 empty
    const batchNotifRes = await unifiedMcpPost(
      new Request('http://localhost:3000/api/mcp/music-discovery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify([{ jsonrpc: '2.0', method: 'notifications/initialized' }]),
      })
    );
    expect(batchNotifRes.status).toBe(202);

    // Direct protocol edge cases via handleUnifiedMusicMcp
    expect((await handleUnifiedMusicMcp(null)).error.code).toBe(-32600);
    expect(await handleUnifiedMusicMcp({ jsonrpc: '2.0' })).toBeNull();
    expect((await handleUnifiedMusicMcp({ jsonrpc: '2.0', id: 1 })).error.code).toBe(-32600);
    expect((await handleUnifiedMusicMcp({ jsonrpc: '2.0', id: 2, method: 'ping' })).result).toEqual({});
    expect(await handleUnifiedMusicMcp({ jsonrpc: '2.0', method: 'unknown/notification' })).toBeNull();
    expect((await handleUnifiedMusicMcp({ jsonrpc: '2.0', id: 3, method: 'unknown/method' })).error.code).toBe(-32601);
    expect(
      (
        await handleUnifiedMusicMcp({
          jsonrpc: '2.0',
          id: 4,
          method: 'tools/call',
          params: { name: 'no_such_tool', arguments: {} },
        })
      ).error.code
    ).toBe(-32601);

    // Validation errors for extract_mix_tracklist, explore_label_tree, and build_set_crate
    expect(
      (
        await handleUnifiedMusicMcp({
          jsonrpc: '2.0',
          id: 5,
          method: 'tools/call',
          params: { name: 'extract_mix_tracklist', arguments: { mixText: '' } },
        })
      ).error.code
    ).toBe(-32602);
    expect(
      (
        await handleUnifiedMusicMcp({
          jsonrpc: '2.0',
          id: 6,
          method: 'tools/call',
          params: { name: 'extract_mix_tracklist', arguments: { mixText: '00:00 ID - ID\n01. x' } },
        })
      ).error.code
    ).toBe(-32602);
    expect(
      (
        await handleUnifiedMusicMcp({
          jsonrpc: '2.0',
          id: 7,
          method: 'tools/call',
          params: { name: 'explore_label_tree', arguments: { label: '' } },
        })
      ).error.code
    ).toBe(-32602);
    expect(
      (
        await handleUnifiedMusicMcp({
          jsonrpc: '2.0',
          id: 8,
          method: 'tools/call',
          params: { name: 'build_set_crate', arguments: { title: '' } },
        })
      ).error.code
    ).toBe(-32602);

    // Enriched composite paths with mocked fetchImpl (including graceful dig failure fallback)
    const failingFetch = vi.fn().mockRejectedValue(new Error('upstream down'));
    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 404,
      text: async () => '',
      json: async () => ({}),
    });

    const digFallbackRes = await handleUnifiedMusicMcp(
      {
        jsonrpc: '2.0',
        id: 20,
        method: 'tools/call',
        params: {
          name: 'dig_and_find_on_bandcamp',
          arguments: { title: 'Glue', enrich: true },
        },
      },
      { fetchImpl: failingFetch }
    );
    expect(digFallbackRes.result.structuredContent.crate.trackCount).toBe(1);

    const unknownLabelRes = await handleUnifiedMusicMcp(
      {
        jsonrpc: '2.0',
        id: 21,
        method: 'tools/call',
        params: {
          name: 'explore_label_tree',
          arguments: { label: 'Completely Unknown Micro Imprint', enrich: true },
        },
      },
      { fetchImpl: failingFetch }
    );
    expect(unknownLabelRes.result.structuredContent.relatedIndependentLabels).toEqual([]);
    expect(unknownLabelRes.result.structuredContent.catalog.releases).toEqual([]);

    const buildSetFallbackRes = await handleUnifiedMusicMcp(
      {
        jsonrpc: '2.0',
        id: 22,
        method: 'tools/call',
        params: {
          name: 'build_set_crate',
          arguments: { title: 'Glue', enrich: true },
        },
      },
      { fetchImpl: failingFetch }
    );
    expect(buildSetFallbackRes.result.structuredContent.bpmWindow).toBeNull();
    expect(buildSetFallbackRes.result.structuredContent.crate.trackCount).toBe(1);

    // Numbered tracklist & parenthesis timestamp parsing
    const numbered = parseTimestampedMixTracklist('(04:15) 01. Bicep - Apricots [Feel My Bicep]');
    expect(numbered).toEqual([
      { index: 1, timestamp: '04:15', label: 'Feel My Bicep', rawLine: 'Bicep - Apricots' },
    ]);
  });

  it('persists and loads Bandcamp directory entries via S3 and builds community release feeds', async () => {
    clearRuntimeBandcampDirectory();
    resetBandcampDirectoryStoreCache();

    vi.spyOn(s3Client, 'getS3Config').mockReturnValue({ configured: true, bucket: 'test-bucket' });
    const getS3Spy = vi.spyOn(s3Client, 'getS3Json').mockResolvedValue({
      entries: [
        {
          kind: 'release',
          name: 'Bicep',
          trackTitle: 'Glue',
          bandcampUrl: 'https://bicep.bandcamp.com/track/glue',
          genres: ['house', 'breakbeat'],
        },
      ],
    });
    const putS3Spy = vi.spyOn(s3Client, 'putS3Json').mockResolvedValue(undefined);

    // First load hydrates from S3; second load within TTL hits cache
    const loaded = await loadPersistedBandcampEntries();
    expect(loaded).toHaveLength(1);
    expect(getS3Spy).toHaveBeenCalledTimes(1);

    await loadPersistedBandcampEntries();
    expect(getS3Spy).toHaveBeenCalledTimes(1);

    // Persist valid submission to S3
    const saved = await persistBandcampSubmission({
      kind: 'artist',
      name: 'Emerald City Sound',
      bandcampUrl: 'https://emeraldcitysound.bandcamp.com',
      genres: 'deep house, dub',
    });
    expect(saved.valid).toBe(true);
    expect(saved.persistedTo).toBe('s3');
    expect(putS3Spy).toHaveBeenCalledTimes(1);

    // Invalid submission returns error without writing
    const invalid = await persistBandcampSubmission({ kind: 'artist', name: 'X', bandcampUrl: '' });
    expect(invalid.valid).toBe(false);

    // S3 write failure falls back to memory gracefully
    putS3Spy.mockRejectedValueOnce(new Error('S3 write denied'));
    const memFallback = await persistBandcampSubmission({
      kind: 'label',
      name: 'Rain City Wax',
      bandcampUrl: 'https://raincitywax.bandcamp.com',
    });
    expect(memFallback.valid).toBe(true);
    expect(memFallback.persistedTo).toBe('memory');

    // Open-data feed includes release trackTitle and community source
    const releaseFeed = await buildOpenBandcampDirectoryFeed({
      origin: 'https://naturalselectionmusic.com/',
      kind: 'release',
    });
    expect(releaseFeed.count).toBe(1);
    expect(releaseFeed.entries[0]).toMatchObject({
      kind: 'release',
      name: 'Bicep',
      trackTitle: 'Glue',
      source: 'community',
    });

    // S3 load error falls back gracefully when forced
    getS3Spy.mockRejectedValueOnce(new Error('S3 timeout'));
    const forced = await loadPersistedBandcampEntries({ force: true });
    expect(forced.length).toBeGreaterThanOrEqual(1);
  });
});
