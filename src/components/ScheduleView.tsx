import { useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Plus,
} from 'lucide-react';
import { DayOfWeek, MediaType, SeriesEntry } from '../types';
import {
  DAY_NAMES_FULL,
  DAY_NAMES_SHORT,
  extractDomain,
  formatDropTime12h,
  formatProgress,
  getTypeAccent,
} from '../utils/scheduler';
import { CoverArtwork } from './CoverArtwork';

interface ScheduleViewProps {
  series: SeriesEntry[];
  now: Date;
  onOpenSeries: (entry: SeriesEntry) => void;
  onIncrement: (id: string) => void;
  onAddNew: () => void;
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

function isSameDate(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function ScheduleView({
  series,
  now,
  onOpenSeries,
  onIncrement,
  onAddNew,
}: ScheduleViewProps) {
  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date(now));
  const [viewMonth, setViewMonth] = useState<Date>(
    () => new Date(now.getFullYear(), now.getMonth(), 1)
  );

  // Active series grouped by day of week (0..6)
  const byDayOfWeek = useMemo(() => {
    const map: Record<DayOfWeek, SeriesEntry[]> = {
      0: [],
      1: [],
      2: [],
      3: [],
      4: [],
      5: [],
      6: [],
    };
    for (const item of series) {
      if (item.status === 'Completed') continue;
      map[item.dayOfWeek].push(item);
    }
    for (let d = 0; d < 7; d++) {
      map[d as DayOfWeek].sort((a, b) => a.dropTime.localeCompare(b.dropTime));
    }
    return map;
  }, [series]);

  // 7-day strip starting on Sunday of the selected date's week
  const weekDays = useMemo(() => {
    const start = new Date(selectedDate);
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - start.getDay());
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [selectedDate]);

  // Monthly calendar cells
  const calendarCells = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstDayIndex = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: Array<{ date: Date | null }> = [];
    for (let i = 0; i < firstDayIndex; i++) {
      cells.push({ date: null });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      cells.push({ date: new Date(year, month, day) });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ date: null });
    }
    return cells;
  }, [viewMonth]);

  const selectedDayDrops = byDayOfWeek[selectedDate.getDay() as DayOfWeek];

  const handleSelectDate = (d: Date) => {
    setSelectedDate(d);
    if (
      d.getMonth() !== viewMonth.getMonth() ||
      d.getFullYear() !== viewMonth.getFullYear()
    ) {
      setViewMonth(new Date(d.getFullYear(), d.getMonth(), 1));
    }
  };

  const getMediaTypesForDay = (dayIdx: DayOfWeek): MediaType[] => {
    const entries = byDayOfWeek[dayIdx];
    const set = new Set<MediaType>();
    entries.forEach((e) => set.add(e.type));
    return Array.from(set);
  };

  return (
    <div className="space-y-6">
      {/* Header + Legend */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-heading text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Release Schedule
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Tap any day to inspect scheduled drops and launch links directly.
          </p>
        </div>

        {/* Media Type Legend */}
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-violet-400" aria-hidden="true" />
            Manhwa
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-pink-400" aria-hidden="true" />
            Manga
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-cyan-400" aria-hidden="true" />
            Anime
          </span>
        </div>
      </div>

      {/* Interactive Weekly Strip */}
      <div className="rounded-3xl border border-white/10 bg-white/5 p-4 shadow-2xl backdrop-blur-xl">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-300">
            Weekly Strip
          </span>
          <button
            type="button"
            onClick={() => handleSelectDate(new Date(now))}
            className="rounded-xl px-2.5 py-1 text-xs font-semibold text-cyan-300 transition-colors hover:bg-white/10"
          >
            Jump to Today
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1 sm:gap-2.5">
          {weekDays.map((dateObj) => {
            const isSelected = isSameDate(dateObj, selectedDate);
            const isToday = isSameDate(dateObj, now);
            const types = getMediaTypesForDay(dateObj.getDay() as DayOfWeek);

            return (
              <button
                key={dateObj.toISOString()}
                type="button"
                onClick={() => handleSelectDate(dateObj)}
                className={`flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-xl border px-1 py-1.5 transition-all sm:min-h-[72px] sm:gap-1.5 sm:rounded-2xl sm:py-2.5 ${
                  isSelected
                    ? 'border-violet-400/60 bg-gradient-to-b from-violet-500/25 to-cyan-500/20 text-white shadow-lg shadow-violet-500/15'
                    : isToday
                    ? 'border-cyan-400/40 bg-white/10 text-white'
                    : 'border-white/5 bg-white/[0.03] text-slate-300 hover:bg-white/10'
                }`}
              >
                <span className="text-[10px] font-medium text-slate-400 sm:text-[11px]">
                  {DAY_NAMES_SHORT[dateObj.getDay()]}
                </span>
                <span className="font-heading text-sm font-bold tabular-nums sm:text-base">
                  {dateObj.getDate()}
                </span>
                <div className="flex h-1.5 items-center gap-0.5 sm:h-2 sm:gap-1">
                  {types.map((t) => (
                    <span
                      key={t}
                      className={`h-1.5 w-1.5 rounded-full ${getTypeAccent(t).dot}`}
                      aria-label={t}
                    />
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Desktop 2-Column Split: Monthly Calendar + Selected Day Detail */}
      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-12 lg:items-start">
        {/* Monthly Calendar */}
        <section
          aria-label="Monthly release calendar"
          className="rounded-2xl border border-white/10 bg-white/5 p-4 shadow-2xl backdrop-blur-xl sm:rounded-3xl sm:p-5 lg:col-span-7"
        >
          <div className="mb-3 flex items-center justify-between sm:mb-4">
            <h2 className="font-heading text-base font-bold text-white sm:text-lg">
              {MONTH_NAMES[viewMonth.getMonth()]} {viewMonth.getFullYear()}
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() =>
                  setViewMonth(
                    new Date(viewMonth.getFullYear(), viewMonth.getMonth() - 1, 1)
                  )
                }
                className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-300 transition-colors hover:bg-white/10 hover:text-white sm:min-h-[40px] sm:min-w-[40px]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Next month"
                onClick={() =>
                  setViewMonth(
                    new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 1)
                  )
                }
                className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-300 transition-colors hover:bg-white/10 hover:text-white sm:min-h-[40px] sm:min-w-[40px]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mb-1.5 grid grid-cols-7 gap-1 text-center sm:mb-2">
            {DAY_NAMES_SHORT.map((d) => (
              <div
                key={d}
                className="py-1 text-[11px] font-semibold text-slate-400"
              >
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {calendarCells.map((cell, index) => {
              if (!cell.date) {
                return <div key={`empty-${index}`} className="h-10 sm:h-14" />;
              }

              const dateObj = cell.date;
              const isSelected = isSameDate(dateObj, selectedDate);
              const isToday = isSameDate(dateObj, now);
              const dayDrops = byDayOfWeek[dateObj.getDay() as DayOfWeek];
              const types = getMediaTypesForDay(dateObj.getDay() as DayOfWeek);

              return (
                <button
                  key={dateObj.toISOString()}
                  type="button"
                  onClick={() => handleSelectDate(dateObj)}
                  className={`flex h-10 flex-col items-center justify-between rounded-xl border p-1 transition-all sm:h-14 sm:rounded-2xl sm:p-1.5 ${
                    isSelected
                      ? 'border-violet-400/70 bg-violet-500/25 text-white shadow-md'
                      : isToday
                      ? 'border-cyan-400/50 bg-cyan-500/10 text-cyan-100'
                      : 'border-white/5 bg-white/[0.02] text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <span className="text-xs font-semibold tabular-nums">
                    {dateObj.getDate()}
                  </span>
                  <div className="flex items-center gap-0.5 sm:gap-1">
                    {types.map((t) => (
                      <span
                        key={t}
                        className={`h-1.5 w-1.5 rounded-full ${getTypeAccent(t).dot}`}
                      />
                    ))}
                    {dayDrops.length > 0 && types.length === 0 && (
                      <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Selected Day Schedule Breakdown */}
        <section
          aria-label="Selected day releases"
          className="rounded-2xl border border-white/10 bg-white/5 p-4 shadow-2xl backdrop-blur-xl sm:rounded-3xl sm:p-5 lg:col-span-5"
        >
          <div className="mb-3 flex items-center justify-between gap-2 sm:mb-4">
            <div>
              <h2 className="font-heading text-base font-bold text-white sm:text-lg">
                {DAY_NAMES_FULL[selectedDate.getDay()]}
              </h2>
              <p className="text-xs text-slate-400 tabular-nums">
                {MONTH_NAMES[selectedDate.getMonth()]} {selectedDate.getDate()},{' '}
                {selectedDate.getFullYear()} · {selectedDayDrops.length}{' '}
                {selectedDayDrops.length === 1 ? 'release' : 'releases'}
              </p>
            </div>
            <button
              type="button"
              onClick={onAddNew}
              className="flex min-h-[36px] items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/15 sm:min-h-[40px] whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </div>

          {selectedDayDrops.length === 0 ? (
            <div className="rounded-2xl border border-white/5 bg-white/[0.02] px-4 py-8 text-center sm:px-5 sm:py-10">
              <CalendarIcon
                className="mx-auto mb-2 h-7 w-7 text-slate-500 sm:mb-2.5 sm:h-8 sm:w-8"
                aria-hidden="true"
              />
              <p className="text-xs font-medium text-slate-300 sm:text-sm">
                No releases scheduled for {DAY_NAMES_FULL[selectedDate.getDay()]}
              </p>
              <p className="mt-1 text-[11px] text-slate-500 sm:text-xs">
                Add a series or pick a highlighted day on the calendar.
              </p>
            </div>
          ) : (
            <div className="space-y-2 sm:space-y-3">
              {selectedDayDrops.map((entry) => {
                const accent = getTypeAccent(entry.type);
                const domain = extractDomain(entry.sourceUrl);
                return (
                  <div
                    key={entry.id}
                    className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.04] p-2.5 transition-colors hover:bg-white/[0.08] sm:gap-3.5 sm:rounded-2xl sm:p-3"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenSeries(entry)}
                      aria-label={`Open ${entry.title}`}
                      className="h-14 w-10 shrink-0 overflow-hidden rounded-lg sm:h-16 sm:w-12 sm:rounded-xl"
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
                        className="line-clamp-1 text-left font-heading text-xs font-bold text-white hover:text-cyan-300 sm:text-sm"
                      >
                        {entry.title}
                      </button>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[11px] text-slate-300 sm:mt-1 sm:gap-x-2 sm:text-xs">
                        <span className={`font-semibold ${accent.text}`}>
                          {entry.type}
                        </span>
                        <span aria-hidden="true" className="text-slate-600">
                          ·
                        </span>
                        <span className="tabular-nums">{formatProgress(entry)}</span>
                      </div>
                      <div className="mt-0.5 flex items-center gap-1 text-[10px] text-slate-400 tabular-nums sm:mt-1 sm:gap-1.5 sm:text-[11px]">
                        <Clock className="h-3 w-3 text-slate-400" aria-hidden="true" />
                        <span>{formatDropTime12h(entry.dropTime)}</span>
                        <span aria-hidden="true" className="text-slate-600">
                          ·
                        </span>
                        <span className="truncate">{domain}</span>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
                      <button
                        type="button"
                        onClick={() => onIncrement(entry.id)}
                        className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg border border-white/10 bg-white/5 text-[11px] font-bold text-slate-200 tabular-nums hover:bg-white/15 sm:min-h-[38px] sm:min-w-[38px] sm:rounded-xl sm:text-xs"
                        title="Increment chapter/episode"
                      >
                        +1
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenSeries(entry)}
                        aria-label={`Launch ${entry.title}`}
                        className="flex min-h-[34px] min-w-[34px] items-center justify-center rounded-lg bg-gradient-to-r from-violet-500/80 to-cyan-500/80 text-white hover:brightness-110 sm:min-h-[38px] sm:min-w-[38px] sm:rounded-xl"
                      >
                        <ExternalLink className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
