# Agentic Music Discovery Roadmap

This document tracks Natural Selection's 4-phase plan to become an open, Bandcamp-first resource for **agentic music discovery** across AI agents, MCP clients, DJs, listeners, and independent artists and record labels.

---

## Phase 1: Agent Auto-Discovery & Unified MCP Hub *(Implemented)*

* **`/llms.txt` and `/llms-full.txt`**: Dynamic origin-aware plain-text/Markdown indexes for LLM crawlers, AI search engines, and coding agents (`src/app/llms.txt/route.js`, `src/app/llms-full.txt/route.js`).
* **`/.well-known/mcp.json`**: Machine-readable MCP discovery manifest listing all Natural Selection MCP servers, tool rosters, and Skill URLs (`src/app/.well-known/mcp.json/route.js`).
* **Unified Music Discovery MCP Server (`/api/mcp/music-discovery`)**: Single Streamable HTTP JSON-RPC 2.0 endpoint (`src/lib/musicDiscoveryMcp.js`, `src/app/api/mcp/music-discovery/route.js`) combining all **Dig This** and **Find on Bandcamp** tools plus the composite **`dig_and_find_on_bandcamp`** workflow tool.
* **Unified Agent Skill (`/dj-tools/agents/skill.md`)**: Downloadable `SKILL.md` (`?download=1`) for Claude Desktop, Cursor, Antigravity, and Codex.

---

## Phase 2: Dedicated Agentic Music Discovery Hub Page (`/dj-tools/agents`) *(Implemented)*

* Interactive MCP & Skill Hub UI with one-click copyable client configs, example prompts, and direct `SKILL.md` downloads.
* Live in-browser MCP Tool Playground to test tools and inspect JSON responses.
* Structured `SoftwareApplication` / `WebAPI` JSON-LD metadata.

---

## Phase 3: Open Independent Artist & Label Dataset + Persistence *(Implemented)*

* Persistent backend storage for verified artist/label Bandcamp submissions and custom Bandcamp domains.
* Public CORS-enabled open data feed (`/api/open-data/bandcamp-directory.json`).
* Dedicated "Artists & Labels: Get Indexed for AI Music Discovery" onboarding flow.

---

## Phase 4: Next-Gen Agentic Crate Workflows & Ecosystem Distribution *(Implemented)*

* Composite MCP tools in `/api/mcp/music-discovery`: `build_set_crate`, `explore_label_tree`, and `extract_mix_tracklist` (with timestamped DJ mix & `[Label]` parsing).
* Installable Agent Plugin manifest served at `/dj-tools/agents/plugin.json` (`?download=1`), advertised via `/llms.txt`, `/.well-known/mcp.json`, and `/dj-tools/agents`.
