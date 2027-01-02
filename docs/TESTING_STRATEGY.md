# Natural Selection Site - Testing Standards & Strategy Guide

## Overview

`naturalselection-site` uses **Vitest 5.1**, **React Testing Library 16**, **JSDOM 31**, and **`@vitest/coverage-v8`** to enforce automated quality gates across unit logic, Next.js App Router API/MCP routes, React Context state machines, interactive UI components, and page layouts.

All pull requests and pushes to `main`, `Antigravity_Mac_Coding`, and `Antigravity_Agentic_Coding` run the CI Quality Gate (`.github/workflows/ci.yml`), which executes ESLint, Vitest with coverage thresholds, and a full Next.js production build.

---

## Enforced Coverage Thresholds & Verified Baseline

Configured in [`naturalselection-site/vitest.config.mjs`](../naturalselection-site/vitest.config.mjs):

| Metric | Enforced Threshold | Verified Result | Status |
| :--- | :---: | :---: | :---: |
| **Lines** | >= 90% | 94.07% | PASS |
| **Statements** | >= 85% | 91.74% | PASS |
| **Functions** | >= 80% | 87.35% | PASS |
| **Branches** | >= 80% | 80.63% | PASS |
| **Test Suites** | 100% passing | 55 passed (55) | PASS |
| **Test Cases** | 100% passing | 344 passed (344) | PASS |
| **Console / `act()` Warnings** | 0 warnings | 0 warnings | PASS |

Coverage reports are emitted in four formats under `naturalselection-site/coverage/`:
- `text`: Console summary table during local and CI runs.
- `html`: Interactive line-by-line and branch-by-branch report (`naturalselection-site/coverage/index.html`).
- `json-summary`: Machine-readable totals (`naturalselection-site/coverage/coverage-summary.json`).
- `lcov`: Editor gutter and external tooling compatibility (`naturalselection-site/coverage/lcov.info`).

CI uploads the `coverage-report` artifact on every run (`if: always()`) so branch or line regressions can be diagnosed directly from GitHub Actions.

---

## Test Commands

Run commands from the repository root (or inside `naturalselection-site/` without `--prefix`):

```bash
# Run full test suite once
npm test

# Run Vitest in interactive watch mode
npm run test:watch

# Run full test suite with V8 coverage and threshold enforcement
npm run test:coverage

# Run the complete local CI gate (lint + test:coverage + production build)
npm run verify

# Run a single test file (fast inner loop)
npm --prefix naturalselection-site run test -- test/components/BPMCounterTool.test.jsx

# Run tests matching a name pattern
npm --prefix naturalselection-site run test -- -t "Bandcamp"
```

---

## Testing Architecture & Layer Conventions

Tests live under `naturalselection-site/test/` and mirror `naturalselection-site/src/`:

```
naturalselection-site/test/
├── setup.js              # Global JSDOM, Next.js, MediaSession, HTMLMediaElement & storage mocks
├── app/                  # App Router pages, RootLayout, and API/MCP route handler tests
│   └── api/              # Route handlers (/api/musicadmin/*, /api/dj-tools/*, /api/mcp/*, etc.)
├── components/           # React component behavior, keyboard/touch/a11y interaction tests
├── context/              # Global state & AudioProvider lifecycle tests
├── data/                 # Static catalog integrity, URL encoding & directory validation tests
└── lib/                  # Pure business logic, parsers, stores, S3/auth & MCP protocol tests
```

### Layer Expectations

1. **Pure Libraries & Data (`test/lib/`, `test/data/`)**
   - Target >= 90% branch coverage.
   - Test both happy paths and edge cases: empty inputs, malformed strings, boundary values, deduplication, caching, security rejections (SSRF/private URLs, non-HTTP schemes, path traversal), and upstream HTTP failure fallbacks.
2. **API & MCP Route Handlers (`test/app/api/`)**
   - Invoke exported `GET`, `POST`, `DELETE`, `OPTIONS` handlers directly with standard `Request` instances.
   - Verify status codes (`200`, `201`, `202`, `204`, `400`, `401`, `404`, `429`, `500`, `502`), `Cache-Control` and CORS headers, malformed JSON (`-32700` / `400`), JSON-RPC 2.0 notifications vs requests, and validation error payloads.
3. **Global Context & Stores (`test/context/`, `test/lib/*Store*`)**
   - Test provider error boundaries, media event lifecycles (`loadedmetadata`, `timeupdate`, `waiting`, `canplay`, `ended`, `error`), queue/shuffle/repeat transitions, and storage fallbacks (S3 -> local file -> in-memory).
4. **Interactive Components (`test/components/`)**
   - Prefer accessibility-first queries (`getByRole`, `getByLabelText`, `getByPlaceholderText`, `getByText`) over brittle class names or DOM structure.
   - Verify real user journeys: focus management, keyboard shortcuts (`Space`, `ArrowLeft/Right`, `Escape`, `Enter`), touch swipe gestures, form validation, loading/error states, and clipboard/export actions.
5. **App Router Pages & Layouts (`test/app/`)**
   - Verify primary landmarks, headings, links, tab panels, and server-component fallbacks.
   - When testing `RootLayout`, assert `<html>` / `<head>` / `<body>` structure directly and render `body.props.children` so React 19 never warns about nesting `<html>` inside a `<div>`.

---

## Testing Best Practices (Required Standards)

### 1. Zero Stderr & Zero React 19 `act()` Warnings
- All tests must complete without React `act(...)`, hydration, or unhandled promise warnings.
- Wrap async state-updating triggers (such as clipboard writes, `fetch` calls, or `AudioProvider` playback actions) in `await act(async () => { ... })` or wait for the final settled UI state with `await waitFor(...)`.
- When intentionally testing error-logging paths (e.g., rejected `audio.play()`, malformed files, or error boundaries), spy on `console.error` with `.mockImplementation(() => {})` and restore it immediately after the assertion.

### 2. Isolation & Deterministic Execution
- Never make real network requests in tests. Inject `fetchImpl` where supported or mock `global.fetch` / `vi.spyOn(globalThis, 'fetch')` and restore in `afterEach`.
- Clear module-level caches (`clearDigThisCache()`, `clearPlaylistToCrateCache()`, `clearRuntimeBandcampDirectory()`, `resetBandcampDirectoryStoreCache()`, `resetStatsStore()`) in `beforeEach` when testing stateful modules.
- Use fake timers (`vi.useFakeTimers()` + `vi.useRealTimers()`) or mocked clocks (`vi.spyOn(performance, 'now')`) for intervals, debounce timeouts, and tap-tempo math.
- Restore environment variables (`delete process.env.*`) and mocks (`vi.restoreAllMocks()`) in `afterEach`.

### 3. Branch Coverage Discipline
When adding or modifying a module, cover:
- Default/empty inputs and missing optional fields.
- Guard clauses, error `catch` blocks, and network timeout/non-OK HTTP branches.
- Toggle states (expanded vs collapsed, authenticated vs unauthenticated, inline vs `?download=1`).
- Security boundaries (rejected schemes like `ftp:`/`javascript:`, localhost/private IP blocking, auth/rate-limit checks).

---

## Diagnosing Coverage Gate Failures

If `npm run test:coverage` fails with a threshold error (for example, `ERROR: Coverage for branches (78.xx%) does not meet global threshold (80%)`):

1. **Rank files by uncovered branches** (not just lowest percentage, since global coverage is weighted by total branches):
   ```bash
   node -e '
   const fs = require("fs");
   const s = JSON.parse(fs.readFileSync("naturalselection-site/coverage/coverage-summary.json", "utf8"));
   const rows = Object.entries(s)
     .filter(([k]) => k !== "total")
     .map(([f, m]) => ({
       file: f.replace(/^.*naturalselection-site\/src\//, "src/"),
       uncovered: m.branches.total - m.branches.covered,
       total: m.branches.total,
       pct: m.branches.pct,
     }))
     .sort((a, b) => b.uncovered - a.uncovered);
   console.table(rows.slice(0, 15));
   '
   ```
2. **Open the HTML report** at `naturalselection-site/coverage/index.html` to inspect exact highlighted branches (`I` = if path not taken, `E` = else path not taken).
3. **Write behavior-driven tests** for the highest-impact uncovered edge cases rather than artificial assertions.
4. **Re-run `npm run verify`** before committing to confirm lint, coverage, and build all pass.
