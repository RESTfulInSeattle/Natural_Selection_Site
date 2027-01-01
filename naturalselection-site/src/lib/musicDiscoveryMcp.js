import {
  MCP_PROTOCOL_VERSION,
  MCP_TOOLS as DIG_THIS_TOOLS,
  handleMcpJsonRpc as handleDigThisMcp,
} from '@/lib/digThisMcp';
import {
  MCP_TOOLS as FIND_ON_BANDCAMP_TOOLS,
  handleFindOnBandcampMcp,
} from '@/lib/findOnBandcampMcp';
import { digTrack, digLabelCatalog } from '@/lib/digThis';
import {
  resolvePlaylistToCrate,
  getBandcampFridayInfo,
  groupTracksByRelease,
  estimateDirectSupportImpact,
} from '@/lib/playlistToCrate';
import {
  lookupDirectoryBandcamp,
  searchBandcampDirectory,
} from '@/data/bandcampDirectory';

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
  {
    name: 'extract_mix_tracklist',
    description:
      'Parse a pasted DJ mix or radio show tracklist (including timestamps like "00:00", "[14:22]", "1:05:10" and optional "[Label]" tags) into a structured Bandcamp-first buy list with timestamps, release grouping, and direct artist support impact.',
    inputSchema: {
      type: 'object',
      properties: {
        mixText: {
          type: 'string',
          description: 'Raw pasted DJ mix or radio show tracklist (one track per line, optional timestamps and [Label] tags).',
        },
        enrich: {
          type: 'boolean',
          description: 'Run live Bandcamp, MusicBrainz, and iTunes verification (default true).',
        },
      },
      required: ['mixText'],
    },
  },
  {
    name: 'explore_label_tree',
    description:
      'Explore an independent record label catalog, official Bandcamp storefront (including custom domains), catalog releases, and genre-related independent labels in the Natural Selection directory.',
    inputSchema: {
      type: 'object',
      properties: {
        label: { type: 'string', description: 'Record label name (e.g. "Ninja Tune", "Warp Records").' },
        labelId: { type: 'string', description: 'Optional MusicBrainz label MBID.' },
      },
      required: ['label'],
    },
  },
  {
    name: 'build_set_crate',
    description:
      'Given a seed track (title + artist) and optional target BPM or vibe note, digs the track lineage (BPM mix window, record label, top tracks, similar artists) and assembles a cohesive Bandcamp-first DJ set crate.',
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Seed song title.' },
        artist: { type: 'string', description: 'Seed artist name.' },
        targetBpm: { type: 'number', description: 'Optional target BPM for the set.' },
        vibe: { type: 'string', description: 'Optional room/vibe context (e.g. "warm-up deep house").' },
        enrich: {
          type: 'boolean',
          description: 'Run live dig and Bandcamp resolution (default true).',
        },
      },
      required: ['title'],
    },
  },
];

/**
 * Parses a timestamped DJ mix or radio show tracklist (e.g. "00:00 Artist - Title [Label]")
 * into clean structured entries preserving timestamps and optional bracketed label names.
 */
export function parseTimestampedMixTracklist(rawText = '') {
  const lines = String(rawText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const parsed = [];
  for (const line of lines) {
    let working = line;
    let timestamp = null;

    // Match leading timestamps: "00:00", "1:05:22", "[12:34]", "(04:15)" followed by optional dash/dot/space
    const tsMatch = working.match(
      /^[\(\[]?(\d{1,2}:\d{2}(?::\d{2})?)[\)\]]?\s*(?:[-–—|:]\s*|\s+)/
    );
    if (tsMatch) {
      timestamp = tsMatch[1];
      working = working.slice(tsMatch[0].length).trim();
    }

    // Strip leading track index like "01. " or "1) "
    working = working.replace(/^\d{1,3}\s*[.)]\s+/, '').trim();
    if (!working || working.length < 2) continue;

    // Extract optional trailing label in brackets like "[Ninja Tune]" (ignoring mix/free-dl tags)
    let label = null;
    const labelMatch = working.match(/\s*\[([^\]]{2,60})\]\s*$/);
    if (
      labelMatch &&
      !/\b(free\s*d\/?l|download|official|remix|edit|dub|mix|vip|id|unreleased|promo)\b/i.test(
        labelMatch[1]
      )
    ) {
      label = labelMatch[1].trim();
      working = working.slice(0, labelMatch.index).trim();
    }

    if (!working || /^id\s*[-–—]\s*id$/i.test(working)) continue;

    parsed.push({
      index: parsed.length + 1,
      timestamp,
      label,
      rawLine: working,
    });
    if (parsed.length >= 100) break;
  }

  return parsed;
}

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

    if (toolName === 'extract_mix_tracklist') {
      const mixText = typeof args.mixText === 'string' ? args.mixText.trim() : '';
      if (!mixText) {
        return jsonRpcError(id, -32602, 'Invalid params: "mixText" is required.');
      }
      const parsedEntries = parseTimestampedMixTracklist(mixText);
      if (parsedEntries.length === 0) {
        return jsonRpcError(id, -32602, 'No track lines could be parsed from "mixText".');
      }
      try {
        const cleanLines = parsedEntries.map((e) => e.rawLine).join('\n');
        const crate = await resolvePlaylistToCrate({
          tracklistText: cleanLines,
          enrich: args.enrich !== false,
        });
        const tracksWithTimestamps = (crate.tracks || []).map((t, idx) => ({
          ...t,
          timestamp: parsedEntries[idx]?.timestamp || null,
          label: t.label || parsedEntries[idx]?.label || null,
        }));
        const friday = getBandcampFridayInfo();
        const data = {
          ...crate,
          platform: 'mix-tracklist',
          platformLabel: 'DJ Mix Tracklist',
          tracks: tracksWithTimestamps,
          multiTrackReleases: groupTracksByRelease(tracksWithTimestamps),
          directSupportImpact: estimateDirectSupportImpact(tracksWithTimestamps, {
            isBandcampFriday: friday.isToday,
          }),
          bandcampFriday: friday,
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
              text: err instanceof Error ? err.message : 'Mix tracklist extraction failed.',
            },
          ],
        });
      }
    }

    if (toolName === 'explore_label_tree') {
      const label = typeof args.label === 'string' ? args.label.trim() : '';
      const labelId = typeof args.labelId === 'string' ? args.labelId.trim() : undefined;
      if (!label) {
        return jsonRpcError(id, -32602, 'Invalid params: "label" is required.');
      }
      try {
        const dirMatch = lookupDirectoryBandcamp({ label });
        const dirMatches = searchBandcampDirectory(label);
        const seedGenres = new Set(
          dirMatches.flatMap((m) => (Array.isArray(m.genres) ? m.genres : []))
        );
        const relatedLabels =
          seedGenres.size > 0
            ? searchBandcampDirectory('')
                .filter(
                  (entry) =>
                    entry.kind === 'label' &&
                    entry.name.toLowerCase() !== label.toLowerCase() &&
                    (entry.genres || []).some((g) => seedGenres.has(g))
                )
                .slice(0, 8)
            : [];

        let catalog = null;
        if (args.enrich !== false) {
          try {
            catalog = await digLabelCatalog({ label, labelId, fetchImpl });
          } catch {
            catalog = null;
          }
        }

        const data = {
          label,
          bandcampStorefrontUrl:
            dirMatch.labelUrl || catalog?.links?.bandcamp || null,
          bandcampSearchUrl: `https://bandcamp.com/search?q=${encodeURIComponent(label)}&item_type=b`,
          genres: Array.from(seedGenres),
          relatedIndependentLabels: relatedLabels,
          catalog,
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
              text: err instanceof Error ? err.message : 'Label tree exploration failed.',
            },
          ],
        });
      }
    }

    if (toolName === 'build_set_crate') {
      const title = typeof args.title === 'string' ? args.title.trim() : '';
      const artist = typeof args.artist === 'string' ? args.artist.trim() : '';
      const targetBpm = typeof args.targetBpm === 'number' ? args.targetBpm : null;
      const vibe = typeof args.vibe === 'string' ? args.vibe.trim() : null;
      if (!title) {
        return jsonRpcError(id, -32602, 'Invalid params: "title" is required.');
      }
      try {
        const seedLine = artist ? `${artist} - ${title}` : title;
        let digReport = null;
        if (args.enrich !== false) {
          try {
            digReport = await digTrack({ title, artist, fetchImpl });
          } catch {
            digReport = null;
          }
        }

        const candidateLines = [seedLine];
        const artistTracks = Array.isArray(digReport?.artist?.topTracks)
          ? digReport.artist.topTracks.slice(0, 3)
          : [];
        for (const t of artistTracks) {
          const line = `${artist || digReport?.track?.artist || ''} - ${t.title || t.name || ''}`.trim();
          if (line && !candidateLines.some((c) => c.toLowerCase() === line.toLowerCase())) {
            candidateLines.push(line);
          }
        }

        const crate = await resolvePlaylistToCrate({
          tracklistText: candidateLines.join('\n'),
          enrich: args.enrich !== false,
        });
        const friday = getBandcampFridayInfo();
        const data = {
          seed: { title, artist, targetBpm, vibe },
          bpmWindow: digReport?.bpm || (targetBpm ? { bpm: targetBpm, plusMinus6: [Number((targetBpm * 0.94).toFixed(1)), Number((targetBpm * 1.06).toFixed(1))] } : null),
          similarArtists: Array.isArray(digReport?.similarArtists)
            ? digReport.similarArtists.slice(0, 6)
            : [],
          crate,
          directSupportImpact: estimateDirectSupportImpact(crate.tracks || [], {
            isBandcampFriday: friday.isToday,
          }),
          bandcampFriday: friday,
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
              text: err instanceof Error ? err.message : 'Set crate build failed.',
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
    pluginManifest: `${cleanOrigin}/dj-tools/agents/plugin.json`,
    openData: {
      bandcampDirectory: `${cleanOrigin}/api/open-data/bandcamp-directory.json`,
    },
  };
}

/**
 * Generates an installable Agent Plugin manifest (plugin.json) bundling Natural Selection's
 * Unified Music Discovery MCP server, downloadable SKILL.md files, and open Bandcamp dataset.
 */
export function buildAgentPluginManifest(origin = 'https://naturalselectionmusic.com') {
  const cleanOrigin = String(origin || 'https://naturalselectionmusic.com').replace(/\/+$/, '');
  return {
    schemaVersion: '1.0',
    name: 'natural-selection-music-discovery',
    displayName: 'Natural Selection Music Discovery',
    version: '1.0.0',
    description:
      'Bandcamp-first music discovery, deep DJ crate digging, mix tracklist extraction, and independent record label exploration for AI agents.',
    author: {
      name: 'Natural Selection (Dave Clayton / Clayton The Chemist)',
      url: cleanOrigin,
    },
    homepage: `${cleanOrigin}/dj-tools/agents`,
    license: 'MIT',
    mcpServers: {
      'natural-selection-music-discovery': {
        transport: 'streamable-http',
        url: `${cleanOrigin}/api/mcp/music-discovery`,
      },
    },
    skills: [
      {
        name: 'natural-selection-music-discovery',
        url: `${cleanOrigin}/dj-tools/agents/skill.md`,
      },
      {
        name: 'find-on-bandcamp',
        url: `${cleanOrigin}/dj-tools/find-on-bandcamp/skill.md`,
      },
      {
        name: 'dig-this',
        url: `${cleanOrigin}/dj-tools/dig-this/skill.md`,
      },
    ],
    openData: {
      bandcampDirectory: `${cleanOrigin}/api/open-data/bandcamp-directory.json`,
      license: 'CC0-1.0',
    },
    tools: UNIFIED_MCP_TOOLS.map((t) => t.name),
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
- [Installable Agent Plugin Manifest (plugin.json)](${cleanOrigin}/dj-tools/agents/plugin.json): Ready-to-install plugin manifest bundling the unified MCP server, all 3 Agent Skills, and the CC0 Bandcamp directory dataset.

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
