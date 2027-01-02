import {
  resolvePlaylistToCrate,
  getBandcampFridayInfo,
  groupTracksByRelease,
  estimateDirectSupportImpact,
} from '@/lib/playlistToCrate';
import { searchBandcampDirectory } from '@/data/bandcampDirectory';

export const MCP_PROTOCOL_VERSION = '2025-03-26';

export const MCP_SERVER_INFO = {
  name: 'natural-selection-find-on-bandcamp',
  version: '1.0.0',
  description:
    'Natural Selection Find on Bandcamp MCP Server: resolve Spotify, Apple Music, SoundCloud, YouTube, or Discogs links and tracklists into Bandcamp-first purchase lists that maximize direct artist and label support.',
};

export const MCP_TOOLS = [
  {
    name: 'find_on_bandcamp',
    description:
      'Resolve a public Spotify, Apple Music, SoundCloud, YouTube, or Discogs playlist, album, or song URL (or a plain-text tracklist) into a Bandcamp-first buy list with direct artist/label support impact and verified fallback store links.',
    inputSchema: {
      type: 'object',
      properties: {
        url: {
          type: 'string',
          description:
            'Public Spotify, Apple Music, SoundCloud, YouTube, or Discogs playlist, album, or track URL.',
        },
        tracklistText: {
          type: 'string',
          description:
            'Plain-text tracklist (one track per line: "Artist - Song Title"). Used when url is not provided.',
        },
        enrich: {
          type: 'boolean',
          description: 'Whether to run live Bandcamp, Odesli, MusicBrainz, and iTunes verification (default true).',
        },
      },
    },
  },
  {
    name: 'lookup_bandcamp_directory',
    description:
      'Search the Natural Selection verified artist and record label Bandcamp storefront directory (including custom Bandcamp domains).',
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Artist name, record label name, or Bandcamp domain to search.',
        },
      },
    },
  },
  {
    name: 'get_bandcamp_friday_info',
    description:
      'Return the next first-Friday Bandcamp Friday date, countdown in days, and official confirmation link.',
    inputSchema: {
      type: 'object',
      properties: {},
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
 * Executes a single MCP JSON-RPC 2.0 message against the Find on Bandcamp engine.
 * Returns `null` for notifications (requests without an `id`).
 */
export async function handleFindOnBandcampMcp(payload) {
  if (!payload || typeof payload !== 'object' || payload.jsonrpc !== '2.0') {
    return jsonRpcError(null, -32600, 'Invalid Request: expected JSON-RPC 2.0 object.');
  }

  const { id, method, params } = payload;
  const isNotification = id === undefined;

  if (typeof method !== 'string' || !method) {
    return isNotification ? null : jsonRpcError(id, -32600, 'Invalid Request: missing method.');
  }

  if (method === 'initialize') {
    return jsonRpcResult(id, {
      protocolVersion: MCP_PROTOCOL_VERSION,
      capabilities: {
        tools: { listChanged: false },
      },
      serverInfo: MCP_SERVER_INFO,
    });
  }

  if (method === 'notifications/initialized') {
    return null;
  }

  if (method === 'ping') {
    return jsonRpcResult(id, {});
  }

  if (method === 'tools/list') {
    return jsonRpcResult(id, { tools: MCP_TOOLS });
  }

  if (method === 'tools/call') {
    const toolName = params?.name;
    const args = params?.arguments && typeof params.arguments === 'object' ? params.arguments : {};

    try {
      let data;
      if (toolName === 'find_on_bandcamp') {
        const url = typeof args.url === 'string' ? args.url.trim() : '';
        const tracklistText =
          typeof args.tracklistText === 'string' ? args.tracklistText.trim() : '';
        if (!url && !tracklistText) {
          return jsonRpcError(
            id,
            -32602,
            'Invalid params: provide either "url" or "tracklistText".'
          );
        }
        const crate = await resolvePlaylistToCrate({
          url,
          tracklistText,
          enrich: args.enrich !== false,
        });
        const friday = getBandcampFridayInfo();
        data = {
          ...crate,
          multiTrackReleases: groupTracksByRelease(crate.tracks || []),
          directSupportImpact: estimateDirectSupportImpact(crate.tracks || [], {
            isBandcampFriday: friday.isToday,
          }),
          bandcampFriday: friday,
        };
      } else if (toolName === 'lookup_bandcamp_directory') {
        const query = typeof args.query === 'string' ? args.query.trim() : '';
        const entries = searchBandcampDirectory(query);
        data = {
          query,
          count: entries.length,
          entries: entries.slice(0, 50),
        };
      } else if (toolName === 'get_bandcamp_friday_info') {
        data = getBandcampFridayInfo();
      } else {
        return jsonRpcError(id, -32601, `Unknown tool: ${String(toolName || '')}`);
      }

      return jsonRpcResult(id, {
        content: [
          {
            type: 'text',
            text: JSON.stringify(data, null, 2),
          },
        ],
        structuredContent: data,
      });
    } catch (err) {
      return jsonRpcResult(id, {
        isError: true,
        content: [
          {
            type: 'text',
            text: err instanceof Error ? err.message : 'Tool execution failed.',
          },
        ],
      });
    }
  }

  return isNotification
    ? null
    : jsonRpcError(id, -32601, `Method not found: ${method}`);
}

/**
 * Generates a downloadable SKILL.md instructing AI agents how to use the Find on Bandcamp MCP server.
 */
export function buildFindOnBandcampSkillMarkdown(
  origin = 'https://naturalselectiondeejaying.com'
) {
  const cleanOrigin = String(origin || 'https://naturalselectiondeejaying.com').replace(/\/+$/, '');
  return `---
name: find-on-bandcamp
description: Resolve Spotify, Apple Music, SoundCloud, YouTube, or Discogs playlists, albums, or songs into Bandcamp-first purchase lists that maximize direct payouts to independent artists and record labels.
---

# Find on Bandcamp (Natural Selection)

Use this skill when a user wants to buy music from a streaming playlist, album, song link, or tracklist while prioritizing **Bandcamp** (where ~82-85% of every purchase, and ~93% on Bandcamp Fridays, goes directly to independent artists and labels).

## MCP Server Configuration

Connect via Streamable HTTP MCP:

- **Endpoint**: \`${cleanOrigin}/api/mcp/find-on-bandcamp\`
- **Web UI**: \`${cleanOrigin}/dj-tools/find-on-bandcamp\`

\`\`\`json
{
  "mcpServers": {
    "find-on-bandcamp": {
      "url": "${cleanOrigin}/api/mcp/find-on-bandcamp"
    }
  }
}
\`\`\`

## Available Tools

1. **\`find_on_bandcamp\`**: Pass a public \`url\` (Spotify, Apple Music, SoundCloud, YouTube, or Discogs) or \`tracklistText\` ("Artist - Title" lines). Returns verified Bandcamp track/release/label/artist links, fallback download store links, multi-track release savings, and direct artist support impact.
2. **\`lookup_bandcamp_directory\`**: Search verified independent artist and record label Bandcamp storefronts (including custom domains).
3. **\`get_bandcamp_friday_info\`**: Check when the next first-Friday Bandcamp Friday occurs.

## Best Practices for Presenting Results

- Present **Bandcamp** links first (highlighting exact track, full release/EP, label storefront, or artist storefront matches).
- When multiple tracks share an album or EP, recommend buying the full release on Bandcamp to save money and increase artist support.
- Mention Bandcamp's included lossless formats (FLAC / WAV / AIFF) and direct artist payout share.
- For tracks not found on Bandcamp, present verified fallback store links alongside a direct Bandcamp search link and the artist/label storefront when available.
`;
}
