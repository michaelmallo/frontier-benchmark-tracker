import { useEffect, useRef, useState } from 'react';
import { Download, ExternalLink, Database, Maximize2, X } from 'lucide-react';
import { parseBenchmarkCsv } from '../lib/csv';
import { LAB_MAP } from '../lib/labs';
import type { BenchmarkDataPoint, BenchmarkManifestEntry, LabName } from '../types';
import { BenchmarkChart } from './BenchmarkChart';

interface BenchmarkCardProps {
  benchmark: BenchmarkManifestEntry;
  cachedPoints?: BenchmarkDataPoint[];
  activeLabs: Set<LabName>;
  globalMinTs: number | null;
  globalMaxTs: number | null;
}

export function BenchmarkCard({
  benchmark,
  cachedPoints,
  activeLabs,
  globalMinTs,
  globalMaxTs,
}: BenchmarkCardProps) {
  const cardRef = useRef<HTMLElement | null>(null);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [inView, setInView] = useState(false);
  const [fetchedPoints, setFetchedPoints] = useState<BenchmarkDataPoint[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);

  const hasCached = cachedPoints !== undefined;
  const points = hasCached ? cachedPoints : fetchedPoints;
  const canExpand = benchmark.dataAvailable && !loading && !error && points !== null;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isExpanded) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isExpanded]);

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
              benchmark.status === 'Saturated' ? 'status-saturated' : 'status-unsaturated'
            }`}
          >
            {benchmark.status}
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
        {canExpand && (
          <div className="plot-toolbar">
            <button
              type="button"
              className="chart-expand-button"
              aria-label={`Expand ${benchmark.name} chart`}
              title="Expand chart"
              onClick={() => setIsExpanded(true)}
            >
              <Maximize2 size={15} aria-hidden="true" />
            </button>
          </div>
        )}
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
            minScore={benchmark.minScore}
            maxScore={benchmark.maxScore}
            globalMinTs={globalMinTs}
            globalMaxTs={globalMaxTs}
          />
        )}
      </div>

      {isExpanded && points !== null && (
        <dialog
          ref={dialogRef}
          className="chart-modal"
          aria-labelledby={`modal-title-${benchmark.slug}`}
          onClose={() => setIsExpanded(false)}
          onClick={(e) => {
            if (e.target === dialogRef.current) {
              setIsExpanded(false);
            }
          }}
        >
          <div className="chart-modal-surface">
            <header className="chart-modal-header">
              <div className="chart-modal-title-group">
                <div className="benchmark-title-row">
                  <h2 id={`modal-title-${benchmark.slug}`} className="chart-modal-title">
                    {benchmark.name}
                  </h2>
                  <span
                    className={`status-badge ${
                      benchmark.status === 'Saturated' ? 'status-saturated' : 'status-unsaturated'
                    }`}
                  >
                    {benchmark.status}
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
              </div>
              <button
                type="button"
                className="chart-modal-close"
                aria-label="Close expanded chart"
                title="Close"
                onClick={() => setIsExpanded(false)}
              >
                <X size={20} aria-hidden="true" />
              </button>
            </header>

            <div className="chart-modal-body">
              {benchmark.labsPresent.length > 0 && (
                <div className="chart-modal-legend" aria-label="Labs shown on this chart">
                  {benchmark.labsPresent
                    .filter((lab) => activeLabs.has(lab))
                    .map((lab) => (
                      <span key={lab} className="mini-lab-tag">
                        <span
                          className={`lab-swatch marker-${LAB_MAP[lab].marker}`}
                          style={{ backgroundColor: LAB_MAP[lab].cssVar }}
                          aria-hidden="true"
                        />
                        {LAB_MAP[lab].id}
                      </span>
                    ))}
                </div>
              )}

              <div className="chart-modal-plot">
                <BenchmarkChart
                  benchmarkName={benchmark.name}
                  points={points}
                  unit={benchmark.unit}
                  activeLabs={activeLabs}
                  saturationDate={benchmark.saturationDate}
                  thresholdLine={benchmark.thresholdLine}
                  minScore={benchmark.minScore}
                  maxScore={benchmark.maxScore}
                  globalMinTs={globalMinTs}
                  globalMaxTs={globalMaxTs}
                  expanded
                />
              </div>

              <p className="chart-modal-description">{benchmark.description}</p>
            </div>

            <footer className="chart-modal-footer">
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
          </div>
        </dialog>
      )}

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
