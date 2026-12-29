import { useEffect, useRef, useState } from 'react';
import { Download, ExternalLink, Database } from 'lucide-react';
import { parseBenchmarkCsv } from '../lib/csv';
import { LAB_MAP } from '../lib/labs';
import type { BenchmarkDataPoint, BenchmarkManifestEntry, LabName } from '../types';
import { BenchmarkChart } from './BenchmarkChart';

interface BenchmarkCardProps {
  benchmark: BenchmarkManifestEntry;
  cachedPoints?: BenchmarkDataPoint[];
  activeLabs: Set<LabName>;
}

export function BenchmarkCard({
  benchmark,
  cachedPoints,
  activeLabs,
}: BenchmarkCardProps) {
  const cardRef = useRef<HTMLElement | null>(null);
  const [inView, setInView] = useState(false);
  const [fetchedPoints, setFetchedPoints] = useState<BenchmarkDataPoint[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasCached = cachedPoints !== undefined;
  const points = hasCached ? cachedPoints : fetchedPoints;

  useEffect(() => {
    if (hasCached) return;
    const el = cardRef.current;
    if (!el || inView) return;
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: '240px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasCached, inView]);

  useEffect(() => {
    if (hasCached || !inView || !benchmark.dataAvailable) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    fetch(`./${benchmark.csvPath}`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.text();
      })
      .then((text) => {
        if (cancelled) return;
        setFetchedPoints(parseBenchmarkCsv(text));
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Failed to load CSV');
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [hasCached, inView, benchmark.dataAvailable, benchmark.csvPath]);

  return (
    <article ref={cardRef} className="benchmark-card" id={`bench-${benchmark.slug}`}>
      <header className="benchmark-card-header">
        <div className="benchmark-title-row">
          <h3 className="benchmark-title">{benchmark.name}</h3>
          <span
            className={`status-badge ${
              benchmark.status === 'Saturated'
                ? 'status-saturated'
                : benchmark.status === 'Relative'
                  ? 'status-relative'
                  : 'status-unsaturated'
            }`}
          >
            {benchmark.status === 'Relative' ? 'Relative (Elo)' : benchmark.status}
          </span>
        </div>
        <div className="benchmark-meta">
          <span>
            <strong>Creator:</strong> {benchmark.creator}
          </span>
          <span>
            <strong>Released:</strong> {benchmark.releaseDate}
          </span>
          {benchmark.saturationDate && (
            <span>
              <strong>Saturated:</strong> {benchmark.saturationDate}
            </span>
          )}
        </div>
      </header>

      <p className="benchmark-description">{benchmark.description}</p>

      <div className="benchmark-plot-region">
        {!benchmark.dataAvailable ? (
          <div className="chart-unavailable">
            <Database size={18} aria-hidden="true" />
            <div>
              <strong>Automated time-series data not yet available</strong>
              <p>
                No open machine-readable leaderboard feed is currently linked for this benchmark.
                Local CSV initialized at <code>{benchmark.csvPath}</code>.
              </p>
            </div>
          </div>
        ) : loading || points === null ? (
          <div className="chart-loading" aria-busy="true">
            Loading frontier curve from <code>{benchmark.csvPath}</code>…
          </div>
        ) : error ? (
          <div className="chart-unavailable">Could not load CSV ({error}).</div>
        ) : (
          <BenchmarkChart
            benchmarkName={benchmark.name}
            points={points}
            unit={benchmark.unit}
            activeLabs={activeLabs}
            saturationDate={benchmark.saturationDate}
            thresholdLine={benchmark.thresholdLine}
          />
        )}
      </div>

      <footer className="benchmark-card-footer">
        <div className="benchmark-labs-present">
          {benchmark.labsPresent.length > 0 ? (
            benchmark.labsPresent.map((lab) => (
              <span key={lab} className="mini-lab-tag">
                <span
                  className="lab-dot"
                  style={{ backgroundColor: LAB_MAP[lab].cssVar }}
                  aria-hidden="true"
                />
                {LAB_MAP[lab].shortLabel}
              </span>
            ))
          ) : (
            <span className="mini-lab-tag muted">Awaiting lab series</span>
          )}
        </div>
        <div className="benchmark-links">
          <a
            href={`./${benchmark.csvPath}`}
            download={`${benchmark.slug}.csv`}
            className="card-action-link"
          >
            <Download size={14} aria-hidden="true" />
            CSV
          </a>
          <a
            href={benchmark.website}
            target="_blank"
            rel="noopener noreferrer"
            className="card-action-link primary-link"
          >
            Source
            <ExternalLink size={14} aria-hidden="true" />
          </a>
        </div>
      </footer>
    </article>
  );
}
