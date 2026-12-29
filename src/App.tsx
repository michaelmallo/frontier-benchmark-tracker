import { useEffect, useMemo, useState } from 'react';
import {
  RefreshCw,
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
import type {
  BenchmarkDataPoint,
  BenchmarkManifest,
  BenchmarkStatus,
  CategoriesMap,
  FrontierCache,
  LabName,
} from './types';

type StatusFilter = 'All' | BenchmarkStatus;

export function App() {
  const [manifest, setManifest] = useState<BenchmarkManifest | null>(null);
  const [categories, setCategories] = useState<CategoriesMap>({});
  const [cachedSeries, setCachedSeries] = useState<Record<string, BenchmarkDataPoint[]>>({});
  const [loadError, setLoadError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All');
  const [onlyWithData, setOnlyWithData] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [activeLabs, setActiveLabs] = useState<Set<LabName>>(
    () => new Set(LABS.map((l) => l.id))
  );

  const [refreshNonce, setRefreshNonce] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshMessage, setRefreshMessage] = useState<string | null>(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const activeFilterCount =
    (statusFilter !== 'All' ? 1 : 0) +
    (onlyWithData ? 1 : 0) +
    (activeLabs.size < LABS.length ? 1 : 0);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch(`./data/benchmarks/manifest.json?v=${refreshNonce}`).then((r) => {
        if (!r.ok) throw new Error(`Failed to load manifest (HTTP ${r.status})`);
        return r.json() as Promise<BenchmarkManifest>;
      }),
      fetch(`./data/categories.json?v=${refreshNonce}`).then((r) => {
        if (!r.ok) throw new Error(`Failed to load categories (HTTP ${r.status})`);
        return r.json() as Promise<CategoriesMap>;
      }),
      fetch(`./data/benchmarks/frontier-cache.json?v=${refreshNonce}`)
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
  }, [refreshNonce]);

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

  const handleRefreshData = async () => {
    setIsRefreshing(true);
    setRefreshMessage(null);
    try {
      const res = await fetch('/api/refresh', { method: 'POST' });
      if (!res.ok) {
        throw new Error('Live refresh is available in local dev mode (run `npm run fetch-data`).');
      }
      setRefreshNonce((n) => n + 1);
      setRefreshMessage('Benchmark CSVs refreshed from upstream sources.');
    } catch (err) {
      setRefreshMessage(
        err instanceof Error
          ? err.message
          : 'Run `npm run fetch-data` to refresh local benchmark CSVs.'
      );
    } finally {
      setIsRefreshing(false);
    }
  };

  const allCategories = useMemo(() => {
    if (!manifest) return [];
    const counts = new Map<string, { total: number; withData: number }>();
    for (const b of manifest.benchmarks) {
      const curr = counts.get(b.category) || { total: 0, withData: 0 };
      curr.total++;
      if (b.dataAvailable) curr.withData++;
      counts.set(b.category, curr);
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
  }, [manifest, categories]);

  const filteredGrouped = useMemo(() => {
    if (!manifest) return [];
    const q = searchQuery.trim().toLowerCase();

    const filtered = manifest.benchmarks.filter((b) => {
      if (statusFilter !== 'All' && b.status !== statusFilter) return false;
      if (onlyWithData && !b.dataAvailable) return false;
      if (selectedCategory !== 'All' && b.category !== selectedCategory) return false;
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
  }, [manifest, categories, searchQuery, statusFilter, onlyWithData, selectedCategory]);

  const visibleCount = useMemo(
    () => filteredGrouped.reduce((acc, g) => acc + g.items.length, 0),
    [filteredGrouped]
  );

  if (loadError) {
    return (
      <main className="error-screen">
        <h1>Frontier Benchmark Tracker</h1>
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
            <div className="brand-kicker">AI Evaluation Observatory</div>
            <h1>Frontier Benchmark Tracker</h1>
            <p className="header-subtitle">
              Tracking frontier model scores over time across saturated and unsaturated AI
              benchmarks for OpenAI, Anthropic, Google DeepMind, Meta, and SpaceXAI.
            </p>
          </div>

          <div className="header-actions">
            <button
              type="button"
              className="refresh-button"
              onClick={handleRefreshData}
              disabled={isRefreshing}
            >
              <RefreshCw size={15} className={isRefreshing ? 'spin' : ''} aria-hidden="true" />
              {isRefreshing ? 'Refreshing CSVs…' : 'Refresh Data'}
            </button>
            {manifest && (
              <span className="last-updated">
                Updated {new Date(manifest.generatedAt).toLocaleDateString('en-US', {
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric',
                })}
              </span>
            )}
          </div>
        </div>

        {refreshMessage && (
          <div className="refresh-banner" role="status">
            {refreshMessage}
          </div>
        )}

        {manifest && (
          <div className="stats-strip" aria-label="Benchmark catalog summary">
            <div className="stat-pill">
              <Layers size={15} aria-hidden="true" />
              <strong>{manifest.summary.totalBenchmarks}</strong> Benchmarks
            </div>
            <div className="stat-pill">
              <CheckCircle2 size={15} aria-hidden="true" />
              <strong>{manifest.summary.saturatedCount}</strong> Saturated
            </div>
            <div className="stat-pill">
              <Flame size={15} aria-hidden="true" />
              <strong>{manifest.summary.unsaturatedCount}</strong> Unsaturated
            </div>
            <div className="stat-pill">
              <Database size={15} aria-hidden="true" />
              <strong>{manifest.summary.benchmarksWithData}</strong> Live Plots (
              {manifest.summary.totalDataPoints.toLocaleString()} pts)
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
                All Domains ({manifest?.summary.totalBenchmarks ?? 0})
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

            <label className="data-toggle">
              <input
                type="checkbox"
                checked={onlyWithData}
                onChange={(e) => setOnlyWithData(e.target.checked)}
              />
              <span>Plots with data only</span>
            </label>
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
                <span className="nav-count">{manifest?.summary.totalBenchmarks ?? 0}</span>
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
              <p>Try clearing the search query or turning off "Plots with data only".</p>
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
                          refreshNonce={refreshNonce}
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
