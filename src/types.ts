export type LabName =
  | 'OpenAI'
  | 'Anthropic'
  | 'Google DeepMind'
  | 'Meta'
  | 'SpaceXAI'
  | 'Nvidia'
  | 'Amazon'
  | 'Thinking Machines';

export type BenchmarkStatus = 'Saturated' | 'Unsaturated';

export interface ThresholdLine {
  type: 'human-baseline' | 'estimated-saturation' | 'max-score-90';
  value: number;
  label: string;
}

export interface BenchmarkManifestEntry {
  name: string;
  slug: string;
  status: BenchmarkStatus;
  category: string;
  creator: string;
  releaseDate: string;
  saturationDate: string | null;
  saturationCriterion?: string;
  thresholdLine?: ThresholdLine | null;
  minScore?: number | null;
  maxScore?: number | null;
  description: string;
  website: string;
  csvPath: string;
  unit: string;
  dataAvailable: boolean;
  dataSource: string | null;
  pointCount: number;
  frontierPointCount: number;
  labsPresent: LabName[];
  lastUpdated: string | null;
}

export interface BenchmarkManifest {
  generatedAt: string;
  trackedLabs: LabName[];
  globalDateRange?: {
    minDate: string;
    maxDate: string;
  } | null;
  attribution: {
    epochAi: string;
    artificialAnalysis?: string;
  };
  summary: {
    totalBenchmarks: number;
    saturatedCount: number;
    unsaturatedCount: number;
    benchmarksWithData: number;
    totalDataPoints: number;
  };
  benchmarks: BenchmarkManifestEntry[];
}

export interface CategoryInfo {
  slug: string;
  description: string;
}

export type CategoriesMap = Record<string, CategoryInfo>;

export interface BenchmarkDataPoint {
  date: string;
  timestamp: number;
  lab: LabName;
  modelName: string;
  score: number;
  unit: string;
  isFrontier: boolean;
  sourceUrl: string;
  retrievedAt: string;
}

export interface FrontierCachePoint {
  date: string;
  lab: LabName;
  modelName: string;
  score: number;
  unit: string;
  isFrontier: boolean;
  sourceUrl: string;
  retrievedAt: string;
}

export interface FrontierCache {
  generatedAt: string;
  series: Record<string, FrontierCachePoint[]>;
}
