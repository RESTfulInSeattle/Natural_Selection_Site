import {
  MCP_PROTOCOL_VERSION,
  MCP_TOOLS as DIG_THIS_TOOLS,
  handleMcpJsonRpc as handleDigThisMcp,
} from '@/lib/digThisMcp';
import {
  MCP_TOOLS as FIND_ON_BANDCAMP_TOOLS,
  handleFindOnBandcampMcp,
} from '@/lib/findOnBandcampMcp';
import { digTrack } from '@/lib/digThis';
import {
  resolvePlaylistToCrate,
  getBandcampFridayInfo,
  groupTracksByRelease,
  estimateDirectSupportImpact,
} from '@/lib/playlistToCrate';

export { MCP_PROTOCOL_VERSION };

export const UNIFIED_MCP_SERVER_INFO = {
  name: 'natural-selection-music-discovery',
  version: '1.0.0',
  description:
    'Natural Selection Unified Music Discovery MCP Server: combine deep DJ crate digging (record labels, BPM mix windows, producer/remixer credits, artist aliases) with Bandcamp-first purchase resolution that maximizes direct payouts to independent artists and labels.',
};

const COMPOSITE_TOOLS = [
  {
    name: 'dig_and_find_on_bandcamp',
    description:
      'Composite music discovery workflow: given a song (title + artist) or a streaming URL (Spotify, Apple Music, SoundCloud, YouTube, Discogs), uncovers deep musical lineage (record label, BPM, credits, aliases, similar artists) AND resolves Bandcamp-first purchase links, label/artist storefronts, and direct artist support impact in one call.',
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Song title (for single-track dig + Bandcamp lookup).' },
        artist: { type: 'string', description: 'Artist name (recommended when providing title).' },
        url: {
          type: 'string',
          description:
            'Optional public Spotify, Apple Music, SoundCloud, YouTube, or Discogs playlist, album, or track URL.',
        },
        tracklistText: {
          type: 'string',
          description: 'Optional plain-text tracklist (one "Artist - Title" per line).',
        },
        enrich: {
          type: 'boolean',
          description: 'Run live Bandcamp, Odesli, MusicBrainz, and iTunes verification (default true).',
        },
      },
    },
  },
];

export const UNIFIED_MCP_TOOLS = [
  ...COMPOSITE_TOOLS,
  ...FIND_ON_BANDCAMP_TOOLS,
  ...DIG_THIS_TOOLS,
];

const DIG_THIS_TOOL_NAMES = new Set(DIG_THIS_TOOLS.map((t) => t.name));
const BANDCAMP_TOOL_NAMES = new Set(FIND_ON_BANDCAMP_TOOLS.map((t) => t.name));

function jsonRpcError(id, code, message, data = undefined) {
  const err = { code, message };
  if (data !== undefined) err.data = data;
  return { jsonrpc: '2.0', id: id ?? null, error: err };
}

function jsonRpcResult(id, result) {
  return { jsonrpc: '2.0', id, result };
}

/**
 * Executes a single MCP JSON-RPC 2.0 message against the Unified Music Discovery server.
 */
export async function handleUnifiedMusicMcp(payload, { fetchImpl = fetch } = {}) {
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
      serverInfo: UNIFIED_MCP_SERVER_INFO,
    });
  }

  if (method === 'notifications/initialized') {
    return null;
  }

  if (method === 'ping') {
    return jsonRpcResult(id, {});
  }

  if (method === 'tools/list') {
    return jsonRpcResult(id, { tools: UNIFIED_MCP_TOOLS });
  }

  if (method === 'tools/call') {
    const toolName = params?.name;
    const args = params?.arguments && typeof params.arguments === 'object' ? params.arguments : {};

    if (BANDCAMP_TOOL_NAMES.has(toolName)) {
      return handleFindOnBandcampMcp(payload);
    }

    if (DIG_THIS_TOOL_NAMES.has(toolName)) {
      return handleDigThisMcp(payload, { fetchImpl });
    }

    if (toolName === 'dig_and_find_on_bandcamp') {
      const title = typeof args.title === 'string' ? args.title.trim() : '';
      const artist = typeof args.artist === 'string' ? args.artist.trim() : '';
      const url = typeof args.url === 'string' ? args.url.trim() : '';
      const tracklistText =
        typeof args.tracklistText === 'string' ? args.tracklistText.trim() : '';

      if (!title && !url && !tracklistText) {
        return jsonRpcError(
          id,
          -32602,
          'Invalid params: provide "title" (with optional "artist"), "url", or "tracklistText".'
        );
      }

      try {
        const manualText =
          tracklistText || (!url && title ? (artist ? `${artist} - ${title}` : title) : '');
        const crate = await resolvePlaylistToCrate({
          url,
          tracklistText: manualText,
          enrich: args.enrich !== false,
        });

        const seedTrack = crate.tracks?.[0] || null;
        const digTitle = title || seedTrack?.searchTitle || seedTrack?.title || '';
        const digArtist = artist || seedTrack?.searchArtist || seedTrack?.artist || '';

        let digReport = null;
        if (digTitle && args.enrich !== false) {
          try {
            digReport = await digTrack({ title: digTitle, artist: digArtist, fetchImpl });
          } catch {
            digReport = null;
          }
        }

        const friday = getBandcampFridayInfo();
        const data = {
          crate,
          multiTrackReleases: groupTracksByRelease(crate.tracks || []),
          directSupportImpact: estimateDirectSupportImpact(crate.tracks || [], {
            isBandcampFriday: friday.isToday,
          }),
          bandcampFriday: friday,
          digReport,
        };

        return jsonRpcResult(id, {
          content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
          structuredContent: data,
        });
      } catch (err) {
        return jsonRpcResult(id, {
          isError: true,
          content: [
            {
              type: 'text',
              text: err instanceof Error ? err.message : 'Composite discovery failed.',
            },
          ],
        });
      }
    }

    return jsonRpcError(id, -32601, `Unknown tool: ${String(toolName || '')}`);
  }

  return isNotification
    ? null
    : jsonRpcError(id, -32601, `Method not found: ${method}`);
}

/**
 * Generates the /.well-known/mcp.json discovery manifest.
 */
export function buildWellKnownMcpManifest(origin = 'https://naturalselectionmusic.com') {
  const cleanOrigin = String(origin || 'https://naturalselectionmusic.com').replace(/\/+$/, '');
  return {
    schemaVersion: '1.0',
    provider: {
      name: 'Natural Selection',
      url: cleanOrigin,
      description:
        'Independent music label, DJ collective, and open agentic music discovery resource prioritizing Bandcamp and direct artist/label support.',
    },
    servers: [
      {
        id: 'natural-selection-music-discovery',
        name: 'Natural Selection Music Discovery (Unified)',
        transport: 'streamable-http',
        protocolVersion: MCP_PROTOCOL_VERSION,
        endpoint: `${cleanOrigin}/api/mcp/music-discovery`,
        skillUrl: `${cleanOrigin}/dj-tools/agents/skill.md`,
        tools: UNIFIED_MCP_TOOLS.map((t) => t.name),
      },
      {
        id: 'natural-selection-find-on-bandcamp',
        name: 'Find on Bandcamp',
        transport: 'streamable-http',
        protocolVersion: MCP_PROTOCOL_VERSION,
        endpoint: `${cleanOrigin}/api/mcp/find-on-bandcamp`,
        skillUrl: `${cleanOrigin}/dj-tools/find-on-bandcamp/skill.md`,
        tools: FIND_ON_BANDCAMP_TOOLS.map((t) => t.name),
      },
      {
        id: 'natural-selection-dig-this',
        name: 'Dig This (DJ Crate Discovery)',
        transport: 'streamable-http',
        protocolVersion: MCP_PROTOCOL_VERSION,
        endpoint: `${cleanOrigin}/api/mcp/dig-this`,
        skillUrl: `${cleanOrigin}/dj-tools/dig-this/skill.md`,
        tools: DIG_THIS_TOOLS.map((t) => t.name),
      },
    ],
    llmsTxt: `${cleanOrigin}/llms.txt`,
    llmsFullTxt: `${cleanOrigin}/llms-full.txt`,
    openData: {
      bandcampDirectory: `${cleanOrigin}/api/open-data/bandcamp-directory.json`,
    },
  };
}

/**
 * Generates concise /llms.txt for AI crawlers, LLM search engines, and coding agents.
 */
export function buildLlmsTxt(origin = 'https://naturalselectionmusic.com') {
  const cleanOrigin = String(origin || 'https://naturalselectionmusic.com').replace(/\/+$/, '');
  return `# Natural Selection - Agentic Music Discovery & Independent Artist Support

> Open, zero-key-required music discovery and Bandcamp-first purchasing tools built by Natural Selection (Dave Clayton / Clayton The Chemist) to help listeners, DJs, and AI agents uncover musical lineage and buy music directly from independent artists and record labels.

## Unified MCP Server (Recommended)
- [Unified Music Discovery MCP Endpoint](${cleanOrigin}/api/mcp/music-discovery): Streamable HTTP JSON-RPC 2.0 server combining crate digging, Bandcamp-first purchase resolution, and artist/label directory lookups.
- [Unified Agent Skill (SKILL.md)](${cleanOrigin}/dj-tools/agents/skill.md): Ready-to-install skill instructions for Claude Desktop, Cursor, Antigravity, and Codex.
- [MCP Discovery Manifest](${cleanOrigin}/.well-known/mcp.json): Machine-readable registry of all Natural Selection MCP servers and tools.

## Specialized Tools & Endpoints
- [Find on Bandcamp Web UI](${cleanOrigin}/dj-tools/find-on-bandcamp): Convert Spotify, Apple Music, SoundCloud, YouTube, Discogs links or .m3u/.csv/.txt tracklists into Bandcamp-first buy lists (~82-85% direct to artists, ~93% on Bandcamp Fridays).
- [Find on Bandcamp MCP Server](${cleanOrigin}/api/mcp/find-on-bandcamp): Dedicated MCP endpoint for Bandcamp-first playlist and tracklist resolution.
- [Find on Bandcamp Skill](${cleanOrigin}/dj-tools/find-on-bandcamp/skill.md): Agent skill focused on direct-to-artist purchasing.
- [Dig This Web UI](${cleanOrigin}/dj-tools/dig-this): Deep DJ crate digging for record labels, catalog numbers, BPM mix windows, producer/remixer credits, and artist aliases.
- [Dig This MCP Server](${cleanOrigin}/api/mcp/dig-this): Dedicated MCP endpoint for deep crate digging and label catalog exploration.
- [Dig This Skill](${cleanOrigin}/dj-tools/dig-this/skill.md): Agent skill for DJ crate discovery.
- [Verified Artist & Label Bandcamp Directory API](${cleanOrigin}/api/dj-tools/find-on-bandcamp/directory): Query or submit verified independent artist and record label Bandcamp storefronts (including custom domains).
- [Open Independent Bandcamp Directory Dataset (CC0 JSON)](${cleanOrigin}/api/open-data/bandcamp-directory.json): Public, CORS-enabled JSON feed of verified independent artists, record labels, genre tags, and custom Bandcamp domains for AI agents and music apps.

## Full Documentation
- [llms-full.txt](${cleanOrigin}/llms-full.txt): Complete MCP tool schemas, JSON-RPC examples, and music discovery guidance for agents.
`;
}

/**
 * Generates expanded /llms-full.txt with full MCP tool schemas and JSON-RPC usage examples.
 */
export function buildLlmsFullTxt(origin = 'https://naturalselectionmusic.com') {
  const cleanOrigin = String(origin || 'https://naturalselectionmusic.com').replace(/\/+$/, '');
  const toolDocs = UNIFIED_MCP_TOOLS.map(
    (tool) => `### \`${tool.name}\`
${tool.description}

Input schema:
\`\`\`json
${JSON.stringify(tool.inputSchema, null, 2)}
\`\`\``
  ).join('\n\n');

  return `${buildLlmsTxt(cleanOrigin)}

---

## Quick MCP Client Configuration

\`\`\`json
{
  "mcpServers": {
    "natural-selection-music-discovery": {
      "url": "${cleanOrigin}/api/mcp/music-discovery"
    }
  }
}
\`\`\`

## Example JSON-RPC 2.0 Tool Call

\`\`\`json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "dig_and_find_on_bandcamp",
    "arguments": {
      "title": "Glue",
      "artist": "Bicep"
    }
  }
}
\`\`\`

## Unified MCP Tool Reference

${toolDocs}
`;
}

/**
 * Generates the unified downloadable SKILL.md for /dj-tools/agents/skill.md.
 */
export function buildUnifiedMusicSkillMarkdown(origin = 'https://naturalselectionmusic.com') {
  const cleanOrigin = String(origin || 'https://naturalselectionmusic.com').replace(/\/+$/, '');
  return `---
name: natural-selection-music-discovery
description: Discover music lineage (record labels, BPM mix windows, producer/remixer credits, artist aliases) and resolve Spotify, Apple Music, SoundCloud, YouTube, or Discogs playlists and songs into Bandcamp-first purchase lists that maximize direct artist and label payouts.
---

# Natural Selection Music Discovery Skill

Use this skill whenever a user wants to:
- Dig deeper into a song, artist, or record label (label imprints, catalog numbers, BPM, credits, aliases, similar artists).
- Convert a Spotify, Apple Music, SoundCloud, YouTube, or Discogs link (or a plain-text tracklist) into a **Bandcamp-first buy list** so more of every purchase goes directly to independent artists and labels (~82-85%, and ~93% on Bandcamp Fridays).
- Look up verified independent artist or label Bandcamp storefronts (including custom domains).

## MCP Server Configuration

- **Unified Endpoint**: \`${cleanOrigin}/api/mcp/music-discovery\`
- **Discovery Manifest**: \`${cleanOrigin}/.well-known/mcp.json\`
- **Web Tools**: \`${cleanOrigin}/dj-tools/find-on-bandcamp\` and \`${cleanOrigin}/dj-tools/dig-this\`

\`\`\`json
{
  "mcpServers": {
    "natural-selection-music-discovery": {
      "url": "${cleanOrigin}/api/mcp/music-discovery"
    }
  }
}
\`\`\`

## Recommended Workflows

1. **Single Song Deep Dive + Direct Purchase**: Call \`dig_and_find_on_bandcamp\` with \`title\` and \`artist\` to get both musical lineage and verified Bandcamp buy links in one step.
2. **Playlist / Album / Mix to Bandcamp Buy List**: Call \`find_on_bandcamp\` with \`url\` or \`tracklistText\`. Highlight Bandcamp matches first, call out multi-track albums where buying the full release saves money, and mention Bandcamp's included lossless formats (FLAC / WAV / AIFF).
3. **Label & Scene Exploration**: Call \`dig_label_catalog\` and \`lookup_bandcamp_directory\` to guide listeners toward independent record label catalogs and Bandcamp storefronts.
4. **Bandcamp Friday Planning**: Call \`get_bandcamp_friday_info\` to let buyers know when the next first-Friday payout boost occurs.
`;
}
