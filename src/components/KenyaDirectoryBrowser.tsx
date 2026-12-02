import React, { useMemo, useState } from 'react';
import { CheckCircle2, ChevronRight, MapPin, Search } from 'lucide-react';
import {
  KENYA_COUNTIES,
  TOTAL_CONSTITUENCIES,
  TOTAL_COUNTIES,
  TOTAL_WARDS,
} from '../data/kenyaAdminDirectory';

interface KenyaDirectoryBrowserProps {
  activeConstituencyId: string;
  onSelectConstituency: (constituencyId: string) => void;
}

const REGIONS = [
  'All Regions',
  'Coast',
  'North Eastern',
  'Eastern',
  'Central',
  'Rift Valley',
  'Western',
  'Nyanza',
  'Nairobi',
] as const;

export const KenyaDirectoryBrowser: React.FC<KenyaDirectoryBrowserProps> = ({
  activeConstituencyId,
  onSelectConstituency,
}) => {
  const [regionFilter, setRegionFilter] = useState<string>('All Regions');
  const [selectedCountySlug, setSelectedCountySlug] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedConstId, setExpandedConstId] = useState<string>(activeConstituencyId);

  const filteredData = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const out: {
      countyCode: number;
      countyName: string;
      countyDisplay: string;
      countySlug: string;
      region: string;
      constituencyId: string;
      constituencyName: string;
      estVoters: number;
      wards: { code: number; slug: string; name: string }[];
      matchedWardHit: boolean;
    }[] = [];

    for (const county of KENYA_COUNTIES) {
      if (regionFilter !== 'All Regions' && county.region !== regionFilter) continue;
      if (selectedCountySlug !== 'all' && county.slug !== selectedCountySlug) continue;

      const countyHit =
        q.length > 0 &&
        (county.name.toLowerCase().includes(q) ||
          county.displayName.toLowerCase().includes(q) ||
          county.capital.toLowerCase().includes(q));

      for (const con of county.constituencies) {
        const constHit = q.length > 0 && con.name.toLowerCase().includes(q);
        const wardHits =
          q.length > 0 && con.wards.some((w) => w.name.toLowerCase().includes(q));

        if (q.length === 0 || countyHit || constHit || wardHits) {
          out.push({
            countyCode: county.code,
            countyName: county.name,
            countyDisplay: county.displayName,
            countySlug: county.slug,
            region: county.region,
            constituencyId: con.id,
            constituencyName: con.name,
            estVoters: con.estVoters,
            wards: con.wards,
            matchedWardHit: Boolean(wardHits),
          });
        }
      }
    }
    return out;
  }, [regionFilter, selectedCountySlug, searchQuery]);

  const matchingWardsCount = useMemo(
    () => filteredData.reduce((s, r) => s + r.wards.length, 0),
    [filteredData]
  );

  const visibleRows = filteredData.slice(0, 60);

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-xs space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            National IEBC Administrative Directory ({TOTAL_COUNTIES} Counties · {TOTAL_CONSTITUENCIES} Constituencies · {TOTAL_WARDS.toLocaleString()} Wards)
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Browse or search any Kenyan county, constituency, or ward to load its official ward roster, Cochran sampling targets, and Kobo XLSForm immediately.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center shrink-0">
          <div className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <p className="text-[10px] text-slate-500">Counties</p>
            <p className="text-sm font-mono tabular-nums font-bold text-slate-900 dark:text-white">
              {TOTAL_COUNTIES}
            </p>
          </div>
          <div className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <p className="text-[10px] text-slate-500">Constituencies</p>
            <p className="text-sm font-mono tabular-nums font-bold text-blue-700 dark:text-blue-400">
              {TOTAL_CONSTITUENCIES}
            </p>
          </div>
          <div className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <p className="text-[10px] text-slate-500">Official Wards</p>
            <p className="text-sm font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
              {TOTAL_WARDS.toLocaleString()}
            </p>
          </div>
        </div>
      </div>

      {/* Filter Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 text-xs">
        <div className="lg:col-span-5 relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search any county, constituency, or ward (e.g. Kawangware, Eldoret, Nyali)..."
            className="w-full pl-8 pr-3 py-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="lg:col-span-3">
          <select
            aria-label="Filter directory by region"
            value={regionFilter}
            onChange={(e) => {
              setRegionFilter(e.target.value);
              setSelectedCountySlug('all');
            }}
            className="w-full px-3 py-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          >
            {REGIONS.map((reg) => (
              <option key={reg} value={reg}>
                {reg}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-4">
          <select
            aria-label="Filter directory by county"
            value={selectedCountySlug}
            onChange={(e) => setSelectedCountySlug(e.target.value)}
            className="w-full px-3 py-2 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          >
            <option value="all">All 47 Counties</option>
            {KENYA_COUNTIES.filter(
              (c) => regionFilter === 'All Regions' || c.region === regionFilter
            ).map((c) => (
              <option key={c.slug} value={c.slug}>
                {String(c.code).padStart(2, '0')}. {c.name} ({c.constituencies.length} const ·{' '}
                {c.constituencies.reduce((s, x) => s + x.wards.length, 0)} wards)
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <span>
          Showing <strong className="text-slate-900 dark:text-slate-100 font-mono tabular-nums">{filteredData.length}</strong>{' '}
          constituencies &{' '}
          <strong className="text-slate-900 dark:text-slate-100 font-mono tabular-nums">
            {matchingWardsCount.toLocaleString()}
          </strong>{' '}
          wards
          {filteredData.length > 60 ? ' (rendering top 60 matches — refine search or county filter to narrow)' : ''}
        </span>
        {(searchQuery || selectedCountySlug !== 'all' || regionFilter !== 'All Regions') && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedCountySlug('all');
              setRegionFilter('All Regions');
            }}
            className="text-blue-700 dark:text-blue-400 font-medium hover:underline"
          >
            Reset Filters
          </button>
        )}
      </div>

      {/* Constituencies & Official Wards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {visibleRows.map((item) => {
          const isCurrent = item.constituencyId === activeConstituencyId;
          const isExpanded =
            expandedConstId === item.constituencyId || item.matchedWardHit || visibleRows.length <= 12;
          const q = searchQuery.trim().toLowerCase();

          return (
            <div
              key={item.constituencyId}
              className={`border rounded-lg p-4 transition-colors space-y-3 ${
                isCurrent
                  ? 'border-blue-600 bg-blue-50/40 dark:bg-blue-950/20'
                  : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" />
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {item.constituencyName}
                    </h3>
                    {isCurrent && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="w-3 h-3" /> Active
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {String(item.countyCode).padStart(2, '0')}. {item.countyDisplay} · {item.region} · Est.{' '}
                    <span className="font-mono tabular-nums">{item.estVoters.toLocaleString()}</span> voters
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedConstId(
                        expandedConstId === item.constituencyId ? '' : item.constituencyId
                      )
                    }
                    className="px-2.5 py-1.5 text-[11px] font-medium rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    {item.wards.length} Wards
                  </button>
                  {!isCurrent && (
                    <button
                      type="button"
                      onClick={() => onSelectConstituency(item.constituencyId)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-medium rounded bg-slate-900 hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white whitespace-nowrap"
                    >
                      <span>Load</span>
                      <ChevronRight className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              {isExpanded && (
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                  <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                    Official IEBC County Assembly Wards ({item.wards.length}):
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {item.wards.map((w) => {
                      const wardMatches = q.length > 0 && w.name.toLowerCase().includes(q);
                      return (
                        <span
                          key={`${item.constituencyId}-${w.code}`}
                          className={`px-2 py-0.5 text-[11px] rounded border ${
                            wardMatches
                              ? 'border-blue-500 bg-blue-100 dark:bg-blue-900/50 text-blue-900 dark:text-blue-100 font-semibold'
                              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {w.name}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
