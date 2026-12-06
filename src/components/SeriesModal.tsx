import React, { useEffect, useRef, useState } from 'react';
import { ImagePlus, Trash2, X } from 'lucide-react';
import { DayOfWeek, MediaType, SeriesEntry, SeriesStatus } from '../types';
import {
  compressCoverImageFile,
  DAY_NAMES_SHORT,
  sanitizeCoverImage,
  sanitizeExternalUrl,
} from '../utils/scheduler';
import { CoverArtwork } from './CoverArtwork';

interface SeriesModalProps {
  isOpen: boolean;
  editingEntry: SeriesEntry | null;
  onClose: () => void;
  onSave: (
    data: Omit<SeriesEntry, 'id' | 'createdAt' | 'updatedAt' | 'hasNewDrop'>,
    existingId?: string
  ) => void;
  onDelete?: (id: string) => void;
}

const MEDIA_TYPES: MediaType[] = ['Manhwa', 'Manga', 'Anime'];
const STATUS_OPTIONS: SeriesStatus[] = ['Reading', 'Watching', 'On Hold', 'Completed'];

export function SeriesModal({
  isOpen,
  editingEntry,
  onClose,
  onSave,
  onDelete,
}: SeriesModalProps) {
  const [title, setTitle] = useState('');
  const [type, setType] = useState<MediaType>('Manhwa');
  const [sourceUrl, setSourceUrl] = useState('');
  const [dayOfWeek, setDayOfWeek] = useState<DayOfWeek>(
    new Date().getDay() as DayOfWeek
  );
  const [dropTime, setDropTime] = useState('18:00');
  const [currentNumber, setCurrentNumber] = useState('1');
  const [status, setStatus] = useState<SeriesStatus>('Reading');
  const [coverUrl, setCoverUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setConfirmDelete(false);
    if (editingEntry) {
      setTitle(editingEntry.title);
      setType(editingEntry.type);
      setSourceUrl(editingEntry.sourceUrl);
      setDayOfWeek(editingEntry.dayOfWeek);
      setDropTime(editingEntry.dropTime);
      setCurrentNumber(String(editingEntry.currentNumber));
      setStatus(editingEntry.status);
      setCoverUrl(editingEntry.coverUrl || '');
      setNotes(editingEntry.notes || '');
    } else {
      setTitle('');
      setType('Manhwa');
      setSourceUrl('');
      setDayOfWeek(new Date().getDay() as DayOfWeek);
      setDropTime('18:00');
      setCurrentNumber('1');
      setStatus('Reading');
      setCoverUrl('');
      setNotes('');
    }
  }, [isOpen, editingEntry]);

  if (!isOpen) return null;

  const handleTypeSelect = (nextType: MediaType) => {
    setType(nextType);
    if (!editingEntry) {
      setStatus(nextType === 'Anime' ? 'Watching' : 'Reading');
    }
  };

  const handleCoverFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setIsProcessingImage(true);
    try {
      const compressedDataUrl = await compressCoverImageFile(file);
      setCoverUrl(compressedDataUrl);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not process selected image.'
      );
    } finally {
      setIsProcessingImage(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Please enter a series title.');
      return;
    }

    const validSource = sanitizeExternalUrl(sourceUrl);
    if (!validSource) {
      setError('Please enter a valid http:// or https:// reader or watch URL.');
      return;
    }

    const cleanCover = coverUrl.trim() ? sanitizeCoverImage(coverUrl) : undefined;
    if (coverUrl.trim() && !cleanCover) {
      setError('Uploaded cover image is invalid.');
      return;
    }

    const parsedNum = Math.max(0, Number.parseInt(currentNumber, 10) || 0);

    onSave(
      {
        title: cleanTitle,
        type,
        sourceUrl: validSource,
        dayOfWeek,
        dropTime,
        currentNumber: parsedNum,
        status,
        coverUrl: cleanCover || undefined,
        notes: notes.trim() || undefined,
        lastNotifiedDropKey: editingEntry?.lastNotifiedDropKey,
      },
      editingEntry?.id
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-md sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="series-modal-title"
    >
      <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-t-3xl border border-white/10 bg-[#111522]/95 p-6 shadow-2xl backdrop-blur-2xl sm:rounded-3xl">
        <div className="mb-5 flex items-center justify-between gap-4">
          <h2
            id="series-modal-title"
            className="font-heading text-xl font-bold text-slate-50"
          >
            {editingEntry ? 'Edit Series' : 'Add to Link Vault'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-white/10 bg-white/5 text-slate-300 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-2xl border border-rose-400/30 bg-rose-500/15 px-4 py-3 text-sm text-rose-200"
            >
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="series-title"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              Series Title
            </label>
            <input
              id="series-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Solo Leveling: Ragnarok"
              className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder-slate-500 transition-colors focus:border-violet-400/60 focus:bg-white/10 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <span className="mb-1.5 block text-xs font-medium text-slate-300">
                Media Type
              </span>
              <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-white/10 bg-white/5 p-1">
                {MEDIA_TYPES.map((item) => {
                  const active = type === item;
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => handleTypeSelect(item)}
                      className={`min-h-[40px] rounded-xl px-2 text-xs font-semibold transition-all whitespace-nowrap ${
                        active
                          ? item === 'Manhwa'
                            ? 'bg-violet-500/30 text-violet-100 ring-1 ring-violet-400/50'
                            : item === 'Manga'
                            ? 'bg-pink-500/30 text-pink-100 ring-1 ring-pink-400/50'
                            : 'bg-cyan-500/30 text-cyan-100 ring-1 ring-cyan-400/50'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {item}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="series-status"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Status
              </label>
              <select
                id="series-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as SeriesStatus)}
                className="min-h-[48px] w-full rounded-2xl border border-white/10 bg-[#171C2C] px-4 py-2.5 text-sm text-white focus:border-violet-400/60 focus:outline-none"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="series-url"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              Source URL (MangaDex, Webtoon, Crunchyroll, or custom site)
            </label>
            <input
              id="series-url"
              type="text"
              required
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="https://mangadex.org/title/..."
              className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder-slate-500 transition-colors focus:border-violet-400/60 focus:bg-white/10 focus:outline-none"
            />
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-medium text-slate-300">
              Release Day of Week
            </span>
            <div className="grid grid-cols-7 gap-1.5">
              {DAY_NAMES_SHORT.map((dayLabel, idx) => {
                const active = dayOfWeek === idx;
                return (
                  <button
                    key={dayLabel}
                    type="button"
                    onClick={() => setDayOfWeek(idx as DayOfWeek)}
                    className={`min-h-[44px] rounded-xl border text-xs font-semibold transition-all ${
                      active
                        ? 'border-violet-400/60 bg-violet-500/25 text-white'
                        : 'border-white/10 bg-white/5 text-slate-400 hover:bg-white/10 hover:text-slate-200'
                    }`}
                  >
                    {dayLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="series-time"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Expected Drop Time
              </label>
              <input
                id="series-time"
                type="time"
                value={dropTime}
                onChange={(e) => setDropTime(e.target.value)}
                className="min-h-[46px] w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-white tabular-nums focus:border-violet-400/60 focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="series-number"
                className="mb-1.5 block text-xs font-medium text-slate-300"
              >
                Latest {type === 'Anime' ? 'Episode' : 'Chapter'}
              </label>
              <input
                id="series-number"
                type="number"
                min={0}
                value={currentNumber}
                onChange={(e) => setCurrentNumber(e.target.value)}
                className="min-h-[46px] w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-white tabular-nums focus:border-violet-400/60 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-medium text-slate-300">
              Cover Image (optional)
            </span>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingOver(true);
              }}
              onDragLeave={() => setIsDraggingOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDraggingOver(false);
                void handleCoverFile(e.dataTransfer.files?.[0]);
              }}
              className={`flex items-center gap-3.5 rounded-2xl border p-3 transition-colors ${
                isDraggingOver
                  ? 'border-cyan-400/60 bg-cyan-500/10'
                  : 'border-white/10 bg-white/5'
              }`}
            >
              <div className="h-20 w-14 shrink-0 overflow-hidden rounded-xl border border-white/10">
                <CoverArtwork
                  title={title || 'Cover Preview'}
                  type={type}
                  coverUrl={coverUrl || undefined}
                  className="h-full w-full"
                />
              </div>

              <div className="min-w-0 flex-1 space-y-2">
                <p className="text-xs text-slate-300">
                  {coverUrl
                    ? 'Custom cover image selected.'
                    : 'Upload a cover image from your device or leave blank for auto art.'}
                </p>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isProcessingImage}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 text-xs font-semibold text-white transition-colors hover:bg-white/15 disabled:opacity-60 whitespace-nowrap"
                  >
                    <ImagePlus className="h-3.5 w-3.5 text-cyan-300" />
                    <span>
                      {isProcessingImage
                        ? 'Processing...'
                        : coverUrl
                        ? 'Change Image'
                        : 'Upload Image'}
                    </span>
                  </button>

                  {coverUrl && (
                    <button
                      type="button"
                      onClick={() => setCoverUrl('')}
                      className="inline-flex min-h-[38px] items-center rounded-xl px-3 text-xs font-medium text-rose-300 transition-colors hover:bg-rose-500/15 whitespace-nowrap"
                    >
                      Remove
                    </button>
                  )}
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  aria-label="Upload series cover image"
                  onChange={(e) => {
                    void handleCoverFile(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="series-notes"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              Personal Note (optional)
            </label>
            <input
              id="series-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Arc name, scan group, or bookmark note"
              className="w-full rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder-slate-500 transition-colors focus:border-violet-400/60 focus:bg-white/10 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            {editingEntry && onDelete ? (
              confirmDelete ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onDelete(editingEntry.id);
                      onClose();
                    }}
                    className="min-h-[44px] rounded-xl border border-rose-400/40 bg-rose-500/25 px-4 py-2 text-xs font-semibold text-rose-100 transition-colors hover:bg-rose-500/40 whitespace-nowrap"
                  >
                    Confirm Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="min-h-[44px] rounded-xl px-3 py-2 text-xs font-medium text-slate-400 hover:text-white whitespace-nowrap"
                  >
                    Keep
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-medium text-rose-300 transition-colors hover:bg-rose-500/15 whitespace-nowrap"
                >
                  <Trash2 className="h-4 w-4" />
                  Remove
                </button>
              )
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] rounded-2xl border border-white/10 bg-white/5 px-5 py-2.5 text-sm font-medium text-slate-300 transition-colors hover:bg-white/10 hover:text-white whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[44px] rounded-2xl bg-gradient-to-r from-violet-500 to-cyan-500 px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-500/25 transition-transform active:scale-[0.98] whitespace-nowrap"
              >
                {editingEntry ? 'Save Changes' : 'Save Series'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
