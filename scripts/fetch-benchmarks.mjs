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
const MANIFEST_PATH = path.join(BENCHMARKS_DIR, 'manifest.json');
const FRONTIER_CACHE_PATH = path.join(BENCHMARKS_DIR, 'frontier-cache.json');

const EPOCH_ZIP_URL = 'https://epoch.ai/data/benchmark_data.zip';
const ARTIFICIAL_ANALYSIS_ENDPOINTS = [
  'https://artificialanalysis.ai/api/v2/language/models',
  'https://artificialanalysis.ai/api/v2/data/llms/models',
  'https://artificialanalysis.ai/api/v2/language/models/free',
];
const TRACKED_LABS = ['OpenAI', 'Anthropic', 'Google DeepMind', 'Meta', 'SpaceXAI'];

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
  'ARC-Challenge': {
    file: 'arc_ai2_external.csv',
    scoreColumns: ['Challenge score', 'Score'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://epoch.ai/benchmarks/arc-ai2',
  },
  'BIG-Bench Hard (BBH)': {
    file: 'bbh_external.csv',
    scoreColumns: ['Average', 'Score'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://epoch.ai/benchmarks/bbh',
  },
  BoolQ: {
    file: 'bool_q_external.csv',
    scoreColumns: ['Score'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://epoch.ai/benchmarks/boolq',
  },
  GSM8K: {
    file: 'gsm8k_external.csv',
    scoreColumns: ['EM', 'Score'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://epoch.ai/benchmarks/gsm8k',
  },
  HellaSwag: {
    file: 'hella_swag_external.csv',
    scoreColumns: ['Overall accuracy', 'Score'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://epoch.ai/benchmarks/hellaswag',
  },
  MMLU: {
    file: 'mmlu_external.csv',
    scoreColumns: ['EM', 'Score'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://epoch.ai/benchmarks/mmlu',
  },
  OpenBookQA: {
    file: 'open_book_qa_external.csv',
    scoreColumns: ['Accuracy', 'Score'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://epoch.ai/benchmarks/openbookqa',
  },
  PIQA: {
    file: 'piqa_external.csv',
    scoreColumns: ['Score'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://epoch.ai/benchmarks/piqa',
  },
  ProofBench: {
    file: 'proofbench_external.csv',
    scoreColumns: ['Accuracy', 'Score'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://www.vals.ai/benchmarks/proof_bench',
  },
  ScienceQA: {
    file: 'science_qa_external.csv',
    scoreColumns: ['Score'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://scienceqa.github.io/',
  },
  SimpleBench: {
    file: 'simplebench_external.csv',
    scoreColumns: ['Score (AVG@5)', 'Score'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://simple-bench.com/',
  },
  SuperGLUE: {
    file: 'superglue_external.csv',
    scoreColumns: ['Score'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://super.gluebenchmark.com/',
  },
  TriviaQA: {
    file: 'trivia_qa_external.csv',
    scoreColumns: ['EM', 'Score'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://nlp.cs.washington.edu/triviaqa/',
  },
  WinoGrande: {
    file: 'wino_grande_external.csv',
    scoreColumns: ['Accuracy', 'Score'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://huggingface.co/datasets/allenai/winogrande',
  },
  'CritPt (Critical Point Physics)': {
    file: 'critpt_external.csv',
    scoreColumns: ['Accuracy', 'Score'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://github.com/CritPt-Benchmark/CritPt',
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
  "Humanity's Last Exam (HLE)": {
    file: 'hle_external.csv',
    scoreColumns: ['Accuracy', 'Score'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://lastexam.ai/',
  },
  'LMArena (Text & WebDev Arena)': {
    file: 'webdev_arena_external.csv',
    scoreColumns: ['Arena Score', 'Score'],
    unit: 'Elo',
    scaleMode: 'raw',
    sourceUrl: 'https://arena.ai/',
  },
  MindCube: {
    file: 'mindcube_external.csv',
    scoreColumns: ['Overall score', 'Score'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://mind-cube.github.io/',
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
  'Vending-Bench 2': {
    file: 'vending_bench_2_external.csv',
    scoreColumns: ['Score'],
    unit: 'USD',
    scaleMode: 'raw',
    sourceUrl: 'https://andonlabs.com/evals/vending-bench-2',
  },
};

/**
 * Mapping from benchmark names in ai_benchmarks_saturated_vs_unsaturated_2026.csv
 * to Artificial Analysis API v2 `model.evaluations` keys.
 * `preferOverEpoch: true` prioritizes Artificial Analysis for AA-native benchmarks.
 */
const ARTIFICIAL_ANALYSIS_BENCHMARK_MAP = {
  'AA-Omniscience v1.1': {
    evalKeys: ['aa_omniscience', 'omniscience', 'omniscience_index', 'aa_omniscience_v1_1', 'omniscience_v1_1'],
    unit: 'Index',
    scaleMode: 'raw',
    sourceUrl: 'https://artificialanalysis.ai/evaluations/omniscience',
    preferOverEpoch: true,
  },
  'AA-Omniscience v1.1 Non-Hallucination Rate': {
    evalKeys: [
      'aa_omniscience_non_hallucination_rate',
      'omniscience_non_hallucination_rate',
      'non_hallucination_rate',
    ],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://artificialanalysis.ai/evaluations/omniscience',
    preferOverEpoch: true,
  },
  'AA-LCR v1.1 (Long Context Reasoning)': {
    evalKeys: ['lcr', 'aa_lcr', 'long_context_reasoning', 'aa_lcr_v1_1'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://artificialanalysis.ai/evaluations/artificial-analysis-long-context-reasoning',
    preferOverEpoch: true,
  },
  'AA-Briefcase v1.1': {
    evalKeys: ['aa_briefcase', 'briefcase', 'aa_briefcase_v1_1'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://artificialanalysis.ai/evaluations/aa-briefcase',
    preferOverEpoch: true,
  },
  'AA ITBench (IBM Research / AA)': {
    evalKeys: ['itbench', 'aa_itbench', 'itbench_aa'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://artificialanalysis.ai/evaluations/itbench-aa',
    preferOverEpoch: true,
  },
  'GDPval-AA v2.1': {
    evalKeys: ['gdpval', 'gdpval_aa', 'gdpval_aa_v2_1'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://artificialanalysis.ai/evaluations/gdpval-aa',
    preferOverEpoch: true,
  },
  'Terminal-Bench Hard (AA)': {
    evalKeys: ['terminalbench_hard', 'terminal_bench_hard', 'terminalbench_hard_aa'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://artificialanalysis.ai/evaluations/terminalbench-hard',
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
  'AIME 2024': {
    evalKeys: ['aime', 'aime_24', 'aime_2024'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://huggingface.co/datasets/HuggingFaceH4/aime_2024',
    preferOverEpoch: false,
  },
  'AIME 2025': {
    evalKeys: ['aime_25', 'aime_2025'],
    unit: '%',
    scaleMode: 'percent',
    sourceUrl: 'https://huggingface.co/datasets/math-ai/aime25',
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
  "Humanity's Last Exam (HLE)": {
    evalKeys: ['hle'],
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
  const org = orgRaw.toLowerCase();
  if (org.includes('openai')) return 'OpenAI';
  if (org.includes('anthropic')) return 'Anthropic';
  if (org.includes('deepmind') || org.includes('google')) return 'Google DeepMind';
  if (org.includes('meta') || org.includes('facebook ai')) return 'Meta';
  if (org.includes('xai') || org.includes('x.ai') || org.includes('spacexai')) return 'SpaceXAI';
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
    const lab = normalizeLab(row['Organization'] || row['Company'] || row['Provider']);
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
 * using ARTIFICIAL_ANALYSIS_API_KEY. Tries full endpoints first and falls back
 * to the free-tier endpoint if needed.
 */
async function fetchArtificialAnalysisModels(apiKey) {
  for (const baseUrl of ARTIFICIAL_ANALYSIS_ENDPOINTS) {
    const models = [];
    let page = 1;
    let totalPages = 1;
    let failedEndpoint = false;

    while (page <= totalPages) {
      const url = page === 1 ? baseUrl : `${baseUrl}?page=${page}`;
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
        if ((res.status === 403 || res.status === 404) && page === 1) {
          failedEndpoint = true;
          break;
        }
        throw new Error(`Artificial Analysis API (${baseUrl}) returned HTTP ${res.status} on page ${page}.`);
      }

      const payload = await res.json();
      if (!Array.isArray(payload.data)) {
        failedEndpoint = true;
        break;
      }

      models.push(...payload.data);
      totalPages = payload.pagination?.total_pages ?? (payload.pagination?.has_more ? page + 1 : page);
      page += 1;
    }

    if (!failedEndpoint && models.length > 0) {
      return { models, endpoint: baseUrl };
    }
  }

  return { models: [], endpoint: null };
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

    const evals = model?.evaluations;
    if (!evals || typeof evals !== 'object') continue;

    let scoreVal = null;
    for (const key of config.evalKeys) {
      const val = evals[key];
      if (typeof val === 'number' && Number.isFinite(val)) {
        scoreVal = val;
        break;
      }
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

async function main() {
  fs.mkdirSync(BENCHMARKS_DIR, { recursive: true });
  const retrievedAt = new Date().toISOString();

  const catalogCsv = fs.readFileSync(CATALOG_CSV_PATH, 'utf-8');
  const catalogRows = parseCsv(catalogCsv);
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
        if (m?.evaluations && typeof m.evaluations === 'object') {
          for (const [k, v] of Object.entries(m.evaluations)) {
            if (typeof v === 'number' && Number.isFinite(v)) evalKeySet.add(k);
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

    let points = [];
    let dataSource = null;
    let unit = epochConfig?.unit || aaConfig?.unit || '%';

    const aaPoints =
      aaConfig && aaModels.length > 0
        ? buildArtificialAnalysisFrontierSeries(aaModels, aaConfig, retrievedAt)
        : [];
    const epochPoints =
      epochConfig && epochFiles[epochConfig.file]
        ? buildFrontierSeries(parseCsv(strFromU8(epochFiles[epochConfig.file])), epochConfig, retrievedAt)
        : [];

    if (aaConfig?.preferOverEpoch && aaPoints.length > 0) {
      points = aaPoints;
      dataSource = 'Artificial Analysis API v2';
      unit = aaConfig.unit;
    } else if (epochPoints.length > 0) {
      points = epochPoints;
      dataSource = `Epoch AI (${epochConfig.file})`;
      unit = epochConfig.unit;
    } else if (aaPoints.length > 0) {
      points = aaPoints;
      dataSource = 'Artificial Analysis API v2';
      unit = aaConfig.unit;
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
        populatedCount++;
        totalPoints += existingRows.length;
        dataSource = 'Local CSV';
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

    manifestEntries.push({
      name,
      slug,
      status: row['Status'],
      category: row['Domain Category'],
      creator: row['Creator / Organization'],
      releaseDate: row['Release Date'],
      saturationDate: row['Saturation Date'] || null,
      description: row['Description'],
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

  const manifest = {
    generatedAt: retrievedAt,
    trackedLabs: TRACKED_LABS,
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
