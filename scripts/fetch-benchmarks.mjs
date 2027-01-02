import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { unzipSync, strFromU8 } from 'fflate';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const BENCHMARKS_DIR = path.join(DATA_DIR, 'benchmarks');
const CATALOG_CSV_PATH = path.join(DATA_DIR, 'ai_benchmarks_saturated_vs_unsaturated_2026.csv');
const THRESHOLDS_PATH = path.join(DATA_DIR, 'benchmark-thresholds.json');
const MANIFEST_PATH = path.join(BENCHMARKS_DIR, 'manifest.json');
const FRONTIER_CACHE_PATH = path.join(BENCHMARKS_DIR, 'frontier-cache.json');

const EPOCH_ZIP_URL = 'https://epoch.ai/data/benchmark_data.zip';
const ARTIFICIAL_ANALYSIS_API_URL = 'https://artificialanalysis.ai/api/v2/language/models/free';
const BENCHLM_BENCHMARK_MAP = {
  CharXiv: {
    url: 'https://benchlm.ai/benchmarks/charxiv',
    unit: '%',
    scaleMode: 'percent',
  },
  "Humanity's Last Exam Diamond": {
    url: 'https://benchlm.ai/benchmarks/hle-diamond',
    unit: '%',
    scaleMode: 'percent',
  },
  'OSWorld 2.1': {
    url: 'https://benchlm.ai/benchmarks/osworld-2-1',
    unit: '%',
    scaleMode: 'percent',
  },
  'SWE-bench Multilingual': {
    url: 'https://benchlm.ai/benchmarks/swe-bench-multilingual',
    unit: '%',
    scaleMode: 'percent',
  },
  'NVIDIA CVDP (Comprehensive Verilog Design Problems)': {
    url: 'https://benchlm.ai/benchmarks/mercorcvdp',
    unit: '%',
    scaleMode: 'percent',
  },
  'FrontierSWE v2': {
    url: 'https://benchlm.ai/benchmarks/frontierswev2',
    unit: '%',
    scaleMode: 'percent',
  },
  "Physical-Engineering's Last Exam": {
    url: 'https://benchlm.ai/benchmarks/ple-bench',
    unit: '%',
    scaleMode: 'percent',
  },
};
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
 * Mapping from benchmark names in ai_benchmarks_saturated_vs_unsaturated_2026.csv
 * to Epoch AI benchmark_data.zip files and score columns.
 */
const EPOCH_BENCHMARK_MAP = {
  'GPQA Diamond': {
    file: 'gpqa_diamond.csv',
    scoreColumns: ['Best score (across scorers)', 'mean_score'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://epoch.ai/benchmarks/gpqa-diamond',
  },
  'MATH / MATH-500': {
    file: 'math_level_5.csv',
    scoreColumns: ['Best score (across scorers)', 'mean_score'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://epoch.ai/benchmarks/math-level-5',
  },
  'SWE-bench Verified': {
    file: 'swe_bench_verified.csv',
    scoreColumns: ['Best score (across scorers)', 'mean_score'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://epoch.ai/benchmarks/swe-bench-verified',
  },
  'FrontierMath v2 Tiers 1-4': {
    file: 'frontiermath_tiers_1_3_v2.csv',
    scoreColumns: ['Best score (across scorers)', 'mean_score'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://epoch.ai/benchmarks/frontiermath',
  },
  'FrontierMath Erdos': {
    file: 'frontiermath_erdos.csv',
    scoreColumns: ['Best score (across scorers)', 'mean_score'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://epoch.ai/benchmarks/frontiermath-erdos',
  },
  'SimpleQA Verified': {
    file: 'simpleqa_verified.csv',
    scoreColumns: ['Best score (across scorers)', 'mean_score'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://epoch.ai/benchmarks/simpleqa-verified',
  },
  'ARC-AGI-1': {
    file: 'arc_agi_external.csv',
    scoreColumns: ['Score'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://epoch.ai/benchmarks/arc-agi',
  },
  'ARC-AGI-2': {
    file: 'arc_agi_2_external.csv',
    scoreColumns: ['Score'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://epoch.ai/benchmarks/arc-agi-2',
  },
  ProofBench: {
    file: 'proofbench_external.csv',
    scoreColumns: ['Accuracy', 'Score'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://www.vals.ai/benchmarks/proof_bench',
  },
  SimpleBench: {
    file: 'simplebench_external.csv',
    scoreColumns: ['Score (AVG@5)', 'Score'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://simple-bench.com/',
  },
  DeepSWE: {
    file: 'deepswe_external.csv',
    scoreColumns: ['Pass@1', 'Score'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://github.com/datacurve-ai/deep-swe',
  },
  EnigmaEval: {
    file: 'enigma_eval_external.csv',
    scoreColumns: ['Accuracy', 'Score'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://arxiv.org/abs/2502.08859',
  },
  'GDPval-AA v2.1': {
    file: 'gdpval_external.csv',
    scoreColumns: ['Win Rate (%)', 'Score'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://artificialanalysis.ai/evaluations/gdpval-aa',
  },
  'OSWorld 2.1': {
    file: 'osworld_2_external.csv',
    scoreColumns: ['Binary accuracy', 'Score'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://github.com/xlang-ai/OSWorld-V2',
  },
  'Remote Labor Index (RLI)': {
    file: 'rli_external.csv',
    scoreColumns: ['Score'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://www.remotelabor.ai/',
  },
  SciCode: {
    file: 'scicode_external.csv',
    scoreColumns: ['Score'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://scicode-bench.github.io/',
  },
  'Terminal-Bench 4.1': {
    file: 'terminalbench_external.csv',
    scoreColumns: ['Accuracy mean', 'Score'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://www.tbench.ai/',
  },
};

/**
 * Mapping from benchmark names in ai_benchmarks_saturated_vs_unsaturated_2026.csv
 * to Artificial Analysis API v2 `model.evaluations` keys.
 * `preferOverEpoch: true` prioritizes Artificial Analysis for AA-native benchmarks.
 */
const ARTIFICIAL_ANALYSIS_BENCHMARK_MAP = {
  'Artificial Analysis Intelligence Index': {
    evalKeys: ['artificial_analysis_intelligence_index'],
    unit: 'Index',
    scaleMode: 'raw',
    sourceUrl: 'https://artificialanalysis.ai/evaluations/artificial-analysis-intelligence-index',
    preferOverEpoch: true,
  },
  'Artificial Analysis Engineering Index': {
    evalKeys: ['engineering_index', 'artificial_analysis_engineering_index', 'engineering'],
    unit: 'Index',
    scaleMode: 'raw',
    sourceUrl: 'https://artificialanalysis.ai/evaluations/engineering-index',
    preferOverEpoch: true,
  },
  'Tau-Squared-Bench': {
    evalKeys: ['tau2', 'tau_squared_bench', 'tau2_bench'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://sierra.ai/resources/research/tau-squared-bench',
    preferOverEpoch: false,
  },
  'MMLU-Pro': {
    evalKeys: ['mmlu_pro'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://github.com/TIGER-AI-Lab/MMLU-Pro',
    preferOverEpoch: false,
  },
  'GPQA Diamond': {
    evalKeys: ['gpqa', 'gpqa_diamond'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://artificialanalysis.ai/',
    preferOverEpoch: false,
  },
  'MATH / MATH-500': {
    evalKeys: ['math_500'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://artificialanalysis.ai/',
    preferOverEpoch: false,
  },
  SciCode: {
    evalKeys: ['scicode'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://artificialanalysis.ai/',
    preferOverEpoch: false,
  },
};

function slugify(name) {
  return name
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * RFC-4180 CSV parser handling quoted fields, embedded commas, and escaped quotes.
 */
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

function normalizeLab(orgRaw) {
  if (!orgRaw) return null;
  const org = String(orgRaw).toLowerCase();
  if (org.includes('multi-model')) return null;
  if (org.includes('mistral') && !org.includes('nemotron')) return null;
  if (
    org.includes('nvidia') ||
    org.includes('nemotron') ||
    /\b(?:nvila|nvlm|minitron|hymba)\b/.test(org)
  ) {
    return 'Nvidia';
  }
  if (
    org.includes('thinking machines') ||
    org.includes('thinkingmachines') ||
    org.includes('thinking-machines') ||
    /\binkling\b/.test(org)
  ) {
    return 'Thinking Machines';
  }
  if (
    org.includes('amazon') ||
    /\baws\b/.test(org) ||
    /\bnova(?:[-\s]?(?:\d|pro|lite|micro|premier|sonic|omni|canvas|reel))\b/.test(org) ||
    /\bergo\b/.test(org)
  ) {
    return 'Amazon';
  }
  if (
    org.includes('openai') ||
    org.includes('chatgpt') ||
    /\bgpt[-\s]?(?:\d|oss|ada)|\binstructgpt\b|\bcodex\b|\bo[134](?:[-\s]|$)/.test(org)
  ) {
    return 'OpenAI';
  }
  if (
    org.includes('anthropic') ||
    org.includes('claude') ||
    /\b(?:opus|sonnet|haiku|fable|mythos)\b/.test(org)
  ) {
    return 'Anthropic';
  }
  if (
    org.includes('deepmind') ||
    org.includes('google') ||
    org.includes('gemini') ||
    org.includes('gemma') ||
    /\bpalm\b/.test(org)
  ) {
    return 'Google DeepMind';
  }
  if (
    org.includes('meta') ||
    org.includes('facebook') ||
    org.includes('llama') ||
    /\bmuse\b/.test(org) ||
    /\bglimmer\b/.test(org)
  ) {
    return 'Meta';
  }
  if (
    org.includes('xai') ||
    org.includes('x.ai') ||
    org.includes('spacexai') ||
    org.includes('spacexsai') ||
    org.includes('grok')
  ) {
    return 'SpaceXAI';
  }
  return null;
}

function normalizeDate(raw) {
  if (!raw) return null;
  const trimmed = raw.trim();
  const full = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (full) return `${full[1]}-${full[2]}-${full[3]}`;
  const ym = trimmed.match(/^(\d{4})-(\d{2})$/);
  if (ym) return `${ym[1]}-${ym[2]}-01`;
  const y = trimmed.match(/^(\d{4})$/);
  if (y) return `${y[1]}-01-01`;
  return null;
}

function cleanModelName(row) {
  const name = (row['Name'] || row['Model version'] || '').trim();
  if (!name) return 'Unknown Model';
  return name.replace(/_unknown$/i, '').trim();
}

/**
 * Extract per-lab daily peak scores and compute monotonic frontier envelope per lab.
 */
function buildFrontierSeries(rawRows, config, retrievedAt) {
  const parsed = [];
  for (const row of rawRows) {
    const lab =
      normalizeLab(row['Organization'] || row['Company'] || row['Provider']) ||
      normalizeLab(cleanModelName(row));
    if (!lab) continue;

    const date = normalizeDate(row['Release date'] || row['Run date'] || row['date']);
    if (!date) continue;

    let scoreVal = null;
    for (const col of config.scoreColumns) {
      if (row[col] !== undefined && row[col] !== '') {
        const n = Number(row[col]);
        if (Number.isFinite(n)) {
          scoreVal = n;
          break;
        }
      }
    }
    if (scoreVal === null) continue;

    const sourceUrl = (row['Source link'] || row['Source Link'] || row['Source'] || config.sourceUrl || '').trim();
    const validSource = sourceUrl.startsWith('http') ? sourceUrl : config.sourceUrl;

    parsed.push({
      date,
      lab,
      model_name: cleanModelName(row),
      rawScore: scoreVal,
      source_url: validSource,
    });
  }

  if (parsed.length === 0) return [];

  // Determine whether percent values are in 0..1 fraction scale or already 0..100
  let multiplyBy100 = false;
  if (config.scaleMode === 'percent') {
    const maxRaw = Math.max(...parsed.map((p) => p.rawScore));
    if (maxRaw <= 1.01) {
      multiplyBy100 = true;
    }
  }

  // Deduplicate by (lab, date): keep the highest-scoring model released by that lab on that date
  const byLabDate = new Map();
  for (const p of parsed) {
    const score = multiplyBy100 ? Number((p.rawScore * 100).toFixed(2)) : Number(p.rawScore.toFixed(2));
    const key = `${p.lab}__${p.date}`;
    const existing = byLabDate.get(key);
    if (!existing || score > existing.score) {
      byLabDate.set(key, {
        date: p.date,
        lab: p.lab,
        model_name: p.model_name,
        score,
        unit: config.unit,
        source_url: p.source_url,
        retrieved_at: retrievedAt,
      });
    }
  }

  // Compute monotonic frontier envelope per lab
  const results = [];
  for (const lab of TRACKED_LABS) {
    const labPoints = [...byLabDate.values()]
      .filter((p) => p.lab === lab)
      .sort((a, b) => a.date.localeCompare(b.date));

    let bestSoFar = -Infinity;
    for (const point of labPoints) {
      const isFrontier = point.score > bestSoFar;
      if (isFrontier) {
        bestSoFar = point.score;
      }
      results.push({
        ...point,
        is_frontier: isFrontier,
      });
    }
  }

  return results.sort((a, b) => a.date.localeCompare(b.date) || a.lab.localeCompare(b.lab));
}

function serializeDataSignature(points) {
  return points
    .map((p) =>
      [
        p.date,
        p.lab,
        p.model_name,
        String(p.score),
        p.unit,
        p.is_frontier ? 'true' : 'false',
        p.source_url,
      ].join('\t')
    )
    .join('\n');
}

function readExistingCsvSignature(filePath) {
  if (!fs.existsSync(filePath)) return null;
  const rows = parseCsv(fs.readFileSync(filePath, 'utf-8'));
  return rows
    .map((r) =>
      [
        r.date,
        r.lab,
        r.model_name,
        r.score,
        r.unit,
        r.is_frontier,
        r.source_url,
      ].join('\t')
    )
    .join('\n');
}

function writeBenchmarkCsvIfChanged(filePath, points) {
  const existingSig = readExistingCsvSignature(filePath);
  const nextSig = serializeDataSignature(points);
  if (existingSig !== null && existingSig === nextSig) {
    return false;
  }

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
  return true;
}

/**
 * Fetch paginated model evaluation payloads from Artificial Analysis API v2
 * using ARTIFICIAL_ANALYSIS_API_KEY.
 */
async function fetchArtificialAnalysisModels(apiKey) {
  const models = [];
  let page = 1;
  let totalPages = 1;

  while (page <= totalPages) {
    const url = `${ARTIFICIAL_ANALYSIS_API_URL}?page=${page}`;
    const res = await fetch(url, {
      headers: {
        accept: 'application/json',
        'x-api-key': apiKey,
      },
      cache: 'no-store',
    });

    if (!res.ok) {
      if (res.status === 401) {
        throw new Error('Artificial Analysis rejected ARTIFICIAL_ANALYSIS_API_KEY with HTTP 401.');
      }
      if (res.status === 403) {
        throw new Error('Artificial Analysis denied access with HTTP 403. Check that ARTIFICIAL_ANALYSIS_API_KEY is active.');
      }
      throw new Error(`Artificial Analysis API (${ARTIFICIAL_ANALYSIS_API_URL}) returned HTTP ${res.status} on page ${page}.`);
    }

    const payload = await res.json();
    if (!Array.isArray(payload.data)) {
      throw new Error(`Invalid Artificial Analysis API response on page ${page}.`);
    }

    models.push(...payload.data);
    totalPages = payload.pagination?.total_pages ?? (payload.pagination?.has_more ? page + 1 : page);
    page += 1;
  }

  return { models, endpoint: ARTIFICIAL_ANALYSIS_API_URL };
}

/**
 * Extract per-lab frontier series from Artificial Analysis model payloads
 * for a specific benchmark's evaluation keys.
 */
function buildArtificialAnalysisFrontierSeries(aaModels, config, retrievedAt) {
  const parsed = [];
  for (const model of aaModels) {
    const lab = normalizeLab(model?.model_creator?.name || model?.creator || model?.organization);
    if (!lab) continue;

    const date = normalizeDate(model?.release_date);
    if (!date) continue;

    const containers = [
      model?.evaluations,
      model?.capability_indexes,
      model?.industry_indexes,
      model,
    ].filter((obj) => obj && typeof obj === 'object');

    let scoreVal = null;
    for (const container of containers) {
      for (const key of config.evalKeys) {
        const val = container[key];
        if (typeof val === 'number' && Number.isFinite(val)) {
          scoreVal = val;
          break;
        }
      }
      if (scoreVal !== null) break;
    }
    if (scoreVal === null) continue;

    parsed.push({
      date,
      lab,
      model_name: String(model.name || model.slug || 'Unknown Model').trim(),
      rawScore: scoreVal,
      source_url: config.sourceUrl,
    });
  }

  if (parsed.length === 0) return [];

  let multiplyBy100 = false;
  if (config.scaleMode === 'percent') {
    const maxRaw = Math.max(...parsed.map((p) => p.rawScore));
    if (maxRaw <= 1.01) {
      multiplyBy100 = true;
    }
  }

  const byLabDate = new Map();
  for (const p of parsed) {
    const score = multiplyBy100 ? Number((p.rawScore * 100).toFixed(2)) : Number(p.rawScore.toFixed(2));
    const key = `${p.lab}__${p.date}`;
    const existing = byLabDate.get(key);
    if (!existing || score > existing.score) {
      byLabDate.set(key, {
        date: p.date,
        lab: p.lab,
        model_name: p.model_name,
        score,
        unit: config.unit,
        source_url: p.source_url,
        retrieved_at: retrievedAt,
      });
    }
  }

  const results = [];
  for (const lab of TRACKED_LABS) {
    const labPoints = [...byLabDate.values()]
      .filter((p) => p.lab === lab)
      .sort((a, b) => a.date.localeCompare(b.date));

    let bestSoFar = -Infinity;
    for (const point of labPoints) {
      const isFrontier = point.score > bestSoFar;
      if (isFrontier) {
        bestSoFar = point.score;
      }
      results.push({
        ...point,
        is_frontier: isFrontier,
      });
    }
  }

  return results.sort((a, b) => a.date.localeCompare(b.date) || a.lab.localeCompare(b.lab));
}

function formatThresholdValue(value, unit) {
  if (unit === '%') return `${value}%`;
  if (unit === 'USD') {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 2,
    }).format(value);
  }
  return `${value} ${unit}`.trim();
}

/**
 * Evaluate benchmark saturation status according to priority-ordered criteria:
 * 1. Published/known human baseline -> saturated if any tracked model >= humanBaseline
 * 2. Published/known/estimated saturation score -> saturated if any tracked model >= estimatedSaturation
 * 3. 90% of maximum possible score -> saturated if any tracked model >= 0.90 * maxScore
 */
function evaluateSaturationStatus(row, points, thresholdCfg, unit) {
  const cfg = thresholdCfg || {};
  const catalogStatus = row['Status'];
  const catalogSatDate = row['Saturation Date'] || null;

  // Known score bounds (default 0..100 for bounded % and Index benchmarks; null for unbounded e.g. USD)
  const defaultMinScore = unit === '%' || unit === 'Index' ? 0 : null;
  const defaultMaxScore = unit === '%' || unit === 'Index' ? 100 : null;
  const minScore = cfg.minScore !== undefined ? cfg.minScore : defaultMinScore;
  const maxScore = cfg.maxScore !== undefined ? cfg.maxScore : defaultMaxScore;

  // Helper to find the earliest date a tracked model matched or exceeded a score threshold
  const findFirstDateAtOrAbove = (target) => {
    const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));
    const hit = sorted.find((p) => p.score >= target);
    return hit ? hit.date : null;
  };

  // Priority 1: Human baseline score
  if (typeof cfg.humanBaseline === 'number' && Number.isFinite(cfg.humanBaseline)) {
    const formatted = formatThresholdValue(cfg.humanBaseline, unit);
    const thresholdLine = {
      type: 'human-baseline',
      value: cfg.humanBaseline,
      label: `Human baseline (${formatted})`,
    };
    const thresholdNote = `Human baseline: ${formatted}.`;

    if (points.length > 0) {
      const hitDate = findFirstDateAtOrAbove(cfg.humanBaseline);
      return {
        status: hitDate ? 'Saturated' : 'Unsaturated',
        saturationDate: hitDate,
        saturationCriterion: 'human-baseline',
        thresholdLine,
        thresholdNote,
        minScore,
        maxScore,
      };
    }
    return {
      status: catalogStatus,
      saturationDate: catalogSatDate,
      saturationCriterion: 'human-baseline',
      thresholdLine,
      thresholdNote,
      minScore,
      maxScore,
    };
  }

  // Priority 2: Published/known/estimated saturation score
  if (typeof cfg.estimatedSaturation === 'number' && Number.isFinite(cfg.estimatedSaturation)) {
    const formatted = formatThresholdValue(cfg.estimatedSaturation, unit);
    const thresholdLine = {
      type: 'estimated-saturation',
      value: cfg.estimatedSaturation,
      label: `Est. saturation (${formatted})`,
    };
    const thresholdNote = `Estimated saturation score: ${formatted}.`;

    if (points.length > 0) {
      const hitDate = findFirstDateAtOrAbove(cfg.estimatedSaturation);
      return {
        status: hitDate ? 'Saturated' : 'Unsaturated',
        saturationDate: hitDate,
        saturationCriterion: 'estimated-saturation',
        thresholdLine,
        thresholdNote,
        minScore,
        maxScore,
      };
    }
    return {
      status: catalogStatus,
      saturationDate: catalogSatDate,
      saturationCriterion: 'estimated-saturation',
      thresholdLine,
      thresholdNote,
      minScore,
      maxScore,
    };
  }

  // Priority 3: 90% of maximum possible score
  if (typeof maxScore === 'number' && Number.isFinite(maxScore)) {
    const threshold90 = Number((maxScore * 0.9).toFixed(2));
    const formatted = formatThresholdValue(threshold90, unit);
    const thresholdLine = {
      type: 'max-score-90',
      value: threshold90,
      label: `Saturation (${formatted})`,
    };

    if (points.length > 0) {
      const hitDate = findFirstDateAtOrAbove(threshold90);
      return {
        status: hitDate ? 'Saturated' : 'Unsaturated',
        saturationDate: hitDate,
        saturationCriterion: 'max-score-90',
        thresholdLine,
        thresholdNote: null,
        minScore,
        maxScore,
      };
    }

    return {
      status: catalogStatus,
      saturationDate: catalogSatDate,
      saturationCriterion: 'max-score-90',
      thresholdLine,
      thresholdNote: null,
      minScore,
      maxScore,
    };
  }

  return {
    status: catalogStatus,
    saturationDate: catalogSatDate,
    saturationCriterion: 'catalog-default',
    thresholdLine: null,
    thresholdNote: null,
    minScore,
    maxScore,
  };
}

function normalizeModelKey(name) {
  return String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function buildModelReleaseDateMap(epochFiles, aaModels) {
  const dateByKey = new Map();

  if (epochFiles['model_metadata.csv']) {
    const rows = parseCsv(strFromU8(epochFiles['model_metadata.csv']));
    for (const row of rows) {
      const dt = normalizeDate(row['date']);
      if (!dt) continue;
      for (const candidate of [row['display_name'], row['model_group'], row['model_version']]) {
        const key = normalizeModelKey(candidate);
        if (key && !dateByKey.has(key)) {
          dateByKey.set(key, dt);
        }
      }
    }
  }

  for (const model of aaModels) {
    const dt = normalizeDate(model?.release_date);
    if (!dt) continue;
    for (const candidate of [model?.name, model?.slug]) {
      const key = normalizeModelKey(candidate);
      if (key && !dateByKey.has(key)) {
        dateByKey.set(key, dt);
      }
    }
  }

  return dateByKey;
}

/**
 * Fetch benchmark leaderboard table from benchlm.ai (reads embedded Next.js
 * __NEXT_DATA__ leaderboard table with an HTML <table> fallback).
 */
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

async function fetchBenchLmRows(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'frontier-benchmark-tracker/0.1 (+https://github.com)' },
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} ${res.statusText}`);
  }
  const html = await res.text();

  const nextDataMatch = html.match(
    /<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/
  );
  if (nextDataMatch) {
    const payload = JSON.parse(nextDataMatch[1]);
    const leaderboard = payload?.props?.pageProps?.leaderboard;
    if (Array.isArray(leaderboard) && leaderboard.length > 0) {
      return leaderboard
        .filter((row) => typeof row?.score === 'number' && Number.isFinite(row.score))
        .map((row) => ({
          model: String(row.model || row.sourceLabel || '').trim(),
          slug: String(row.slug || '').trim(),
          creator: String(row.creator || '').trim(),
          score: row.score,
          date: normalizeDate(row.releaseDate || row.date),
        }));
    }
  }

  // Fallback: parse HTML <table> rows directly
  const tbodyMatch = html.match(/<tbody[^>]*>([\s\S]*?)<\/tbody>/i);
  if (!tbodyMatch) return [];
  const rows = [];
  const trMatches = tbodyMatch[1].matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi);
  for (const tr of trMatches) {
    const rowHtml = tr[1];
    const links = [...rowHtml.matchAll(/<a[^>]*>([^<]+)<\/a>/gi)].map((m) => m[1].trim());
    const scoreMatch = rowHtml.match(/(\d+(?:\.\d+)?)\s*%/);
    if (links.length >= 2 && scoreMatch) {
      rows.push({
        model: links[0],
        slug: '',
        creator: links[1],
        score: Number(scoreMatch[1]),
        date: null,
      });
    }
  }
  return rows;
}

function buildBenchLmFrontierSeries(benchLmRows, config, modelReleaseDates, retrievedAt) {
  const parsed = [];
  for (const row of benchLmRows) {
    const lab = normalizeLab(row.creator);
    if (!lab) continue;

    const date =
      row.date ||
      modelReleaseDates.get(normalizeModelKey(row.model)) ||
      modelReleaseDates.get(normalizeModelKey(row.slug)) ||
      null;
    if (!date) continue;

    if (typeof row.score !== 'number' || !Number.isFinite(row.score)) continue;

    parsed.push({
      date,
      lab,
      model_name: row.model || 'Unknown Model',
      rawScore: row.score,
      source_url: config.url,
    });
  }

  if (parsed.length === 0) return [];

  let multiplyBy100 = false;
  if (config.scaleMode === 'percent') {
    const maxRaw = Math.max(...parsed.map((p) => p.rawScore));
    if (maxRaw <= 1.01) {
      multiplyBy100 = true;
    }
  }

  const byLabDate = new Map();
  for (const p of parsed) {
    const score = multiplyBy100
      ? Number((p.rawScore * 100).toFixed(2))
      : Number(p.rawScore.toFixed(2));
    const key = `${p.lab}__${p.date}`;
    const existing = byLabDate.get(key);
    if (!existing || score > existing.score) {
      byLabDate.set(key, {
        date: p.date,
        lab: p.lab,
        model_name: p.model_name,
        score,
        unit: config.unit,
        source_url: p.source_url,
        retrieved_at: retrievedAt,
      });
    }
  }

  const results = [];
  for (const lab of TRACKED_LABS) {
    const labPoints = [...byLabDate.values()]
      .filter((p) => p.lab === lab)
      .sort((a, b) => a.date.localeCompare(b.date));

    let bestSoFar = -Infinity;
    for (const point of labPoints) {
      const isFrontier = point.score > bestSoFar;
      if (isFrontier) {
        bestSoFar = point.score;
      }
      results.push({
        ...point,
        is_frontier: isFrontier,
      });
    }
  }

  return results.sort((a, b) => a.date.localeCompare(b.date) || a.lab.localeCompare(b.lab));
}

function mergeFrontierPointSets(pointSets, unit) {
  const byLabDate = new Map();
  for (const list of pointSets) {
    for (const p of list) {
      if (!p.lab || !p.date || !Number.isFinite(p.score)) continue;
      const key = `${p.lab}__${p.date}`;
      const existing = byLabDate.get(key);
      if (!existing || p.score > existing.score) {
        byLabDate.set(key, { ...p, unit: p.unit || unit });
      }
    }
  }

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

  return results.sort((a, b) => a.date.localeCompare(b.date) || a.lab.localeCompare(b.lab));
}

async function main() {
  fs.mkdirSync(BENCHMARKS_DIR, { recursive: true });
  const retrievedAt = new Date().toISOString();

  const catalogCsv = fs.readFileSync(CATALOG_CSV_PATH, 'utf-8');
  const catalogRows = parseCsv(catalogCsv);
  const thresholdsMap = fs.existsSync(THRESHOLDS_PATH)
    ? JSON.parse(fs.readFileSync(THRESHOLDS_PATH, 'utf-8'))
    : {};
  console.log(`Loaded ${catalogRows.length} benchmarks from catalog CSV.`);

  let epochFiles = {};
  try {
    console.log(`Downloading Epoch AI benchmark archive from ${EPOCH_ZIP_URL}...`);
    const res = await fetch(EPOCH_ZIP_URL, {
      headers: { 'User-Agent': 'frontier-benchmark-tracker/0.1 (+https://github.com)' },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} ${res.statusText}`);
    }
    const arrayBuffer = await res.arrayBuffer();
    epochFiles = unzipSync(new Uint8Array(arrayBuffer));
    console.log(`Extracted ${Object.keys(epochFiles).length} files from Epoch AI archive.`);
  } catch (err) {
    console.warn(`Warning: Could not download Epoch AI archive (${err.message}). Existing CSVs will be preserved.`);
  }

  let aaModels = [];
  const aaApiKey = process.env.ARTIFICIAL_ANALYSIS_API_KEY?.trim();
  if (aaApiKey) {
    try {
      console.log('Fetching model evaluations from Artificial Analysis API...');
      const aaResult = await fetchArtificialAnalysisModels(aaApiKey);
      aaModels = aaResult.models;
      const evalKeySet = new Set();
      for (const m of aaModels) {
        for (const container of [m?.evaluations, m?.capability_indexes, m?.industry_indexes]) {
          if (container && typeof container === 'object') {
            for (const [k, v] of Object.entries(container)) {
              if (typeof v === 'number' && Number.isFinite(v)) evalKeySet.add(k);
            }
          }
        }
      }
      console.log(
        `Fetched ${aaModels.length} models from Artificial Analysis (${aaResult.endpoint || 'none'}). Numeric evaluation keys: ${[...evalKeySet].sort().join(', ') || 'none'}.`
      );
    } catch (err) {
      console.warn(`Warning: Artificial Analysis API fetch failed (${err.message}). Continuing with other sources.`);
    }
  } else {
    console.log('ARTIFICIAL_ANALYSIS_API_KEY not set; skipping Artificial Analysis API fetch.');
  }

  const modelReleaseDates = buildModelReleaseDateMap(epochFiles, aaModels);
  const benchLmCache = new Map();
  for (const [benchName, cfg] of Object.entries(BENCHLM_BENCHMARK_MAP)) {
    try {
      console.log(`Fetching ${benchName} table from ${cfg.url}...`);
      const rows = await fetchBenchLmRows(cfg.url);
      for (const r of rows) {
        if (r.date || !r.slug) continue;
        if (!normalizeLab(r.creator)) continue;
        if (
          modelReleaseDates.has(normalizeModelKey(r.model)) ||
          modelReleaseDates.has(normalizeModelKey(r.slug))
        ) {
          continue;
        }
        const dt = await fetchBenchLmModelDate(r.slug);
        if (dt) {
          r.date = dt;
          const k1 = normalizeModelKey(r.model);
          const k2 = normalizeModelKey(r.slug);
          if (k1) modelReleaseDates.set(k1, dt);
          if (k2) modelReleaseDates.set(k2, dt);
        }
      }
      benchLmCache.set(benchName, rows);
      console.log(`Extracted ${rows.length} leaderboard rows from ${cfg.url}.`);
    } catch (err) {
      console.warn(`Warning: BenchLM fetch failed for ${benchName} (${err.message}).`);
    }
  }

  const manifestEntries = [];
  const frontierCacheSeries = {};
  let populatedCount = 0;
  let updatedCsvCount = 0;
  let totalPoints = 0;

  for (const row of catalogRows) {
    const name = row['Benchmark Name'];
    const slug = slugify(name);
    const csvFilename = `${slug}.csv`;
    const csvPath = path.join(BENCHMARKS_DIR, csvFilename);
    const epochConfig = EPOCH_BENCHMARK_MAP[name];
    const aaConfig = ARTIFICIAL_ANALYSIS_BENCHMARK_MAP[name];
    const benchLmConfig = BENCHLM_BENCHMARK_MAP[name];

    let points = [];
    let dataSource = null;
    let unit = epochConfig?.unit || aaConfig?.unit || benchLmConfig?.unit || '%';

    const aaPoints =
      aaConfig && aaModels.length > 0
        ? buildArtificialAnalysisFrontierSeries(aaModels, aaConfig, retrievedAt)
        : [];
    const epochPoints =
      epochConfig && epochFiles[epochConfig.file]
        ? buildFrontierSeries(parseCsv(strFromU8(epochFiles[epochConfig.file])), epochConfig, retrievedAt)
        : [];
    const benchLmPoints =
      benchLmConfig && benchLmCache.has(name)
        ? buildBenchLmFrontierSeries(benchLmCache.get(name), benchLmConfig, modelReleaseDates, retrievedAt)
        : [];

    if (aaConfig?.preferOverEpoch && aaPoints.length > 0) {
      points = aaPoints;
      dataSource = 'Artificial Analysis API v2';
      unit = aaConfig.unit;
    } else if (epochPoints.length > 0 && benchLmPoints.length > 0) {
      unit = epochConfig.unit;
      points = mergeFrontierPointSets([epochPoints, benchLmPoints], unit);
      dataSource = `Epoch AI (${epochConfig.file}) + BenchLM (${benchLmConfig.url})`;
    } else if (epochPoints.length > 0) {
      unit = epochConfig.unit;
      // Preserve any previously discovered local points (e.g. BenchLeader / BenchLM) alongside Epoch AI rows
      const existingRows = fs.existsSync(csvPath)
        ? parseCsv(fs.readFileSync(csvPath, 'utf-8'))
            .map((r) => ({
              date: r.date,
              lab: r.lab,
              model_name: r.model_name,
              score: Number(r.score),
              unit: r.unit || unit,
              is_frontier: String(r.is_frontier).toLowerCase() === 'true',
              source_url: r.source_url || '',
              retrieved_at: r.retrieved_at || retrievedAt,
            }))
            .filter((p) => p.date && p.lab && Number.isFinite(p.score))
        : [];
      points =
        existingRows.length > 0
          ? mergeFrontierPointSets([existingRows, epochPoints], unit)
          : epochPoints;
      dataSource = `Epoch AI (${epochConfig.file})`;
    } else if (benchLmPoints.length > 0) {
      unit = benchLmConfig.unit;
      // Preserve any previously discovered local points (e.g. BenchLeader / Scale Labs) alongside BenchLM rows
      const existingRows = fs.existsSync(csvPath)
        ? parseCsv(fs.readFileSync(csvPath, 'utf-8'))
            .map((r) => ({
              date: r.date,
              lab: r.lab,
              model_name: r.model_name,
              score: Number(r.score),
              unit: r.unit || unit,
              is_frontier: String(r.is_frontier).toLowerCase() === 'true',
              source_url: r.source_url || '',
              retrieved_at: r.retrieved_at || retrievedAt,
            }))
            .filter((p) => p.date && p.lab && Number.isFinite(p.score))
        : [];
      points =
        existingRows.length > 0
          ? mergeFrontierPointSets([existingRows, benchLmPoints], unit)
          : benchLmPoints;
      dataSource = `BenchLM (${benchLmConfig.url})`;
    } else if (aaPoints.length > 0) {
      unit = aaConfig.unit;
      // Preserve any previously discovered local points (e.g. BenchLM / Vals AI) alongside AA API rows
      const existingRows = fs.existsSync(csvPath)
        ? parseCsv(fs.readFileSync(csvPath, 'utf-8'))
            .map((r) => ({
              date: r.date,
              lab: r.lab,
              model_name: r.model_name,
              score: Number(r.score),
              unit: r.unit || unit,
              is_frontier: String(r.is_frontier).toLowerCase() === 'true',
              source_url: r.source_url || '',
              retrieved_at: r.retrieved_at || retrievedAt,
            }))
            .filter((p) => p.date && p.lab && Number.isFinite(p.score))
        : [];
      points =
        existingRows.length > 0
          ? mergeFrontierPointSets([existingRows, aaPoints], unit)
          : aaPoints;
      dataSource = 'Artificial Analysis API v2';
    }

    if (points.length > 0) {
      if (writeBenchmarkCsvIfChanged(csvPath, points)) {
        updatedCsvCount++;
      }
      populatedCount++;
      totalPoints += points.length;
    } else if (!fs.existsSync(csvPath)) {
      // Ensure a schema-valid local CSV file exists for every benchmark
      writeBenchmarkCsvIfChanged(csvPath, []);
      updatedCsvCount++;
    } else {
      // Preserve any manually curated or previously fetched local CSV data
      const existingRows = parseCsv(fs.readFileSync(csvPath, 'utf-8'));
      if (existingRows.length > 0) {
        points = existingRows
          .map((r) => ({
            date: r.date,
            lab: r.lab,
            model_name: r.model_name,
            score: Number(r.score),
            unit: r.unit || unit,
            is_frontier: String(r.is_frontier).toLowerCase() === 'true',
            source_url: r.source_url || '',
            retrieved_at: r.retrieved_at || retrievedAt,
          }))
          .filter((p) => p.date && p.lab && Number.isFinite(p.score));
        if (points.length > 0) {
          populatedCount++;
          totalPoints += points.length;
          dataSource = 'Local CSV';
          unit = points[0].unit || unit;
        }
      }
    }

    const frontierPoints = points.filter((p) => p.is_frontier);
    const labsPresent = [...new Set(frontierPoints.map((p) => p.lab))];

    if (frontierPoints.length > 0) {
      frontierCacheSeries[slug] = frontierPoints.map((p) => ({
        date: p.date,
        lab: p.lab,
        modelName: p.model_name,
        score: p.score,
        unit: p.unit,
        isFrontier: true,
        sourceUrl: p.source_url,
        retrievedAt: p.retrieved_at,
      }));
    }

    const evalResult = evaluateSaturationStatus(row, points, thresholdsMap[name], unit);
    const fullDescription = evalResult.thresholdNote
      ? `${row['Description']} ${evalResult.thresholdNote}`
      : row['Description'];

    manifestEntries.push({
      name,
      slug,
      status: evalResult.status,
      category: row['Domain Category'],
      creator: row['Creator / Organization'],
      releaseDate: row['Release Date'],
      saturationDate: evalResult.saturationDate,
      saturationCriterion: evalResult.saturationCriterion,
      thresholdLine: evalResult.thresholdLine,
      minScore: evalResult.minScore,
      maxScore: evalResult.maxScore,
      description: fullDescription,
      website: row['Website'],
      csvPath: `data/benchmarks/${csvFilename}`,
      unit,
      dataAvailable: points.length > 0,
      dataSource,
      pointCount: points.length,
      frontierPointCount: frontierPoints.length,
      labsPresent,
      lastUpdated: points.length > 0 ? retrievedAt : null,
    });
  }

  const MIN_PLOT_DATE = '2024-01-01';
  const minPlotTs = Date.parse(MIN_PLOT_DATE);
  let globalMaxTs = -Infinity;
  let globalMaxDate = null;

  for (const pts of Object.values(frontierCacheSeries)) {
    for (const p of pts) {
      const ts = Date.parse(p.date);
      if (!Number.isFinite(ts) || ts < minPlotTs) continue;
      if (ts > globalMaxTs) {
        globalMaxTs = ts;
        globalMaxDate = p.date;
      }
    }
  }

  const manifest = {
    generatedAt: retrievedAt,
    trackedLabs: TRACKED_LABS,
    globalDateRange: globalMaxDate
      ? { minDate: MIN_PLOT_DATE, maxDate: globalMaxDate }
      : null,
    attribution: {
      epochAi: 'Benchmark evaluation scores sourced from Epoch AI (https://epoch.ai/benchmarks/use-this-data) under CC-BY 4.0.',
      artificialAnalysis: 'Artificial Analysis benchmark evaluations sourced via Artificial Analysis API v2 (https://artificialanalysis.ai/).',
    },
    summary: {
      totalBenchmarks: manifestEntries.length,
      saturatedCount: manifestEntries.filter((b) => b.status === 'Saturated').length,
      unsaturatedCount: manifestEntries.filter((b) => b.status === 'Unsaturated').length,
      benchmarksWithData: populatedCount,
      totalDataPoints: totalPoints,
    },
    benchmarks: manifestEntries,
  };

  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + '\n', 'utf-8');
  const frontierCache = {
    generatedAt: retrievedAt,
    series: frontierCacheSeries,
  };
  fs.writeFileSync(FRONTIER_CACHE_PATH, JSON.stringify(frontierCache) + '\n', 'utf-8');
  console.log(
    `Done! Checked ${manifestEntries.length} benchmark CSVs (${populatedCount} with automated data, ${updatedCsvCount} CSVs changed, ${totalPoints} total points) and wrote frontier-cache.json.`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
