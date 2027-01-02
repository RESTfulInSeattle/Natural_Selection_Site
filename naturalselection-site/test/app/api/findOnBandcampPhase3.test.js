import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  lookupDirectoryBandcamp,
  registerBandcampDirectoryEntry,
  searchBandcampDirectory,
  validateBandcampSubmission,
  clearRuntimeBandcampDirectory,
} from '@/data/bandcampDirectory';
import { buildEmbedSnippets } from '@/lib/playlistToCrate';
import {
  GET as directoryGet,
  POST as directoryPost,
} from '@/app/api/dj-tools/find-on-bandcamp/directory/route';
import {
  GET as mcpGet,
  POST as mcpPost,
  OPTIONS as mcpOptions,
} from '@/app/api/mcp/find-on-bandcamp/route';
import { GET as skillGet } from '@/app/dj-tools/find-on-bandcamp/skill.md/route';
import { POST as enrichPost } from '@/app/api/dj-tools/find-on-bandcamp/enrich/route';
import { handleFindOnBandcampMcp } from '@/lib/findOnBandcampMcp';

describe('Find on Bandcamp Phase 3: Directory, Embeds, MCP & Agent Skill', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    clearRuntimeBandcampDirectory();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('looks up curated artists/labels, validates custom domains, and rejects private URLs', () => {
    const curated = lookupDirectoryBandcamp({ artist: 'Clayton The Chemist', label: 'Ninja Tune' });
    expect(curated.artistUrl).toBe('https://claytonthechemist.bandcamp.com');
    expect(curated.labelUrl).toBe('https://ninjatune.bandcamp.com');

    expect(
      validateBandcampSubmission({ kind: 'artist', name: 'A', bandcampUrl: 'https://a.bandcamp.com' }).valid
    ).toBe(false);
    expect(
      validateBandcampSubmission({ kind: 'artist', name: 'Test', bandcampUrl: 'http://localhost:3000' }).valid
    ).toBe(false);
    expect(
      validateBandcampSubmission({ kind: 'artist', name: 'Test', bandcampUrl: 'http://127.0.0.1/bc' }).valid
    ).toBe(false);

    const added = registerBandcampDirectoryEntry({
      kind: 'label',
      name: 'Indie Custom Label',
      bandcampUrl: 'https://music.indiecustomlabel.org/',
    });
    expect(added.valid).toBe(true);
    expect(added.entry.isCustomDomain).toBe(true);
    expect(lookupDirectoryBandcamp({ label: 'Indie Custom Label' }).labelUrl).toBe(
      'https://music.indiecustomlabel.org'
    );
    expect(searchBandcampDirectory('Indie Custom Label')).toHaveLength(1);
  });

  it('serves GET and POST /api/dj-tools/find-on-bandcamp/directory', async () => {
    const badRes = await directoryPost(
      new Request('http://localhost:3000/api/dj-tools/find-on-bandcamp/directory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'artist', name: '', bandcampUrl: '' }),
      })
    );
    expect(badRes.status).toBe(400);

    const okPost = await directoryPost(
      new Request('http://localhost:3000/api/dj-tools/find-on-bandcamp/directory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'artist',
          name: 'Seattle Dub Collective',
          bandcampUrl: 'https://seattledub.bandcamp.com',
        }),
      })
    );
    expect(okPost.status).toBe(201);
    const postData = await okPost.json();
    expect(postData.ok).toBe(true);
    expect(postData.entry.bandcampUrl).toBe('https://seattledub.bandcamp.com');

    const getRes = await directoryGet(
      new Request('http://localhost:3000/api/dj-tools/find-on-bandcamp/directory?q=Seattle+Dub')
    );
    expect(getRes.status).toBe(200);
    const getData = await getRes.json();
    expect(getData.count).toBe(1);
    expect(getData.entries[0].name).toBe('Seattle Dub Collective');
  });

  it('builds copy-pasteable HTML badge, Markdown badge, and direct share URL', () => {
    const snippets = buildEmbedSnippets({
      origin: 'https://naturalselectiondeejaying.com',
      sourceUrl: 'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M',
      title: 'Friday House Set',
      bandcampCount: 8,
      trackCount: 10,
    });
    expect(snippets.shareUrl).toContain('/dj-tools/find-on-bandcamp?url=https%3A%2F%2Fopen.spotify.com');
    expect(snippets.htmlBadge).toContain('Find on Bandcamp: Friday House Set (8/10 on Bandcamp)');
    expect(snippets.markdownBadge).toContain('[Buy "Friday House Set" on Bandcamp (8/10 on Bandcamp)]');
  });

  it('serves Streamable HTTP MCP endpoints and downloadable SKILL.md', async () => {
    const optRes = await mcpOptions();
    expect(optRes.status).toBe(204);

    const metaRes = await mcpGet(new Request('http://localhost:3000/api/mcp/find-on-bandcamp'));
    expect(metaRes.status).toBe(200);
    const meta = await metaRes.json();
    expect(meta.serverInfo.name).toBe('natural-selection-find-on-bandcamp');
    expect(meta.tools.map((t) => t.name)).toEqual([
      'find_on_bandcamp',
      'lookup_bandcamp_directory',
      'get_bandcamp_friday_info',
    ]);

    // initialize + tools/list + tools/call (directory + bandcamp friday)
    const batchRes = await mcpPost(
      new Request('http://localhost:3000/api/mcp/find-on-bandcamp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify([
          { jsonrpc: '2.0', id: 1, method: 'initialize', params: {} },
          { jsonrpc: '2.0', id: 2, method: 'tools/list' },
          {
            jsonrpc: '2.0',
            id: 3,
            method: 'tools/call',
            params: { name: 'lookup_bandcamp_directory', arguments: { query: 'Ninja Tune' } },
          },
          {
            jsonrpc: '2.0',
            id: 4,
            method: 'tools/call',
            params: { name: 'get_bandcamp_friday_info', arguments: {} },
          },
        ]),
      })
    );
    expect(batchRes.status).toBe(200);
    const batch = await batchRes.json();
    expect(batch).toHaveLength(4);
    expect(batch[0].result.serverInfo.name).toBe('natural-selection-find-on-bandcamp');
    expect(batch[2].result.structuredContent.entries[0].bandcampUrl).toBe(
      'https://ninjatune.bandcamp.com'
    );
    expect(batch[3].result.structuredContent.checkUrl).toBe('https://isitbandcampfriday.com');

    // find_on_bandcamp tool call with manual tracklist (enrich=false for fast deterministic test)
    const findRes = await mcpPost(
      new Request('http://localhost:3000/api/mcp/find-on-bandcamp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 5,
          method: 'tools/call',
          params: {
            name: 'find_on_bandcamp',
            arguments: { tracklistText: 'Bicep - Glue', enrich: false },
          },
        }),
      })
    );
    expect(findRes.status).toBe(200);
    const findData = await findRes.json();
    expect(findData.result.structuredContent.trackCount).toBe(1);

    // SKILL.md inline and download mode
    const skillRes = await skillGet(
      new Request('http://localhost:3000/dj-tools/find-on-bandcamp/skill.md?download=1')
    );
    expect(skillRes.status).toBe(200);
    expect(skillRes.headers.get('Content-Disposition')).toContain('SKILL.md');
    const md = await skillRes.text();
    expect(md).toContain('name: find-on-bandcamp');
    expect(md).toContain('/api/mcp/find-on-bandcamp');

    // Inline SKILL.md (no download param)
    const inlineSkill = await skillGet(
      new Request('http://localhost:3000/dj-tools/find-on-bandcamp/skill.md')
    );
    expect(inlineSkill.status).toBe(200);
    expect(inlineSkill.headers.get('Content-Disposition')).toBeNull();
  });

  it('handles Find on Bandcamp MCP protocol edge cases, directory validation, and /enrich API route', async () => {
    // Directory validation & lookup edge cases
    expect(validateBandcampSubmission({ kind: 'artist', name: 'Valid Name', bandcampUrl: '' }).valid).toBe(false);
    expect(
      validateBandcampSubmission({ kind: 'artist', name: 'Valid Name', bandcampUrl: 'ftp://example.com' }).valid
    ).toBe(false);
    expect(
      validateBandcampSubmission({ kind: 'artist', name: 'Valid Name', bandcampUrl: 'http://mybox.local/bc' }).valid
    ).toBe(false);
    expect(
      validateBandcampSubmission({ kind: 'artist', name: 'Valid Name', bandcampUrl: 'https://10.0.0.5/bc' }).valid
    ).toBe(false);
    expect(
      validateBandcampSubmission({ kind: 'artist', name: 'Valid Name', bandcampUrl: 'https://[invalid' }).valid
    ).toBe(false);

    // Scheme-less URL, string genres, unknown kind defaulting to artist, and release lookup
    const schemeLess = registerBandcampDirectoryEntry({
      kind: 'unknown',
      name: 'Puget Groove',
      bandcampUrl: 'pugetgroove.bandcamp.com/',
      genres: 'house, techno',
    });
    expect(schemeLess.valid).toBe(true);
    expect(schemeLess.entry.kind).toBe('artist');
    expect(schemeLess.entry.bandcampUrl).toBe('https://pugetgroove.bandcamp.com');
    expect(lookupDirectoryBandcamp({ artist: 'Puget Groove' }).artistUrl).toBe(
      'https://pugetgroove.bandcamp.com'
    );

    const relEntry = registerBandcampDirectoryEntry({
      kind: 'release',
      name: 'Puget Groove',
      trackTitle: 'Soundview Dub',
      bandcampUrl: 'https://pugetgroove.bandcamp.com/track/soundview-dub',
    });
    expect(relEntry.valid).toBe(true);
    expect(
      lookupDirectoryBandcamp({ artist: 'Puget Groove', title: 'Soundview Dub' }).releaseUrl
    ).toBe('https://pugetgroove.bandcamp.com/track/soundview-dub');
    expect(searchBandcampDirectory('Soundview Dub')).toHaveLength(1);

    // Directory POST invalid JSON -> 400
    const badDirRes = await directoryPost(
      new Request('http://localhost:3000/api/dj-tools/find-on-bandcamp/directory', {
        method: 'POST',
        body: '{bad',
      })
    );
    expect(badDirRes.status).toBe(400);

    // MCP route parse error and notifications -> 400 / 202
    const badMcp = await mcpPost(
      new Request('http://localhost:3000/api/mcp/find-on-bandcamp', {
        method: 'POST',
        body: '{bad',
      })
    );
    expect(badMcp.status).toBe(400);

    const notifSingle = await mcpPost(
      new Request('http://localhost:3000/api/mcp/find-on-bandcamp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
      })
    );
    expect(notifSingle.status).toBe(202);

    const notifBatch = await mcpPost(
      new Request('http://localhost:3000/api/mcp/find-on-bandcamp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify([{ jsonrpc: '2.0', method: 'notifications/initialized' }]),
      })
    );
    expect(notifBatch.status).toBe(202);

    // Direct handleFindOnBandcampMcp edge cases
    expect((await handleFindOnBandcampMcp(null)).error.code).toBe(-32600);
    expect(await handleFindOnBandcampMcp({ jsonrpc: '2.0' })).toBeNull();
    expect((await handleFindOnBandcampMcp({ jsonrpc: '2.0', id: 1 })).error.code).toBe(-32600);
    expect((await handleFindOnBandcampMcp({ jsonrpc: '2.0', id: 2, method: 'ping' })).result).toEqual({});
    expect(await handleFindOnBandcampMcp({ jsonrpc: '2.0', method: 'unknown/notif' })).toBeNull();
    expect((await handleFindOnBandcampMcp({ jsonrpc: '2.0', id: 3, method: 'unknown/method' })).error.code).toBe(-32601);
    expect(
      (
        await handleFindOnBandcampMcp({
          jsonrpc: '2.0',
          id: 4,
          method: 'tools/call',
          params: { name: 'unknown_tool', arguments: {} },
        })
      ).error.code
    ).toBe(-32601);
    expect(
      (
        await handleFindOnBandcampMcp({
          jsonrpc: '2.0',
          id: 5,
          method: 'tools/call',
          params: { name: 'find_on_bandcamp', arguments: {} },
        })
      ).error.code
    ).toBe(-32602);

    // /api/dj-tools/find-on-bandcamp/enrich route validation and execution
    const badEnrich = await enrichPost(
      new Request('http://localhost:3000/api/dj-tools/find-on-bandcamp/enrich', {
        method: 'POST',
        body: '{invalid',
      })
    );
    expect(badEnrich.status).toBe(400);

    const emptyEnrich = await enrichPost(
      new Request('http://localhost:3000/api/dj-tools/find-on-bandcamp/enrich', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tracks: [] }),
      })
    );
    expect(emptyEnrich.status).toBe(400);

    global.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 404,
      text: async () => '',
      json: async () => ({}),
    });

    const okEnrich = await enrichPost(
      new Request('http://localhost:3000/api/dj-tools/find-on-bandcamp/enrich', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tracks: [
            {
              index: 1,
              id: 't1',
              title: 'Glue',
              artist: 'Bicep',
              album: 'Bicep',
              label: 'Ninja Tune',
              releaseYear: '2017',
              durationMs: 269000,
              artworkUrl: 'https://example.com/art.jpg',
              previewUrl: 'https://example.com/prev.mp3',
              sourceUrl: 'https://open.spotify.com/track/2aJDlirz6v2a4HREki98cP',
              directPurchaseUrl: 'https://bicep.bandcamp.com',
            },
            {
              title: 'Rain',
              artist: 'Kerri Chandler',
            },
          ],
          beatportToken: 'bp-test-token',
        }),
      })
    );
    expect(okEnrich.status).toBe(200);
    const enrichData = await okEnrich.json();
    expect(enrichData.tracks).toHaveLength(2);
  });
});
