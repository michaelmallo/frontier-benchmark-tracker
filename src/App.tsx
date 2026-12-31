import { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  Search,
  Layers,
  CheckCircle2,
  Flame,
  Database,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { LABS } from './lib/labs';
import { BenchmarkCard } from './components/BenchmarkCard';
import { BrandIcon } from './components/BrandIcon';
import type {
  BenchmarkDataPoint,
  BenchmarkManifest,
  BenchmarkStatus,
  CategoriesMap,
  FrontierCache,
  LabName,
} from './types';

type StatusFilter = 'All' | BenchmarkStatus;

function formatUtcTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const formatted = date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'UTC',
  });
  return `${formatted} UTC`;
}

export function App() {
  const [manifest, setManifest] = useState<BenchmarkManifest | null>(null);
  const [categories, setCategories] = useState<CategoriesMap>({});
  const [cachedSeries, setCachedSeries] = useState<Record<string, BenchmarkDataPoint[]>>({});
  const [loadError, setLoadError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [activeLabs, setActiveLabs] = useState<Set<LabName>>(
    () => new Set(LABS.map((l) => l.id))
  );

  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const activeFilterCount =
    (statusFilter !== 'All' ? 1 : 0) +
    (activeLabs.size < LABS.length ? 1 : 0);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch('./data/benchmarks/manifest.json').then((r) => {
        if (!r.ok) throw new Error(`Failed to load manifest (HTTP ${r.status})`);
        return r.json() as Promise<BenchmarkManifest>;
      }),
      fetch('./data/categories.json').then((r) => {
        if (!r.ok) throw new Error(`Failed to load categories (HTTP ${r.status})`);
        return r.json() as Promise<CategoriesMap>;
      }),
      fetch('./data/benchmarks/frontier-cache.json')
        .then((r) => (r.ok ? (r.json() as Promise<FrontierCache>) : null))
        .catch(() => null),
    ])
      .then(([manifestData, categoriesData, cacheData]) => {
        if (cancelled) return;
        setManifest(manifestData);
        setCategories(categoriesData);
        if (cacheData?.series) {
          const hydrated: Record<string, BenchmarkDataPoint[]> = {};
          for (const [slug, pts] of Object.entries(cacheData.series)) {
            hydrated[slug] = pts
              .map((p) => ({
                ...p,
                timestamp: Date.parse(p.date),
              }))
              .filter((p) => Number.isFinite(p.timestamp))
              .sort((a, b) => a.timestamp - b.timestamp);
          }
          setCachedSeries(hydrated);
        } else {
          setCachedSeries({});
        }
        setLoadError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setLoadError(err instanceof Error ? err.message : 'Failed to load benchmark data');
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const toggleLab = (lab: LabName) => {
    setActiveLabs((prev) => {
      const next = new Set(prev);
      if (next.has(lab)) {
        if (next.size > 1) next.delete(lab);
      } else {
        next.add(lab);
      }
      return next;
    });
  };

  const allCategories = useMemo(() => {
    if (!manifest) return [];
    const q = searchQuery.trim().toLowerCase();
    const labFiltered = activeLabs.size < LABS.length;
    const counts = new Map<string, { total: number; withData: number }>();

    for (const b of manifest.benchmarks) {
      if (!counts.has(b.category)) {
        counts.set(b.category, { total: 0, withData: 0 });
      }
      if (statusFilter !== 'All' && b.status !== statusFilter) continue;
      if (labFiltered && !b.labsPresent.some((l) => activeLabs.has(l))) continue;
      if (q) {
        const hay = `${b.name} ${b.description} ${b.creator} ${b.category}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      const curr = counts.get(b.category)!;
      curr.total++;
      if (b.dataAvailable) curr.withData++;
    }

    return [...counts.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([name, stats]) => ({
        name,
        slug: categories[name]?.slug || name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        description:
          categories[name]?.description ||
          'Benchmarks evaluating AI model capabilities in this domain.',
        ...stats,
      }));
  }, [manifest, categories, searchQuery, statusFilter, activeLabs]);

  const allDomainsMatchCount = useMemo(
    () => allCategories.reduce((acc, cat) => acc + cat.total, 0),
    [allCategories]
  );

  const filteredGrouped = useMemo(() => {
    if (!manifest) return [];
    const q = searchQuery.trim().toLowerCase();
    const labFiltered = activeLabs.size < LABS.length;

    const filtered = manifest.benchmarks.filter((b) => {
      if (statusFilter !== 'All' && b.status !== statusFilter) return false;
      if (selectedCategory !== 'All' && b.category !== selectedCategory) return false;
      if (labFiltered && !b.labsPresent.some((l) => activeLabs.has(l))) return false;
      if (q) {
        const hay = `${b.name} ${b.description} ${b.creator} ${b.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const grouped = new Map<string, typeof filtered>();
    for (const b of filtered) {
      const list = grouped.get(b.category) || [];
      list.push(b);
      grouped.set(b.category, list);
    }

    return [...grouped.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([categoryName, items]) => ({
        categoryName,
        slug: categories[categoryName]?.slug || categoryName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        description:
          categories[categoryName]?.description ||
          'Benchmarks evaluating AI model capabilities in this domain.',
        items: items.sort((a, b) => {
          // Show benchmarks with live plots first within each category, then alphabetical
          if (a.dataAvailable !== b.dataAvailable) return a.dataAvailable ? -1 : 1;
          return a.name.localeCompare(b.name);
        }),
      }));
  }, [manifest, categories, searchQuery, statusFilter, selectedCategory, activeLabs]);

  const visibleStats = useMemo(() => {
    const labFiltered = activeLabs.size < LABS.length;
    let total = 0;
    let saturated = 0;
    let unsaturated = 0;
    let withData = 0;
    let totalPoints = 0;

    for (const group of filteredGrouped) {
      for (const b of group.items) {
        total++;
        if (b.status === 'Saturated') saturated++;
        else unsaturated++;
        if (b.dataAvailable) {
          withData++;
          if (labFiltered && cachedSeries[b.slug]) {
            totalPoints += cachedSeries[b.slug].filter((p) => activeLabs.has(p.lab)).length;
          } else {
            totalPoints += b.pointCount;
          }
        }
      }
    }

    return { total, saturated, unsaturated, withData, totalPoints };
  }, [filteredGrouped, activeLabs, cachedSeries]);

  const visibleCount = visibleStats.total;

  const globalDateBounds = useMemo(() => {
    const minTs = Date.parse('2024-01-01');
    let maxTs = -Infinity;

    if (manifest?.globalDateRange) {
      const mMax = Date.parse(manifest.globalDateRange.maxDate);
      if (Number.isFinite(mMax)) maxTs = Math.max(maxTs, mMax);
    }

    for (const pts of Object.values(cachedSeries)) {
      for (const p of pts) {
        if (!p.isFrontier || !Number.isFinite(p.timestamp)) continue;
        if (p.timestamp > maxTs) maxTs = p.timestamp;
      }
    }

    if (!Number.isFinite(maxTs) || maxTs <= minTs) {
      return null;
    }
    return { minTs, maxTs };
  }, [manifest, cachedSeries]);

  if (loadError) {
    return (
      <main className="error-screen">
        <div className="error-brand">
          <BrandIcon size={40} className="brand-icon" />
          <h1>Frontier Benchmark Tracker</h1>
        </div>
        <p>{loadError}</p>
        <p>
          Run <code>npm run fetch-data</code> to generate the local benchmark CSVs and manifest.
        </p>
      </main>
    );
  }

  return (
    <div className="app-shell">
      <header className="top-header">
        <div className="header-inner">
          <div className="header-brand">
            <div className="header-brand-row">
              <BrandIcon size={48} className="brand-icon" />
              <div className="header-brand-text">
                <div className="brand-kicker">AI Evaluation Observatory</div>
                <h1>Frontier Benchmark Tracker</h1>
              </div>
            </div>
            <p className="header-subtitle">
              Tracking frontier model scores over time across saturated and unsaturated AI
              benchmarks for OpenAI, Anthropic, Google DeepMind, Meta, SpaceXAI, Nvidia, Amazon,
              and Thinking Machines.
            </p>
          </div>

          <div className="header-actions">
            <div className="auto-update-notice">
              <Clock size={14} aria-hidden="true" />
              <span>Data automatically updates every 4 hours</span>
            </div>
            {manifest && (
              <span className="last-updated">
                Last refreshed {formatUtcTimestamp(manifest.generatedAt)}
              </span>
            )}
          </div>
        </div>

        {manifest && (
          <div className="stats-strip" aria-label="Benchmark catalog summary">
            <div className="stat-pill">
              <Layers size={15} aria-hidden="true" />
              <strong>{visibleStats.total}</strong> Benchmarks
            </div>
            <div className="stat-pill">
              <CheckCircle2 size={15} aria-hidden="true" />
              <strong>{visibleStats.saturated}</strong> Saturated
            </div>
            <div className="stat-pill">
              <Flame size={15} aria-hidden="true" />
              <strong>{visibleStats.unsaturated}</strong> Unsaturated
            </div>
            <div className="stat-pill">
              <Database size={15} aria-hidden="true" />
              <strong>{visibleStats.withData}</strong> Live Plots (
              {visibleStats.totalPoints.toLocaleString()} pts)
            </div>
          </div>
        )}
      </header>

      <section className="controls-bar" aria-label="Filter benchmarks and labs">
        <div className="controls-primary-row">
          <div className="search-box">
            <Search size={16} className="search-icon" aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search benchmarks, creators, or domains…"
              aria-label="Search benchmarks"
            />
          </div>

          <div className="mobile-domain-select-wrap">
            <label htmlFor="mobile-domain-select" className="sr-only">
              Filter by domain category
            </label>
            <select
              id="mobile-domain-select"
              className="mobile-domain-select"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
            >
              <option value="All">
                All Domains ({allDomainsMatchCount})
              </option>
              {allCategories.map((cat) => (
                <option key={cat.name} value={cat.name}>
                  {cat.name} ({cat.total})
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            className={`mobile-filters-toggle ${mobileFiltersOpen ? 'open' : ''}`}
            aria-expanded={mobileFiltersOpen}
            aria-controls="collapsible-filters"
            onClick={() => setMobileFiltersOpen((open) => !open)}
          >
            <SlidersHorizontal size={15} aria-hidden="true" />
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span className="filter-badge" aria-label={`${activeFilterCount} active filters`}>
                {activeFilterCount}
              </span>
            )}
            {mobileFiltersOpen ? (
              <ChevronUp size={15} aria-hidden="true" />
            ) : (
              <ChevronDown size={15} aria-hidden="true" />
            )}
          </button>
        </div>

        <div
          id="collapsible-filters"
          className={`collapsible-filters ${mobileFiltersOpen ? 'is-open' : ''}`}
        >
          <div className="controls-inner">
            <div className="filter-group" role="group" aria-label="Benchmark saturation status">
              {(['All', 'Unsaturated', 'Saturated'] as StatusFilter[]).map((status) => (
                <button
                  key={status}
                  type="button"
                  className={`filter-pill ${statusFilter === status ? 'active' : ''}`}
                  aria-pressed={statusFilter === status}
                  onClick={() => setStatusFilter(status)}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>

          <div className="lab-legend-row" role="group" aria-label="Filter tracked frontier labs">
            <span className="legend-label">Frontier Labs:</span>
            {LABS.map((lab) => {
              const active = activeLabs.has(lab.id);
              return (
                <button
                  key={lab.id}
                  type="button"
                  className={`lab-toggle ${active ? 'active' : ''}`}
                  aria-pressed={active}
                  onClick={() => toggleLab(lab.id)}
                >
                  <span
                    className={`lab-swatch marker-${lab.marker}`}
                    style={{ backgroundColor: lab.cssVar }}
                    aria-hidden="true"
                  />
                  {lab.id}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <div className="workspace-layout">
        <aside className="category-sidebar" aria-label="Domain categories">
          <div className="sidebar-sticky">
            <h2 className="sidebar-heading">Domains ({allCategories.length})</h2>
            <nav className="category-nav">
              <button
                type="button"
                className={`category-nav-item ${selectedCategory === 'All' ? 'active' : ''}`}
                onClick={() => setSelectedCategory('All')}
              >
                <span>All Domains</span>
                <span className="nav-count">{allDomainsMatchCount}</span>
              </button>
              {allCategories.map((cat) => (
                <button
                  key={cat.name}
                  type="button"
                  className={`category-nav-item ${selectedCategory === cat.name ? 'active' : ''}`}
                  onClick={() => setSelectedCategory(cat.name)}
                >
                  <span className="nav-label">{cat.name}</span>
                  <span className="nav-count" title={`${cat.withData} with live plots`}>
                    {cat.total}
                  </span>
                </button>
              ))}
            </nav>
          </div>
        </aside>

        <main className="main-content">
          {!manifest ? (
            <div className="loading-state">Loading benchmark catalog…</div>
          ) : filteredGrouped.length === 0 ? (
            <div className="empty-state">
              <h2>No benchmarks match your filters</h2>
              <p>Try clearing the search query or adjusting the status and domain filters.</p>
            </div>
          ) : (
            <>
              <div className="results-summary">
                Showing <strong>{visibleCount}</strong> benchmark{visibleCount === 1 ? '' : 's'}{' '}
                across <strong>{filteredGrouped.length}</strong> domain
                {filteredGrouped.length === 1 ? '' : 's'}.
              </div>

              {filteredGrouped.map((group) => {
                const satCount = group.items.filter((i) => i.status === 'Saturated').length;
                const unsatCount = group.items.length - satCount;
                return (
                  <section
                    key={group.categoryName}
                    id={`cat-${group.slug}`}
                    className="category-section"
                    aria-labelledby={`heading-${group.slug}`}
                  >
                    <header className="category-header">
                      <div className="category-title-row">
                        <h2 id={`heading-${group.slug}`}>{group.categoryName}</h2>
                        <div className="category-badges">
                          <span className="cat-count-badge">{group.items.length} benchmarks</span>
                          {unsatCount > 0 && (
                            <span className="cat-count-badge unsat">{unsatCount} unsaturated</span>
                          )}
                          {satCount > 0 && (
                            <span className="cat-count-badge sat">{satCount} saturated</span>
                          )}
                        </div>
                      </div>
                      <p className="category-description">{group.description}</p>
                    </header>

                    <div className="benchmark-grid">
                      {group.items.map((benchmark) => (
                        <BenchmarkCard
                          key={benchmark.slug}
                          benchmark={benchmark}
                          cachedPoints={cachedSeries[benchmark.slug]}
                          activeLabs={activeLabs}
                          globalMinTs={globalDateBounds?.minTs ?? null}
                          globalMaxTs={globalDateBounds?.maxTs ?? null}
                        />
                      ))}
                    </div>
                  </section>
                );
              })}
            </>
          )}
        </main>
      </div>

      <footer className="site-footer">
        <p>
          Frontier Benchmark Tracker — Local CSV datasets stored in{' '}
          <code>data/benchmarks/*.csv</code>.
          {manifest?.attribution?.epochAi ? ` ${manifest.attribution.epochAi}` : ''}
          {manifest?.attribution?.artificialAnalysis
            ? ` ${manifest.attribution.artificialAnalysis}`
            : ''}
        </p>
      </footer>
    </div>
  );
}

export default App;
