---
description: Mandatory pre-PR workflow rules for Frontier Benchmark Tracker, requiring automated benchmark data discovery before every pull request.
---

# Frontier Benchmark Tracker — Workspace Rules

## Mandatory Pre-PR Data Discovery Rule

**Before creating or updating ANY pull request in this repository, you MUST run the local benchmark data discovery script so that missing and newly published benchmark scores are always pulled in:**

```bash
npm run discover-data
```

### Required Steps Before Every Pull Request

1. Run `npm run discover-data` from the repository root (`frontier-benchmark-tracker/`).
   - This searches upstream sources (BenchLM, official GitHub repositories, and—if `GEMINI_API_KEY` is configured and `--use-ai` is passed—Gemini Google Search grounding) for missing or newer scores across all tracked labs (`OpenAI`, `Anthropic`, `Google DeepMind`, `Meta`, `SpaceXAI`), updates the corresponding `data/benchmarks/<slug>.csv` files, and refreshes `data/benchmarks/manifest.json` and `data/benchmarks/frontier-cache.json`.
2. Stage and commit any updated files under `data/benchmarks/` alongside your PR changes.
3. Verify the project builds cleanly before pushing and opening/updating the PR:
   ```bash
   npm run typecheck
   npm run build
   ```
4. Never skip `npm run discover-data` prior to a pull request unless the user explicitly instructs you to skip it for that PR.
