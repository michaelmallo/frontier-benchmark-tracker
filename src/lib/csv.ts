import type { BenchmarkDataPoint, LabName } from '../types';

const VALID_LABS = new Set<LabName>([
  'OpenAI',
  'Anthropic',
  'Google DeepMind',
  'Meta',
  'SpaceXAI',
  'Nvidia',
  'Amazon',
  'Thinking Machines',
]);

export function parseCsvRows(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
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
  if (rows.length < 2) return [];

  const headers = rows[0].map((h) => h.trim());
  return rows
    .slice(1)
    .filter((r) => r.some((cell) => cell.trim() !== ''))
    .map((r) => {
      const obj: Record<string, string> = {};
      for (let i = 0; i < headers.length; i++) {
        obj[headers[i]] = (r[i] ?? '').trim();
      }
      return obj;
    });
}

export function parseBenchmarkCsv(text: string): BenchmarkDataPoint[] {
  const rows = parseCsvRows(text);
  const points: BenchmarkDataPoint[] = [];

  for (const row of rows) {
    const lab = row.lab as LabName;
    if (!VALID_LABS.has(lab)) continue;
    const timestamp = Date.parse(row.date);
    const score = Number(row.score);
    if (!Number.isFinite(timestamp) || !Number.isFinite(score)) continue;

    points.push({
      date: row.date,
      timestamp,
      lab,
      modelName: row.model_name || 'Unknown Model',
      score,
      unit: row.unit || '%',
      isFrontier: row.is_frontier.toLowerCase() === 'true',
      sourceUrl: row.source_url || '',
      retrievedAt: row.retrieved_at || '',
    });
  }

  return points.sort((a, b) => a.timestamp - b.timestamp);
}
