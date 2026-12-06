import { useMemo, useState } from 'react';
import {
  Clock,
  ExternalLink,
  Flame,
  Pencil,
  Plus,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { MediaType, SeriesEntry } from '../types';
import {
  DAY_NAMES_SHORT,
  extractDomain,
  formatDropTime12h,
  formatProgress,
  getRelativeDropStatus,
  getTypeAccent,
} from '../utils/scheduler';
import { CoverArtwork } from './CoverArtwork';

interface DropsViewProps {
  series: SeriesEntry[];
  now: Date;
  showCompletedInDrops: boolean;
  isChecking: boolean;
  onCheckDrops: () => void;
  onOpenSeries: (entry: SeriesEntry) => void;
  onIncrement: (id: string) => void;
  onEdit: (entry: SeriesEntry) => void;
  onAddNew: () => void;
}

const FILTERS: Array<'All' | MediaType> = ['All', 'Manhwa', 'Manga', 'Anime'];

export function DropsView({
  series,
  now,
  showCompletedInDrops,
  isChecking,
  onCheckDrops,
  onOpenSeries,
  onIncrement,
  onEdit,
  onAddNew,
}: DropsViewProps) {
  const [filter, setFilter] = useState<'All' | MediaType>('All');

  const activeSeries = useMemo(() => {
    return series.filter((item) => {
      if (!showCompletedInDrops && item.status === 'Completed') return false;
      if (filter !== 'All' && item.type !== filter) return false;
      return true;
    });
  }, [series, filter, showCompletedInDrops]);

  const { todayAndUnread, upcoming } = useMemo(() => {
    const todayList: SeriesEntry[] = [];
    const upcomingList: SeriesEntry[] = [];

    for (const item of activeSeries) {
      const rel = getRelativeDropStatus(item, now);
      if (rel.isToday || item.hasNewDrop) {
        todayList.push(item);
      } else {
        upcomingList.push(item);
      }
    }

    todayList.sort((a, b) => {
      if (a.hasNewDrop !== b.hasNewDrop) return a.hasNewDrop ? -1 : 1;
      return a.dropTime.localeCompare(b.dropTime);
    });

    upcomingList.sort((a, b) => {
      const relA = getRelativeDropStatus(a, now).msUntilNext;
      const relB = getRelativeDropStatus(b, now).msUntilNext;
      return relA - relB;
    });

    return { todayAndUnread: todayList, upcoming: upcomingList };
  }, [activeSeries, now]);

  const unreadCount = series.filter((s) => s.hasNewDrop).length;

  return (
    <div className="space-y-4 sm:space-y-7">
      {/* Header & Refresh Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-heading text-xl font-extrabold tracking-tight text-white sm:text-3xl">
            Today&apos;s Drops
          </h1>
          <p className="mt-0.5 text-xs text-slate-400 sm:mt-1 sm:text-sm">
            {unreadCount > 0
              ? `${unreadCount} fresh release${unreadCount === 1 ? '' : 's'} waiting in your vault.`
              : 'All caught up with today’s scheduled releases.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCheckDrops}
            disabled={isChecking}
            className="flex min-h-[38px] flex-1 items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-3.5 py-1.5 text-xs font-semibold text-slate-200 backdrop-blur-xl transition-all hover:bg-white/10 active:scale-[0.98] disabled:opacity-60 sm:min-h-[44px] sm:flex-initial sm:px-4 sm:text-sm whitespace-nowrap shrink-0"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 text-cyan-300 sm:h-4 sm:w-4 ${
                isChecking ? 'animate-spin' : ''
              }`}
            />
            <span>{isChecking ? 'Syncing Links...' : 'Refresh Drops'}</span>
          </button>

          <button
            type="button"
            onClick={onAddNew}
            className="hidden min-h-[44px] items-center gap-2 rounded-2xl bg-gradient-to-r from-violet-500 to-cyan-500 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-violet-500/20 transition-transform hover:brightness-110 active:scale-[0.98] sm:flex whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            Add Series
          </button>
        </div>
      </div>

      {/* Quick Filter Pills */}
      <div
        className="flex flex-wrap items-center gap-1.5 sm:gap-2"
        role="tablist"
        aria-label="Filter releases by media type"
      >
        {FILTERS.map((item) => {
          const active = filter === item;
          return (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(item)}
              className={`min-h-[34px] rounded-full px-3.5 py-1 text-xs font-semibold transition-all sm:min-h-[40px] sm:px-4 sm:py-1.5 whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-white text-slate-950 shadow-md'
                  : 'border border-white/10 bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              {item}
            </button>
          );
        })}
      </div>

      {/* Empty State */}
      {activeSeries.length === 0 ? (
        <div className="rounded-3xl border border-white/10 bg-white/5 p-8 text-center backdrop-blur-xl sm:p-10">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-violet-300">
            <Sparkles className="h-5 w-5" />
          </div>
          <h2 className="font-heading text-base font-bold text-white sm:text-lg">
            No series in this view yet
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-slate-400 sm:text-sm">
            Add your favorite Manhwa, Manga, or Anime links to track drop countdowns and launch chapters in one tap.
          </p>
          <button
            type="button"
            onClick={onAddNew}
            className="mt-4 inline-flex min-h-[42px] items-center gap-2 rounded-2xl bg-gradient-to-r from-violet-500 to-cyan-500 px-5 py-2 text-xs font-semibold text-white shadow-lg shadow-violet-500/20 sm:text-sm"
          >
            <Plus className="h-4 w-4" />
            Add First Series
          </button>
        </div>
      ) : (
        <>
          {/* Dropping Today / Unread Highlights */}
          <section aria-labelledby="dropping-today-heading" className="space-y-2.5 sm:space-y-4">
            <div className="flex items-center justify-between">
              <h2
                id="dropping-today-heading"
                className="font-heading text-sm font-bold text-slate-100 sm:text-lg"
              >
                Dropping Today &amp; Unread
              </h2>
              <span className="text-xs font-medium text-slate-400 tabular-nums">
                {todayAndUnread.length} {todayAndUnread.length === 1 ? 'title' : 'titles'}
              </span>
            </div>

            {todayAndUnread.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-5 text-xs text-slate-400 sm:rounded-3xl sm:px-6 sm:py-7 sm:text-sm">
                No drops scheduled for today in this filter. Check upcoming releases below or switch to the Schedule tab.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 sm:gap-4 md:grid-cols-2">
                {todayAndUnread.map((entry) => {
                  const accent = getTypeAccent(entry.type);
                  const rel = getRelativeDropStatus(entry, now);
                  const domain = extractDomain(entry.sourceUrl);

                  return (
                    <article
                      key={entry.id}
                      className="group relative flex flex-row items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-2.5 shadow-xl backdrop-blur-xl transition-transform duration-200 hover:-translate-y-0.5 sm:items-stretch sm:gap-4 sm:rounded-3xl sm:p-5 sm:shadow-2xl"
                    >
                      {/* Compact cover on mobile, taller cover on sm+ */}
                      <button
                        type="button"
                        onClick={() => onOpenSeries(entry)}
                        aria-label={`Open ${entry.title}`}
                        className="relative h-20 w-14 shrink-0 overflow-hidden rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 sm:h-auto sm:w-28 sm:rounded-2xl md:w-32"
                      >
                        <CoverArtwork
                          title={entry.title}
                          type={entry.type}
                          coverUrl={entry.coverUrl}
                          className="h-full w-full"
                        />
                        {entry.hasNewDrop && (
                          <span className="absolute left-1 top-1 inline-flex items-center gap-0.5 rounded-full bg-gradient-to-r from-violet-500 to-cyan-500 px-1.5 py-0.5 text-[9px] font-bold text-white shadow-md sm:left-2.5 sm:top-2.5 sm:gap-1 sm:px-2.5 sm:py-1 sm:text-[11px]">
                            <Flame className="h-2.5 w-2.5 sm:h-3 sm:w-3" aria-hidden="true" />
                            <span className="sm:hidden">NEW</span>
                            <span className="hidden sm:inline">New Drop!</span>
                          </span>
                        )}
                      </button>

                      {/* Card Details */}
                      <div className="flex min-w-0 flex-1 flex-col justify-between gap-1.5 sm:gap-3">
                        <div>
                          <div className="flex items-start justify-between gap-1.5">
                            <button
                              type="button"
                              onClick={() => onOpenSeries(entry)}
                              className="line-clamp-1 text-left font-heading text-sm font-bold leading-snug text-white transition-colors hover:text-cyan-300 focus-visible:outline-none focus-visible:underline sm:line-clamp-2 sm:text-lg"
                            >
                              {entry.title}
                            </button>
                            <button
                              type="button"
                              onClick={() => onEdit(entry)}
                              aria-label={`Edit ${entry.title}`}
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white/10 hover:text-white sm:min-h-[32px] sm:w-auto sm:px-2"
                            >
                              <Pencil className="h-3.5 w-3.5 sm:hidden" />
                              <span className="hidden text-xs font-medium sm:inline">
                                Edit
                              </span>
                            </button>
                          </div>

                          {/* Metadata */}
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-slate-300 sm:mt-1.5 sm:gap-x-2 sm:text-xs">
                            <span className={`font-semibold ${accent.text}`}>
                              {entry.type}
                            </span>
                            <span aria-hidden="true" className="text-slate-600">
                              ·
                            </span>
                            <span className="font-semibold text-slate-100 tabular-nums">
                              {formatProgress(entry)}
                            </span>
                            <span
                              aria-hidden="true"
                              className="hidden text-slate-600 sm:inline"
                            >
                              ·
                            </span>
                            <span className="hidden truncate text-slate-400 sm:inline">
                              {domain}
                            </span>
                          </div>

                          <div className="mt-1 flex items-center gap-1 text-[11px] text-slate-400 tabular-nums sm:mt-2 sm:gap-1.5 sm:text-xs">
                            <Clock className="h-3 w-3 shrink-0 text-cyan-300 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                            <span className="truncate">{rel.label}</span>
                            <span className="hidden text-slate-600 sm:inline" aria-hidden="true">
                              ·
                            </span>
                            <span className="hidden text-slate-400 sm:inline">
                              {DAY_NAMES_SHORT[entry.dayOfWeek]} {formatDropTime12h(entry.dropTime)}
                            </span>
                          </div>

                          {entry.notes && (
                            <p className="mt-1.5 hidden line-clamp-1 text-xs text-slate-400 sm:block">
                              {entry.notes}
                            </p>
                          )}
                        </div>

                        {/* Actions */}
                        <div className="flex items-center gap-1.5 pt-0.5 sm:gap-2 sm:pt-1">
                          <button
                            type="button"
                            onClick={() => onOpenSeries(entry)}
                            className="flex min-h-[34px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-500/90 to-cyan-500/90 px-3 py-1 text-[11px] font-bold text-white shadow-md shadow-violet-500/15 transition-all hover:brightness-110 active:scale-[0.98] sm:min-h-[44px] sm:rounded-2xl sm:px-4 sm:py-2 sm:text-xs whitespace-nowrap"
                          >
                            <span>{entry.type === 'Anime' ? 'Watch' : 'Read'}</span>
                            <span className="hidden sm:inline">Now</span>
                            <ExternalLink className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                          </button>

                          <button
                            type="button"
                            onClick={() => onIncrement(entry.id)}
                            title="Increment chapter/episode by 1"
                            className="flex min-h-[34px] min-w-[42px] items-center justify-center rounded-xl border border-white/10 bg-white/5 px-2.5 text-[11px] font-bold text-slate-100 tabular-nums transition-colors hover:bg-white/15 active:scale-[0.96] sm:min-h-[44px] sm:min-w-[52px] sm:rounded-2xl sm:px-3 sm:text-xs whitespace-nowrap"
                          >
                            +1
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Upcoming This Week */}
          {upcoming.length > 0 && (
            <section aria-labelledby="upcoming-drops-heading" className="space-y-2.5 sm:space-y-4">
              <div className="flex items-center justify-between">
                <h2
                  id="upcoming-drops-heading"
                  className="font-heading text-sm font-bold text-slate-100 sm:text-lg"
                >
                  Upcoming Next
                </h2>
                <span className="text-xs font-medium text-slate-400 tabular-nums">
                  {upcoming.length} scheduled
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
                {upcoming.map((entry) => {
                  const accent = getTypeAccent(entry.type);
                  const rel = getRelativeDropStatus(entry, now);
                  const domain = extractDomain(entry.sourceUrl);

                  return (
                    <article
                      key={entry.id}
                      className="group flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-2.5 shadow-xl backdrop-blur-xl transition-transform duration-200 hover:-translate-y-0.5 sm:items-stretch sm:gap-4 sm:rounded-3xl sm:p-4 sm:shadow-2xl"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenSeries(entry)}
                        aria-label={`Open ${entry.title}`}
                        className="h-16 w-12 shrink-0 overflow-hidden rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 sm:h-28 sm:w-20 sm:rounded-2xl"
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
                          <button
                            type="button"
                            onClick={() => onOpenSeries(entry)}
                            className="line-clamp-1 text-left font-heading text-sm font-bold text-white transition-colors hover:text-cyan-300 sm:text-base"
                          >
                            {entry.title}
                          </button>

                          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-300 sm:mt-1 sm:text-xs">
                            <span className={`font-semibold ${accent.text}`}>
                              {entry.type}
                            </span>
                            <span aria-hidden="true" className="text-slate-600">
                              ·
                            </span>
                            <span className="tabular-nums">{formatProgress(entry)}</span>
                          </div>

                          <p className="mt-0.5 truncate text-[11px] text-slate-400 tabular-nums sm:mt-1.5 sm:text-xs">
                            {DAY_NAMES_SHORT[entry.dayOfWeek]} {formatDropTime12h(entry.dropTime)} · {rel.label}
                          </p>
                          <p className="mt-0.5 hidden truncate text-[11px] text-slate-500 sm:block">
                            {domain}
                          </p>
                        </div>

                        <div className="mt-1.5 flex items-center gap-1.5 sm:mt-2 sm:gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenSeries(entry)}
                            className="flex min-h-[32px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 text-[11px] font-semibold text-slate-100 transition-colors hover:bg-white/15 sm:min-h-[38px] sm:text-xs whitespace-nowrap"
                          >
                            <span>Open</span>
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onIncrement(entry.id)}
                            className="flex min-h-[32px] min-w-[40px] items-center justify-center rounded-xl border border-white/10 bg-white/5 px-2 text-[11px] font-semibold text-slate-200 tabular-nums transition-colors hover:bg-white/15 sm:min-h-[38px] sm:min-w-[44px] sm:px-2.5 sm:text-xs"
                          >
                            +1
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
