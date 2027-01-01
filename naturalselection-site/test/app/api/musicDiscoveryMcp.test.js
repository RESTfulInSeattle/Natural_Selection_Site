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
import { parseTimestampedMixTracklist } from '@/lib/musicDiscoveryMcp';
import {
  GET as openDataDirectoryGet,
  OPTIONS as openDataDirectoryOptions,
} from '@/app/api/open-data/bandcamp-directory.json/route';
import { clearRuntimeBandcampDirectory } from '@/data/bandcampDirectory';
import { resetBandcampDirectoryStoreCache } from '@/lib/bandcampDirectoryStore';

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
  });
});
