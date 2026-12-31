import { useMemo, useRef, useState } from 'react';
import { LABS, LAB_MAP, type LabConfig } from '../lib/labs';
import type { BenchmarkDataPoint, LabName, ThresholdLine } from '../types';

interface BenchmarkChartProps {
  benchmarkName: string;
  points: BenchmarkDataPoint[];
  unit: string;
  activeLabs: Set<LabName>;
  saturationDate: string | null;
  thresholdLine?: ThresholdLine | null;
  minScore?: number | null;
  maxScore?: number | null;
  globalMinTs?: number | null;
  globalMaxTs?: number | null;
  expanded?: boolean;
}

const MIN_PLOT_TS = Date.parse('2024-01-01');

const COMPACT_DIMS = {
  width: 640,
  height: 270,
  padLeft: 54,
  padRight: 20,
  padTop: 18,
  padBottom: 38,
};

const EXPANDED_DIMS = {
  width: 960,
  height: 430,
  padLeft: 62,
  padRight: 28,
  padTop: 22,
  padBottom: 42,
};

function formatScore(score: number, unit: string): string {
  if (unit === '%') return `${score.toFixed(1)}%`;
  if (unit === 'min') {
    if (score >= 60) {
      return `${(score / 60).toFixed(1)}h (${Math.round(score)} min)`;
    }
    return `${score.toFixed(1)} min`;
  }
  if (unit === 'USD') {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    }).format(score);
  }
  return `${score.toFixed(1)} ${unit}`.trim();
}

function formatAxisScore(value: number, unit: string): string {
  if (unit === '%') return `${Math.round(value)}%`;
  if (unit === 'min') {
    if (value >= 60) {
      const hrs = value / 60;
      return Number.isInteger(hrs) ? `${hrs}h` : `${hrs.toFixed(1)}h`;
    }
    return value >= 1 ? `${Math.round(value)}m` : `${value.toFixed(1)}m`;
  }
  if (unit === 'USD') {
    if (Math.abs(value) >= 1000) return `$${(value / 1000).toFixed(0)}k`;
    return `$${Math.round(value)}`;
  }
  return `${Math.round(value)}`;
}

const DURATION_LOG_TICKS = [1, 5, 15, 60, 240, 960, 2880, 10080];

function formatAxisDate(ts: number): string {
  const d = new Date(ts);
  const year = d.getUTCFullYear();
  const month = d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
  return `${month} ${String(year).slice(-2)}`;
}

function parseSaturationTs(raw: string | null): number | null {
  if (!raw) return null;
  const cleaned = raw.replace(/^~/, '').trim();
  const ym = cleaned.match(/^(\d{4})-(\d{2})$/);
  if (ym) return Date.parse(`${ym[1]}-${ym[2]}-15T00:00:00Z`);
  const y = cleaned.match(/^(\d{4})$/);
  if (y) return Date.parse(`${y[1]}-06-15T00:00:00Z`);
  const full = Date.parse(cleaned);
  return Number.isFinite(full) ? full : null;
}

function renderMarker(
  marker: LabConfig['marker'],
  cx: number,
  cy: number,
  size: number,
  color: string
) {
  switch (marker) {
    case 'circle':
      return <circle cx={cx} cy={cy} r={size} fill={color} stroke="var(--surface-card)" strokeWidth={1.5} />;
    case 'square':
      return (
        <rect
          x={cx - size * 0.85}
          y={cy - size * 0.85}
          width={size * 1.7}
          height={size * 1.7}
          rx={1.5}
          fill={color}
          stroke="var(--surface-card)"
          strokeWidth={1.5}
        />
      );
    case 'diamond':
      return (
        <polygon
          points={`${cx},${cy - size * 1.2} ${cx + size * 1.2},${cy} ${cx},${cy + size * 1.2} ${cx - size * 1.2},${cy}`}
          fill={color}
          stroke="var(--surface-card)"
          strokeWidth={1.5}
        />
      );
    case 'triangle':
      return (
        <polygon
          points={`${cx},${cy - size * 1.2} ${cx + size * 1.15},${cy + size * 0.95} ${cx - size * 1.15},${cy + size * 0.95}`}
          fill={color}
          stroke="var(--surface-card)"
          strokeWidth={1.5}
        />
      );
    case 'pentagon': {
      const pts: string[] = [];
      for (let i = 0; i < 5; i++) {
        const angle = (Math.PI * 2 * i) / 5 - Math.PI / 2;
        pts.push(`${(cx + Math.cos(angle) * size * 1.15).toFixed(1)},${(cy + Math.sin(angle) * size * 1.15).toFixed(1)}`);
      }
      return <polygon points={pts.join(' ')} fill={color} stroke="var(--surface-card)" strokeWidth={1.5} />;
    }
    case 'hexagon': {
      const pts: string[] = [];
      for (let i = 0; i < 6; i++) {
        const angle = (Math.PI * 2 * i) / 6 - Math.PI / 2;
        pts.push(`${(cx + Math.cos(angle) * size * 1.15).toFixed(1)},${(cy + Math.sin(angle) * size * 1.15).toFixed(1)}`);
      }
      return <polygon points={pts.join(' ')} fill={color} stroke="var(--surface-card)" strokeWidth={1.5} />;
    }
    case 'star': {
      const pts: string[] = [];
      for (let i = 0; i < 10; i++) {
        const angle = (Math.PI * i) / 5 - Math.PI / 2;
        const r = i % 2 === 0 ? size * 1.3 : size * 0.58;
        pts.push(`${(cx + Math.cos(angle) * r).toFixed(1)},${(cy + Math.sin(angle) * r).toFixed(1)}`);
      }
      return <polygon points={pts.join(' ')} fill={color} stroke="var(--surface-card)" strokeWidth={1.25} />;
    }
    case 'cross': {
      const arm = size * 1.15;
      const w = size * 0.42;
      const pts = [
        `${(cx - w).toFixed(1)},${(cy - arm).toFixed(1)}`,
        `${(cx + w).toFixed(1)},${(cy - arm).toFixed(1)}`,
        `${(cx + w).toFixed(1)},${(cy - w).toFixed(1)}`,
        `${(cx + arm).toFixed(1)},${(cy - w).toFixed(1)}`,
        `${(cx + arm).toFixed(1)},${(cy + w).toFixed(1)}`,
        `${(cx + w).toFixed(1)},${(cy + w).toFixed(1)}`,
        `${(cx + w).toFixed(1)},${(cy + arm).toFixed(1)}`,
        `${(cx - w).toFixed(1)},${(cy + arm).toFixed(1)}`,
        `${(cx - w).toFixed(1)},${(cy + w).toFixed(1)}`,
        `${(cx - arm).toFixed(1)},${(cy + w).toFixed(1)}`,
        `${(cx - arm).toFixed(1)},${(cy - w).toFixed(1)}`,
        `${(cx - w).toFixed(1)},${(cy - w).toFixed(1)}`,
      ];
      return <polygon points={pts.join(' ')} fill={color} stroke="var(--surface-card)" strokeWidth={1.25} />;
    }
  }
}

export function BenchmarkChart({
  benchmarkName,
  points,
  unit,
  activeLabs,
  saturationDate,
  thresholdLine,
  minScore: knownMinScore,
  maxScore: knownMaxScore,
  globalMinTs,
  globalMaxTs,
  expanded = false,
}: BenchmarkChartProps) {
  const [hovered, setHovered] = useState<BenchmarkDataPoint | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const dims = expanded ? EXPANDED_DIMS : COMPACT_DIMS;
  const chartWidth = dims.width;
  const chartHeight = dims.height;
  const padLeft = dims.padLeft;
  const padRight = dims.padRight;
  const padTop = dims.padTop;
  const padBottom = dims.padBottom;
  const plotW = chartWidth - padLeft - padRight;
  const plotH = chartHeight - padTop - padBottom;

  const frontierPoints = useMemo(
    () => points.filter((p) => p.isFrontier && activeLabs.has(p.lab) && p.timestamp >= MIN_PLOT_TS),
    [points, activeLabs]
  );

  const { minTs, maxTs, minScore, maxScore, seriesByLab, yTicks, xTicks } = useMemo(() => {
    if (frontierPoints.length === 0) {
      return {
        minTs: MIN_PLOT_TS,
        maxTs: MIN_PLOT_TS + 1,
        minScore: 0,
        maxScore: 100,
        seriesByLab: new Map<LabName, BenchmarkDataPoint[]>(),
        yTicks: [0, 25, 50, 75, 100],
        xTicks: [] as number[],
      };
    }

    const hasGlobalBounds =
      typeof globalMinTs === 'number' &&
      Number.isFinite(globalMinTs) &&
      typeof globalMaxTs === 'number' &&
      Number.isFinite(globalMaxTs) &&
      globalMaxTs > Math.max(MIN_PLOT_TS, globalMinTs);

    let tMin: number;
    let tMax: number;

    if (hasGlobalBounds) {
      tMin = Math.max(MIN_PLOT_TS, globalMinTs);
      tMax = globalMaxTs;
    } else {
      const timestamps = frontierPoints.map((p) => p.timestamp);
      tMin = MIN_PLOT_TS;
      tMax = Math.max(...timestamps);
      if (tMax <= tMin) {
        const monthMs = 30 * 24 * 60 * 60 * 1000;
        tMax = tMin + monthMs * 2;
      }
    }

    const scores = frontierPoints.map((p) => p.score);
    if (thresholdLine && Number.isFinite(thresholdLine.value)) {
      scores.push(thresholdLine.value);
    }
    const dataMin = Math.min(...scores);
    const dataMax = Math.max(...scores);

    const hasKnownRange =
      typeof knownMinScore === 'number' &&
      Number.isFinite(knownMinScore) &&
      typeof knownMaxScore === 'number' &&
      Number.isFinite(knownMaxScore) &&
      knownMaxScore > knownMinScore;

    const isLogScale = unit === 'min';
    let sMin: number;
    let sMax: number;
    let computedYTicks: number[];

    if (isLogScale) {
      const posMin = Math.max(0.5, dataMin);
      const posMax = Math.max(posMin * 2, dataMax);
      const lowerTicks = DURATION_LOG_TICKS.filter((t) => t <= posMin);
      const upperTicks = DURATION_LOG_TICKS.filter((t) => t >= posMax);
      sMin = lowerTicks.length > 0 ? lowerTicks[lowerTicks.length - 1] : 1;
      sMax = upperTicks.length > 0 ? upperTicks[0] : Math.ceil(posMax / 60) * 60;
      if (sMax <= sMin) sMax = sMin * 10;
      computedYTicks = DURATION_LOG_TICKS.filter((t) => t >= sMin && t <= sMax);
      if (computedYTicks.length < 2) {
        computedYTicks = [sMin, sMax];
      }
    } else {
      if (hasKnownRange) {
        sMin = Math.min(knownMinScore, dataMin);
        sMax = Math.max(knownMaxScore, dataMax);
      } else if (unit === '%' || unit === 'Index') {
        sMin = Math.min(0, dataMin);
        sMax = Math.max(100, dataMax);
      } else {
        const range = dataMax - dataMin || Math.abs(dataMax) * 0.2 || 10;
        sMin = Math.max(0, Math.floor((dataMin - range * 0.1) / 10) * 10);
        sMax = Math.ceil((dataMax + range * 0.12) / 10) * 10;
        if (sMax <= sMin) sMax = sMin + 10;
      }

      const yTickCount = expanded ? 5 : 4;
      computedYTicks = [];
      for (let i = 0; i <= yTickCount; i++) {
        computedYTicks.push(sMin + ((sMax - sMin) * i) / yTickCount);
      }
    }

    const grouped = new Map<LabName, BenchmarkDataPoint[]>();
    for (const lab of LABS) {
      const labPts = frontierPoints
        .filter((p) => p.lab === lab.id)
        .sort((a, b) => a.timestamp - b.timestamp);
      if (labPts.length > 0) {
        grouped.set(lab.id, labPts);
      }
    }

    const xTickCount = expanded ? 6 : 4;
    const computedXTicks: number[] = [];
    for (let i = 0; i <= xTickCount; i++) {
      computedXTicks.push(tMin + ((tMax - tMin) * i) / xTickCount);
    }

    return {
      minTs: tMin,
      maxTs: tMax,
      minScore: sMin,
      maxScore: sMax,
      seriesByLab: grouped,
      yTicks: computedYTicks,
      xTicks: computedXTicks,
    };
  }, [frontierPoints, unit, thresholdLine, knownMinScore, knownMaxScore, globalMinTs, globalMaxTs, expanded]);

  if (frontierPoints.length === 0) {
    return (
      <div className="chart-empty-inline">
        No frontier points match the currently selected lab filters.
      </div>
    );
  }

  const isLogScale = unit === 'min';
  const xScale = (ts: number) => padLeft + ((ts - minTs) / (maxTs - minTs)) * plotW;
  const yScale = (score: number) => {
    if (isLogScale) {
      const logMin = Math.log10(Math.max(0.1, minScore));
      const logMax = Math.log10(Math.max(minScore * 1.1, maxScore));
      const logVal = Math.log10(Math.max(0.1, score));
      return padTop + plotH - ((logVal - logMin) / (logMax - logMin)) * plotH;
    }
    return padTop + plotH - ((score - minScore) / (maxScore - minScore)) * plotH;
  };

  const satTs = parseSaturationTs(saturationDate);
  const showSatLine = satTs !== null && satTs >= minTs && satTs <= maxTs;

  const hoveredCoords = hovered
    ? {
        x: xScale(hovered.timestamp),
        y: yScale(hovered.score),
      }
    : null;

  const selectNearestPoint = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg || frontierPoints.length === 0) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const svgX = ((clientX - rect.left) / rect.width) * chartWidth;
    const svgY = ((clientY - rect.top) / rect.height) * chartHeight;

    let nearest: BenchmarkDataPoint | null = null;
    let bestDistSq = Infinity;
    for (const pt of frontierPoints) {
      const dx = xScale(pt.timestamp) - svgX;
      const dy = yScale(pt.score) - svgY;
      const distSq = dx * dx + dy * dy;
      if (distSq < bestDistSq) {
        bestDistSq = distSq;
        nearest = pt;
      }
    }
    const maxRadius = expanded ? 120 : 90;
    if (nearest && bestDistSq <= maxRadius * maxRadius) {
      setHovered(nearest);
    }
  };

  return (
    <div className={`chart-shell ${expanded ? 'chart-shell-expanded' : ''}`}>
      <svg
        ref={svgRef}
        className={`benchmark-svg ${expanded ? 'benchmark-svg-expanded' : ''}`}
        viewBox={`0 0 ${chartWidth} ${chartHeight}`}
        role="img"
        aria-label={`Frontier model scores over time for ${benchmarkName}`}
        onPointerDown={(e) => selectNearestPoint(e.clientX, e.clientY)}
        onPointerMove={(e) => {
          if (e.pointerType === 'mouse' || e.buttons > 0) {
            selectNearestPoint(e.clientX, e.clientY);
          }
        }}
        onMouseLeave={() => setHovered(null)}
      >
        {/* Horizontal gridlines & Y-axis labels */}
        {yTicks.map((tick, idx) => {
          const y = yScale(tick);
          return (
            <g key={`y-${idx}`}>
              <line
                x1={padLeft}
                y1={y}
                x2={chartWidth - padRight}
                y2={y}
                className="chart-grid-line"
              />
              <text x={padLeft - 8} y={y + 4} textAnchor="end" className="chart-axis-text">
                {formatAxisScore(tick, unit)}
              </text>
            </g>
          );
        })}

        {/* X-axis ticks & labels */}
        {xTicks.map((ts, idx) => {
          const x = xScale(ts);
          return (
            <g key={`x-${idx}`}>
              <line
                x1={x}
                y1={padTop + plotH}
                x2={x}
                y2={padTop + plotH + 5}
                className="chart-axis-tick"
              />
              <text
                x={x}
                y={chartHeight - 12}
                textAnchor={idx === 0 ? 'start' : idx === xTicks.length - 1 ? 'end' : 'middle'}
                className="chart-axis-text"
              >
                {formatAxisDate(ts)}
              </text>
            </g>
          );
        })}

        {/* Horizontal human-baseline or estimated-saturation reference line */}
        {thresholdLine && Number.isFinite(thresholdLine.value) && (() => {
          const ty = yScale(thresholdLine.value);
          const placeBelow = ty < padTop + 16;
          return (
            <g className={`chart-threshold-marker ${thresholdLine.type}`}>
              <line
                x1={padLeft}
                y1={ty}
                x2={chartWidth - padRight}
                y2={ty}
                strokeDasharray="6 4"
                className="chart-threshold-line"
              />
              <text
                x={chartWidth - padRight - 4}
                y={placeBelow ? ty + 14 : ty - 6}
                textAnchor="end"
                className="chart-threshold-label"
              >
                {thresholdLine.label}
              </text>
            </g>
          );
        })()}

        {/* Saturation reference line */}
        {showSatLine && satTs !== null && (
          <g className="chart-saturation-marker">
            <line
              x1={xScale(satTs)}
              y1={padTop}
              x2={xScale(satTs)}
              y2={padTop + plotH}
              strokeDasharray="4 4"
              className="chart-saturation-line"
            />
            <text
              x={Math.min(xScale(satTs) + 4, chartWidth - padRight - 4)}
              y={padTop + 12}
              textAnchor={xScale(satTs) > chartWidth - 120 ? 'end' : 'start'}
              className="chart-saturation-label"
            >
              Sat. {saturationDate}
            </text>
          </g>
        )}

        {/* Frontier lines per lab */}
        {[...seriesByLab.entries()].map(([labId, labPoints]) => {
          const labCfg = LAB_MAP[labId];
          const pathD = labPoints
            .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xScale(p.timestamp).toFixed(1)} ${yScale(p.score).toFixed(1)}`)
            .join(' ');

          const baseMarker = expanded ? 5.2 : 4.2;
          const activeMarker = expanded ? 7 : 5.5;

          return (
            <g key={labId}>
              {labPoints.length > 1 && (
                <path
                  d={pathD}
                  fill="none"
                  stroke={labCfg.cssVar}
                  strokeWidth={expanded ? 3 : 2.5}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              )}
              {labPoints.map((p) => {
                const cx = xScale(p.timestamp);
                const cy = yScale(p.score);
                const isActive =
                  hovered !== null &&
                  hovered.lab === p.lab &&
                  hovered.date === p.date &&
                  hovered.modelName === p.modelName;

                return (
                  <g
                    key={`${p.lab}-${p.date}-${p.modelName}`}
                    className="chart-point"
                    tabIndex={0}
                    role="button"
                    aria-label={`${p.lab} ${p.modelName} on ${p.date}: ${formatScore(p.score, unit)}`}
                    onMouseEnter={() => setHovered(p)}
                    onFocus={() => setHovered(p)}
                    onBlur={() => setHovered(null)}
                  >
                    <circle cx={cx} cy={cy} r={expanded ? 13 : 10} fill="transparent" />
                    {renderMarker(labCfg.marker, cx, cy, isActive ? activeMarker : baseMarker, labCfg.cssVar)}
                  </g>
                );
              })}
            </g>
          );
        })}

        {/* Hover crosshair */}
        {hoveredCoords && (
          <line
            x1={hoveredCoords.x}
            y1={padTop}
            x2={hoveredCoords.x}
            y2={padTop + plotH}
            className="chart-crosshair"
          />
        )}
      </svg>

      {/* Interactive readout bar below chart (no clipping, accessible on mobile & desktop) */}
      <div className="chart-readout" aria-live="polite">
        {hovered ? (
          <div className="chart-readout-active">
            <span
              className="lab-dot"
              style={{ backgroundColor: LAB_MAP[hovered.lab].cssVar }}
              aria-hidden="true"
            />
            <strong>{hovered.lab}</strong>
            <span className="readout-model">{hovered.modelName}</span>
            <span className="readout-score">{formatScore(hovered.score, unit)}</span>
            <span className="readout-date">{hovered.date}</span>
          </div>
        ) : (
          <div className="chart-readout-hint">
            Tap or hover any frontier point to inspect model name, score, and release date.
          </div>
        )}
      </div>
    </div>
  );
}
