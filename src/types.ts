export type MediaType = 'Manhwa' | 'Manga' | 'Anime';

export type SeriesStatus = 'Reading' | 'Watching' | 'Completed' | 'On Hold';

export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type TabId = 'drops' | 'schedule' | 'vault' | 'settings';

export interface SeriesEntry {
  id: string;
  title: string;
  type: MediaType;
  sourceUrl: string;
  dayOfWeek: DayOfWeek;
  dropTime: string; // 24h format "HH:mm"
  currentNumber: number;
  coverUrl?: string;
  status: SeriesStatus;
  hasNewDrop: boolean;
  lastNotifiedDropKey?: string;
  lastSyncedAt?: string;
  lastSyncNote?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type CheckIntervalMinutes = 5 | 15 | 30 | 60;

export interface AppSettings {
  notificationsEnabled: boolean;
  checkIntervalMinutes: CheckIntervalMinutes;
  autoIncrementOnOpen: boolean;
  showCompletedInDrops: boolean;
  lastCheckedAt?: string;
}

export interface WidgetTodayItem {
  id: string;
  title: string;
  type: MediaType;
  progressLabel: string;
  dropTime: string;
  url: string;
  isUnread: boolean;
}

export interface WidgetSnapshot {
  updatedAt: string;
  unreadCount: number;
  items: WidgetTodayItem[];
}
