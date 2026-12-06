import { useMemo, useState } from 'react';
import {
  ExternalLink,
  LayoutGrid,
  List,
  Minus,
  Pencil,
  Plus,
  Search,
} from 'lucide-react';
import { MediaType, SeriesEntry, SeriesStatus } from '../types';
import {
  DAY_NAMES_SHORT,
  extractDomain,
  formatDropTime12h,
  formatProgress,
  getTypeAccent,
} from '../utils/scheduler';
import { CoverArtwork } from './CoverArtwork';

interface VaultViewProps {
  series: SeriesEntry[];
  onOpenSeries: (entry: SeriesEntry) => void;
  onIncrement: (id: string) => void;
  onDecrement: (id: string) => void;
  onEdit: (entry: SeriesEntry) => void;
  onAddNew: () => void;
}

const TYPE_FILTERS: Array<'All' | MediaType> = ['All', 'Manhwa', 'Manga', 'Anime'];
const STATUS_FILTERS: Array<'All' | SeriesStatus> = [
  'All',
  'Reading',
  'Watching',
  'On Hold',
  'Completed',
];

export function VaultView({
  series,
  onOpenSeries,
  onIncrement,
  onDecrement,
  onEdit,
  onAddNew,
}: VaultViewProps) {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'All' | MediaType>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | SeriesStatus>('All');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return series
      .filter((item) => {
        if (typeFilter !== 'All' && item.type !== typeFilter) return false;
        if (statusFilter !== 'All' && item.status !== statusFilter) return false;
        if (!q) return true;
        return (
          item.title.toLowerCase().includes(q) ||
          item.sourceUrl.toLowerCase().includes(q) ||
          (item.notes || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.title.localeCompare(b.title));
  }, [series, query, typeFilter, statusFilter]);

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-heading text-xl font-extrabold tracking-tight text-white sm:text-3xl">
            Link Vault
          </h1>
          <p className="mt-0.5 text-xs text-slate-400 tabular-nums sm:mt-1 sm:text-sm">
            {series.length} saved series · One-tap links &amp; progress tracker
          </p>
        </div>

        <button
          type="button"
          onClick={onAddNew}
          className="hidden min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-violet-500 to-cyan-500 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-violet-500/20 transition-transform hover:brightness-110 active:scale-[0.98] sm:inline-flex whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          Add Series
        </button>
      </div>

      {/* Search & Controls Bar */}
      <div className="flex flex-col gap-2.5 rounded-2xl border border-white/10 bg-white/5 p-3 backdrop-blur-xl sm:gap-3 sm:rounded-3xl sm:p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search title, site domain, or notes..."
            aria-label="Search library"
            className="min-h-[40px] w-full rounded-xl border border-white/10 bg-white/5 pl-10 pr-4 text-xs text-white placeholder-slate-500 transition-colors focus:border-violet-400/60 focus:bg-white/10 focus:outline-none sm:min-h-[44px] sm:rounded-2xl sm:text-sm"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Type filter */}
          <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 p-1 sm:rounded-2xl">
            {TYPE_FILTERS.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`min-h-[32px] rounded-lg px-2.5 text-[11px] font-semibold transition-colors sm:min-h-[36px] sm:rounded-xl sm:px-3 sm:text-xs whitespace-nowrap ${
                  typeFilter === t
                    ? 'bg-white text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          {/* Status select */}
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'All' | SeriesStatus)}
            className="min-h-[38px] rounded-xl border border-white/10 bg-[#171C2C] px-3 text-xs font-semibold text-slate-200 focus:border-violet-400/60 focus:outline-none sm:min-h-[44px] sm:rounded-2xl sm:px-3.5"
          >
            {STATUS_FILTERS.map((st) => (
              <option key={st} value={st}>
                {st === 'All' ? 'All Statuses' : st}
              </option>
            ))}
          </select>

          {/* View toggle */}
          <div className="hidden items-center rounded-2xl border border-white/10 bg-white/5 p-1 sm:flex">
            <button
              type="button"
              aria-label="Grid view"
              onClick={() => setViewMode('grid')}
              className={`flex min-h-[36px] min-w-[36px] items-center justify-center rounded-xl transition-colors ${
                viewMode === 'grid'
                  ? 'bg-white/15 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="List view"
              onClick={() => setViewMode('list')}
              className={`flex min-h-[36px] min-w-[36px] items-center justify-center rounded-xl transition-colors ${
                viewMode === 'list'
                  ? 'bg-white/15 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-white/10 bg-white/5 p-8 text-center backdrop-blur-xl sm:p-10">
          <p className="font-heading text-base font-bold text-white">
            No matching series found
          </p>
          <p className="mt-1 text-xs text-slate-400 sm:text-sm">
            Try clearing your search filters or add a new series to your vault.
          </p>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          {filtered.map((entry) => {
            const accent = getTypeAccent(entry.type);
            const domain = extractDomain(entry.sourceUrl);
            return (
              <article
                key={entry.id}
                className="group flex flex-col justify-between gap-2.5 rounded-2xl border border-white/10 bg-white/5 p-2.5 shadow-xl backdrop-blur-xl transition-transform duration-200 hover:-translate-y-0.5 sm:gap-4 sm:rounded-3xl sm:p-4 sm:shadow-2xl"
              >
                <div className="flex items-center gap-3 sm:items-stretch sm:gap-4">
                  <button
                    type="button"
                    onClick={() => onOpenSeries(entry)}
                    aria-label={`Open ${entry.title}`}
                    className="h-16 w-12 shrink-0 overflow-hidden rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 sm:h-32 sm:w-24 sm:rounded-2xl"
                  >
                    <CoverArtwork
                      title={entry.title}
                      type={entry.type}
                      coverUrl={entry.coverUrl}
                      className="h-full w-full"
                    />
                  </button>

                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenSeries(entry)}
                          className="line-clamp-1 text-left font-heading text-sm font-bold leading-snug text-white hover:text-cyan-300 sm:line-clamp-2 sm:text-base"
                        >
                          {entry.title}
                        </button>
                        <button
                          type="button"
                          onClick={() => onEdit(entry)}
                          aria-label={`Edit ${entry.title}`}
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white/10 hover:text-white sm:min-h-[34px] sm:min-w-[34px] sm:rounded-xl"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-slate-300 sm:mt-1.5 sm:gap-x-2 sm:text-xs">
                        <span className={`font-semibold ${accent.text}`}>
                          {entry.type}
                        </span>
                        <span aria-hidden="true" className="text-slate-600">
                          ·
                        </span>
                        <span>{entry.status}</span>
                        <span aria-hidden="true" className="text-slate-600 sm:hidden">
                          ·
                        </span>
                        <span className="text-slate-400 tabular-nums sm:hidden">
                          {DAY_NAMES_SHORT[entry.dayOfWeek]}
                        </span>
                      </div>

                      <p className="mt-1.5 hidden text-xs text-slate-400 tabular-nums sm:block">
                        {DAY_NAMES_SHORT[entry.dayOfWeek]} · {formatDropTime12h(entry.dropTime)}
                      </p>
                      <p className="mt-0.5 hidden truncate text-[11px] text-slate-500 sm:block">
                        {domain}
                      </p>
                    </div>

                    {/* Compact inline controls on mobile */}
                    <div className="mt-1.5 flex items-center justify-between gap-2 sm:hidden">
                      <div className="flex items-center gap-0.5 rounded-lg border border-white/10 bg-white/5 p-0.5">
                        <button
                          type="button"
                          onClick={() => onDecrement(entry.id)}
                          aria-label={`Decrease ${entry.title} count`}
                          className="flex h-7 w-7 items-center justify-center rounded-md text-slate-300 hover:bg-white/10"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="px-1.5 text-[11px] font-bold text-white tabular-nums">
                          {formatProgress(entry)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onIncrement(entry.id)}
                          aria-label={`Increase ${entry.title} count`}
                          className="flex h-7 w-7 items-center justify-center rounded-md text-slate-300 hover:bg-white/10"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => onOpenSeries(entry)}
                        className="flex h-8 items-center gap-1 rounded-xl bg-white/10 px-3 text-[11px] font-semibold text-white hover:bg-white/20 whitespace-nowrap"
                      >
                        <span>Open</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Desktop card footer */}
                <div className="hidden items-center justify-between gap-2 border-t border-white/10 pt-3 sm:flex">
                  <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 p-1">
                    <button
                      type="button"
                      onClick={() => onDecrement(entry.id)}
                      aria-label={`Decrease ${entry.title} count`}
                      className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="px-2 text-xs font-bold text-white tabular-nums">
                      {formatProgress(entry)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onIncrement(entry.id)}
                      aria-label={`Increase ${entry.title} count`}
                      className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenSeries(entry)}
                    className="flex min-h-[42px] items-center gap-1.5 rounded-xl bg-white/10 px-4 text-xs font-semibold text-white transition-colors hover:bg-white/20 whitespace-nowrap"
                  >
                    <span>Open</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="divide-y divide-white/10 overflow-hidden rounded-3xl border border-white/10 bg-white/5 shadow-2xl backdrop-blur-xl">
          {filtered.map((entry) => {
            const accent = getTypeAccent(entry.type);
            const domain = extractDomain(entry.sourceUrl);
            return (
              <div
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-4 p-4 transition-colors hover:bg-white/[0.04]"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3.5">
                  <button
                    type="button"
                    onClick={() => onOpenSeries(entry)}
                    aria-label={`Open ${entry.title}`}
                    className="h-16 w-12 shrink-0 overflow-hidden rounded-xl"
                  >
                    <CoverArtwork
                      title={entry.title}
                      type={entry.type}
                      coverUrl={entry.coverUrl}
                      className="h-full w-full"
                    />
                  </button>
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => onOpenSeries(entry)}
                      className="line-clamp-1 text-left font-heading text-base font-bold text-white hover:text-cyan-300"
                    >
                      {entry.title}
                    </button>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-slate-400">
                      <span className={`font-semibold ${accent.text}`}>
                        {entry.type}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{entry.status}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {DAY_NAMES_SHORT[entry.dayOfWeek]} {formatDropTime12h(entry.dropTime)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{domain}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 p-1">
                    <button
                      type="button"
                      onClick={() => onDecrement(entry.id)}
                      aria-label={`Decrease ${entry.title} count`}
                      className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg text-slate-300 hover:bg-white/10"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="px-2 text-xs font-bold text-white tabular-nums">
                      {formatProgress(entry)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onIncrement(entry.id)}
                      aria-label={`Increase ${entry.title} count`}
                      className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg text-slate-300 hover:bg-white/10"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onEdit(entry)}
                    aria-label={`Edit ${entry.title}`}
                    className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenSeries(entry)}
                    className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-500/85 to-cyan-500/85 px-3.5 text-xs font-semibold text-white hover:brightness-110 whitespace-nowrap"
                  >
                    <span>Open</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
