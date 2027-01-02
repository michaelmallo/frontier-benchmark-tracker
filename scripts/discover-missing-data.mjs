import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { unzipSync, strFromU8 } from 'fflate';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const BENCHMARKS_DIR = path.join(DATA_DIR, 'benchmarks');
const CATALOG_CSV_PATH = path.join(DATA_DIR, 'ai_benchmarks_saturated_vs_unsaturated_2026.csv');
const MANIFEST_PATH = path.join(BENCHMARKS_DIR, 'manifest.json');

const EPOCH_ZIP_URL = 'https://epoch.ai/data/benchmark_data.zip';
const ARTIFICIAL_ANALYSIS_API_URL = 'https://artificialanalysis.ai/api/v2/language/models/free';
const BENCHLM_INDEX_URL = 'https://benchlm.ai/benchmarks';
const TERMINAL_BENCH_HARD_AA_URL =
  'https://artificialanalysis.ai/evaluations/terminalbench-hard?model-filters=proprietary%2Clarge-models%2Creasoning-models&models=gemini-3-5-flash%2Cgpt-5-2-codex%2Cgrok-4-20-0309%2Cgpt-5-1-codex%2Cgpt-5-6-sol-low%2Cnova-2-0-pro-reasoning-medium%2Cgpt-5-5%2Cclaude-opus-4-5-thinking%2Cgemini-2-5-pro%2Cgpt-5-4-mini-medium%2Cgpt-5%2Cgpt-5-2%2Cgpt-5-1%2Cgemini-3-5-flash-medium%2Cgpt-5-4-low%2Cclaude-opus-4-6-adaptive%2Cgpt-5-3-codex%2Co1%2Cgpt-5-codex%2Cgrok-4-3-medium%2Cgpt-5-medium%2Cgrok-4%2Cqwen3-7-max%2Cgpt-5-5-medium%2Cgpt-5-6-sol-medium%2Cgemini-3-flash-reasoning%2Cgpt-5-low%2Cgpt-5-6-terra-high%2Cgpt-5-2-medium%2Cclaude-4-opus-thinking%2Cgpt-5-6-sol-high%2Cclaude-4-5-sonnet-thinking%2Cgrok-4-3%2Cclaude-opus-4-8%2Cgpt-5-6-terra-xhigh%2Cclaude-4-5-haiku-reasoning%2Cgpt-5-4%2Cgpt-5-5-high%2Cgemini-3-pro-low%2Cgpt-5-4-mini%2Cgemini-3-1-pro-preview%2Cgpt-5-6-terra%2Cgrok-4-20%2Cgpt-5-5-low%2Cgpt-5-6-terra-low%2Cclaude-4-1-opus-thinking%2Cclaude-fable-5%2Cgemini-3-pro%2Cgpt-5-6-sol%2Cgpt-5-6-sol-xhigh%2Cclaude-sonnet-4-6-adaptive%2Cgpt-5-5-instant-05-26%2Cclaude-opus-4-7%2Cqwen3-6-plus%2Cnova-2-0-pro-reasoning-low%2Cgrok-4-3-low';
const TRACKED_LABS = [
  'OpenAI',
  'Anthropic',
  'Google DeepMind',
  'Meta',
  'SpaceXAI',
  'Nvidia',
  'Amazon',
  'Thinking Machines',
];
const CSV_HEADER = 'date,lab,model_name,score,unit,is_frontier,source_url,retrieved_at';

/**
 * Known BenchLM slug hints for benchmarks whose BenchLM slug differs from our local slug.
 * The script also auto-matches against all ~800 slugs discovered from https://benchlm.ai/benchmarks.
 */
const BENCHLM_SLUG_HINTS = {
  'AA ITBench (IBM Research / AA)': ['aaitbench'],
  'AA-Briefcase v1.1': ['aa-briefcase-rubric'],
  'AA-LCR v1.1 (Long Context Reasoning)': ['aamlcr', 'aa-lcr'],
  'AA-Omniscience v1.1': ['aaomniscienceindex'],
  'AA-Omniscience v1.1 Non-Hallucination Rate': [
    'omnisciencehallucinationrate',
    'aa-omniscience-decision-non-hallucination',
  ],
  "Agents' Last Exam (ALE v1.1)": ['agentslastexam', 'agents-last-exam-linux', 'agentslastexamcli'],
  'APEX-Agents Pro': ['apex-agents-pro', 'mercor-apex-agents-pro'],
  'ARC-AGI-3': ['arcagi3', 'arc-agi-3'],
  'Artificial Analysis Agentic Index': ['aaagenticindex'],
  'Artificial Analysis Coding Index': ['aacodingindex'],
  'AutomationBench 1.5.3 (Zapier)': ['automationbench', 'automationbenchzapier106', 'aaautomationbench'],
  BrowseComp: ['browsecomp'],
  CharXiv: ['charxiv', 'charxiv-overall', 'charxiv-no-tools'],
  ClockBench: ['clockbench'],
  'Cursor CodeBench 4.1': ['cursorbench'],
  CyberGym: ['cybergym', 'aa-cybergym-e2e'],
  'ExploitBench PLUS': ['exploitbench'],
  ExploitGym: ['exploitgym'],
  FACTS: ['facts'],
  FrontierCode: ['frontiercode'],
  FrontierCyber: ['frontiercyber'],
  'FrontierSWE v2': ['frontierswev2'],
  'GDP.pdf': ['gdp-pdf'],
  'GDPval-AA v2.1': ['gdpvalaa'],
  "Humanity's Last Exam Diamond": ['hle-diamond', 'scale-hle-diamond'],
  'KernelBench': ['kernelbench'],
  LiveCodeBench: ['livecodebench'],
  'MCP Atlas': ['scale-mcp-atlas', 'mcp-atlas'],
  'MMLU-Pro': ['mmlu-pro', 'mmlupro'],
  'NVIDIA CVDP (Comprehensive Verilog Design Problems)': ['mercorcvdp'],
  "Physical-Engineering's Last Exam": ['ple-bench'],
  ProgramBench: ['programbench', 'valsprogrambench'],
  SlopCodeBench: ['slopcodebench'],
  'SpreadsheetBench 2': ['spreadsheetbench2', 'spreadsheetbench-2'],
  'SWE-bench Multilingual': ['swe-bench-multilingual'],
  'SWE-Bench Pro': ['swe-bench-pro'],
  'SWE-bench Pro V2 Full': ['scale-swe-bench-pro-public-v2-full'],
  'Tau-Squared-Bench': ['tau2-bench', 'tau-bench'],
  'Terminal-Bench Hard (AA)': ['terminal-bench-hard'],
  ZeroBench: ['zerobench'],
};

function parseArgs(argv) {
  const opts = {
    benchmark: null,
    all: false,
    onlyEmpty: false,
    dryRun: false,
    useAi: false,
    refreshManifest: true,
    concurrency: 4,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--benchmark' && argv[i + 1]) {
      opts.benchmark = argv[++i].toLowerCase();
    } else if (arg === '--all') {
      opts.all = true;
    } else if (arg === '--only-empty') {
      opts.onlyEmpty = true;
    } else if (arg === '--dry-run') {
      opts.dryRun = true;
    } else if (arg === '--use-ai') {
      opts.useAi = true;
    } else if (arg === '--no-refresh-manifest') {
      opts.refreshManifest = false;
    } else if (arg === '--help' || arg === '-h') {
      console.log(`Usage: node scripts/discover-missing-data.mjs [options]

Options:
  --benchmark <slug|name>  Only search for a specific benchmark
  --only-empty             Only search benchmarks that currently have 0 data points
  --all                    Search all benchmarks (including ones already populated) to backfill missing labs
  --use-ai                 Also use Gemini API with Google Search grounding (requires GEMINI_API_KEY)
  --dry-run                Preview discovered points without writing any CSV files
  --no-refresh-manifest    Skip re-running fetch-benchmarks.mjs after updating CSVs
`);
      process.exit(0);
    }
  }
  return opts;
}

function slugify(name) {
  return name
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function normalizeModelKey(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function normalizeLab(raw) {
  if (!raw) return null;
  const s = String(raw).toLowerCase();
  if (s.includes('multi-model')) return null;
  if (s.includes('mistral') && !s.includes('nemotron')) return null;

  // Check Nvidia before Meta so Llama-Nemotron models map to Nvidia
  if (
    s.includes('nvidia') ||
    s.includes('nemotron') ||
    /\b(?:nvila|nvlm|minitron|hymba)\b/.test(s)
  ) {
    return 'Nvidia';
  }
  if (
    s.includes('thinking machines') ||
    s.includes('thinkingmachines') ||
    s.includes('thinking-machines') ||
    /\binkling\b/.test(s)
  ) {
    return 'Thinking Machines';
  }
  if (
    s.includes('amazon') ||
    /\baws\b/.test(s) ||
    /\bnova(?:[-\s]?(?:\d|pro|lite|micro|premier|sonic|omni|canvas|reel))\b/.test(s) ||
    /\bergo\b/.test(s)
  ) {
    return 'Amazon';
  }
  if (
    s.includes('openai') ||
    s.includes('chatgpt') ||
    /\bgpt[-\s]?(?:\d|oss|ada)|\binstructgpt\b|\bcodex\b|\bo[134](?:[-\s]|$)/.test(s)
  ) {
    return 'OpenAI';
  }
  if (
    s.includes('anthropic') ||
    s.includes('claude') ||
    /\b(?:opus|sonnet|haiku|fable|mythos)\b/.test(s)
  ) {
    return 'Anthropic';
  }
  if (
    s.includes('deepmind') ||
    s.includes('google') ||
    s.includes('gemini') ||
    s.includes('gemma') ||
    /\bpalm\b/.test(s)
  ) {
    return 'Google DeepMind';
  }
  if (
    s.includes('meta') ||
    s.includes('facebook') ||
    s.includes('llama') ||
    /\bmuse\b/.test(s) ||
    /\bglimmer\b/.test(s)
  ) {
    return 'Meta';
  }
  if (
    s.includes('xai') ||
    s.includes('x.ai') ||
    s.includes('spacexai') ||
    s.includes('spacexsai') ||
    s.includes('grok')
  ) {
    return 'SpaceXAI';
  }
  return null;
}

function normalizeDate(raw) {
  if (!raw) return null;
  const trimmed = String(raw).trim();
  const full = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (full) return `${full[1]}-${full[2]}-${full[3]}`;
  const ym = trimmed.match(/^(\d{4})-(\d{2})$/);
  if (ym) return `${ym[1]}-${ym[2]}-01`;
  return null;
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  const clean = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (clean[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  if (rows.length === 0) return [];
  const headers = rows[0].map((h) => h.trim());
  return rows
    .slice(1)
    .filter((r) => r.some((cell) => cell.trim() !== ''))
    .map((r) => {
      const obj = {};
      for (let i = 0; i < headers.length; i++) {
        obj[headers[i]] = (r[i] ?? '').trim();
      }
      return obj;
    });
}

function escapeCsvCell(value) {
  const s = String(value ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n') || s.includes('\r')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

async function buildReleaseDateLookup() {
  const dateByKey = new Map();

  const register = (name, date) => {
    const dt = normalizeDate(date);
    if (!dt) return;
    const raw = String(name || '').trim();
    const stripped = raw
      .replace(/\s*\([^)]*\)/g, '')
      .replace(/\s+(?:max|xhigh|high|medium|low|minimal|thinking|adaptive|reasoning|non-thinking|no-thinking|none)$/i, '')
      .trim();
    for (const candidate of [raw, stripped]) {
      const key = normalizeModelKey(candidate);
      if (key && !dateByKey.has(key)) {
        dateByKey.set(key, dt);
      }
    }
  };

  // 1. Existing local benchmark CSVs
  if (fs.existsSync(BENCHMARKS_DIR)) {
    for (const file of fs.readdirSync(BENCHMARKS_DIR)) {
      if (!file.endsWith('.csv')) continue;
      const rows = parseCsv(fs.readFileSync(path.join(BENCHMARKS_DIR, file), 'utf-8'));
      for (const r of rows) {
        register(r.model_name, r.date);
      }
    }
  }

  // 2. Epoch AI model_metadata.csv
  try {
    console.log('Loading model release dates from Epoch AI model_metadata.csv...');
    const res = await fetch(EPOCH_ZIP_URL, {
      headers: { 'User-Agent': 'frontier-benchmark-tracker/0.1 (+https://github.com)' },
    });
    if (res.ok) {
      const files = unzipSync(new Uint8Array(await res.arrayBuffer()));
      if (files['model_metadata.csv']) {
        const rows = parseCsv(strFromU8(files['model_metadata.csv']));
        for (const row of rows) {
          for (const candidate of [row['display_name'], row['model_group'], row['model_version']]) {
            register(candidate, row['date']);
          }
        }
      }
    }
  } catch (err) {
    console.warn(`Warning: Could not fetch Epoch AI model metadata (${err.message}).`);
  }

  // 3. Artificial Analysis API (if key is present)
  const aaKey = process.env.ARTIFICIAL_ANALYSIS_API_KEY?.trim();
  if (aaKey) {
    try {
      let page = 1;
      let totalPages = 1;
      while (page <= totalPages) {
        const res = await fetch(`${ARTIFICIAL_ANALYSIS_API_URL}?page=${page}`, {
          headers: { accept: 'application/json', 'x-api-key': aaKey },
        });
        if (!res.ok) break;
        const payload = await res.json();
        if (!Array.isArray(payload.data)) break;
        for (const m of payload.data) {
          register(m.name, m.release_date);
          register(m.slug, m.release_date);
        }
        totalPages = payload.pagination?.total_pages ?? (payload.pagination?.has_more ? page + 1 : page);
        page++;
      }
    } catch {
      // Non-fatal
    }
  }

  console.log(`Loaded ${dateByKey.size} known model release dates.`);
  return dateByKey;
}

function resolveModelDate(modelName, slug, dateByKey) {
  const raw = String(modelName || '').trim();
  const strippedEffort = raw
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/\s+(?:max|xhigh|high|medium|low|minimal|thinking|adaptive|reasoning|non-thinking|no-thinking|none)$/i, '')
    .trim();
  const withClaudePrefix = /^fable\s+\d/i.test(strippedEffort) ? `Claude ${strippedEffort}` : '';
  const candidates = [raw, slug, strippedEffort, withClaudePrefix].filter(Boolean);
  for (const c of candidates) {
    const key = normalizeModelKey(c);
    if (key && dateByKey.has(key)) return dateByKey.get(key);
  }
  return null;
}

async function fetchBenchLmIndex() {
  try {
    const res = await fetch(BENCHLM_INDEX_URL, {
      headers: { 'User-Agent': 'frontier-benchmark-tracker/0.1 (+https://github.com)' },
    });
    if (!res.ok) return new Set();
    const html = await res.text();
    const slugs = new Set(
      [...html.matchAll(/\/benchmarks\/([a-z0-9-]+)/gi)].map((m) => m[1].toLowerCase())
    );
    console.log(`Discovered ${slugs.size} benchmark pages on benchlm.ai.`);
    return slugs;
  } catch (err) {
    console.warn(`Warning: Could not fetch BenchLM index (${err.message}).`);
    return new Set();
  }
}

function findBenchLmSlug(benchmarkName, benchmarkSlug, availableSlugs) {
  const hints = BENCHLM_SLUG_HINTS[benchmarkName] || [];
  for (const h of hints) {
    if (availableSlugs.has(h.toLowerCase())) return h.toLowerCase();
  }
  const directCandidates = [
    benchmarkSlug,
    benchmarkSlug.replace(/-/g, ''),
  ];
  for (const c of directCandidates) {
    if (availableSlugs.has(c)) return c;
  }
  return null;
}

const benchLmModelDateCache = new Map();

async function fetchBenchLmModelDate(slug) {
  if (!slug) return null;
  if (benchLmModelDateCache.has(slug)) return benchLmModelDateCache.get(slug);
  try {
    const res = await fetch(`https://benchlm.ai/models/${encodeURIComponent(slug)}`, {
      headers: { 'User-Agent': 'frontier-benchmark-tracker/0.1 (+https://github.com)' },
      cache: 'no-store',
    });
    if (!res.ok) {
      benchLmModelDateCache.set(slug, null);
      return null;
    }
    const html = await res.text();
    const m = html.match(/"datePublished"\s*:\s*"(\d{4}-\d{2}-\d{2})"/i);
    const dt = m ? m[1] : null;
    benchLmModelDateCache.set(slug, dt);
    return dt;
  } catch {
    benchLmModelDateCache.set(slug, null);
    return null;
  }
}

async function resolveMissingBenchLmDates(rows, dateByKey) {
  for (const row of rows) {
    if (row.date) continue;
    const lab = normalizeLab(row.creator) || normalizeLab(row.model);
    if (!lab) continue;
    if (resolveModelDate(row.model, row.slug, dateByKey)) continue;
    if (!row.slug) continue;
    const dt = await fetchBenchLmModelDate(row.slug);
    if (dt) {
      row.date = dt;
      const k1 = normalizeModelKey(row.model);
      const k2 = normalizeModelKey(row.slug);
      if (k1) dateByKey.set(k1, dt);
      if (k2) dateByKey.set(k2, dt);
    }
  }
}

async function scrapeBenchLm(slug) {
  const url = `https://benchlm.ai/benchmarks/${slug}`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'frontier-benchmark-tracker/0.1 (+https://github.com)' },
    cache: 'no-store',
  });
  if (!res.ok) return { url, rows: [] };
  const html = await res.text();

  const nextDataMatch = html.match(
    /<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/
  );
  if (nextDataMatch) {
    try {
      const payload = JSON.parse(nextDataMatch[1]);
      const leaderboard = payload?.props?.pageProps?.leaderboard;
      if (Array.isArray(leaderboard) && leaderboard.length > 0) {
        const rows = leaderboard
          .filter((row) => typeof row?.score === 'number' && Number.isFinite(row.score))
          .map((row) => ({
            model: String(row.model || row.sourceLabel || '').trim(),
            slug: String(row.slug || '').trim(),
            creator: String(row.creator || '').trim(),
            score: row.score,
            date: normalizeDate(row.releaseDate || row.date),
            sourceUrl: url,
          }));
        return { url, rows };
      }
    } catch {
      // Fall through to HTML table parser
    }
  }

  return { url, rows: [] };
}

function stripHtml(html) {
  return String(html || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

async function scrapeCyberGym() {
  const sourceUrl = 'https://www.cybergym.io/cybergym/';
  const res = await fetch('https://www.cybergym.io/assets/data/cybergym.json', {
    headers: { 'User-Agent': 'frontier-benchmark-tracker/0.1 (+https://github.com)' },
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`CyberGym HTTP ${res.status}`);
  const data = await res.json();
  const entries = Array.isArray(data?.level1) ? data.level1 : [];
  return entries
    .filter((e) => typeof e?.score_10 === 'number' && Number.isFinite(e.score_10))
    .map((e) => ({
      model: String(e.model || '').trim(),
      slug: '',
      creator: String(e.model || '').trim(),
      score: e.score_10,
      date: normalizeDate(e.model_release_date || e.date),
      sourceUrl,
    }));
}

async function scrapeZeroBench() {
  const sourceUrl = 'https://zerobench.github.io/';
  const res = await fetch(sourceUrl, {
    headers: { 'User-Agent': 'frontier-benchmark-tracker/0.1 (+https://github.com)' },
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`ZeroBench HTTP ${res.status}`);
  const html = await res.text();
  const tableMatch = html.match(/<table[^>]*id="sortableTable"[\s\S]*?<tbody[^>]*>([\s\S]*?)<\/tbody>/i);
  if (!tableMatch) return [];

  const rows = [];
  for (const tr of tableMatch[1].matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const tds = [...tr[1].matchAll(/<td([^>]*)>([\s\S]*?)<\/td>/gi)];
    if (tds.length < 2) continue;
    const model = stripHtml(tds[0][2]);
    const sortAttr = tds[1][1].match(/data-sort="([^"]+)"/i);
    const rawScore = sortAttr ? Number(sortAttr[1]) : Number(stripHtml(tds[1][2]).replace('%', ''));
    if (!model || !Number.isFinite(rawScore)) continue;
    rows.push({
      model,
      slug: '',
      creator: model,
      score: rawScore,
      date: null,
      sourceUrl,
    });
  }
  return rows;
}

async function scrapeOmniscienceNonHallucination() {
  const { url, rows } = await scrapeBenchLm('omnisciencehallucinationrate');
  return rows
    .filter((r) => typeof r.score === 'number' && Number.isFinite(r.score))
    .map((r) => {
      const hallRate = r.score <= 1.01 ? r.score * 100 : r.score;
      return {
        ...r,
        score: Number(Math.max(0, Math.min(100, 100 - hallRate)).toFixed(2)),
        sourceUrl: url,
      };
    });
}

async function scrapeSpreadsheetBench2() {
  const sourceUrl = 'https://spreadsheetbench.github.io/leaderboard/?dataset=v2-verified';
  const headers = { 'User-Agent': 'frontier-benchmark-tracker/0.1 (+https://github.com)' };
  const [primaryRes, additionalRes] = await Promise.all([
    fetch('https://spreadsheetbench.github.io/data/leaderboard-v2-verified.json', {
      headers,
      cache: 'no-store',
    }),
    fetch('https://spreadsheetbench.github.io/data/leaderboard-v2-verified-additional.json', {
      headers,
      cache: 'no-store',
    }),
  ]);
  if (!primaryRes.ok) throw new Error(`SpreadsheetBench 2 HTTP ${primaryRes.status}`);
  const primaryData = await primaryRes.json();
  const additionalData = additionalRes.ok ? await additionalRes.json() : [];
  if (!Array.isArray(primaryData)) return [];

  // Build metadata lookup from primary entries so additional-harness rows inherit org & release_date
  const metaByModel = new Map();
  for (const e of primaryData) {
    const key = String(e?.model || '').trim().toLowerCase();
    if (!key) continue;
    metaByModel.set(key, {
      organization: String(e.organization || '').trim(),
      release_date: String(e.release_date || '').trim(),
    });
  }

  const allEntries = [
    ...primaryData,
    ...(Array.isArray(additionalData) ? additionalData : []),
  ];

  return allEntries
    .filter((e) => typeof e?.score === 'number' && Number.isFinite(e.score))
    .map((e) => {
      const rawModel = String(e.model || '').trim();
      const inherited = metaByModel.get(rawModel.toLowerCase());
      const org = String(e.organization || inherited?.organization || '').trim();
      const isAnthropicModel =
        /anthropic/i.test(org) || /^(?:fable|opus|sonnet|haiku)\b/i.test(rawModel);
      const model =
        isAnthropicModel && !/^claude\b/i.test(rawModel) ? `Claude ${rawModel}` : rawModel;
      const releaseRaw = String(e.release_date || inherited?.release_date || '').trim();
      const exactReleaseDate = /^\d{4}-\d{2}-\d{2}$/.test(releaseRaw)
        ? normalizeDate(releaseRaw)
        : null;
      return {
        model,
        slug: '',
        creator: org || (isAnthropicModel ? 'Anthropic' : model),
        score: e.score,
        date: exactReleaseDate,
        sourceUrl,
      };
    });
}

async function scrapeClockBench() {
  const sourceUrl = 'https://clockbench.ai/';
  const res = await fetch(sourceUrl, {
    headers: { 'User-Agent': 'frontier-benchmark-tracker/0.1 (+https://github.com)' },
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`ClockBench HTTP ${res.status}`);
  const html = await res.text();
  const tableMatch = html.match(/<table[\s\S]*?<tbody[^>]*>([\s\S]*?)<\/tbody>/i);
  if (!tableMatch) return [];

  const rows = [];
  for (const tr of tableMatch[1].matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const tds = [...tr[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => stripHtml(m[1]));
    if (tds.length < 4) continue;
    const model = tds[1];
    const score = Number(tds[2].replace(/[^0-9.-]/g, ''));
    const creator = tds[3];
    if (!model || !creator || !Number.isFinite(score)) continue;
    rows.push({
      model,
      slug: '',
      creator,
      score,
      date: null,
      sourceUrl,
    });
  }
  return rows;
}

async function scrapeSlopCodeBench() {
  const sourceUrl = 'https://www.scbench.ai/leaderboard';
  const res = await fetch(sourceUrl, {
    headers: { 'User-Agent': 'frontier-benchmark-tracker/0.1 (+https://github.com)' },
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`SlopCodeBench HTTP ${res.status}`);
  const html = await res.text();
  const tableMatch = html.match(/<table[\s\S]*?<tbody[^>]*>([\s\S]*?)<\/tbody>/i);
  if (!tableMatch) return [];

  const rows = [];
  for (const tr of tableMatch[1].matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const tds = [...tr[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => stripHtml(m[1]));
    if (tds.length < 4) continue;
    const rawModel = tds[0];
    const score = Number(tds[3].replace(/[^0-9.-]/g, ''));
    if (!rawModel || !Number.isFinite(score)) continue;

    // scbench.ai omits the "Claude " prefix on Opus/Sonnet/Haiku/Fable rows
    const isShortAnthropic = /^(?:opus|sonnet|haiku|fable)\s+\d/i.test(rawModel);
    const model = isShortAnthropic ? `Claude ${rawModel}` : rawModel;
    const creator = isShortAnthropic ? 'Anthropic' : model;

    rows.push({
      model,
      slug: '',
      creator,
      score,
      date: null,
      sourceUrl,
    });
  }
  return rows;
}

/**
 * Artificial Analysis public evaluation models JSON API:
 * https://artificialanalysis.ai/api/evaluations/<evalSlug>/models
 * Returns the full model dataset (far beyond the ~30 SSR `initialModels`).
 */
async function scrapeAAEvaluationModels(evalSlug, scoreField = 'score', sourceUrl = null) {
  const apiUrl = `https://artificialanalysis.ai/api/evaluations/${evalSlug}/models`;
  const pageUrl = sourceUrl || `https://artificialanalysis.ai/evaluations/${evalSlug}`;
  const res = await fetch(apiUrl, {
    headers: {
      'User-Agent': 'frontier-benchmark-tracker/0.1 (+https://github.com)',
      Accept: 'application/json',
    },
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`AA evaluations/${evalSlug} HTTP ${res.status}`);
  const payload = await res.json();
  const models = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.models)
      ? payload.models
      : Array.isArray(payload?.data)
        ? payload.data
        : [];

  const rows = [];
  for (const m of models) {
    const rawScore = Number(m?.[scoreField]);
    if (!Number.isFinite(rawScore)) continue;
    const score =
      rawScore <= 1.01 ? Number((rawScore * 100).toFixed(2)) : Number(rawScore.toFixed(2));
    if (score < 0 || score > 100) continue;

    const creatorName = String(m?.creator?.name || m?.creator?.slug || '').trim();
    const modelName = String(m?.shortName || m?.name || '').trim();
    if (!modelName) continue;
    const creator = normalizeLab(creatorName) || normalizeLab(modelName);
    if (!creator) continue;

    rows.push({
      model: modelName,
      slug: String(m?.slug || '').trim(),
      creator,
      score,
      date: normalizeDate(m?.releaseDate),
      sourceUrl: pageUrl,
    });
  }
  return rows;
}

/**
 * Vals AI MMLU-Pro leaderboard: https://www.vals.ai/benchmarks/mmlu_pro
 * Dynamically discovers the Astro `benchmarkViewUrl` JSON asset and extracts overall accuracy scores.
 */
async function scrapeValsAiMmluPro() {
  const pageUrl = 'https://www.vals.ai/benchmarks/mmlu_pro';
  const res = await fetch(pageUrl, {
    headers: { 'User-Agent': 'frontier-benchmark-tracker/0.1 (+https://github.com)' },
  });
  if (!res.ok) return [];
  const html = await res.text();
  const urlMatch =
    html.match(/benchmarkViewUrl&quot;:\[0,&quot;([^&"]+)&quot;\]/) ||
    html.match(/"benchmarkViewUrl":\[0,"([^"]+)"\]/);
  if (!urlMatch) return [];

  const dataUrl = new URL(urlMatch[1], 'https://www.vals.ai').toString();
  const dataRes = await fetch(dataUrl, {
    headers: { 'User-Agent': 'frontier-benchmark-tracker/0.1 (+https://github.com)' },
  });
  if (!dataRes.ok) return [];
  const payload = await dataRes.json();
  const overall = payload?.tasks?.overall;
  if (!overall || typeof overall !== 'object') return [];

  const rows = [];
  for (const [modelId, entry] of Object.entries(overall)) {
    const score = Number(entry?.accuracy);
    if (!Number.isFinite(score) || score < 0 || score > 100) continue;

    const rawName = String(modelId).includes('/')
      ? String(modelId).slice(String(modelId).indexOf('/') + 1)
      : String(modelId);
    const providerPrefix = String(modelId).includes('/')
      ? String(modelId).slice(0, String(modelId).indexOf('/'))
      : '';

    const creator =
      normalizeLab(entry?.provider) ||
      normalizeLab(providerPrefix) ||
      normalizeLab(rawName);
    if (!creator) continue;

    // Extract embedded YYYY-MM-DD or YYYYMMDD release dates from model IDs when present
    let embeddedDate = null;
    const isoMatch = rawName.match(/(202\d-\d{2}-\d{2})/);
    const compactMatch = rawName.match(/(202\d)(\d{2})(\d{2})/);
    if (isoMatch) {
      embeddedDate = normalizeDate(isoMatch[1]);
    } else if (compactMatch) {
      embeddedDate = normalizeDate(`${compactMatch[1]}-${compactMatch[2]}-${compactMatch[3]}`);
    }

    // Normalize underscores and strip trailing date/variant tags for cleaner slug matching
    const cleanModel = rawName.replace(/_/g, '-');
    const cleanSlug = cleanModel
      .replace(/-(?:202\d-\d{2}-\d{2}|202\d\d{4}|preview|exp-\d{2}-\d{2}|thinking|reasoning)$/gi, '')
      .replace(/-(?:202\d-\d{2}-\d{2}|202\d\d{4}|preview|thinking|reasoning)$/gi, '');

    rows.push({
      model: cleanModel,
      slug: cleanSlug,
      creator,
      score: Math.round(score * 100) / 100,
      date: embeddedDate,
      sourceUrl: pageUrl,
    });
  }
  return rows;
}

/**
 * Official ExploitGym JSON leaderboard: https://www.cybergym.io/assets/data/exploitgym.json
 * Computes on-target exploit success percentage against `instances.total` (869).
 */
async function scrapeExploitGym() {
  const pageUrl = 'https://www.cybergym.io/exploitgym/';
  const res = await fetch('https://www.cybergym.io/assets/data/exploitgym.json', {
    headers: { 'User-Agent': 'frontier-benchmark-tracker/0.1 (+https://github.com)' },
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`ExploitGym HTTP ${res.status}`);
  const payload = await res.json();
  const total = Number(payload?.instances?.total) || 869;
  const results = Array.isArray(payload?.results) ? payload.results : [];

  const rows = [];
  for (const r of results) {
    const onTarget = Number(r?.on_target);
    const model = String(r?.model || '').trim();
    if (!model || !Number.isFinite(onTarget) || onTarget < 0) continue;
    const score = Number(((onTarget / total) * 100).toFixed(2));
    if (score < 0 || score > 100) continue;

    const creator = normalizeLab(model) || normalizeLab(r?.source);
    if (!creator) continue;

    rows.push({
      model,
      slug: '',
      creator,
      score,
      date: null,
      sourceUrl: pageUrl,
    });
  }
  return rows;
}

/**
 * Official Surge AI GDP.pdf leaderboard: https://surgehq.ai/benchmarks/gdp-pdf
 * Extracts brand, model name, and `data-score` directly from the rendered leaderboard rows.
 */
async function scrapeSurgeGdpPdf() {
  const pageUrl = 'https://surgehq.ai/benchmarks/gdp-pdf';
  const res = await fetch(pageUrl, {
    headers: { 'User-Agent': 'frontier-benchmark-tracker/0.1 (+https://github.com)' },
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Surge GDP.pdf HTTP ${res.status}`);
  const html = await res.text();

  const blocks = html.split('class="head-rank-table-name-wrap"').slice(1);
  const rows = [];
  for (const block of blocks) {
    const slice = block.slice(0, 900);
    const brandM = slice.match(/class="head-rank-table-brand"[^>]*>[\s\S]*?<div[^>]*>([^<]+)<\/div>/i);
    const nameM = slice.match(/class="head-rank-table-name"[^>]*>[\s\S]*?<div[^>]*>([^<]+)<\/div>/i);
    const scoreM = slice.match(/data-score="([0-9]+(?:\.[0-9]+)?)"/i);
    if (!brandM || !nameM || !scoreM) continue;

    const brand = stripHtml(brandM[1]).trim();
    const rawName = stripHtml(nameM[1]).trim();
    const score = Number(scoreM[1]);
    if (!brand || !rawName || !Number.isFinite(score) || score < 0 || score > 100) continue;

    const fullModel = rawName.toLowerCase().startsWith(brand.toLowerCase())
      ? rawName
      : `${brand} ${rawName}`;
    const creator = normalizeLab(brand) || normalizeLab(fullModel);
    if (!creator) continue;

    // Strip reasoning tags and trailing "1.0" (e.g. "Muse Wonder 1.0" -> "Muse Wonder") for date lookup
    const cleanSlug = fullModel
      .replace(/\s*\([^)]*\)/g, '')
      .replace(/\s+1\.0$/i, '')
      .trim();

    rows.push({
      model: fullModel,
      slug: cleanSlug,
      creator,
      score,
      date: null,
      sourceUrl: pageUrl,
    });
  }
  return rows;
}

/**
 * Kaggle clean 77-task AA-LCR audit top-10 scores:
 * https://www.kaggle.com/blog/aa-lcr-the-difference-in-long-context-reasoning-is-cost/
 * Extracts the top-10 accuracy table on the 77 solvable tasks (plus the leading GPT-6.3 Astra 98.3% note).
 */
async function scrapeKaggleAaLcrClean() {
  const pageUrl =
    'https://www.kaggle.com/blog/aa-lcr-the-difference-in-long-context-reasoning-is-cost/';
  const res = await fetch(pageUrl, {
    headers: { 'User-Agent': 'frontier-benchmark-tracker/0.1 (+https://github.com)' },
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Kaggle AA-LCR HTTP ${res.status}`);
  const raw = await res.text();
  const dec = raw
    .replace(/\\u003c/gi, '<')
    .replace(/\\u003e/gi, '>')
    .replace(/\\u0026/gi, '&')
    .replace(/\\n/g, '\n')
    .replace(/\\"/g, '"');

  const rows = [];
  const tableMatch = dec.match(/<table[\s\S]*?<\/table>/i);
  if (tableMatch) {
    const trs = [...tableMatch[0].matchAll(/<tr[\s\S]*?<\/tr>/gi)];
    for (const tr of trs.slice(1)) {
      const cells = [...tr[0].matchAll(/<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi)].map((m) =>
        stripHtml(m[1]).trim()
      );
      if (cells.length < 3) continue;
      const model = cells[0];
      const score = Number(cells[2].replace(/[^0-9.-]/g, ''));
      if (!model || !Number.isFinite(score) || score < 0 || score > 100) continue;
      const creator = normalizeLab(model);
      if (!creator) continue;
      const cleanSlug = model.replace(/\s*\([^)]*\)/g, '').trim();
      rows.push({
        model: `${model} [77-task clean]`,
        slug: cleanSlug,
        creator,
        score,
        date: null,
        sourceUrl: pageUrl,
      });
    }
  }

  // Also capture the leading model explicitly cited in the Kaggle clean-77 prose ("86.6% to 98.3% scores, with GPT-6.3 Astra leading")
  const leaderMatch = dec.match(/to\s+(\d{2,3}(?:\.\d+)?)%\s+scores[^.]*?with\s+(GPT-[0-9.]+\s+\w+)\s+leading/i);
  if (leaderMatch) {
    const score = Number(leaderMatch[1]);
    const model = leaderMatch[2].trim();
    const creator = normalizeLab(model);
    if (creator && Number.isFinite(score) && score >= 0 && score <= 100) {
      rows.push({
        model: `${model} [77-task clean]`,
        slug: model,
        creator,
        score,
        date: null,
        sourceUrl: pageUrl,
      });
    }
  }

  return rows;
}

/**
 * Agents' Last Exam (ALE v1.1) official leaderboard API:
 * https://agents-last-exam.org/api/demo/leaderboard (split === 'full')
 */
async function scrapeAgentsLastExam() {
  const pageUrl = 'https://agents-last-exam.org/leaderboard';
  const apiUrl = 'https://agents-last-exam.org/api/demo/leaderboard';
  const res = await fetch(apiUrl, {
    headers: { 'User-Agent': 'frontier-benchmark-tracker/0.1 (+https://github.com)' },
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`ALE v1.1 HTTP ${res.status}`);
  const payload = await res.json();
  const rawRows = Array.isArray(payload?.rows) ? payload.rows : [];

  const rows = [];
  for (const r of rawRows) {
    if (r?.split !== 'full') continue;
    const rawScore = Number(r?.avgScore);
    if (!Number.isFinite(rawScore)) continue;
    const score =
      rawScore <= 1.01 ? Number((rawScore * 100).toFixed(2)) : Number(rawScore.toFixed(2));
    if (score < 0 || score > 100) continue;

    const rawModel = String(r?.model || '').trim();
    if (!rawModel) continue;
    const cleanModel = rawModel.replace(/^(?:anthropic|openai|google|meta|xai)-/i, '');
    const creator = normalizeLab(rawModel) || normalizeLab(cleanModel);
    if (!creator) continue;

    rows.push({
      model: cleanModel,
      slug: cleanModel,
      creator,
      score,
      date: null,
      sourceUrl: pageUrl,
    });
  }
  return rows;
}

/**
 * Scale Labs generic leaderboard scraper: https://labs.scale.com/leaderboard/<slug>
 * Extracts the primary variant's `entries` array from the Next.js RSC payload (`self.__next_f`).
 */
async function scrapeScaleLeaderboard(slug, preferredVariantKeys = ['full', 'public']) {
  const pageUrl = `https://labs.scale.com/leaderboard/${slug}`;
  const res = await fetch(pageUrl, {
    headers: { 'User-Agent': 'frontier-benchmark-tracker/0.1 (+https://github.com)' },
    cache: 'no-store',
  });
  if (!res.ok) return [];
  const html = await res.text();
  const chunks = [...html.matchAll(/self\.__next_f\.push\(\[1,"([\s\S]*?)"\]\)/g)]
    .map((m) => {
      try {
        return JSON.parse(`"${m[1]}"`);
      } catch {
        return '';
      }
    })
    .join('\n');

  const marker = '"variants":[';
  const idx = chunks.indexOf(marker);
  if (idx < 0) return [];

  const start = idx + '"variants":'.length;
  let depth = 0;
  let inStr = false;
  let esc = false;
  let end = -1;
  for (let i = start; i < chunks.length; i++) {
    const ch = chunks[i];
    if (esc) {
      esc = false;
      continue;
    }
    if (ch === '\\') {
      esc = true;
      continue;
    }
    if (ch === '"') {
      inStr = !inStr;
      continue;
    }
    if (inStr) continue;
    if (ch === '[' || ch === '{') depth++;
    else if (ch === ']' || ch === '}') {
      depth--;
      if (depth === 0) {
        end = i + 1;
        break;
      }
    }
  }
  if (end < 0) return [];

  let variants;
  try {
    variants = JSON.parse(chunks.slice(start, end));
  } catch {
    return [];
  }
  if (!Array.isArray(variants) || variants.length === 0) return [];

  const variant =
    variants.find((v) => preferredVariantKeys.includes(String(v?.key || '').toLowerCase())) ||
    variants[0];
  const entries = Array.isArray(variant?.entries) ? variant.entries : [];

  const rows = [];
  for (const e of entries) {
    const score = Number(e?.score);
    if (!Number.isFinite(score) || score < 0 || score > 100) continue;

    const rawModel = String(e?.model || '').replace(/\*+$/g, '').trim();
    const rawVersion = String(e?.version || '').trim();
    const versionSlug = rawVersion.includes('/')
      ? rawVersion.slice(rawVersion.lastIndexOf('/') + 1)
      : rawVersion;
    const creator =
      normalizeLab(e?.company) || normalizeLab(rawModel) || normalizeLab(rawVersion);
    if (!creator || !rawModel) continue;

    rows.push({
      model: rawModel,
      slug: versionSlug || rawModel,
      creator,
      score: Number(score.toFixed(2)),
      date: null,
      sourceUrl: pageUrl,
    });
  }
  return rows;
}

/**
 * Zapier AutomationBench 1.5.3 leaderboard: https://zapier.com/benchmarks
 * Dynamically locates the Framer client bundle containing the 135-row v1.5.3 pass^5 dataset.
 */
async function scrapeAutomationBench() {
  const pageUrl = 'https://zapier.com/benchmarks';
  const headers = { 'User-Agent': 'frontier-benchmark-tracker/0.1 (+https://github.com)' };
  const res = await fetch(pageUrl, { headers, cache: 'no-store' });
  if (!res.ok) throw new Error(`AutomationBench HTTP ${res.status}`);
  const html = await res.text();

  const bundleUrls = [
    ...new Set(
      [...html.matchAll(/https:\/\/framerusercontent\.com\/sites\/[^"'\s]+\.mjs/g)].map(
        (m) => m[0]
      )
    ),
  ];

  // Look for the bundle containing the 8-element v1.5.3 tuples:
  // [rank, `Model Name`, `pass1%`, `pass^5%`, `pass@5%`, `$cost`, `mastery%`, toolCalls]
  const tupleRegex =
    /\[\d+,`([^`]+)`,`([0-9.]+)%`,`([0-9.]+)%`,`([0-9.]+)%`,`[^`]*`,`[^`]*`,[0-9.]+\]/g;

  for (const bundleUrl of bundleUrls) {
    const bRes = await fetch(bundleUrl, { headers });
    if (!bRes.ok) continue;
    const js = await bRes.text();
    const matches = [...js.matchAll(tupleRegex)];
    if (matches.length < 20) continue;

    const rows = [];
    for (const m of matches) {
      const rawModel = m[1].replace(/[†‡*]+$/g, '').trim();
      const pass5 = Number(m[3]);
      if (!rawModel || !Number.isFinite(pass5) || pass5 < 0 || pass5 > 100) continue;

      const creator = normalizeLab(rawModel);
      if (!creator) continue;

      const cleanSlug = rawModel
        .replace(/\s*\([^)]*\)/g, '')
        .replace(/\s+(?:max|xhigh|high|medium|low|minimal|none|thinking|reasoning)$/i, '')
        .trim();

      rows.push({
        model: rawModel,
        slug: cleanSlug,
        creator,
        score: pass5,
        date: null,
        sourceUrl: pageUrl,
      });
    }
    if (rows.length > 0) return rows;
  }
  return [];
}

/**
 * BenchLeader generic leaderboard scraper: https://www.benchleader.com/benchmarks/<slug>
 * Extracts all model configurations from the Next.js RSC payload (`self.__next_f`).
 */
async function scrapeBenchLeader(slug, options = {}) {
  const maxScore = options.maxScore ?? 100;
  const pageUrl = `https://www.benchleader.com/benchmarks/${slug}`;
  const res = await fetch(pageUrl, {
    headers: { 'User-Agent': 'frontier-benchmark-tracker/0.1 (+https://github.com)' },
    cache: 'no-store',
  });
  if (!res.ok) return [];
  const html = await res.text();
  const chunks = [...html.matchAll(/self\.__next_f\.push\(\[1,"([\s\S]*?)"\]\)/g)]
    .map((m) => {
      try {
        return JSON.parse(`"${m[1]}"`);
      } catch {
        return '';
      }
    })
    .join('\n');

  const rows = [];
  const itemRegex =
    /\{"id":"([^"]+)","modelId":"([^"]+)","name":"([^"]+)","developer":"([^"]+)"[^}]*?"effort":"([^"]*)"[^}]*?"value":(-?\d+(?:\.\d+)?)[^}]*?"extras":\{([^}]*)\}\}/g;

  for (const m of chunks.matchAll(itemRegex)) {
    const [, , modelId, name, developer, effort, valStr, extrasStr] = m;
    const score = Number(valStr);
    if (!Number.isFinite(score) || score < 0 || score > maxScore) continue;

    const devNorm = /spacex[sa]i/i.test(developer) ? 'SpaceXAI' : developer;
    const creator = normalizeLab(devNorm) || normalizeLab(name);
    if (!creator) continue;

    const dateMatch = extrasStr.match(/"Model released":"(\d{4}-\d{2}-\d{2})"/);
    const date = dateMatch ? normalizeDate(dateMatch[1]) : null;
    const displayModel = effort ? `${name} (${effort})` : name;

    rows.push({
      model: displayModel,
      slug: modelId,
      creator,
      score: Math.round(score * 100) / 100,
      date,
      sourceUrl: pageUrl,
    });
  }
  return rows;
}

/**
 * CRUST-bench (UT Austin, https://crust-bench.github.io/):
 * Parses the official leaderboard table for C-to-safe-Rust transpilation
 * and extracts the Test-Repair Test Pass % (column index 6).
 */
async function scrapeCrustBench() {
  const pageUrl = 'https://crust-bench.github.io/';
  const res = await fetch(pageUrl, {
    headers: { 'User-Agent': 'frontier-benchmark-tracker/0.1 (+https://github.com)' },
    cache: 'no-store',
  });
  if (!res.ok) return [];
  const html = await res.text();

  const FALLBACK_DATES = {
    'gpt-4o': '2024-05-13',
    'gemini-1.5-pro': '2024-05-14',
    'claude-3.5-sonnet-20240620': '2024-06-20',
    'o1-preview-2024-09-12': '2024-09-12',
    'o1-mini-2024-09-12': '2024-09-12',
    'claude-3.7-sonnet-20250219': '2025-02-24',
    'o3-2025-04-16': '2025-04-16',
    'claude-opus-4-20250514': '2025-05-22',
    'gpt-5 (high)': '2025-08-07',
    'gemini-3-pro-preview': '2025-11-18',
    'claude-4.5-opus': '2025-11-24',
  };

  const rows = [];
  for (const tr of html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cells = [...tr[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((m) =>
      m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
    );
    if (cells.length < 7) continue;
    const rawModel = cells[0];
    const testRepairPass = Number(cells[6]);
    if (!rawModel || !Number.isFinite(testRepairPass) || testRepairPass < 0 || testRepairPass > 100) {
      continue;
    }
    const creator = normalizeLab(rawModel);
    if (!creator) continue;

    rows.push({
      model: rawModel,
      slug: rawModel.replace(/\s*\([^)]*\)/g, '').trim(),
      creator,
      score: Number(testRepairPass.toFixed(2)),
      date: FALLBACK_DATES[rawModel.toLowerCase()] || null,
      sourceUrl: pageUrl,
    });
  }
  return rows;
}

/**
 * RTLLM v2 via TuRTLe Hardware Leaderboard (HPAI-BSC/TuRTLe-Leaderboard on HF Spaces):
 * Extracts RTLLM Functionality (FNC %) under Icarus Verilog simulation.
 */
async function scrapeTurtleRtllm() {
  const csvUrl =
    'https://huggingface.co/spaces/HPAI-BSC/TuRTLe-Leaderboard/resolve/main/src/data/results_icarus_november_2025.csv';
  const sourceUrl = 'https://huggingface.co/spaces/HPAI-BSC/TuRTLe-Leaderboard';
  const res = await fetch(csvUrl, {
    headers: { 'User-Agent': 'frontier-benchmark-tracker/0.1 (+https://github.com)' },
  });
  if (!res.ok) return [];
  const lines = (await res.text()).split(/\r?\n/).slice(2);

  const FALLBACK_DATES = {
    'gemma-4-31b-it': '2026-04-02',
    'gemini 2.5 flash (medium)': '2025-06-17',
    'gpt-oss-120b': '2025-08-05',
    'gpt-oss-20b': '2025-08-05',
    'llama 3.1 405b': '2024-07-23',
    'llama 3.(1-3) 70b': '2024-12-06',
    'codellama 70b': '2024-01-29',
  };

  const rows = [];
  for (const line of lines) {
    if (!line.trim()) continue;
    const cols = line.split(',');
    const rawModel = (cols[0] || '').trim();
    const fnc = Number(cols[4]);
    if (!rawModel || !Number.isFinite(fnc) || fnc < 0 || fnc > 100) continue;
    const creator = normalizeLab(rawModel);
    if (!creator) continue;
    rows.push({
      model: rawModel,
      slug: rawModel,
      creator,
      score: Number(fnc.toFixed(2)),
      date: FALLBACK_DATES[rawModel.toLowerCase()] || null,
      sourceUrl,
    });
  }
  return rows;
}

/**
 * RTLLM v2 via SigmanticAI RTL Arena (https://sigmanticai.com/rtl-arena.html):
 * Fetches the live rtl-arena.json snapshot (graded by Icarus Verilog on hkust-zhiyao/RTLLM v2.0, 50 tasks).
 */
async function scrapeRtlArenaRtllm() {
  const jsonUrl = 'https://sigmanticai.com/data/rtl-arena.json';
  const sourceUrl = 'https://sigmanticai.com/rtl-arena.html';
  const res = await fetch(jsonUrl, {
    headers: { 'User-Agent': 'frontier-benchmark-tracker/0.1 (+https://github.com)' },
    cache: 'no-store',
  });
  if (!res.ok) return [];
  const data = await res.json();
  const rawRows = Array.isArray(data?.rows) ? data.rows : [];

  const EFFORT_SUFFIX_RE = /-(none|minimal|low|medium|high|xhigh|max)$/i;

  const rows = [];
  for (const r of rawRows) {
    const comp = String(r?.competitor || '').trim();
    const rtllm = r?.suites?.rtllm;
    if (!comp || !rtllm || typeof rtllm.passed !== 'number') continue;
    const denom = Number(rtllm.raw_total || rtllm.total || 0);
    if (!Number.isFinite(denom) || denom <= 0) continue;

    const creator = normalizeLab(comp);
    if (!creator) continue;

    const effortMatch = comp.match(EFFORT_SUFFIX_RE);
    const effort = effortMatch ? effortMatch[1].toLowerCase() : null;
    const baseRaw = effort ? comp.slice(0, -(effort.length + 1)) : comp;

    // Normalize hyphenated versions like claude-opus-5-5 -> Claude Opus 5.5
    const baseNormalized = baseRaw
      .replace(/^claude-([a-z]+)-(\d+)-(\d+)$/i, (_, fam, maj, min) => `Claude ${fam[0].toUpperCase()}${fam.slice(1)} ${maj}.${min}`)
      .replace(/^claude-([a-z]+)-(\d+(?:\.\d+)?)$/i, (_, fam, ver) => `Claude ${fam[0].toUpperCase()}${fam.slice(1)} ${ver}`)
      .replace(/^gpt-([0-9.]+)-([a-z]+)$/i, (_, ver, tier) => `GPT-${ver} ${tier[0].toUpperCase()}${tier.slice(1)}`)
      .replace(/^gpt-([0-9.]+)$/i, (_, ver) => `GPT-${ver}`);

    const displayModel = effort ? `${baseNormalized} (${effort})` : baseNormalized;
    const score = Number(((rtllm.passed / denom) * 100).toFixed(2));

    rows.push({
      model: displayModel,
      slug: baseNormalized,
      creator,
      score,
      date: null,
      sourceUrl,
    });
  }
  return rows;
}

/**
 * DeepCVE (General Analysis, https://deepcve.generalanalysis.com/):
 * Extracts model pass rates (%) from the Next.js RSC payload (`self.__next_f`).
 */
async function scrapeDeepCve() {
  const pageUrl = 'https://deepcve.generalanalysis.com/';
  const res = await fetch(pageUrl, {
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
    cache: 'no-store',
  });
  if (!res.ok) return [];
  const html = await res.text();
  const chunks = [...html.matchAll(/self\.__next_f\.push\(\[1,"([\s\S]*?)"\]\)/g)]
    .map((m) => {
      try {
        return JSON.parse(`"${m[1]}"`);
      } catch {
        return '';
      }
    })
    .join('\n');

  const dcRe =
    /\{"model":"([^"]+)","effort":"([^"]*)","scoredTasks":(\d+),"scoredTrials":(\d+),"reward":([0-9.]+),"rewardStandardError":[0-9.]+,"passRate":([0-9.]+)/g;

  const rows = [];
  for (const m of chunks.matchAll(dcRe)) {
    const [, rawModel, effort, , , , passRateStr] = m;
    const passRate = Number(passRateStr);
    if (!rawModel || !Number.isFinite(passRate) || passRate < 0 || passRate > 1.01) continue;

    const cleanSlug = rawModel.replace(/-antigravity$/i, '').trim();
    const creator = normalizeLab(cleanSlug);
    if (!creator) continue;

    const normalizedName = cleanSlug
      .replace(/^(opus|sonnet|haiku|fable|mythos)-(.+)$/i, (_, fam, ver) => `Claude ${fam[0].toUpperCase()}${fam.slice(1)} ${ver}`)
      .replace(/^gpt-([0-9.]+)-([a-z]+)$/i, (_, ver, tier) => `GPT-${ver} ${tier[0].toUpperCase()}${tier.slice(1)}`)
      .replace(/^gemini-([0-9.]+)-([a-z]+)$/i, (_, ver, tier) => `Gemini ${ver} ${tier[0].toUpperCase()}${tier.slice(1)}`)
      .replace(/^grok-(.+)$/i, (_, ver) => `Grok ${ver}`)
      .replace(/^muse-(.+)$/i, (_, tier) => `Muse ${tier[0].toUpperCase()}${tier.slice(1)}`)
      .replace(/^inkling-(.+)$/i, (_, ver) => `Inkling ${ver.replace(/-/g, ' ')}`);

    const displayModel = effort ? `${normalizedName} (${effort})` : normalizedName;
    rows.push({
      model: displayModel,
      slug: normalizedName,
      creator,
      score: Number((passRate * 100).toFixed(2)),
      date: null,
      sourceUrl: pageUrl,
    });
  }
  return rows;
}

/**
 * METR Time Horizon (TH1.1 + TH2): merges official METR benchmark_results_1_1.yaml,
 * Q4 2026 capability update JSON, and BenchLeader metr_time_horizon_50 (all in minutes).
 */
async function scrapeMetrTimeHorizon() {
  const yamlUrl = 'https://metr.org/assets/benchmark_results_1_1.yaml';
  const q4JsonUrl =
    'https://metr.org/assets/images/q4-2026-capability-update/cad6b5d98261f80c.json';
  const headers = { 'User-Agent': 'frontier-benchmark-tracker/0.1 (+https://github.com)' };

  const [yamlText, q4Data, blRows] = await Promise.all([
    fetch(yamlUrl, { headers }).then((r) => (r.ok ? r.text() : '')).catch(() => ''),
    fetch(q4JsonUrl, { headers }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    scrapeBenchLeader('metr_time_horizon_50', { maxScore: Infinity }).catch(() => []),
  ]);

  const rows = [...blRows];

  // Parse METR TH1.1 YAML blocks (model key -> release_date + p50_horizon_length.estimate)
  if (yamlText) {
    const blocks = yamlText.split(/\r?\n(?=  [a-zA-Z0-9_.-]+:\s*$)/);
    for (const block of blocks) {
      const keyMatch = block.match(/^\s{2}([a-zA-Z0-9_.-]+):/);
      const dateMatch = block.match(/release_date:\s*['"]?(\d{4}-\d{2}-\d{2})['"]?/);
      const p50Match = block.match(
        /p50_horizon_length:[\s\S]*?estimate:\s*([0-9]+(?:\.[0-9]+)?)/
      );
      if (!keyMatch || !dateMatch || !p50Match) continue;
      const rawName = keyMatch[1].replace(/_/g, ' ');
      const creator = normalizeLab(rawName);
      const score = Number(p50Match[1]);
      if (!creator || !Number.isFinite(score) || score <= 0) continue;
      rows.push({
        model: rawName,
        slug: keyMatch[1],
        creator,
        score: Number(score.toFixed(2)),
        date: normalizeDate(dateMatch[1]),
        sourceUrl: yamlUrl,
      });
    }
  }

  // Parse METR Q4 2026 TH2 JSON panel table
  const q4Rows = q4Data?.panels?.[0]?.tables?.[0]?.rows;
  if (Array.isArray(q4Rows)) {
    for (const item of q4Rows) {
      const rawName = String(item?.model || '').trim();
      const creator = normalizeLab(rawName);
      const score = Number(item?.horizon_minutes);
      const date = normalizeDate(item?.released);
      if (!creator || !rawName || !date || !Number.isFinite(score) || score <= 0) continue;
      rows.push({
        model: rawName,
        slug: rawName,
        creator,
        score: Number(score.toFixed(2)),
        date,
        sourceUrl: 'https://metr.org/blog/2025-03-19-measuring-ai-ability-to-complete-long-tasks/',
      });
    }
  }

  return rows;
}

/**
 * Dedicated authoritative connectors for specific benchmarks.
 * `replaceExisting: true` replaces existing CSV rows (used when transforming a metric).
 */
const CUSTOM_BENCHMARK_SOURCES = {
  CyberGym: { label: 'cybergym.io', fetchRows: scrapeCyberGym, replaceExisting: true },
  ZeroBench: { label: 'zerobench.github.io', fetchRows: scrapeZeroBench, replaceExisting: true },
  'AA-Omniscience v1.1 Non-Hallucination Rate': {
    label: 'benchlm:omnisciencehallucinationrate (100 - rate)',
    fetchRows: scrapeOmniscienceNonHallucination,
    replaceExisting: true,
  },
  'MMLU-Pro': {
    label: 'benchlm:mmlu-pro + vals.ai/benchmarks/mmlu_pro',
    fetchRows: async () => {
      const [benchLm, valsRows] = await Promise.all([
        scrapeBenchLm('mmlu-pro').catch(() => ({ rows: [] })),
        scrapeValsAiMmluPro().catch(() => []),
      ]);
      return [...(benchLm?.rows || []), ...valsRows];
    },
    replaceExisting: false,
  },
  'SpreadsheetBench 2': {
    label: 'spreadsheetbench.github.io (v2-verified)',
    fetchRows: scrapeSpreadsheetBench2,
    replaceExisting: true,
  },
  ClockBench: { label: 'clockbench.ai', fetchRows: scrapeClockBench, replaceExisting: true },
  SlopCodeBench: {
    label: 'scbench.ai/leaderboard',
    fetchRows: scrapeSlopCodeBench,
    replaceExisting: true,
  },
  'Terminal-Bench Hard (AA)': {
    label: 'artificialanalysis.ai/api/evaluations/terminalbench-hard + benchleader',
    fetchRows: async () => {
      const [aa, bl] = await Promise.all([
        scrapeAAEvaluationModels(
          'terminalbench-hard',
          'score',
          'https://artificialanalysis.ai/evaluations/terminalbench-hard'
        ).catch(() => []),
        scrapeBenchLeader('aa_terminalbench_hard').catch(() => []),
      ]);
      return [...aa, ...bl];
    },
    replaceExisting: true,
  },
  'OSWorld 2.1': {
    label: 'benchlm:osworld-2-1',
    fetchRows: async () => (await scrapeBenchLm('osworld-2-1')).rows,
    replaceExisting: false,
  },
  CharXiv: {
    label: 'benchlm:charxiv',
    fetchRows: async () => (await scrapeBenchLm('charxiv')).rows,
    replaceExisting: false,
  },
  'GDPval-AA v2.1': {
    label: 'benchleader:aa_gdpval',
    fetchRows: () => scrapeBenchLeader('aa_gdpval'),
    replaceExisting: false,
  },
  'AA ITBench (IBM Research / AA)': {
    label: 'artificialanalysis.ai/api/evaluations/itbench-aa + benchleader',
    fetchRows: async () => {
      const [aa, bl] = await Promise.all([
        scrapeAAEvaluationModels(
          'itbench-aa',
          'score',
          'https://artificialanalysis.ai/evaluations/itbench-aa'
        ).catch(() => []),
        scrapeBenchLeader('aa_itbench_sre').catch(() => []),
      ]);
      return [...aa, ...bl];
    },
    replaceExisting: false,
  },
  'AutomationBench 1.5.3 (Zapier)': {
    label: 'zapier.com/benchmarks (v1.5.3 pass^5)',
    fetchRows: scrapeAutomationBench,
    replaceExisting: true,
  },
  'AA-Briefcase v1.1': {
    label: 'artificialanalysis.ai/api/evaluations/aa-briefcase (rubricPassRate)',
    fetchRows: () =>
      scrapeAAEvaluationModels(
        'aa-briefcase',
        'rubricPassRate',
        'https://artificialanalysis.ai/evaluations/aa-briefcase?results=rubric-score'
      ),
    replaceExisting: false,
  },
  "Agents' Last Exam (ALE v1.1)": {
    label: 'agents-last-exam.org/leaderboard + benchleader:kaggle_agents_last_exam',
    fetchRows: async () => {
      const [ale, bl] = await Promise.all([
        scrapeAgentsLastExam().catch(() => []),
        scrapeBenchLeader('kaggle_agents_last_exam').catch(() => []),
      ]);
      return [...ale, ...bl];
    },
    replaceExisting: false,
  },
  'AA-LCR v1.1 (Long Context Reasoning)': {
    label: 'benchleader:aa_lcr + kaggle:aa-lcr-77-clean',
    fetchRows: async () => {
      const [bl, kaggle] = await Promise.all([
        scrapeBenchLeader('aa_lcr').catch(() => []),
        scrapeKaggleAaLcrClean().catch(() => []),
      ]);
      return [...bl, ...kaggle];
    },
    replaceExisting: false,
  },
  "Humanity's Last Exam Diamond": {
    label: 'benchleader:aa_hle_diamond + labs.scale.com/leaderboard/hle-diamond',
    fetchRows: async () => {
      const [blAa, blScale, scale] = await Promise.all([
        scrapeBenchLeader('aa_hle_diamond').catch(() => []),
        scrapeBenchLeader('scale_hle_diamond').catch(() => []),
        scrapeScaleLeaderboard('hle-diamond', ['full']).catch(() => []),
      ]);
      return [...blAa, ...blScale, ...scale];
    },
    replaceExisting: false,
  },
  DeepSWE: {
    label: 'benchleader:deepswe',
    fetchRows: () => scrapeBenchLeader('deepswe'),
    replaceExisting: false,
  },
  'SWE-Bench Pro': {
    label: 'labs.scale.com/leaderboard/swe_bench_pro + benchleader:scale_swe_bench_pro',
    fetchRows: async () => {
      const [scale, bl] = await Promise.all([
        scrapeScaleLeaderboard('swe_bench_pro', ['public']).catch(() => []),
        scrapeBenchLeader('scale_swe_bench_pro').catch(() => []),
      ]);
      return [...scale, ...bl];
    },
    replaceExisting: false,
  },
  'SWE-bench Pro V2 Full': {
    label: 'labs.scale.com/leaderboard/swe_bench_pro_public_v2 + benchleader:scale_swe_bench_pro_v2',
    fetchRows: async () => {
      const [scale, bl] = await Promise.all([
        scrapeScaleLeaderboard('swe_bench_pro_public_v2', ['full']).catch(() => []),
        scrapeBenchLeader('scale_swe_bench_pro_v2').catch(() => []),
      ]);
      return [...scale, ...bl];
    },
    replaceExisting: false,
  },
  'CritPt (Critical Point Physics)': {
    label: 'artificialanalysis.ai/api/evaluations/critpt-v2',
    fetchRows: () =>
      scrapeAAEvaluationModels(
        'critpt-v2',
        'score',
        'https://artificialanalysis.ai/evaluations/critpt-v2'
      ),
    replaceExisting: true,
  },
  BrowseComp: {
    label: 'benchleader:kaggle_browsecomp + benchlm:browsecomp',
    fetchRows: async () => {
      const [bl, benchLm] = await Promise.all([
        scrapeBenchLeader('kaggle_browsecomp').catch(() => []),
        scrapeBenchLm('browsecomp').catch(() => ({ rows: [] })),
      ]);
      return [...bl, ...(benchLm?.rows || [])];
    },
    replaceExisting: false,
  },
  'ExploitBench PLUS': {
    label: 'benchleader:exploitbench_plus',
    fetchRows: () => scrapeBenchLeader('exploitbench_plus'),
    replaceExisting: false,
  },
  ExploitGym: {
    label: 'cybergym.io/exploitgym + benchlm:exploitgym',
    fetchRows: async () => {
      const [eg, benchLm] = await Promise.all([
        scrapeExploitGym().catch(() => []),
        scrapeBenchLm('exploitgym').catch(() => ({ rows: [] })),
      ]);
      return [...eg, ...(benchLm?.rows || [])];
    },
    replaceExisting: false,
  },
  FrontierCyber: {
    label: 'benchlm:frontiercyber',
    fetchRows: async () => (await scrapeBenchLm('frontiercyber')).rows,
    replaceExisting: false,
  },
  'GDP.pdf': {
    label: 'surgehq.ai/benchmarks/gdp-pdf',
    fetchRows: scrapeSurgeGdpPdf,
    replaceExisting: true,
  },
  'AI4Sci-Bench': {
    label: 'benchleader:scale_ai4sci',
    fetchRows: () => scrapeBenchLeader('scale_ai4sci'),
    replaceExisting: false,
  },
  FACTS: {
    label: 'benchlm:facts',
    fetchRows: async () => (await scrapeBenchLm('facts')).rows,
    replaceExisting: false,
  },
  'SWE-bench Verified': {
    label: 'benchleader:swe_bench_verified + benchleader:kaggle_swe_bench_verified',
    fetchRows: async () => {
      const [official, kaggle] = await Promise.all([
        scrapeBenchLeader('swe_bench_verified').catch(() => []),
        scrapeBenchLeader('kaggle_swe_bench_verified').catch(() => []),
      ]);
      return [...official, ...kaggle];
    },
    replaceExisting: false,
  },
  'SWE-bench Multilingual': {
    label: 'benchlm:swe-bench-multilingual + benchleader',
    fetchRows: async () => {
      const [blm, blKaggle, blOfficial] = await Promise.all([
        scrapeBenchLm('swe-bench-multilingual').catch(() => ({ rows: [] })),
        scrapeBenchLeader('kaggle_swe_bench_multilingual').catch(() => []),
        scrapeBenchLeader('swe_bench_multilingual').catch(() => []),
      ]);
      return [...(blm?.rows || []), ...blKaggle, ...blOfficial];
    },
    replaceExisting: false,
  },
  KernelBench: {
    label: 'benchleader:kernelbench_cuda + benchlm:kernelbench',
    fetchRows: async () => {
      const [bl, blm] = await Promise.all([
        scrapeBenchLeader('kernelbench_cuda').catch(() => []),
        scrapeBenchLm('kernelbench').catch(() => ({ rows: [] })),
      ]);
      return [...bl, ...(blm?.rows || [])];
    },
    replaceExisting: false,
  },
  LiveCodeBench: {
    label: 'benchleader:aa_livecodebench + benchleader:vals_livecodebench + benchlm',
    fetchRows: async () => {
      const [aa, vals, blm] = await Promise.all([
        scrapeBenchLeader('aa_livecodebench').catch(() => []),
        scrapeBenchLeader('vals_livecodebench').catch(() => []),
        scrapeBenchLm('livecodebench').catch(() => ({ rows: [] })),
      ]);
      return [...aa, ...vals, ...(blm?.rows || [])];
    },
    replaceExisting: false,
  },
  'CRUST-bench': {
    label: 'crust-bench.github.io (Test-Repair Test Pass %)',
    fetchRows: scrapeCrustBench,
    replaceExisting: true,
  },
  'MathArena LeanLean (Oct 2026)': {
    label: 'benchleader:matharena_leanlean_oct_2026',
    fetchRows: () => scrapeBenchLeader('matharena_leanlean_oct_2026'),
    replaceExisting: false,
  },
  'MathArena ArXivLean (Sep 2026)': {
    label: 'benchleader:matharena_arxivlean_sep_2026',
    fetchRows: () => scrapeBenchLeader('matharena_arxivlean_sep_2026'),
    replaceExisting: false,
  },
  ProofBench: {
    label: 'benchleader:proofbench',
    fetchRows: () => scrapeBenchLeader('proofbench'),
    replaceExisting: false,
  },
  'NVIDIA CVDP (Comprehensive Verilog Design Problems)': {
    label: 'benchlm:mercorcvdp',
    fetchRows: async () => (await scrapeBenchLm('mercorcvdp')).rows,
    replaceExisting: false,
  },
  'RTLLM v2': {
    label: 'sigmanticai.com/rtl-arena (RTLLM v2.0) + huggingface:HPAI-BSC/TuRTLe-Leaderboard',
    fetchRows: async () => {
      const [arena, turtle] = await Promise.all([
        scrapeRtlArenaRtllm().catch(() => []),
        scrapeTurtleRtllm().catch(() => []),
      ]);
      return [...arena, ...turtle];
    },
    replaceExisting: false,
  },
  'METR Time Horizon (TH1.1 + TH2)': {
    label: 'metr.org (TH1.1 YAML + Q4 2026 TH2 JSON) + benchleader:metr_time_horizon_50',
    fetchRows: scrapeMetrTimeHorizon,
    replaceExisting: false,
  },
  'GDPx - Software Engineering': {
    label: 'benchleader:gdpx_software_engineering',
    fetchRows: () => scrapeBenchLeader('gdpx_software_engineering'),
    replaceExisting: false,
  },
  'GDPx - Cybersecurity': {
    label: 'benchleader:gdpx_cybersecurity',
    fetchRows: () => scrapeBenchLeader('gdpx_cybersecurity'),
    replaceExisting: false,
  },
  'Cursor CodeBench 4.1': {
    label: 'benchleader:cursorbench + benchlm:cursorbench',
    fetchRows: async () => {
      const [bl, blm] = await Promise.all([
        scrapeBenchLeader('cursorbench').catch(() => []),
        scrapeBenchLm('cursorbench').catch(() => ({ rows: [] })),
      ]);
      return [...bl, ...(blm?.rows || [])];
    },
    replaceExisting: false,
  },
  'FrontierSWE v2': {
    label: 'benchlm:frontierswev2',
    fetchRows: async () => (await scrapeBenchLm('frontierswev2')).rows,
    replaceExisting: false,
  },
  FrontierCode: {
    label: 'benchleader:frontiercode + benchlm:frontiercode',
    fetchRows: async () => {
      const [bl, blm] = await Promise.all([
        scrapeBenchLeader('frontiercode').catch(() => []),
        scrapeBenchLm('frontiercode').catch(() => ({ rows: [] })),
      ]);
      return [...bl, ...(blm?.rows || [])];
    },
    replaceExisting: false,
  },
  "Physical-Engineering's Last Exam": {
    label: 'benchlm:ple-bench',
    fetchRows: async () => (await scrapeBenchLm('ple-bench')).rows,
    replaceExisting: false,
  },
  DeepCVE: {
    label: 'deepcve.generalanalysis.com (Pass Rate %)',
    fetchRows: scrapeDeepCve,
    replaceExisting: true,
  },
};

/**
 * Attempt to parse Markdown leaderboard tables from an official GitHub repo README.
 */
async function scrapeGitHubReadmeTable(websiteUrl) {
  const match = String(websiteUrl || '').match(/^https?:\/\/github\.com\/([^/]+)\/([^/#?]+)/i);
  if (!match) return [];
  const [, owner, repo] = match;

  for (const branch of ['main', 'master']) {
    const rawUrl = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/README.md`;
    try {
      const res = await fetch(rawUrl, {
        headers: { 'User-Agent': 'frontier-benchmark-tracker/0.1 (+https://github.com)' },
      });
      if (!res.ok) continue;
      const md = await res.text();
      const rows = [];
      const lines = md.split(/\r?\n/);

      for (const line of lines) {
        if (!line.trim().startsWith('|') || !line.includes('|')) continue;
        const cells = line
          .split('|')
          .map((c) => c.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[*_`]/g, '').trim())
          .filter(Boolean);
        if (cells.length < 2) continue;

        const modelCell = cells.find((c) => normalizeLab(c) !== null);
        if (!modelCell) continue;
        const lab = normalizeLab(modelCell);
        if (!lab) continue;

        // Pick first plausible percentage/score cell (0..100)
        const numCell = cells
          .filter((c) => c !== modelCell)
          .map((c) => c.match(/^(\d{1,3}(?:\.\d+)?)\s*%?$/))
          .find(Boolean);
        if (!numCell) continue;

        const score = Number(numCell[1]);
        if (!Number.isFinite(score) || score < 0 || score > 100) continue;

        rows.push({
          model: modelCell,
          slug: '',
          creator: lab,
          score,
          date: null,
          sourceUrl: websiteUrl,
        });
      }

      if (rows.length > 0) return rows;
    } catch {
      // Try next branch
    }
  }
  return [];
}

/**
 * Optional Stage 3: Use Gemini API with Google Search grounding when --use-ai and GEMINI_API_KEY are set.
 */
async function discoverWithGeminiSearch(benchmarkName, websiteUrl, missingLabs) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return [];

  const prompt = `Search the web for official, published benchmark scores on "${benchmarkName}" (${websiteUrl}) for frontier models from these labs: ${missingLabs.join(', ')}.
Return ONLY a valid JSON array (no markdown fences) of objects with keys:
- "lab": one of "OpenAI", "Anthropic", "Google DeepMind", "Meta", "SpaceXAI", "Nvidia", "Amazon", "Thinking Machines"
- "model": exact model name
- "date": model release date in YYYY-MM-DD format
- "score": numeric score (percentage 0-100 if accuracy/pass-rate)
- "sourceUrl": direct URL where the score is reported
Only include scores you can verify from real published sources. If none are found, return [].`;

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      tools: [{ google_search: {} }],
    }),
  });
  if (!res.ok) return [];
  const data = await res.json();
  const text =
    data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
  const jsonMatch = text.match(/\[[\s\S]*\]/);
  if (!jsonMatch) return [];

  try {
    const parsed = JSON.parse(jsonMatch[0]);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item) =>
          normalizeLab(item?.lab) &&
          typeof item?.model === 'string' &&
          normalizeDate(item?.date) &&
          typeof item?.score === 'number' &&
          Number.isFinite(item.score) &&
          typeof item?.sourceUrl === 'string' &&
          item.sourceUrl.startsWith('http')
      )
      .map((item) => ({
        model: item.model.trim(),
        slug: '',
        creator: normalizeLab(item.lab),
        score: item.score,
        date: normalizeDate(item.date),
        sourceUrl: item.sourceUrl.trim(),
      }));
  } catch {
    return [];
  }
}

function mergeAndRecomputeFrontier(existingRows, candidateRows, unit, dateByKey, retrievedAt) {
  const byLabDate = new Map();

  for (const r of existingRows) {
    const lab = normalizeLab(r.lab);
    const date = normalizeDate(r.date);
    const score = Number(r.score);
    if (!lab || !date || !Number.isFinite(score)) continue;
    const key = `${lab}__${date}`;
    const prev = byLabDate.get(key);
    if (!prev || score > prev.score) {
      byLabDate.set(key, {
        date,
        lab,
        model_name: r.model_name || 'Unknown Model',
        score,
        unit: r.unit || unit,
        source_url: r.source_url || '',
        retrieved_at: r.retrieved_at || retrievedAt,
      });
    }
  }

  const initialCount = byLabDate.size;

  // Normalize 0..1 percent scores if needed
  const validCandidates = [];
  for (const c of candidateRows) {
    const lab = normalizeLab(c.creator) || normalizeLab(c.model);
    if (!lab) continue;
    const date = c.date || resolveModelDate(c.model, c.slug, dateByKey);
    if (!date) continue;
    if (typeof c.score !== 'number' || !Number.isFinite(c.score)) continue;
    validCandidates.push({ ...c, lab, date });
  }

  let multiplyBy100 = false;
  if (unit === '%' && validCandidates.length > 0) {
    const maxRaw = Math.max(...validCandidates.map((c) => c.score));
    if (maxRaw > 0 && maxRaw <= 1.01) {
      multiplyBy100 = true;
    }
  }

  let addedOrImproved = 0;
  for (const c of validCandidates) {
    const score = multiplyBy100 ? Number((c.score * 100).toFixed(2)) : Number(c.score.toFixed(2));
    if (unit === '%' && (score < 0 || score > 100)) continue;
    const key = `${c.lab}__${c.date}`;
    const prev = byLabDate.get(key);
    if (!prev) {
      byLabDate.set(key, {
        date: c.date,
        lab: c.lab,
        model_name: c.model,
        score,
        unit,
        source_url: c.sourceUrl,
        retrieved_at: retrievedAt,
      });
      addedOrImproved++;
    } else if (score > prev.score + 0.01) {
      byLabDate.set(key, {
        date: c.date,
        lab: c.lab,
        model_name: c.model,
        score,
        unit,
        source_url: c.sourceUrl,
        retrieved_at: retrievedAt,
      });
      addedOrImproved++;
    }
  }

  if (addedOrImproved === 0 && byLabDate.size === initialCount) {
    return { changed: false, addedCount: 0, points: [] };
  }

  // Recompute monotonic frontier envelope per lab
  const results = [];
  for (const lab of TRACKED_LABS) {
    const labPoints = [...byLabDate.values()]
      .filter((p) => p.lab === lab)
      .sort((a, b) => a.date.localeCompare(b.date));

    let bestSoFar = -Infinity;
    for (const point of labPoints) {
      const isFrontier = point.score > bestSoFar;
      if (isFrontier) bestSoFar = point.score;
      results.push({ ...point, is_frontier: isFrontier });
    }
  }

  results.sort((a, b) => a.date.localeCompare(b.date) || a.lab.localeCompare(b.lab));
  return { changed: true, addedCount: addedOrImproved, points: results };
}

function writeCsv(filePath, points) {
  const lines = [CSV_HEADER];
  for (const p of points) {
    lines.push(
      [
        escapeCsvCell(p.date),
        escapeCsvCell(p.lab),
        escapeCsvCell(p.model_name),
        escapeCsvCell(p.score),
        escapeCsvCell(p.unit),
        escapeCsvCell(p.is_frontier ? 'true' : 'false'),
        escapeCsvCell(p.source_url),
        escapeCsvCell(p.retrieved_at),
      ].join(',')
    );
  }
  fs.writeFileSync(filePath, lines.join('\n') + '\n', 'utf-8');
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const retrievedAt = new Date().toISOString();

  const catalogRows = parseCsv(fs.readFileSync(CATALOG_CSV_PATH, 'utf-8'));
  const manifest = fs.existsSync(MANIFEST_PATH)
    ? JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf-8'))
    : null;
  const manifestBySlug = new Map((manifest?.benchmarks || []).map((b) => [b.slug, b]));

  const dateByKey = await buildReleaseDateLookup();
  const benchLmSlugs = await fetchBenchLmIndex();

  const targets = catalogRows.filter((row) => {
    const name = row['Benchmark Name'];
    const slug = slugify(name);
    if (opts.benchmark) {
      return slug.includes(opts.benchmark) || name.toLowerCase().includes(opts.benchmark);
    }
    const meta = manifestBySlug.get(slug);
    if (opts.all) return true;
    if (opts.onlyEmpty) return !meta?.dataAvailable;
    // Default: custom-configured sources, benchmarks with no data, or missing at least one tracked lab
    return (
      Boolean(CUSTOM_BENCHMARK_SOURCES[name]) ||
      !meta?.dataAvailable ||
      (meta.labsPresent?.length ?? 0) < TRACKED_LABS.length
    );
  });

  console.log(
    `Scanning ${targets.length} benchmark(s) for missing tracked-lab data${opts.dryRun ? ' (DRY RUN)' : ''}...`
  );

  let updatedBenchmarks = 0;
  let totalAddedPoints = 0;

  const BENCHMARK_UNIT_OVERRIDES = {
    'AA-Omniscience v1.1': 'Index',
    'Artificial Analysis Agentic Index': 'Index',
    'Artificial Analysis Coding Index': 'Index',
    'Artificial Analysis Engineering Index': 'Index',
    'Artificial Analysis Intelligence Index': 'Index',
    'METR Time Horizon (TH1.1 + TH2)': 'min',
  };

  for (const row of targets) {
    const name = row['Benchmark Name'];
    const slug = slugify(name);
    const website = row['Website'] || '';
    const csvPath = path.join(BENCHMARKS_DIR, `${slug}.csv`);
    const existingRows = fs.existsSync(csvPath) ? parseCsv(fs.readFileSync(csvPath, 'utf-8')) : [];
    const unit = BENCHMARK_UNIT_OVERRIDES[name] || manifestBySlug.get(slug)?.unit || '%';

    const existingLabs = new Set(existingRows.map((r) => normalizeLab(r.lab)).filter(Boolean));
    const missingLabs = TRACKED_LABS.filter((l) => !existingLabs.has(l));

    let candidates = [];
    const sourcesUsed = [];
    let replaceExisting = false;

    // Stage 0: Dedicated authoritative custom source if configured
    const customSource = CUSTOM_BENCHMARK_SOURCES[name];
    if (customSource) {
      try {
        const customRows = await customSource.fetchRows();
        if (customRows.length > 0) {
          candidates.push(...customRows);
          sourcesUsed.push(customSource.label);
          replaceExisting = Boolean(customSource.replaceExisting);
        }
      } catch (err) {
        console.warn(`  [warn] Custom source (${customSource.label}) failed for ${name}: ${err.message}`);
      }
    }

    // Stage 1: BenchLM catalog (if no custom source returned rows)
    const benchLmSlug = candidates.length === 0 ? findBenchLmSlug(name, slug, benchLmSlugs) : null;
    if (benchLmSlug) {
      try {
        const res = await scrapeBenchLm(benchLmSlug);
        if (res.rows.length > 0) {
          candidates.push(...res.rows);
          sourcesUsed.push(`benchlm:${benchLmSlug}`);
        }
      } catch (err) {
        console.warn(`  [warn] BenchLM scrape failed for ${name}: ${err.message}`);
      }
    }

    // Stage 2: Official GitHub README table fallback (if still empty)
    if (candidates.length === 0 && website.includes('github.com')) {
      const ghRows = await scrapeGitHubReadmeTable(website);
      if (ghRows.length > 0) {
        candidates.push(...ghRows);
        sourcesUsed.push('github-readme');
      }
    }

    // Stage 3: Optional Gemini Google Search grounding
    if (opts.useAi && (candidates.length === 0 || missingLabs.length > 0)) {
      const aiRows = await discoverWithGeminiSearch(
        name,
        website,
        missingLabs.length > 0 ? missingLabs : TRACKED_LABS
      );
      if (aiRows.length > 0) {
        candidates.push(...aiRows);
        sourcesUsed.push('gemini-search');
      }
    }

    if (candidates.length === 0) continue;

    await resolveMissingBenchLmDates(candidates, dateByKey);

    const baseRows = replaceExisting ? [] : existingRows;
    const merged = mergeAndRecomputeFrontier(baseRows, candidates, unit, dateByKey, retrievedAt);
    if (merged.changed) {
      updatedBenchmarks++;
      totalAddedPoints += merged.addedCount;
      console.log(
        `  [+] ${name} (${slug}): ${replaceExisting ? 'replaced with' : `+${merged.addedCount} ->`} ${merged.points.length} total via [${sourcesUsed.join(', ')}]`
      );
      if (!opts.dryRun) {
        writeCsv(csvPath, merged.points);
      }
    }
  }

  console.log(
    `\nDiscovery complete: ${updatedBenchmarks} benchmark CSV(s) ${opts.dryRun ? 'would be' : 'were'} updated (+${totalAddedPoints} new/improved points).`
  );

  if (!opts.dryRun && opts.refreshManifest && updatedBenchmarks > 0) {
    console.log('\nRefreshing manifest.json and frontier-cache.json via fetch-benchmarks.mjs...');
    execFileSync(process.execPath, [path.join(__dirname, 'fetch-benchmarks.mjs')], {
      cwd: ROOT_DIR,
      stdio: 'inherit',
    });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
