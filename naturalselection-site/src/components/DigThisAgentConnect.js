'use client';

import { useState } from 'react';
import { MCP_TOOLS, buildDigThisSkillMarkdown } from '@/lib/digThisMcp';

const CLIENT_TABS = [
  { id: 'mcp-json', label: 'Antigravity / Cursor / Claude' },
  { id: 'curl', label: 'Direct HTTP / curl' },
  { id: 'skill', label: 'Agent Skill (SKILL.md)' },
];

export default function DigThisAgentConnect({
  id = 'dig-agent-connect',
  isOpen: controlledOpen,
  onToggleOpen,
} = {}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = typeof controlledOpen === 'boolean' ? controlledOpen : internalOpen;
  const toggleOpen = () => {
    if (onToggleOpen) {
      onToggleOpen(!isOpen);
    } else {
      setInternalOpen((prev) => !prev);
    }
  };
  const [activeClientTab, setActiveClientTab] = useState('mcp-json');
  const [copiedKey, setCopiedKey] = useState('');

  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : 'https://naturalselectionmusic.com';

  const mcpEndpoint = `${origin}/api/mcp/dig-this`;
  const skillUrl = `${origin}/dj-tools/dig-this/skill.md`;

  const mcpJsonSnippet = JSON.stringify(
    {
      mcpServers: {
        'dig-this': {
          url: mcpEndpoint,
        },
      },
    },
    null,
    2
  );

  const curlSnippet = `# Discover MCP tools
curl -s -X POST "${mcpEndpoint}" \\
  -H "Content-Type: application/json" \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'

# Call dig_track via MCP JSON-RPC
curl -s -X POST "${mcpEndpoint}" \\
  -H "Content-Type: application/json" \\
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"dig_track","arguments":{"title":"Good Life","artist":"Inner City"}}}'`;

  const skillPreview = buildDigThisSkillMarkdown(origin);

  const copyText = async (key, text) => {
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      }
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(''), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div id={id} className="theme-card-glass rounded-2xl p-5 sm:p-6 scroll-mt-24">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-indigo-500/15 text-indigo-800 dark:text-indigo-200 border border-indigo-500/30">
            MCP &amp; Skill
          </span>
          <h2 className="text-base sm:text-lg font-bold theme-heading">
            Connect Your AI Agent
          </h2>
          <span className="text-xs theme-muted">
            Streamable HTTP MCP server &amp; downloadable SKILL.md for Antigravity, Cursor, Claude, and Codex
          </span>
        </div>

        <button
          type="button"
          onClick={toggleOpen}
          aria-expanded={isOpen}
          className="px-3.5 py-1.5 rounded-xl text-xs font-bold brand-icon-glass hover:opacity-85 cursor-pointer"
        >
          {isOpen ? 'Collapse' : 'MCP & Agent Skill'}
        </button>
      </div>

      {isOpen && (
        <div className="mt-5 pt-5 border-t border-slate-900/10 dark:border-white/10 space-y-5">
          {/* Endpoint + Download Skill Bar */}
          <div className="theme-card-subtle rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider theme-muted">
                Streamable HTTP MCP Endpoint
              </div>
              <code className="block text-xs sm:text-sm font-mono theme-heading truncate mt-0.5">
                {mcpEndpoint}
              </code>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => copyText('endpoint', mcpEndpoint)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold theme-card-subtle theme-heading hover:opacity-85 cursor-pointer"
              >
                {copiedKey === 'endpoint' ? 'Copied URL!' : 'Copy Endpoint'}
              </button>
              <a
                href="/dj-tools/dig-this/skill.md?download=1"
                className="px-3.5 py-1.5 rounded-lg text-xs font-bold brand-btn-glass"
              >
                Download SKILL.md
              </a>
              <a
                href={skillUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-lg text-xs font-semibold theme-card-subtle theme-heading hover:opacity-85"
              >
                View Raw ↗
              </a>
            </div>
          </div>

          {/* Exposed MCP Tools Summary */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider theme-muted mb-2.5">
              Exposed MCP Tools ({MCP_TOOLS.length})
            </h3>
            <div className="grid sm:grid-cols-2 gap-2.5">
              {MCP_TOOLS.map((tool) => (
                <div key={tool.name} className="theme-card-subtle rounded-xl p-3">
                  <div className="text-xs font-mono font-bold text-cyan-700 dark:text-cyan-300">
                    {tool.name}
                  </div>
                  <p className="text-xs theme-muted mt-1 leading-relaxed">{tool.description}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Client Setup Snippets */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Agent integration snippets">
                {CLIENT_TABS.map((tab) => {
                  const isActive = activeClientTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setActiveClientTab(tab.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        isActive ? 'brand-pill-active' : 'theme-card-subtle theme-body hover:opacity-80'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() =>
                  copyText(
                    activeClientTab,
                    activeClientTab === 'mcp-json'
                      ? mcpJsonSnippet
                      : activeClientTab === 'curl'
                        ? curlSnippet
                        : skillPreview
                  )
                }
                className="px-3 py-1.5 rounded-lg text-xs font-semibold theme-card-subtle theme-heading hover:opacity-85 cursor-pointer"
              >
                {copiedKey === activeClientTab ? 'Copied!' : 'Copy Snippet'}
              </button>
            </div>

            <pre className="rounded-xl p-4 bg-slate-950/90 text-slate-100 text-xs font-mono overflow-x-auto max-h-64">
              <code>
                {activeClientTab === 'mcp-json'
                  ? mcpJsonSnippet
                  : activeClientTab === 'curl'
                    ? curlSnippet
                    : skillPreview}
              </code>
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
