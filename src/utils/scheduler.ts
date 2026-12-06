import { DayOfWeek, MediaType, SeriesEntry } from '../types';

export const DAY_NAMES_FULL = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

export const DAY_NAMES_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export function parseDropTime(dropTime: string): { hours: number; minutes: number } {
  const [hStr, mStr] = dropTime.split(':');
  const hours = Math.min(23, Math.max(0, Number.parseInt(hStr || '12', 10) || 0));
  const minutes = Math.min(59, Math.max(0, Number.parseInt(mStr || '0', 10) || 0));
  return { hours, minutes };
}

export function formatDropTime12h(dropTime: string): string {
  const { hours, minutes } = parseDropTime(dropTime);
  const period = hours >= 12 ? 'PM' : 'AM';
  const h12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${h12}:${String(minutes).padStart(2, '0')} ${period}`;
}

export function getUnitLabel(type: MediaType, short = true): string {
  if (type === 'Anime') {
    return short ? 'Ep.' : 'Episode';
  }
  return short ? 'Ch.' : 'Chapter';
}

export function formatProgress(entry: Pick<SeriesEntry, 'type' | 'currentNumber'>): string {
  return `${getUnitLabel(entry.type, true)} ${entry.currentNumber}`;
}

export function getTypeAccent(type: MediaType): {
  text: string;
  bgSoft: string;
  border: string;
  dot: string;
  glow: string;
  gradient: string;
} {
  switch (type) {
    case 'Manhwa':
      return {
        text: 'text-violet-300',
        bgSoft: 'bg-violet-500/15',
        border: 'border-violet-400/25',
        dot: 'bg-violet-400',
        glow: 'shadow-violet-500/20',
        gradient: 'from-violet-600/40 via-indigo-900/60 to-slate-950',
      };
    case 'Manga':
      return {
        text: 'text-pink-300',
        bgSoft: 'bg-pink-500/15',
        border: 'border-pink-400/25',
        dot: 'bg-pink-400',
        glow: 'shadow-pink-500/20',
        gradient: 'from-pink-600/40 via-rose-900/60 to-slate-950',
      };
    case 'Anime':
      return {
        text: 'text-cyan-300',
        bgSoft: 'bg-cyan-500/15',
        border: 'border-cyan-400/25',
        dot: 'bg-cyan-400',
        glow: 'shadow-cyan-500/20',
        gradient: 'from-cyan-600/40 via-sky-900/60 to-slate-950',
      };
  }
}

export function getNextDropDate(entry: SeriesEntry, now: Date = new Date()): Date {
  const { hours, minutes } = parseDropTime(entry.dropTime);
  const candidate = new Date(now);
  candidate.setHours(hours, minutes, 0, 0);

  const currentDay = now.getDay();
  let diffDays = (entry.dayOfWeek - currentDay + 7) % 7;

  if (diffDays === 0 && candidate.getTime() <= now.getTime()) {
    diffDays = 7;
  }

  candidate.setDate(candidate.getDate() + diffDays);
  return candidate;
}

export function getTodayDropDate(entry: SeriesEntry, now: Date = new Date()): Date | null {
  if (entry.dayOfWeek !== (now.getDay() as DayOfWeek)) {
    return null;
  }
  const { hours, minutes } = parseDropTime(entry.dropTime);
  const date = new Date(now);
  date.setHours(hours, minutes, 0, 0);
  return date;
}

export function getDropWindowKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDuration(ms: number): string {
  const totalMinutes = Math.max(1, Math.round(ms / 60000));
  if (totalMinutes < 60) {
    return `${totalMinutes}m`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours < 24) {
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  }
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours > 0 ? `${days}d ${remHours}h` : `${days}d`;
}

export function getRelativeDropStatus(
  entry: SeriesEntry,
  now: Date = new Date()
): {
  label: string;
  isToday: boolean;
  hasDroppedToday: boolean;
  msUntilNext: number;
} {
  const todayDrop = getTodayDropDate(entry, now);
  if (todayDrop) {
    const diffMs = todayDrop.getTime() - now.getTime();
    if (diffMs > 0) {
      return {
        label: `Drops in ${formatDuration(diffMs)}`,
        isToday: true,
        hasDroppedToday: false,
        msUntilNext: diffMs,
      };
    }
    const elapsedMs = Math.abs(diffMs);
    return {
      label: elapsedMs < 60000 ? 'Dropped just now' : `Dropped ${formatDuration(elapsedMs)} ago`,
      isToday: true,
      hasDroppedToday: true,
      msUntilNext: getNextDropDate(entry, now).getTime() - now.getTime(),
    };
  }

  const nextDrop = getNextDropDate(entry, now);
  const msUntilNext = nextDrop.getTime() - now.getTime();
  return {
    label: `Drops in ${formatDuration(msUntilNext)}`,
    isToday: false,
    hasDroppedToday: false,
    msUntilNext,
  };
}

export function sanitizeExternalUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    // Allow users who omit https:// when typing a domain like "mangadex.org/..."
    if (!trimmed.includes(' ') && trimmed.includes('.')) {
      try {
        const withProtocol = new URL(`https://${trimmed}`);
        if (withProtocol.protocol === 'https:') {
          return withProtocol.toString();
        }
      } catch {
        return null;
      }
    }
    return null;
  }
}

export function extractDomain(rawUrl: string): string {
  const clean = sanitizeExternalUrl(rawUrl);
  if (!clean) return 'Custom link';
  try {
    return new URL(clean).hostname.replace(/^www\./, '');
  } catch {
    return 'Custom link';
  }
}

const SAFE_DATA_IMAGE_REGEX =
  /^data:image\/(png|jpe?g|webp|gif|avif);base64,[A-Za-z0-9+/=]+$/i;

export function sanitizeCoverImage(rawCover: string): string | null {
  const trimmed = rawCover.trim();
  if (!trimmed) return null;
  if (SAFE_DATA_IMAGE_REGEX.test(trimmed)) {
    return trimmed;
  }
  if (trimmed.startsWith('/src/assets/')) {
    return trimmed;
  }
  return sanitizeExternalUrl(trimmed);
}

export function compressCoverImageFile(
  file: File,
  maxWidth = 360,
  maxHeight = 480
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported or corrupted image file.'));
      img.onload = () => {
        const ratio = Math.min(
          maxWidth / Math.max(1, img.width),
          maxHeight / Math.max(1, img.height),
          1
        );
        const targetW = Math.max(1, Math.round(img.width * ratio));
        const targetH = Math.max(1, Math.round(img.height * ratio));

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }

        ctx.drawImage(img, 0, 0, targetW, targetH);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

