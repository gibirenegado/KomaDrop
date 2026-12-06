import { Browser } from '@capacitor/browser';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Preferences } from '@capacitor/preferences';
import { AppSettings, SeriesEntry, WidgetSnapshot } from '../types';
import { formatDropTime12h, getUnitLabel, sanitizeExternalUrl } from '../utils/scheduler';

const WIDGET_PREFS_GROUP = 'KomaDropWidgetPrefs';
const SERIES_STORAGE_KEY = 'komadrop_series';
const SETTINGS_STORAGE_KEY = 'komadrop_settings';
const WIDGET_TODAY_KEY = 'komadrop_widget_today';

export const DEFAULT_SETTINGS: AppSettings = {
  notificationsEnabled: true,
  checkIntervalMinutes: 15,
  autoIncrementOnOpen: false,
  showCompletedInDrops: false,
};

export function buildWidgetSnapshot(
  seriesList: SeriesEntry[],
  now: Date = new Date()
): WidgetSnapshot {
  const todayDay = now.getDay();
  const todayItems = seriesList
    .filter(
      (item) =>
        (item.dayOfWeek === todayDay || item.hasNewDrop) &&
        item.status !== 'Completed'
    )
    .sort((a, b) => {
      if (a.hasNewDrop !== b.hasNewDrop) return a.hasNewDrop ? -1 : 1;
      return a.dropTime.localeCompare(b.dropTime);
    })
    .map((item) => ({
      id: item.id,
      title: item.title,
      type: item.type,
      progressLabel: `${getUnitLabel(item.type, true)} ${item.currentNumber}`,
      dropTime: formatDropTime12h(item.dropTime),
      url: item.sourceUrl,
      isUnread: item.hasNewDrop,
    }));

  return {
    updatedAt: now.toISOString(),
    unreadCount: seriesList.filter((item) => item.hasNewDrop).length,
    items: todayItems,
  };
}

export async function configurePreferencesGroup(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await Preferences.configure({ group: WIDGET_PREFS_GROUP });
  } catch {
    // Fallback silently if running in browser/web preview
  }
}

export async function loadPersistedData(): Promise<{
  series: SeriesEntry[] | null;
  settings: AppSettings;
}> {
  let rawSeries: string | null = null;
  let rawSettings: string | null = null;

  if (Capacitor.isNativePlatform()) {
    try {
      await configurePreferencesGroup();
      const sRes = await Preferences.get({ key: SERIES_STORAGE_KEY });
      const cfgRes = await Preferences.get({ key: SETTINGS_STORAGE_KEY });
      rawSeries = sRes.value;
      rawSettings = cfgRes.value;
    } catch {
      // Fall back to localStorage
    }
  }

  if (!rawSeries) {
    rawSeries = localStorage.getItem(SERIES_STORAGE_KEY);
  }
  if (!rawSettings) {
    rawSettings = localStorage.getItem(SETTINGS_STORAGE_KEY);
  }

  let parsedSeries: SeriesEntry[] | null = null;
  if (rawSeries) {
    try {
      const parsed = JSON.parse(rawSeries);
      if (Array.isArray(parsed)) {
        parsedSeries = parsed;
      }
    } catch {
      parsedSeries = null;
    }
  }

  let parsedSettings: AppSettings = { ...DEFAULT_SETTINGS };
  if (rawSettings) {
    try {
      parsedSettings = { ...DEFAULT_SETTINGS, ...JSON.parse(rawSettings) };
    } catch {
      parsedSettings = { ...DEFAULT_SETTINGS };
    }
  }

  return { series: parsedSeries, settings: parsedSettings };
}

export async function persistAllData(
  seriesList: SeriesEntry[],
  settings: AppSettings
): Promise<WidgetSnapshot> {
  const widgetSnapshot = buildWidgetSnapshot(seriesList);
  const seriesJson = JSON.stringify(seriesList);
  const settingsJson = JSON.stringify(settings);
  const widgetJson = JSON.stringify(widgetSnapshot);

  try {
    localStorage.setItem(SERIES_STORAGE_KEY, seriesJson);
    localStorage.setItem(SETTINGS_STORAGE_KEY, settingsJson);
    localStorage.setItem(WIDGET_TODAY_KEY, widgetJson);
  } catch {
    // Ignore storage quota errors
  }

  try {
    await configurePreferencesGroup();
    await Promise.all([
      Preferences.set({ key: SERIES_STORAGE_KEY, value: seriesJson }),
      Preferences.set({ key: SETTINGS_STORAGE_KEY, value: settingsJson }),
      Preferences.set({ key: WIDGET_TODAY_KEY, value: widgetJson }),
    ]);
  } catch {
    // Web fallback handled by localStorage above
  }

  return widgetSnapshot;
}

export async function openExternalUrl(rawUrl: string): Promise<boolean> {
  const safeUrl = sanitizeExternalUrl(rawUrl);
  if (!safeUrl) return false;

  if (Capacitor.isNativePlatform()) {
    try {
      await Browser.open({
        url: safeUrl,
        presentationStyle: 'fullscreen',
      });
      return true;
    } catch {
      window.open(safeUrl, '_blank', 'noopener,noreferrer');
      return true;
    }
  }

  window.open(safeUrl, '_blank', 'noopener,noreferrer');
  return true;
}

export type PermissionStateLabel = 'granted' | 'denied' | 'prompt' | 'unsupported';

export async function getNotificationPermission(): Promise<PermissionStateLabel> {
  if (Capacitor.isNativePlatform()) {
    try {
      const status = await LocalNotifications.checkPermissions();
      if (status.display === 'granted') return 'granted';
      if (status.display === 'denied') return 'denied';
      return 'prompt';
    } catch {
      return 'unsupported';
    }
  }

  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }

  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  return 'prompt';
}

export async function requestNotificationPermission(): Promise<PermissionStateLabel> {
  if (Capacitor.isNativePlatform()) {
    try {
      const status = await LocalNotifications.requestPermissions();
      if (status.display === 'granted') return 'granted';
      if (status.display === 'denied') return 'denied';
      return 'prompt';
    } catch {
      return 'unsupported';
    }
  }

  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }

  const result = await Notification.requestPermission();
  if (result === 'granted') return 'granted';
  if (result === 'denied') return 'denied';
  return 'prompt';
}

export async function triggerDropNotification(
  entry: SeriesEntry,
  targetNumber?: number
): Promise<boolean> {
  const unit = getUnitLabel(entry.type, true);
  const nextNum = targetNumber ?? entry.currentNumber + 1;
  const title = `🔥 New Drop: ${entry.title}`;
  const body = `${entry.title} ${unit} ${nextNum} is out! Tap to open.`;
  const safeUrl = sanitizeExternalUrl(entry.sourceUrl);

  if (Capacitor.isNativePlatform()) {
    try {
      const perm = await LocalNotifications.checkPermissions();
      if (perm.display !== 'granted') return false;
      const numericId = Math.abs(
        entry.id.split('').reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) | 0, 7)
      ) % 2147483000;

      await LocalNotifications.schedule({
        notifications: [
          {
            id: numericId,
            title,
            body,
            schedule: { at: new Date(Date.now() + 250) },
            extra: { url: safeUrl, seriesId: entry.id },
          },
        ],
      });
      return true;
    } catch {
      return false;
    }
  }

  if (typeof window !== 'undefined' && 'Notification' in window) {
    if (Notification.permission === 'granted') {
      const notification = new Notification(title, {
        body,
        tag: `komadrop-${entry.id}`,
      });
      notification.onclick = () => {
        window.focus();
        if (safeUrl) {
          window.open(safeUrl, '_blank', 'noopener,noreferrer');
        }
        notification.close();
      };
      return true;
    }
  }

  return false;
}

export interface LinkCheckResult {
  id: string;
  ok: boolean;
  latestNumber: number | null;
  sourceUsed: string;
  note?: string;
}

export async function checkLatestFromLinks(
  entries: SeriesEntry[]
): Promise<LinkCheckResult[]> {
  if (entries.length === 0) return [];
  // Native Capacitor webview origin is localhost/capacitor:// without Express API unless configured
  if (Capacitor.isNativePlatform()) {
    return [];
  }

  try {
    const response = await fetch('/api/check-latest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: entries.map((e) => ({
          id: e.id,
          title: e.title,
          type: e.type,
          sourceUrl: e.sourceUrl,
          currentNumber: e.currentNumber,
        })),
      }),
    });

    if (!response.ok) return [];
    const data = (await response.json()) as { results?: LinkCheckResult[] };
    return Array.isArray(data.results) ? data.results : [];
  } catch {
    return [];
  }
}

