# Developer Guide & Workflows

## Prerequisites

- **Node.js**: `24.x` (Active LTS recommended; `>= 22.22.2` required by Vitest 5.1 / JSDOM 31)
- **Package Manager**: `npm` (v10+)
- **Git**: Configured with consistent line endings (see `.editorconfig`)

---

## Environment Configuration

Copy `naturalselection-site/.env.example` to `naturalselection-site/.env.local` if you need S3 media uploads, admin authentication, or optional third-party API tokens locally. Public pages, DJ tools, and the full test suite run without requiring secrets.

---

## Quickstart

Development commands can be run from the **repository root** or from inside `naturalselection-site/`:

### From Repository Root
```bash
# Install dependencies
npm --prefix naturalselection-site install

# Start local development server with Turbopack (http://localhost:3000)
npm run dev

# Run ESLint validation
npm run lint
npm run lint:fix

# Run Vitest unit, API, and component tests
npm test
npm run test:watch
npm run test:coverage

# Run the complete CI quality gate locally (lint + test:coverage + build)
npm run verify

# Compile and run production build
npm run build
npm start
```

### Targeted Test Runs
```bash
# Run a single test file
npm --prefix naturalselection-site run test -- test/components/BPMCounterTool.test.jsx

# Run tests matching a pattern
npm --prefix naturalselection-site run test -- -t "Bandcamp"
```

---

## Code Quality & Standards

### ESLint Configuration
- Uses ESLint 9 flat configuration (`naturalselection-site/eslint.config.mjs`) extending `eslint-config-next/core-web-vitals`.
- Enforces React 19 hook rules:
  - Avoid synchronous `setState` directly inside `useEffect` bodies (prefer `useSyncExternalStore` or event-driven updates).
  - Declare helpers before referencing them in component scopes.

### Tailwind CSS v4 Styling
- Processed via `@tailwindcss/postcss`.
- Prefer semantic theme tokens over hardcoded hex colors:
  - Surfaces: `theme-page`, `theme-card`, `theme-card-glass`, `theme-card-subtle`, `theme-hero`
  - Typography: `theme-heading`, `theme-body`, `theme-muted`
  - Accents: `brand-btn-glass`, `brand-icon-glass`, `brand-pill-active`, `gradient-accent`, `gradient-primary`
- Ensure WCAG-compliant legibility across both Dark Mode (default) and Light Mode, and keep interactive touch targets at least `44x44px`.

### Copywriting & Content Rules
- **No Em Dashes in Site Copy**: Do not use em dashes (`—` or `&mdash;`) in user-facing UI copy, page titles, metadata descriptions, headings, labels, or Markdown content under `content/`. Use commas, periods, colons, parentheses, or standard hyphens (` - `).
- **Single Source of Truth for Docs**: Place architecture, testing, roadmap, and operational guides in `/docs/` and link them from root `README.md`. Avoid creating duplicate docs inside `naturalselection-site/`.

---

## Testing & Verification Loop

See [`docs/TESTING_STRATEGY.md`](./TESTING_STRATEGY.md) for full testing conventions, mocking patterns, and branch-coverage debugging steps.

Before committing or opening a pull request, run:

```bash
npm run verify
```

This runs:
1. `npm run lint` (0 errors, 0 warnings)
2. `npm run test:coverage` (100% passing, 0 stderr/`act()` warnings, global thresholds met: lines >= 90%, statements >= 85%, functions >= 80%, branches >= 80%)
3. `npm run build` (clean Next.js static + dynamic production compilation)
