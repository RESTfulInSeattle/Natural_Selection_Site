import {
  searchTracks,
  digTrack,
  buildCrateDigLinks,
  digLabelCatalog,
} from '@/lib/digThis';

export const MCP_PROTOCOL_VERSION = '2025-03-26';

export const MCP_SERVER_INFO = {
  name: 'natural-selection-dig-this',
  version: '1.0.0',
  description:
    'Natural Selection Dig This DJ Crate Discovery MCP Server — uncover record labels, catalog numbers, BPM mix windows, producer/remixer credits, artist aliases, Bandcamp pages, and underground DJ store links.',
};

export const MCP_TOOLS = [
  {
    name: 'search_tracks',
    description:
      'Search for matching song recordings across MusicBrainz and iTunes. Returns normalized track candidates with IDs, artwork, 30s audio preview URLs, and tags.',
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Song title, or "Artist - Song Title" / "Song Title by Artist".',
        },
        artist: {
          type: 'string',
          description: 'Optional artist name filter to narrow matches.',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'dig_track',
    description:
      'Perform a deep DJ crate dig on a song to uncover its record label, catalog number, BPM & ±6%/±8% pitch mix windows, producer/remixer credits, artist aliases, discography, similar artists, and Bandcamp/DJ store links.',
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Song title.' },
        artist: { type: 'string', description: 'Artist name (recommended for precision).' },
        album: { type: 'string', description: 'Optional release/album name.' },
        recordingId: { type: 'string', description: 'Optional MusicBrainz recording MBID.' },
        artistId: { type: 'string', description: 'Optional MusicBrainz artist MBID.' },
        releaseId: { type: 'string', description: 'Optional MusicBrainz release MBID.' },
      },
      required: ['title'],
    },
  },
  {
    name: 'build_crate_links',
    description:
      'Generate direct and search-based DJ crate links across Bandcamp, Discogs, Beatport, Traxsource, Juno Download, 1001Tracklists, WhoSampled, NTS Radio, MixesDB, and RateYourMusic.',
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Track title.' },
        artist: { type: 'string', description: 'Artist name.' },
        label: { type: 'string', description: 'Optional record label name.' },
        tags: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional genre/style tags for Bandcamp Discover portals.',
        },
      },
      required: ['title'],
    },
  },
  {
    name: 'dig_label_catalog',
    description:
      'Inspect a record label imprint by name or MusicBrainz ID to retrieve official Bandcamp/Discogs pages, genre tags, and catalog releases.',
    inputSchema: {
      type: 'object',
      properties: {
        label: { type: 'string', description: 'Record label name (e.g. "Warp Records", "KMS").' },
        labelId: { type: 'string', description: 'Optional MusicBrainz label MBID.' },
      },
      required: ['label'],
    },
  },
];

function jsonRpcError(id, code, message, data = undefined) {
  const err = { code, message };
  if (data !== undefined) err.data = data;
  return {
    jsonrpc: '2.0',
    id: id ?? null,
    error: err,
  };
}

function jsonRpcResult(id, result) {
  return {
    jsonrpc: '2.0',
    id,
    result,
  };
}

/**
 * Executes a single MCP JSON-RPC 2.0 message against the Dig This crate engine.
 * Returns `null` for notifications (requests without an `id`).
 */
export async function handleMcpJsonRpc(payload, { fetchImpl = fetch } = {}) {
  if (!payload || typeof payload !== 'object' || payload.jsonrpc !== '2.0') {
    return jsonRpcError(null, -32600, 'Invalid Request: expected JSON-RPC 2.0 object.');
  }

  const { id, method, params } = payload;
  const isNotification = id === undefined;

  if (typeof method !== 'string' || !method) {
    return isNotification ? null : jsonRpcError(id, -32600, 'Invalid Request: missing method.');
  }

  if (method === 'notifications/initialized' || method.startsWith('notifications/')) {
    return null;
  }

  if (method === 'ping') {
    return isNotification ? null : jsonRpcResult(id, {});
  }

  if (method === 'initialize') {
    return jsonRpcResult(id, {
      protocolVersion: MCP_PROTOCOL_VERSION,
      capabilities: {
        tools: {},
      },
      serverInfo: MCP_SERVER_INFO,
    });
  }

  if (method === 'tools/list') {
    return jsonRpcResult(id, {
      tools: MCP_TOOLS,
    });
  }

  if (method === 'tools/call') {
    const toolName = String(params?.name || '').trim();
    const args = params?.arguments && typeof params.arguments === 'object' ? params.arguments : {};

    try {
      let toolResult;

      if (toolName === 'search_tracks') {
        const query = String(args.query || '').trim();
        if (!query) {
          return jsonRpcResult(id, {
            isError: true,
            content: [{ type: 'text', text: 'Missing required argument: query' }],
          });
        }
        toolResult = await searchTracks({
          query,
          artist: String(args.artist || '').trim(),
          fetchImpl,
        });
      } else if (toolName === 'dig_track') {
        const title = String(args.title || '').trim();
        const artist = String(args.artist || '').trim();
        if (!title && !artist) {
          return jsonRpcResult(id, {
            isError: true,
            content: [{ type: 'text', text: 'Missing required argument: title (or artist)' }],
          });
        }
        toolResult = await digTrack({
          title,
          artist,
          album: String(args.album || '').trim(),
          recordingId: String(args.recordingId || '').trim(),
          artistId: String(args.artistId || '').trim(),
          releaseId: String(args.releaseId || '').trim(),
          fetchImpl,
        });
      } else if (toolName === 'build_crate_links') {
        const title = String(args.title || '').trim();
        const artist = String(args.artist || '').trim();
        if (!title && !artist) {
          return jsonRpcResult(id, {
            isError: true,
            content: [{ type: 'text', text: 'Missing required argument: title (or artist)' }],
          });
        }
        toolResult = buildCrateDigLinks({
          title,
          artist,
          label: String(args.label || '').trim(),
          tags: Array.isArray(args.tags) ? args.tags : [],
        });
      } else if (toolName === 'dig_label_catalog') {
        const label = String(args.label || '').trim();
        const labelId = String(args.labelId || '').trim();
        if (!label && !labelId) {
          return jsonRpcResult(id, {
            isError: true,
            content: [{ type: 'text', text: 'Missing required argument: label (or labelId)' }],
          });
        }
        toolResult = await digLabelCatalog({ label, labelId, fetchImpl });
      } else {
        return jsonRpcError(id, -32601, `Unknown tool: ${toolName}`);
      }

      return jsonRpcResult(id, {
        content: [
          {
            type: 'text',
            text: JSON.stringify(toolResult, null, 2),
          },
        ],
        structuredContent: toolResult,
      });
    } catch (err) {
      return jsonRpcResult(id, {
        isError: true,
        content: [
          {
            type: 'text',
            text: err?.message || 'Dig This tool execution failed.',
          },
        ],
      });
    }
  }

  return isNotification ? null : jsonRpcError(id, -32601, `Method not found: ${method}`);
}

/**
 * Generates the downloadable Agent Skill (SKILL.md) teaching any AI agent
 * how to use Natural Selection's Dig This MCP server or HTTP API for DJ crate digging.
 */
export function buildDigThisSkillMarkdown(baseUrl = 'https://naturalselectionmusic.com') {
  const cleanBase = String(baseUrl || 'https://naturalselectionmusic.com').replace(/\/+$/, '');
  return `---
name: dig-this-dj-crate-digger
description: DJ crate-digging and music discovery skill powered by Natural Selection's Dig This engine. Uncovers record labels, catalog numbers, BPM mix windows, producer/remixer credits, artist aliases, Bandcamp pages, and underground DJ store links.
---

# Dig This — DJ Crate Discovery Agent Skill

Use this skill whenever a user asks to dig for DJ music, find tracks similar to a reference song, research a record label catalog, check BPM pitch mix windows, trace remixers/producers/aliases, or build a Bandcamp/Discogs shopping crate.

## Option 1: Connect via MCP Server (Recommended)

Connect your MCP-compatible client (Antigravity, Cursor, Claude Desktop, Codex) to the Streamable HTTP MCP endpoint:

- **MCP Endpoint**: \`${cleanBase}/api/mcp/dig-this\`
- **Available Tools**:
  1. \`search_tracks(query, artist?)\` — Search MusicBrainz & iTunes for matching recordings, IDs, artwork, and 30s audio previews.
  2. \`dig_track(title, artist?, recordingId?, artistId?, releaseId?)\` — Deep crate dig returning label imprint, catalog #, BPM & ±6%/±8% pitch mix range, producer/remixer credits, artist aliases, discography, similar artists, and Bandcamp/DJ store links.
  3. \`dig_label_catalog(label, labelId?)\` — Explore a record label's official Bandcamp/Discogs links and catalog releases.
  4. \`build_crate_links(title, artist?, label?, tags?)\` — Generate instant links across Bandcamp, Discogs, Beatport, Traxsource, Juno Download, 1001Tracklists, WhoSampled, NTS Radio, MixesDB, and RateYourMusic.

## Option 2: Direct HTTP API (No MCP Required)

If your agent environment does not have MCP enabled, call the public REST API directly:

\`\`\`bash
# 1. Search for a song
curl "${cleanBase}/api/dj-tools/dig-this?mode=search&q=Good+Life&artist=Inner+City"

# 2. Deep dig a track (pass recordingId/artistId/releaseId from search for richest lineage)
curl "${cleanBase}/api/dj-tools/dig-this?mode=dig&title=Good+Life&artist=Inner+City"
\`\`\`

## Recommended Crate-Digging Workflow

1. **Resolve the seed track** with \`search_tracks\` to get MusicBrainz \`recordingId\`, \`artistId\`, and \`releaseId\`.
2. **Run a deep dig** with \`dig_track\` using those IDs.
3. **Follow the strongest DJ leads**:
   - Check \`track.bpmInfo\` for ±6% / ±8% mixable tempo windows and half/double-time crossovers.
   - Inspect \`labels[0]\` and call \`dig_label_catalog\` to surface sister pressings on the same imprint.
   - Inspect \`credits\` (remixers, producers) and \`artist.aliases\` (side projects) for deep underground cuts.
   - Inspect \`similarArtists\` and \`links.bandcamp\` / \`links.stores\` (WhoSampled, NTS Radio, 1001Tracklists).
4. **Present an actionable DJ crate**:
   - Group tracks by set role (Warm-Up, Peak, Left-Field Pivot, Sister Label Cut).
   - Include Artist, Title, Label, Year, BPM (when available), and direct Bandcamp / Discogs links.
`;
}
