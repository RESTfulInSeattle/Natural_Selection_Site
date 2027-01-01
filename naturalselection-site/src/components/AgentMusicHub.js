'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { UNIFIED_MCP_TOOLS } from '@/lib/musicDiscoveryMcp';

const CLIENT_TABS = [
  { id: 'antigravity', label: 'Antigravity / Cursor' },
  { id: 'claude', label: 'Claude Desktop' },
  { id: 'codex', label: 'Codex / Generic HTTP' },
  { id: 'curl', label: 'cURL (JSON-RPC)' },
];

const EXAMPLE_PROMPTS = [
  'Take this Spotify playlist URL, find every track on Bandcamp, group by record label, and tell me how much goes directly to independent artists.',
  'Dig "Glue" by Bicep: uncover the record label, BPM mix window, producer credits, and direct Bandcamp purchase link.',
  'Look up Ninja Tune and Warp Records in the Bandcamp directory and tell me when the next Bandcamp Friday is.',
  'Convert this pasted DJ mix tracklist into a Bandcamp-first buy list and highlight any multi-track albums where buying the full release saves money.',
];

const PLAYGROUND_TOOLS = [
  {
    name: 'dig_and_find_on_bandcamp',
    label: 'dig_and_find_on_bandcamp (Composite)',
    defaultArgs: { title: 'Glue', artist: 'Bicep', enrich: true },
  },
  {
    name: 'extract_mix_tracklist',
    label: 'extract_mix_tracklist (Timestamped DJ Mix)',
    defaultArgs: {
      mixText: '00:00 Bicep - Glue [Ninja Tune]\n04:30 Kerri Chandler - Rain\n09:15 Four Tet - Two Thousand and Seventeen',
      enrich: true,
    },
  },
  {
    name: 'explore_label_tree',
    label: 'explore_label_tree (Record Label Catalog & Related)',
    defaultArgs: { label: 'Ninja Tune' },
  },
  {
    name: 'build_set_crate',
    label: 'build_set_crate (Seed Track -> DJ Crate)',
    defaultArgs: { title: 'Glue', artist: 'Bicep', targetBpm: 130, vibe: 'peak-time breakbeat house' },
  },
  {
    name: 'find_on_bandcamp',
    label: 'find_on_bandcamp',
    defaultArgs: { tracklistText: 'Bicep - Glue\nKerri Chandler - Rain', enrich: true },
  },
  {
    name: 'lookup_bandcamp_directory',
    label: 'lookup_bandcamp_directory',
    defaultArgs: { query: 'Ninja Tune' },
  },
  {
    name: 'get_bandcamp_friday_info',
    label: 'get_bandcamp_friday_info',
    defaultArgs: {},
  },
  {
    name: 'build_crate_links',
    label: 'build_crate_links',
    defaultArgs: { title: 'Glue', artist: 'Bicep', label: 'Ninja Tune' },
  },
];

const SKILL_CARDS = [
  {
    title: 'Unified Music Discovery Skill',
    badge: 'Recommended',
    description:
      'Combines Dig This lineage digging, Find on Bandcamp purchasing, and the verified artist/label directory behind one MCP server.',
    endpoint: '/api/mcp/music-discovery',
    skillHref: '/dj-tools/agents/skill.md?download=1',
    viewHref: '/dj-tools/agents/skill.md',
  },
  {
    title: 'Find on Bandcamp Skill',
    badge: 'Direct Artist Support',
    description:
      'Focused on converting Spotify, Apple Music, SoundCloud, YouTube, Discogs links and tracklists into Bandcamp-first buy lists.',
    endpoint: '/api/mcp/find-on-bandcamp',
    skillHref: '/dj-tools/find-on-bandcamp/skill.md?download=1',
    viewHref: '/dj-tools/find-on-bandcamp/skill.md',
  },
  {
    title: 'Dig This Crate Skill',
    badge: 'DJ Lineage',
    description:
      'Focused on deep crate digging: record labels, catalog numbers, BPM mix windows, producer/remixer credits, and artist aliases.',
    endpoint: '/api/mcp/dig-this',
    skillHref: '/dj-tools/dig-this/skill.md?download=1',
    viewHref: '/dj-tools/dig-this/skill.md',
  },
];

export default function AgentMusicHub() {
  const [activeClient, setActiveClient] = useState('antigravity');
  const [copiedKey, setCopiedKey] = useState('');

  // Live MCP Playground state
  const [selectedTool, setSelectedTool] = useState('lookup_bandcamp_directory');
  const [argsJson, setArgsJson] = useState(
    JSON.stringify({ query: 'Ninja Tune' }, null, 2)
  );
  const [playgroundBusy, setPlaygroundBusy] = useState(false);
  const [playgroundError, setPlaygroundError] = useState('');
  const [playgroundResult, setPlaygroundResult] = useState('');

  // Artist & Label AI Indexing submission state
  const [indexKind, setIndexKind] = useState('artist');
  const [indexName, setIndexName] = useState('');
  const [indexUrl, setIndexUrl] = useState('');
  const [indexGenres, setIndexGenres] = useState('');
  const [indexBusy, setIndexBusy] = useState(false);
  const [indexMessage, setIndexMessage] = useState('');
  const [indexError, setIndexError] = useState('');

  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://naturalselectionmusic.com';

  const unifiedEndpoint = `${origin}/api/mcp/music-discovery`;

  const configSnippet = useMemo(() => {
    if (activeClient === 'curl') {
      return `curl -X POST ${unifiedEndpoint} \\
  -H "Content-Type: application/json" \\
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "tools/call",
    "params": {
      "name": "dig_and_find_on_bandcamp",
      "arguments": { "title": "Glue", "artist": "Bicep" }
    }
  }'`;
    }
    if (activeClient === 'claude') {
      return JSON.stringify(
        {
          mcpServers: {
            'natural-selection-music-discovery': {
              command: 'npx',
              args: ['-y', 'mcp-remote', unifiedEndpoint],
            },
          },
        },
        null,
        2
      );
    }
    return JSON.stringify(
      {
        mcpServers: {
          'natural-selection-music-discovery': {
            url: unifiedEndpoint,
          },
        },
      },
      null,
      2
    );
  }, [activeClient, unifiedEndpoint]);

  const handleCopy = async (text, key) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(''), 2000);
    } catch {
      setCopiedKey('');
    }
  };

  const handleToolChange = (toolName) => {
    setSelectedTool(toolName);
    const found = PLAYGROUND_TOOLS.find((t) => t.name === toolName);
    if (found) {
      setArgsJson(JSON.stringify(found.defaultArgs, null, 2));
    }
    setPlaygroundError('');
    setPlaygroundResult('');
  };

  const handleRunPlayground = async (e) => {
    e.preventDefault();
    setPlaygroundError('');
    setPlaygroundResult('');

    let parsedArgs;
    try {
      parsedArgs = argsJson.trim() ? JSON.parse(argsJson) : {};
    } catch {
      setPlaygroundError('Arguments must be valid JSON.');
      return;
    }

    setPlaygroundBusy(true);
    try {
      const res = await fetch('/api/mcp/music-discovery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'tools/call',
          params: {
            name: selectedTool,
            arguments: parsedArgs,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok || data?.error) {
        setPlaygroundError(data?.error?.message || `Request failed (HTTP ${res.status}).`);
        return;
      }
      const structured = data?.result?.structuredContent ?? data?.result ?? data;
      setPlaygroundResult(JSON.stringify(structured, null, 2));
    } catch {
      setPlaygroundError('Network error calling /api/mcp/music-discovery.');
    } finally {
      setPlaygroundBusy(false);
    }
  };

  const handleArtistOnboardingSubmit = async (e) => {
    e.preventDefault();
    setIndexBusy(true);
    setIndexError('');
    setIndexMessage('');
    try {
      const res = await fetch('/api/dj-tools/find-on-bandcamp/directory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: indexKind,
          name: indexName.trim(),
          bandcampUrl: indexUrl.trim(),
          genres: indexGenres,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setIndexError(data?.error || 'Could not add Bandcamp storefront.');
        return;
      }
      setIndexMessage(data.message || 'Indexed in the open Bandcamp directory!');
      setIndexName('');
      setIndexUrl('');
      setIndexGenres('');
    } catch {
      setIndexError('Network error while submitting to the Bandcamp directory.');
    } finally {
      setIndexBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Auto-Discovery Links Strip */}
      <div className="theme-card-glass rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-extrabold uppercase tracking-wider theme-heading">
              Machine-Readable Discovery Endpoints
            </h2>
            <p className="text-xs theme-muted mt-1">
              Open, zero-API-key endpoints built for AI agents, MCP clients, LLM crawlers, and music apps.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/llms.txt"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-lg text-xs font-bold theme-card-subtle theme-heading hover:opacity-85"
            >
              /llms.txt ↗
            </a>
            <a
              href="/llms-full.txt"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-lg text-xs font-bold theme-card-subtle theme-heading hover:opacity-85"
            >
              /llms-full.txt ↗
            </a>
            <a
              href="/.well-known/mcp.json"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-cyan-500/15 text-cyan-800 dark:text-cyan-200 border border-cyan-500/35 hover:opacity-85"
            >
              /.well-known/mcp.json ↗
            </a>
            <a
              href="/api/mcp/music-discovery"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-lg text-xs font-bold theme-card-subtle theme-heading hover:opacity-85"
            >
              /api/mcp/music-discovery ↗
            </a>
            <a
              href="/api/open-data/bandcamp-directory.json"
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-lg text-xs font-bold theme-card-subtle theme-heading hover:opacity-85"
            >
              /api/open-data/bandcamp-directory.json ↗
            </a>
            <a
              href="/dj-tools/agents/plugin.json?download=1"
              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white"
            >
              Download plugin.json ↓
            </a>
          </div>
        </div>
      </div>

      {/* Quick Connect MCP Config */}
      <div className="theme-card-glass rounded-2xl p-5 sm:p-7 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold theme-heading">
              1. Connect Your AI Agent (Streamable HTTP MCP)
            </h2>
            <p className="text-xs sm:text-sm theme-muted mt-0.5">
              Add one config entry to give your agent all {UNIFIED_MCP_TOOLS.length} Natural Selection music discovery and Bandcamp tools.
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleCopy(configSnippet, 'config')}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-cyan-600 hover:bg-cyan-500 text-white cursor-pointer shrink-0"
          >
            {copiedKey === 'config' ? 'Copied Config!' : 'Copy Config'}
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {CLIENT_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveClient(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                activeClient === tab.id
                  ? 'bg-cyan-500/20 border-cyan-500/60 theme-heading'
                  : 'theme-card-subtle border-slate-900/10 dark:border-white/10 theme-muted hover:theme-heading'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <pre className="p-4 rounded-xl bg-slate-950/5 dark:bg-black/45 border border-slate-900/10 dark:border-white/10 text-xs font-mono theme-body overflow-x-auto">
          {configSnippet}
        </pre>
      </div>

      {/* Downloadable Agent Skills */}
      <div className="space-y-3">
        <h2 className="text-base sm:text-lg font-extrabold theme-heading px-1">
          2. Downloadable Agent Skills (SKILL.md)
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {SKILL_CARDS.map((card) => (
            <div
              key={card.title}
              className="theme-card-glass rounded-2xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2">
                <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-cyan-500/15 text-cyan-800 dark:text-cyan-200 border border-cyan-500/30">
                  {card.badge}
                </span>
                <h3 className="text-sm sm:text-base font-extrabold theme-heading">
                  {card.title}
                </h3>
                <p className="text-xs theme-body leading-relaxed">{card.description}</p>
                <p className="text-[11px] font-mono theme-muted break-all">{card.endpoint}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-900/8 dark:border-white/8">
                <a
                  href={card.skillHref}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-cyan-600 hover:bg-cyan-500 text-white"
                >
                  Download SKILL.md ↓
                </a>
                <a
                  href={card.viewHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold theme-card-subtle theme-heading hover:opacity-85"
                >
                  View ↗
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Live In-Browser MCP Playground */}
      <div className="theme-card-glass rounded-2xl p-5 sm:p-7 space-y-4">
        <div>
          <h2 className="text-base sm:text-lg font-extrabold theme-heading">
            3. Live MCP Tool Playground
          </h2>
          <p className="text-xs sm:text-sm theme-muted mt-0.5">
            Run a real JSON-RPC 2.0 request against <code className="font-mono">/api/mcp/music-discovery</code> right from your browser.
          </p>
        </div>

        <form onSubmit={handleRunPlayground} className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1">
              <label htmlFor="mcp-tool-select" className="block text-[11px] font-bold uppercase tracking-wider theme-muted mb-1">
                MCP Tool
              </label>
              <select
                id="mcp-tool-select"
                value={selectedTool}
                onChange={(e) => handleToolChange(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white/85 dark:bg-black/40 border border-slate-900/15 dark:border-white/15 text-xs sm:text-sm theme-heading"
              >
                {PLAYGROUND_TOOLS.map((tool) => (
                  <option key={tool.name} value={tool.name}>
                    {tool.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={playgroundBusy}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl brand-btn-glass font-bold text-xs sm:text-sm cursor-pointer disabled:opacity-50"
              >
                {playgroundBusy ? 'Running MCP Tool...' : 'Run Live MCP Tool'}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="mcp-args-input" className="block text-[11px] font-bold uppercase tracking-wider theme-muted mb-1">
              Tool Arguments (JSON)
            </label>
            <textarea
              id="mcp-args-input"
              rows={4}
              value={argsJson}
              onChange={(e) => setArgsJson(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-white/85 dark:bg-black/40 border border-slate-900/15 dark:border-white/15 text-xs font-mono theme-heading focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
            />
          </div>
        </form>

        {playgroundError && (
          <div role="alert" className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-700 dark:text-red-300 font-medium">
            {playgroundError}
          </div>
        )}

        {playgroundResult && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                JSON-RPC 2.0 Structured Response
              </span>
              <button
                type="button"
                onClick={() => handleCopy(playgroundResult, 'result')}
                className="text-xs font-semibold theme-muted hover:theme-heading underline cursor-pointer"
              >
                {copiedKey === 'result' ? 'Copied JSON!' : 'Copy JSON'}
              </button>
            </div>
            <pre className="p-4 rounded-xl bg-slate-950/5 dark:bg-black/45 border border-slate-900/10 dark:border-white/10 text-[11px] font-mono theme-body max-h-96 overflow-auto">
              {playgroundResult}
            </pre>
          </div>
        )}
      </div>

      {/* Example Prompts */}
      <div className="theme-card-glass rounded-2xl p-5 sm:p-7 space-y-3">
        <h2 className="text-base sm:text-lg font-extrabold theme-heading">
          4. Example Prompts to Try With Your Agent
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {EXAMPLE_PROMPTS.map((prompt, idx) => (
            <div
              key={idx}
              className="theme-card-subtle rounded-xl p-4 flex flex-col justify-between gap-3"
            >
              <p className="text-xs theme-body leading-relaxed">&ldquo;{prompt}&rdquo;</p>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => handleCopy(prompt, `prompt-${idx}`)}
                  className="text-[11px] font-bold text-cyan-700 dark:text-cyan-300 hover:underline cursor-pointer"
                >
                  {copiedKey === `prompt-${idx}` ? 'Copied!' : 'Copy Prompt'}
                </button>
              </div>
            </div>
          ))}
        </div>
        <div className="pt-3 border-t border-slate-900/10 dark:border-white/10 flex flex-wrap items-center gap-3 text-xs">
          <span className="theme-muted">Prefer the interactive web tools?</span>
          <Link href="/dj-tools/find-on-bandcamp" className="font-bold text-cyan-700 dark:text-cyan-300 hover:underline">
            Open Find on Bandcamp →
          </Link>
          <Link href="/dj-tools/dig-this" className="font-bold text-cyan-700 dark:text-cyan-300 hover:underline">
            Open Dig This →
          </Link>
        </div>
      </div>

      {/* Section 5: Artists & Labels: Get Indexed for AI Music Discovery */}
      <div className="theme-card-glass rounded-2xl p-5 sm:p-7 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold theme-heading">
              5. Artists &amp; Labels: Get Indexed for AI Music Discovery
            </h2>
            <p className="text-xs sm:text-sm theme-muted mt-0.5 max-w-3xl">
              Register your Bandcamp storefront or custom Bandcamp domain in our open CC0 dataset so AI agents and Find on Bandcamp route listeners directly to your Bandcamp page (~82-85% direct payout, ~93% on Bandcamp Fridays) instead of streaming-only links.
            </p>
          </div>
          <a
            href="/api/open-data/bandcamp-directory.json"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2 rounded-xl text-xs font-bold theme-card-subtle theme-heading hover:opacity-85 shrink-0 self-start md:self-center"
          >
            Inspect Open JSON Dataset ↗
          </a>
        </div>

        <form onSubmit={handleArtistOnboardingSubmit} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label htmlFor="hub-index-kind" className="block text-[11px] font-bold uppercase tracking-wider theme-muted mb-1">
                Profile Type
              </label>
              <select
                id="hub-index-kind"
                value={indexKind}
                onChange={(e) => setIndexKind(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-white/85 dark:bg-black/40 border border-slate-900/15 dark:border-white/15 text-xs theme-heading"
              >
                <option value="artist">Artist Storefront</option>
                <option value="label">Record Label Storefront</option>
              </select>
            </div>
            <div>
              <label htmlFor="hub-index-name" className="block text-[11px] font-bold uppercase tracking-wider theme-muted mb-1">
                {indexKind === 'label' ? 'Record Label Name' : 'Artist Name'}
              </label>
              <input
                id="hub-index-name"
                type="text"
                value={indexName}
                onChange={(e) => setIndexName(e.target.value)}
                placeholder={indexKind === 'label' ? 'e.g. Tru Thoughts' : 'e.g. Clayton The Chemist'}
                className="w-full px-3 py-2 rounded-xl bg-white/85 dark:bg-black/40 border border-slate-900/15 dark:border-white/15 text-xs theme-heading"
              />
            </div>
            <div>
              <label htmlFor="hub-index-url" className="block text-[11px] font-bold uppercase tracking-wider theme-muted mb-1">
                Bandcamp URL (or custom domain)
              </label>
              <input
                id="hub-index-url"
                type="text"
                value={indexUrl}
                onChange={(e) => setIndexUrl(e.target.value)}
                placeholder="https://artist.bandcamp.com"
                className="w-full px-3 py-2 rounded-xl bg-white/85 dark:bg-black/40 border border-slate-900/15 dark:border-white/15 text-xs theme-heading"
              />
            </div>
            <div>
              <label htmlFor="hub-index-genres" className="block text-[11px] font-bold uppercase tracking-wider theme-muted mb-1">
                Genres (comma-separated, optional)
              </label>
              <input
                id="hub-index-genres"
                type="text"
                value={indexGenres}
                onChange={(e) => setIndexGenres(e.target.value)}
                placeholder="house, drum & bass, nu funk"
                className="w-full px-3 py-2 rounded-xl bg-white/85 dark:bg-black/40 border border-slate-900/15 dark:border-white/15 text-xs theme-heading"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] theme-muted">
              Tip: Also add your Bandcamp URL to{' '}
              <a
                href="https://musicbrainz.org"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold hover:theme-heading"
              >
                MusicBrainz
              </a>{' '}
              for global open-database indexing across all music tools.
            </p>
            <button
              type="submit"
              disabled={indexBusy}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-cyan-600 hover:bg-cyan-500 text-white cursor-pointer disabled:opacity-50"
            >
              {indexBusy ? 'Indexing...' : 'Index My Bandcamp Storefront'}
            </button>
          </div>

          {indexMessage && (
            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-300 font-medium">
              {indexMessage}
            </div>
          )}
          {indexError && (
            <div role="alert" className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-700 dark:text-red-300 font-medium">
              {indexError}
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
