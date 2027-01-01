import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/digThis', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    searchTracks: vi.fn(),
    digTrack: vi.fn(),
    digLabelCatalog: vi.fn(),
  };
});

import { GET, POST, OPTIONS } from '@/app/api/mcp/dig-this/route';
import { GET as GET_SKILL } from '@/app/dj-tools/dig-this/skill.md/route';
import { searchTracks, digTrack, digLabelCatalog } from '@/lib/digThis';

describe('MCP Server (/api/mcp/dig-this) & Agent Skill (/dj-tools/dig-this/skill.md)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('serves discovery metadata on GET and CORS preflight on OPTIONS', async () => {
    const optRes = await OPTIONS();
    expect(optRes.status).toBe(204);
    expect(optRes.headers.get('Access-Control-Allow-Origin')).toBe('*');

    const res = await GET(new Request('https://naturalselectionmusic.com/api/mcp/dig-this'));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.serverInfo.name).toBe('natural-selection-dig-this');
    expect(data.endpoint).toBe('https://naturalselectionmusic.com/api/mcp/dig-this');
    expect(data.tools.map((t) => t.name)).toEqual([
      'search_tracks',
      'dig_track',
      'build_crate_links',
      'dig_label_catalog',
    ]);
  });

  it('handles initialize, notifications/initialized, and tools/list JSON-RPC requests', async () => {
    const initRes = await POST(
      new Request('https://naturalselectionmusic.com/api/mcp/dig-this', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }),
      })
    );
    expect(initRes.status).toBe(200);
    const initData = await initRes.json();
    expect(initData.result.serverInfo.name).toBe('natural-selection-dig-this');

    const notifRes = await POST(
      new Request('https://naturalselectionmusic.com/api/mcp/dig-this', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
      })
    );
    expect(notifRes.status).toBe(202);

    const listRes = await POST(
      new Request('https://naturalselectionmusic.com/api/mcp/dig-this', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' }),
      })
    );
    const listData = await listRes.json();
    expect(listData.result.tools).toHaveLength(4);
  });

  it('executes tools/call for search_tracks, dig_track, build_crate_links, and dig_label_catalog', async () => {
    searchTracks.mockResolvedValueOnce({ query: { title: 'Good Life' }, tracks: [{ id: '1', title: 'Good Life' }] });
    digTrack.mockResolvedValueOnce({ track: { title: 'Good Life', artist: 'Inner City', bpm: 124 } });
    digLabelCatalog.mockResolvedValueOnce({ label: { name: 'KMS' }, releases: [{ id: 'r1', title: 'Big Fun' }] });

    const batchRes = await POST(
      new Request('https://naturalselectionmusic.com/api/mcp/dig-this', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify([
          {
            jsonrpc: '2.0',
            id: 10,
            method: 'tools/call',
            params: { name: 'search_tracks', arguments: { query: 'Good Life', artist: 'Inner City' } },
          },
          {
            jsonrpc: '2.0',
            id: 11,
            method: 'tools/call',
            params: { name: 'dig_track', arguments: { title: 'Good Life', artist: 'Inner City' } },
          },
          {
            jsonrpc: '2.0',
            id: 12,
            method: 'tools/call',
            params: { name: 'build_crate_links', arguments: { title: 'Good Life', artist: 'Inner City', label: 'KMS' } },
          },
          {
            jsonrpc: '2.0',
            id: 13,
            method: 'tools/call',
            params: { name: 'dig_label_catalog', arguments: { label: 'KMS' } },
          },
        ]),
      })
    );

    expect(batchRes.status).toBe(200);
    const results = await batchRes.json();
    expect(results).toHaveLength(4);
    expect(results[0].result.structuredContent.tracks[0].title).toBe('Good Life');
    expect(results[1].result.structuredContent.track.bpm).toBe(124);
    expect(results[2].result.structuredContent.stores.some((s) => s.id === 'whosampled')).toBe(true);
    expect(results[3].result.structuredContent.label.name).toBe('KMS');
  });

  it('serves SKILL.md markdown and supports attachment download mode', async () => {
    const rawRes = await GET_SKILL(
      new Request('https://naturalselectionmusic.com/dj-tools/dig-this/skill.md')
    );
    expect(rawRes.status).toBe(200);
    expect(rawRes.headers.get('Content-Type')).toContain('text/markdown');
    const text = await rawRes.text();
    expect(text).toContain('name: dig-this-dj-crate-digger');
    expect(text).toContain('https://naturalselectionmusic.com/api/mcp/dig-this');

    const dlRes = await GET_SKILL(
      new Request('https://naturalselectionmusic.com/dj-tools/dig-this/skill.md?download=1')
    );
    expect(dlRes.headers.get('Content-Disposition')).toContain('SKILL.md');
  });

  it('handles ping, invalid JSON-RPC, unknown methods, missing tool args, unknown tools, and tool errors', async () => {
    const badJsonRes = await POST(
      new Request('https://naturalselectionmusic.com/api/mcp/dig-this', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{invalid',
      })
    );
    expect(badJsonRes.status).toBe(400);

    digTrack.mockRejectedValueOnce(new Error('Upstream failed'));

    const batchRes = await POST(
      new Request('https://naturalselectionmusic.com/api/mcp/dig-this', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify([
          { jsonrpc: '1.0', id: 1, method: 'ping' },
          { jsonrpc: '2.0', id: 2 },
          { jsonrpc: '2.0', id: 3, method: 'ping' },
          { jsonrpc: '2.0', id: 4, method: 'unknown/method' },
          { jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'search_tracks', arguments: {} } },
          { jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'dig_track', arguments: {} } },
          { jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name: 'build_crate_links', arguments: {} } },
          { jsonrpc: '2.0', id: 8, method: 'tools/call', params: { name: 'dig_label_catalog', arguments: {} } },
          { jsonrpc: '2.0', id: 9, method: 'tools/call', params: { name: 'nope_tool', arguments: {} } },
          { jsonrpc: '2.0', id: 10, method: 'tools/call', params: { name: 'dig_track', arguments: { title: 'Fail' } } },
        ]),
      })
    );
    expect(batchRes.status).toBe(200);
    const data = await batchRes.json();
    expect(data[0].error.code).toBe(-32600);
    expect(data[1].error.code).toBe(-32600);
    expect(data[2].result).toEqual({});
    expect(data[3].error.code).toBe(-32601);
    expect(data[4].result.isError).toBe(true);
    expect(data[5].result.isError).toBe(true);
    expect(data[6].result.isError).toBe(true);
    expect(data[7].result.isError).toBe(true);
    expect(data[8].error.code).toBe(-32601);
    expect(data[9].result.isError).toBe(true);
  });
});
