# Contributing & AI-First SDLC Guidelines

Thank you for contributing to the Natural Selection web platform! This repository is engineered for seamless collaboration between human architects and autonomous AI coding agents.

---

## The AI-First SDLC Loop

When contributing (as a human developer or AI agent), follow the standard loop:

```
Research & Inspect -> Formulate Plan -> Execute Clean Edits -> Automated Verification
```

1. **Research & Inspect**:
   - Check [`agents.md`](./agents.md), [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md), and [`docs/TESTING_STRATEGY.md`](./docs/TESTING_STRATEGY.md) before making structural or domain decisions.
   - Inspect existing components, tests, and theme tokens for consistency.
2. **Formulate Plan**:
   - For non-trivial changes, outline affected files, edge cases, and test coverage expectations up front.
3. **Execute Clean Edits**:
   - Follow React 19 and Next.js 16 App Router conventions.
   - Use semantic Tailwind tokens (`theme-page`, `theme-card`, `theme-card-glass`, `brand-btn-glass`, etc.) instead of hardcoded hex values.
   - Follow copywriting rules in `agents.md` (including no em dashes in user-facing copy).
   - Keep documentation synchronized with new routes, APIs, tools, or architectural changes.
4. **Automated Verification**:
   - Run `npm run verify` (ESLint + Vitest coverage thresholds + Next.js production build) before pushing or opening a PR.

---

## Development Commands

All commands can be run from the repository root:

```bash
# Start development server with Turbopack
npm run dev

# Lint checks and auto-fix
npm run lint
npm run lint:fix

# Unit, API, and component tests
npm test
npm run test:watch
npm run test:coverage

# Full local CI gate (lint + test:coverage + production build)
npm run verify

# Compile production build
npm run build
```

---

## Git Commit & Branching Conventions

- **Branch Naming**:
  - `feat/feature-name` - New user-facing features or components
  - `fix/bug-description` - Bug fixes or lint/build/test corrections
  - `docs/topic` - Documentation updates and architectural records
  - `test/scope` - Test coverage and quality improvements
  - `refactor/scope` - Structural reorganizations without behavior changes
- **Commit Messages**: Follow Conventional Commits:
  - `feat(bpm-counter): default focus to tap beat and move reset button`
  - `test(mcp): cover JSON-RPC 2.0 protocol edge cases and S3 directory store`
  - `fix(directory): reject non-http(s) URL schemes during submission validation`
  - `docs: update testing strategy and architecture documentation`

---

## Quality Gate Checklist

Before pushing changes or opening a Pull Request:
- [ ] `npm run lint` passes with 0 errors and 0 warnings.
- [ ] `npm run test:coverage` passes with 100% passing tests, **0 console/`act()` warnings**, and global thresholds met (lines >= 90%, statements >= 85%, functions >= 80%, branches >= 80%).
- [ ] New or changed code includes behavior-driven tests covering edge cases, validation errors, and fallback branches.
- [ ] `npm run build` completes cleanly.
- [ ] Relevant docs in `/docs/` and `README.md` are updated (no duplicate docs in `naturalselection-site/`).
- [ ] All new images are placed in `naturalselection-site/public/images/[pages|blog]/[slug]/`.
- [ ] UI changes are responsive across mobile, tablet, and desktop viewports and legible in both Dark Mode and Light Mode.
