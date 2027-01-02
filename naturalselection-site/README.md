# Natural Selection - Next.js Application Package

This package contains the active Next.js 16 + React 19 + Tailwind CSS v4 web application powering Dave Clayton's Natural Selection brand:
1. `naturalselectionmusic.com` (Label, Audio Mastering, Publishing, Acoustics, Music Player, Admin Studio)
2. `naturalselectiondeejaying.com` (Event & Venue DJ Services, Yelp Reviews, DJ Tools)
3. `claytonthechemist.com` (Clayton The Chemist & Clayton & Fulcrum Artist Portfolios)

> [!NOTE]
> All project-wide documentation lives in the single source of truth at the repository root:
> [Root README.md](../README.md), [AGENTS.md](../agents.md), [`docs/ARCHITECTURE.md`](../docs/ARCHITECTURE.md), [`docs/TESTING_STRATEGY.md`](../docs/TESTING_STRATEGY.md), and [`docs/DEVELOPMENT_GUIDE.md`](../docs/DEVELOPMENT_GUIDE.md).

---

## Quickstart

From inside `naturalselection-site/` (or from the repository root):

```bash
# Install dependencies
npm install

# Start local development server with Turbopack (http://localhost:3000)
npm run dev

# Run ESLint quality checks (ESLint 9 Flat Config)
npm run lint
npm run lint:fix

# Run Vitest unit, API, and component tests
npm test
npm run test:watch
npm run test:coverage

# Build and run production bundle
npm run build
npm start
```

---

## Directory Structure

- `content/`: Markdown CMS (`pages/` and `blog/`) with YAML frontmatter.
- `public/`: Public assets (`images/` organized by slug, `documents/`, favicons).
- `src/app/`: Next.js App Router pages, API routes, MCP endpoints, and machine-readable manifests (`/.well-known/mcp.json`, `/llms.txt`).
- `src/components/`: Reusable React 19 UI components (`Navigation.js`, `NavbarTransport.js`, `TopLibraryDrawer.js`, `AudioPlayer.js`, `TabbedEventGallery.js`, `BPMCounterTool.js`, `DigThisTool.js`, `PlaylistToCrateTool.js`, `AgentMusicHub.js`, `AdminMusicStudio.js`, etc.).
- `src/context/`: Global React contexts (`AudioContext.js`).
- `src/data/`: Media catalogs, mixes, Bandcamp directory, publishing catalog, and reviews.
- `src/lib/`: Core parsing, audio/catalog/stats stores, S3 client, admin auth, BPM math, crate discovery, and MCP servers.
- `test/`: Vitest + Testing Library unit, API, context, component, and page suites (`vitest.config.mjs` enforces coverage thresholds).
