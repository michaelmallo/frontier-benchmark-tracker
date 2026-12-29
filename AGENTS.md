---
description: Workspace rules and engineering guidelines for AI coding agents working in Frontier Benchmark Tracker.
---

# Frontier Benchmark Tracker — AI Coding Agent Rules

Engineering guidelines and behavioral directives for AI coding agents working in this repository.

## Mandatory Pre-PR Data Discovery Rule

**Before creating or updating ANY pull request in this repository, you MUST run the local benchmark data discovery script at `scripts/discover-missing-data.mjs` (wired to `npm run discover-data`) so that missing and newly published benchmark scores are always pulled in:**

```bash
node scripts/discover-missing-data.mjs
# (or: npm run discover-data)
```

1. Run `node scripts/discover-missing-data.mjs` (or `npm run discover-data`) from the repository root (`frontier-benchmark-tracker/`).
   - This script (`scripts/discover-missing-data.mjs`) searches upstream sources (BenchLM, official GitHub repositories, and—if `GEMINI_API_KEY` is configured and `--use-ai` is passed—Gemini Google Search grounding) for missing or newer scores across all tracked labs (`OpenAI`, `Anthropic`, `Google DeepMind`, `Meta`, `SpaceXAI`), updates the corresponding `data/benchmarks/<slug>.csv` files, and automatically invokes `scripts/fetch-benchmarks.mjs` to refresh `data/benchmarks/manifest.json` and `data/benchmarks/frontier-cache.json`.
2. Stage and commit any updated files under `data/benchmarks/` alongside your PR changes.
3. Verify the project passes type-checking and builds cleanly before pushing and opening/updating the PR:
   ```bash
   npm run typecheck
   npm run build
   ```
4. Never skip `scripts/discover-missing-data.mjs` prior to a pull request unless the user explicitly instructs you to skip it for that PR.

## Code Style & Architecture

- **Keep changes minimal, focused, and strictly scoped to the request.** Avoid unrelated refactoring, formatting churn, or unsolicited feature additions outside the task boundary to keep diffs reviewable and safe.
- **Use strict static typing and avoid `any` or unsafe type casts.** Prefer explicit interfaces, discriminated unions, and `unknown` with runtime narrowing instead of `any` or silencing compiler checks with `@ts-ignore`.
- **Follow the repository's styling and formatting conventions.** Use modern semantic CSS with custom properties in `src/styles.css` (`color-scheme: light dark`, `light-dark()`, container queries, logical properties) and 2-space indentation (never tabs) consistent with the existing TypeScript, CSS, JSON, and YAML files.
- **Update documentation to reflect changes.** Keep `README.md` and inline comments accurate whenever modifying user-facing behavior, scripts, CLI flags, or configuration.

## Testing & Verification

- **Run type-checking, build, and data checks before marking a task complete.** Always execute `npm run typecheck` and `npm run build` (plus `node scripts/fetch-benchmarks.mjs` / `node scripts/discover-missing-data.mjs` when modifying data scripts or CSVs) after making edits and resolve every failure before reporting completion.
- **Add targeted verification or regression tests for new features and bug fixes.** Pair behavioral changes with automated checks covering happy paths and edge cases using the repository's Node.js/TypeScript toolchain.

## Git & Workflow

- **Write concise, atomic commits following Conventional Commits.** Group logically related changes into small, self-contained commits with clear `feat:`, `fix:`, `chore:`, `perf:`, `ci:`, or `docs:` prefixes.
- **Never force-push, rewrite shared history, or run destructive git commands.** Do not run `git push --force`, `git reset --hard`, or `git checkout -- .` on shared branches unless explicitly authorized by the user.

## Security & Secrets

- **Never commit secrets, API keys, or credentials to version control.** Keep all API keys and tokens (`ARTIFICIAL_ANALYSIS_API_KEY`, `GEMINI_API_KEY`, etc.) in environment variables or GitHub Actions secrets, and ensure `.env` files remain gitignored.
- **Validate and sanitize all external inputs at system boundaries.** Validate fetched API payloads, scraped leaderboard data, CSV inputs, and URLs before parsing or writing to disk.
- **Never log PII, session tokens, or raw credentials in application or script logs.** Redact authorization headers (`x-api-key`, bearer tokens) and sensitive values before logging errors or diagnostics.

## Tooling & Dependencies

- **Do not add new third-party dependencies without justification or approval.** Prefer Node.js/Web standard APIs and existing packages in `package-lock.json` before introducing new external dependencies; when a new dependency is justified, use a current stable version.
- **Use the repository's configured package manager (`npm`).** Keep `package-lock.json` as the single source of truth; do not mix package managers or install project dependencies globally.
- **Build command:** `npm run build`.

## Communication & Planning

- **Read and understand existing code and conventions before editing.** Inspect surrounding files, architectural patterns, and project conventions prior to proposing or applying changes so new code blends seamlessly.
- **Clarify ambiguous requirements instead of making silent assumptions.** When specifications are underspecified or have meaningful trade-offs, state assumptions concisely or ask targeted clarifying questions before implementing.
- **Never fabricate file paths, APIs, or symbol names without verifying.** Confirm every referenced file, function signature, and CLI flag directly in the workspace or official docs before citing or calling it.

## Error Handling

- **Never silently swallow exceptions; handle or propagate errors explicitly.** Avoid empty `catch` blocks. Log actionable context, return typed error results, or rethrow with clear messages so failures remain diagnosable.
- **Configure explicit timeouts and bounded retries/backoff on external network I/O.** Protect HTTP fetches to upstream benchmark sources so transient failures do not hang data-refresh jobs.
