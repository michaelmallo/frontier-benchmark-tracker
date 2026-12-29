# Frontier Benchmark Tracker

An interactive web application and automated data pipeline tracking **saturated and unsaturated AI model benchmarks** over time for five leading AI labs:

- **OpenAI** (Emerald)
- **Anthropic** (Terracotta)
- **Google DeepMind** (Blue)
- **Meta** (Violet)
- **SpaceXAI** (Crimson)

Each benchmark is plotted as a single time-series chart showing each lab's **frontier model envelope over time** (strictly advancing best score per lab), organized by domain category with category descriptions, benchmark descriptions, source links, and downloadable local CSV datasets.

## Features

- **96 AI Benchmarks across 15 Domain Categories** (49 Saturated, 47 Unsaturated), reproduced from `data/ai_benchmarks_saturated_vs_unsaturated_2026.csv`.
- **Automated Benchmark Data Pipeline (`npm run fetch-data`)**:
  - Downloads and extracts upstream evaluation series from [Epoch AI's Capabilities & Benchmarking archive](https://epoch.ai/benchmarks/use-this-data) (CC-BY 4.0) and [Artificial Analysis API v2](https://artificialanalysis.ai/) (using `ARTIFICIAL_ANALYSIS_API_KEY`).
  - Normalizes lab attributions across `OpenAI`, `Anthropic`, `Google DeepMind`, `Meta`, and `SpaceXAI` (mapping `xAI` → `SpaceXAI`).
  - Computes the monotonic frontier model trajectory per lab over time.
  - Updates one local CSV file per benchmark in `data/benchmarks/<slug>.csv` and regenerates `data/benchmarks/manifest.json`.
- **Interactive Visualization Web App**:
  - Single plot per benchmark with one frontier line per lab, deconflicted brand-aligned colors, and distinct point markers.
  - Hover or keyboard-focus any frontier point to inspect exact model name, score, and release date.
  - Domain category sidebar navigation with category descriptions, search, saturation status filter, lab toggles, and local CSV download links.
  - Built-in **Refresh Data** button when running locally via `npm run dev`.
- **Scheduled & On-Merge Updates**: `.github/workflows/deploy-pages.yml` automatically fetches the latest benchmark data, commits any changed CSVs back to `main`, builds the app, and deploys to GitHub Pages on every merge to `main`, every 4 hours (`cron: '17 */4 * * *'`), and on manual dispatch.

## Project Structure

```text
frontier-benchmark-tracker/
├── data/
│   ├── ai_benchmarks_saturated_vs_unsaturated_2026.csv  # Master benchmark catalog
│   ├── categories.json                                  # Domain category descriptions
│   └── benchmarks/
│       ├── manifest.json                                # Generated index & summary stats
│       └── <benchmark-slug>.csv                         # Local CSV per benchmark (96 files)
├── scripts/
│   └── fetch-benchmarks.mjs                             # Automated data fetcher & frontier calculator
├── src/
│   ├── components/
│   │   ├── BenchmarkCard.tsx
│   │   └── BenchmarkChart.tsx
│   ├── lib/
│   │   ├── csv.ts
│   │   └── labs.ts
│   ├── App.tsx
│   ├── styles.css
│   └── types.ts
└── .github/workflows/
    └── deploy-pages.yml
```

## Quick Start

```bash
npm install
npm run fetch-data      # Refresh local data/benchmarks/*.csv files
npm run discover-data   # Search the web for missing benchmark/lab scores and update local CSVs
npm run dev             # Start local dev server
```

`npm run discover-data` supports optional flags:
- `--only-empty` — only scan benchmarks that currently have zero data points
- `--benchmark <slug>` — target a single benchmark
- `--dry-run` — preview discovered points without modifying CSVs
- `--use-ai` — additionally query Gemini with Google Search grounding (requires `GEMINI_API_KEY`)

To build the static production bundle:

```bash
npm run build
```

## Local CSV Schema

Every benchmark in `data/benchmarks/<slug>.csv` uses the following schema:

```csv
date,lab,model_name,score,unit,is_frontier,source_url,retrieved_at
```

Benchmarks that do not yet have an open machine-readable upstream leaderboard feed are initialized with a valid empty CSV header so additional connectors or manual updates can be added cleanly.

## Attribution

- Automated evaluation series are sourced from [Epoch AI Capabilities & Benchmarking Data](https://epoch.ai/benchmarks/use-this-data) under the Creative Commons Attribution (CC-BY 4.0) license and [Artificial Analysis](https://artificialanalysis.ai/) via its API v2.
