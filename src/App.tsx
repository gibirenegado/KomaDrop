import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookmarkCheck,
  CalendarDays,
  ExternalLink,
  Flame,
  Plus,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { DropsView } from './components/DropsView';
import { ScheduleView } from './components/ScheduleView';
import { SeriesModal } from './components/SeriesModal';
import { SettingsWidgetView } from './components/SettingsWidgetView';
import { VaultView } from './components/VaultView';
import { createStarterSeries } from './data/starterSeries';
import {
  buildWidgetSnapshot,
  checkLatestFromLinks,
  DEFAULT_SETTINGS,
  getNotificationPermission,
  loadPersistedData,
  openExternalUrl,
  PermissionStateLabel,
  persistAllData,
  requestNotificationPermission,
  triggerDropNotification,
} from './services/capacitorBridge';
import { AppSettings, SeriesEntry, TabId, WidgetSnapshot } from './types';
import {
  getDropWindowKey,
  getTodayDropDate,
  getUnitLabel,
  sanitizeCoverImage,
  sanitizeExternalUrl,
} from './utils/scheduler';

interface ToastMessage {
  id: string;
  title: string;
  body?: string;
  actionUrl?: string;
}

const NAV_ITEMS: Array<{
  id: TabId;
  label: string;
  mobileLabel: string;
  icon: typeof Flame;
}> = [
  { id: 'drops', label: 'Drops', mobileLabel: 'Drops', icon: Flame },
  { id: 'schedule', label: 'Schedule', mobileLabel: 'Schedule', icon: CalendarDays },
  { id: 'vault', label: 'Vault', mobileLabel: 'Vault', icon: BookmarkCheck },
  {
    id: 'settings',
    label: 'Settings & Widget',
    mobileLabel: 'Settings',
    icon: SlidersHorizontal,
  },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('drops');
  const [series, setSeries] = useState<SeriesEntry[]>(() => createStarterSeries());
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [isHydrated, setIsHydrated] = useState(false);
  const [now, setNow] = useState<Date>(() => new Date());
  const [permissionState, setPermissionState] =
    useState<PermissionStateLabel>('prompt');
  const [isChecking, setIsChecking] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<SeriesEntry | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [widgetSnapshot, setWidgetSnapshot] = useState<WidgetSnapshot>(() =>
    buildWidgetSnapshot([])
  );

  const showToast = useCallback(
    (title: string, body?: string, actionUrl?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToast({ id, title, body, actionUrl });
    },
    []
  );

  // Auto-dismiss toast after 5s
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Initial load from Capacitor Preferences / localStorage
  useEffect(() => {
    let mounted = true;
    (async () => {
      const [{ series: storedSeries, settings: storedSettings }, perm] =
        await Promise.all([loadPersistedData(), getNotificationPermission()]);

      if (!mounted) return;
      const initialSeries =
        storedSeries !== null ? storedSeries : createStarterSeries();
      setSeries(initialSeries);
      setSettings(storedSettings);
      setPermissionState(perm);
      setWidgetSnapshot(buildWidgetSnapshot(initialSeries));
      setIsHydrated(true);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Persist changes to localStorage & Capacitor SharedPreferences
  useEffect(() => {
    if (!isHydrated) return;
    let active = true;
    (async () => {
      const snapshot = await persistAllData(series, settings);
      if (active) {
        setWidgetSnapshot(snapshot);
      }
    })();
    return () => {
      active = false;
    };
  }, [series, settings, isHydrated]);

  // Live minute ticker for countdowns
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 30_000);
    return () => window.clearInterval(timer);
  }, []);

  // Release evaluation + live link checker engine
  const evaluateScheduledDrops = useCallback(
    async (manualTrigger = false) => {
      const current = new Date();
      setNow(current);
      if (manualTrigger) setIsChecking(true);

      const windowKey = getDropWindowKey(current);
      const activeToCheck = series.filter((s) => s.status !== 'Completed');
      const linkResults = await checkLatestFromLinks(activeToCheck);
      const resultMap = new Map(linkResults.map((r) => [r.id, r]));

      const updatedFromLinks: Array<{ entry: SeriesEntry; newNum: number }> = [];
      const scheduledNewlyDropped: SeriesEntry[] = [];
      let blockedCount = 0;

      setSeries((prev) =>
        prev.map((entry) => {
          if (entry.status === 'Completed') return entry;

          const linkRes = resultMap.get(entry.id);
          let nextNumber = entry.currentNumber;
          let hasNew = entry.hasNewDrop;
          let lastSyncNote = entry.lastSyncNote;
          let lastSyncedAt = entry.lastSyncedAt;
          let lastNotifiedDropKey = entry.lastNotifiedDropKey;
          let changed = false;

          if (linkRes) {
            if (linkRes.ok && linkRes.latestNumber !== null) {
              lastSyncedAt = current.toISOString();
              lastSyncNote = undefined;
              if (linkRes.latestNumber > entry.currentNumber) {
                nextNumber = linkRes.latestNumber;
                hasNew = true;
                changed = true;
                updatedFromLinks.push({
                  entry: {
                    ...entry,
                    currentNumber: nextNumber,
                    hasNewDrop: true,
                    lastSyncedAt,
                  },
                  newNum: nextNumber,
                });
              }
            } else if (linkRes.note) {
              lastSyncNote = linkRes.note;
              blockedCount += 1;
            }
          }

          const todayDrop = getTodayDropDate(entry, current);
          if (
            todayDrop &&
            current.getTime() >= todayDrop.getTime() &&
            entry.lastNotifiedDropKey !== windowKey
          ) {
            hasNew = true;
            lastNotifiedDropKey = windowKey;
            changed = true;
            const scheduledEntry: SeriesEntry = {
              ...entry,
              currentNumber: nextNumber,
              hasNewDrop: true,
              lastNotifiedDropKey,
              lastSyncedAt,
              lastSyncNote,
              updatedAt: current.toISOString(),
            };
            scheduledNewlyDropped.push(scheduledEntry);
          }

          if (!changed && !linkRes) return entry;

          return {
            ...entry,
            currentNumber: nextNumber,
            hasNewDrop: hasNew,
            lastNotifiedDropKey,
            lastSyncedAt,
            lastSyncNote,
            updatedAt: changed ? current.toISOString() : entry.updatedAt,
          };
        })
      );

      setSettings((prev) => ({
        ...prev,
        lastCheckedAt: current.toISOString(),
      }));

      if (updatedFromLinks.length > 0) {
        if (settings.notificationsEnabled) {
          for (const item of updatedFromLinks) {
            await triggerDropNotification(item.entry, item.newNum);
          }
        }
        const first = updatedFromLinks[0];
        const unit = getUnitLabel(first.entry.type, true);
        showToast(
          updatedFromLinks.length === 1
            ? `Updated: ${first.entry.title}`
            : `Updated ${updatedFromLinks.length} series`,
          updatedFromLinks.length === 1
            ? `Latest from link: ${unit} ${first.newNum} is out!`
            : `Fetched latest chapters & episodes from your links.`,
          first.entry.sourceUrl
        );
      } else if (scheduledNewlyDropped.length > 0 && settings.notificationsEnabled) {
        for (const item of scheduledNewlyDropped) {
          await triggerDropNotification(item, item.currentNumber + 1);
        }
        const first = scheduledNewlyDropped[0];
        const unit = getUnitLabel(first.type, true);
        showToast(
          `New Drop: ${first.title}`,
          `${unit} ${first.currentNumber + 1} is scheduled out now!`,
          first.sourceUrl
        );
      } else if (manualTrigger) {
        const unread = series.filter((s) => s.hasNewDrop).length;
        const checkedCount = linkResults.filter((r) => r.ok).length;
        showToast(
          checkedCount > 0 ? 'Links synced — up to date' : 'Schedule checked',
          unread > 0
            ? `${unread} unread drop${unread === 1 ? '' : 's'} ready to open.${
                blockedCount > 0 ? ` (${blockedCount} protected link skipped)` : ''
              }`
            : `All tracked links match your latest saved progress.${
                blockedCount > 0 ? ` (${blockedCount} protected link skipped)` : ''
              }`
        );
      }

      if (manualTrigger) {
        window.setTimeout(() => setIsChecking(false), 300);
      }
    },
    [series, settings.notificationsEnabled, showToast]
  );

  // Periodic background drop check based on user interval
  useEffect(() => {
    if (!isHydrated) return;
    const intervalMs = settings.checkIntervalMinutes * 60 * 1000;
    const timer = window.setInterval(() => {
      void evaluateScheduledDrops(false);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isHydrated, settings.checkIntervalMinutes, evaluateScheduledDrops]);

  const handleOpenSeries = useCallback(
    async (entry: SeriesEntry) => {
      const opened = await openExternalUrl(entry.sourceUrl);
      if (!opened) {
        showToast('Invalid URL', 'Edit this series to fix its source link.');
        return;
      }

      setSeries((prev) =>
        prev.map((item) => {
          if (item.id !== entry.id) return item;
          const shouldBump = settings.autoIncrementOnOpen && item.hasNewDrop;
          return {
            ...item,
            hasNewDrop: false,
            currentNumber: shouldBump
              ? item.currentNumber + 1
              : item.currentNumber,
            updatedAt: new Date().toISOString(),
          };
        })
      );
    },
    [settings.autoIncrementOnOpen, showToast]
  );

  const handleOpenWidgetUrl = useCallback(
    async (url: string, seriesId?: string) => {
      const target = series.find((s) => s.id === seriesId);
      if (target) {
        await handleOpenSeries(target);
      } else {
        await openExternalUrl(url);
      }
    },
    [series, handleOpenSeries]
  );

  const handleIncrement = useCallback((id: string) => {
    setSeries((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              currentNumber: item.currentNumber + 1,
              hasNewDrop: false,
              updatedAt: new Date().toISOString(),
            }
          : item
      )
    );
  }, []);

  const handleDecrement = useCallback((id: string) => {
    setSeries((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              currentNumber: Math.max(0, item.currentNumber - 1),
              updatedAt: new Date().toISOString(),
            }
          : item
      )
    );
  }, []);

  const handleSaveSeries = useCallback(
    (
      data: Omit<SeriesEntry, 'id' | 'createdAt' | 'updatedAt' | 'hasNewDrop'>,
      existingId?: string
    ) => {
      const timestamp = new Date().toISOString();
      if (existingId) {
        setSeries((prev) =>
          prev.map((item) =>
            item.id === existingId
              ? { ...item, ...data, updatedAt: timestamp }
              : item
          )
        );
        showToast('Series updated', data.title);
      } else {
        const newEntry: SeriesEntry = {
          ...data,
          id: `kd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          hasNewDrop: false,
          createdAt: timestamp,
          updatedAt: timestamp,
        };
        setSeries((prev) => [newEntry, ...prev]);
        showToast('Added to Vault', data.title);
      }
    },
    [showToast]
  );

  const handleDeleteSeries = useCallback(
    (id: string) => {
      setSeries((prev) => prev.filter((item) => item.id !== id));
      showToast('Removed from Vault');
    },
    [showToast]
  );

  const handleRequestPermission = useCallback(async () => {
    const result = await requestNotificationPermission();
    setPermissionState(result);
    if (result === 'granted') {
      showToast('Notifications enabled', 'You will be alerted when drops go live.');
    } else if (result === 'denied') {
      showToast(
        'Permission blocked',
        'Enable notifications in your browser or Android app settings.'
      );
    }
  }, [showToast]);

  const handleSimulateDropAlert = useCallback(async () => {
    const target =
      series.find((s) => s.status !== 'Completed') || createStarterSeries()[0];
    if (!target) {
      showToast('Add a series first', 'Your vault is empty.');
      return;
    }

    const nextChapter = target.currentNumber + 1;
    const unit = getUnitLabel(target.type, true);

    setSeries((prev) =>
      prev.map((item) =>
        item.id === target.id
          ? {
              ...item,
              hasNewDrop: true,
              updatedAt: new Date().toISOString(),
            }
          : item
      )
    );

    let sentNativeOrWeb = false;
    if (permissionState === 'prompt') {
      const res = await requestNotificationPermission();
      setPermissionState(res);
      if (res === 'granted') {
        sentNativeOrWeb = await triggerDropNotification(target, nextChapter);
      }
    } else if (permissionState === 'granted') {
      sentNativeOrWeb = await triggerDropNotification(target, nextChapter);
    }

    showToast(
      `🔥 New Drop: ${target.title}`,
      `${target.title} ${unit} ${nextChapter} is out! Tap to open.${
        sentNativeOrWeb ? '' : ' (Preview toast)'
      }`,
      target.sourceUrl
    );
  }, [series, permissionState, showToast]);

  const handleExportJson = useCallback(() => {
    const payload = {
      app: 'KomaDrop',
      exportedAt: new Date().toISOString(),
      series,
      settings,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `komadrop-vault-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup exported', `${series.length} series saved to JSON.`);
  }, [series, settings, showToast]);

  const handleImportJson = useCallback(
    (importedList: SeriesEntry[]) => {
      const sanitized: SeriesEntry[] = [];
      for (const raw of importedList) {
        if (!raw || typeof raw.title !== 'string') continue;
        const safeUrl = sanitizeExternalUrl(String(raw.sourceUrl || ''));
        if (!safeUrl) continue;
        sanitized.push({
          id:
            typeof raw.id === 'string' && raw.id
              ? raw.id
              : `imp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title: raw.title.trim(),
          type:
            raw.type === 'Manga' || raw.type === 'Anime' ? raw.type : 'Manhwa',
          sourceUrl: safeUrl,
          dayOfWeek:
            typeof raw.dayOfWeek === 'number' &&
            raw.dayOfWeek >= 0 &&
            raw.dayOfWeek <= 6
              ? raw.dayOfWeek
              : 0,
          dropTime:
            typeof raw.dropTime === 'string' && /^\d{2}:\d{2}$/.test(raw.dropTime)
              ? raw.dropTime
              : '18:00',
          currentNumber: Number(raw.currentNumber) || 1,
          coverUrl: raw.coverUrl ? sanitizeCoverImage(raw.coverUrl) || undefined : undefined,
          status:
            raw.status === 'Watching' ||
            raw.status === 'Completed' ||
            raw.status === 'On Hold'
              ? raw.status
              : 'Reading',
          hasNewDrop: Boolean(raw.hasNewDrop),
          notes: typeof raw.notes === 'string' ? raw.notes : undefined,
          createdAt: raw.createdAt || new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      }
      if (sanitized.length > 0) {
        setSeries(sanitized);
        showToast('Vault restored', `${sanitized.length} series imported.`);
      }
    },
    [showToast]
  );

  const handleClearSampleData = useCallback(() => {
    setSeries((prev) => prev.filter((item) => !item.id.startsWith('starter-')));
    showToast('Sample data cleared');
  }, [showToast]);

  const handleRestoreSampleData = useCallback(() => {
    const samples = createStarterSeries();
    setSeries((prev) => {
      const existingIds = new Set(prev.map((p) => p.id));
      const toAdd = samples.filter((s) => !existingIds.has(s.id));
      return [...toAdd, ...prev];
    });
    showToast('Sample series restored');
  }, [showToast]);

  const unreadCount = useMemo(
    () => series.filter((item) => item.hasNewDrop).length,
    [series]
  );

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#0B0D14] text-slate-100">
      {/* Ambient Glowing Radial Orbs */}
      <div
        className="pointer-events-none fixed inset-0 overflow-hidden"
        aria-hidden="true"
      >
        <div className="absolute -left-32 -top-32 h-[420px] w-[420px] rounded-full bg-violet-600/20 blur-[120px]" />
        <div className="absolute -bottom-36 -right-24 h-[440px] w-[440px] rounded-full bg-cyan-500/15 blur-[130px]" />
      </div>

      <div className="relative mx-auto flex min-h-screen max-w-[1400px] flex-col gap-4 px-3.5 pb-24 pt-3 sm:gap-6 sm:px-6 lg:flex-row lg:gap-8 lg:px-8 lg:pb-10 lg:pt-8">
        {/* Desktop Floating Glass Sidebar */}
        <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col">
          <div className="sticky top-8 flex flex-col justify-between rounded-3xl border border-white/10 bg-white/5 p-5 shadow-2xl backdrop-blur-xl">
            <div>
              <div className="mb-6 flex items-center gap-3 px-2">
                <img
                  src="/src/assets/images/komadrop_app_icon_1796565061521.jpg"
                  alt="KomaDrop logo"
                  className="h-10 w-10 rounded-2xl border border-white/15 object-cover shadow-lg shadow-violet-500/20"
                />
                <span className="font-heading text-xl font-extrabold tracking-tight text-white">
                  KomaDrop
                </span>
              </div>

              <nav aria-label="Primary navigation" className="space-y-1.5">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      className={`relative flex min-h-[46px] w-full items-center justify-between rounded-2xl px-3.5 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap ${
                        active
                          ? 'text-white'
                          : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-100'
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="desktop-nav-active"
                          transition={{
                            type: 'spring',
                            stiffness: 380,
                            damping: 32,
                          }}
                          className="absolute inset-0 rounded-2xl border border-white/15 bg-white/10"
                        />
                      )}
                      <span className="relative z-10 flex items-center gap-3">
                        <Icon
                          className={`h-4 w-4 ${
                            active ? 'text-cyan-300' : 'text-slate-400'
                          }`}
                          aria-hidden="true"
                        />
                        <span>{item.label}</span>
                      </span>
                      {item.id === 'drops' && unreadCount > 0 && (
                        <span className="relative z-10 rounded-full bg-gradient-to-r from-violet-500 to-cyan-500 px-2 py-0.5 text-[11px] font-bold text-white tabular-nums">
                          {unreadCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="mt-8 border-t border-white/10 pt-5">
              <button
                type="button"
                onClick={() => {
                  setEditingEntry(null);
                  setModalOpen(true);
                }}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-violet-500 to-cyan-500 px-4 text-sm font-semibold text-white shadow-lg shadow-violet-500/20 transition-transform hover:brightness-110 active:scale-[0.98] whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                Add Series
              </button>
            </div>
          </div>
        </aside>

        {/* Mobile Top Brand Row (non-sticky so sticky height stays <= 15%) */}
        <header className="pt-safe flex items-center justify-between gap-4 lg:hidden">
          <div className="flex items-center gap-2.5">
            <img
              src="/src/assets/images/komadrop_app_icon_1796565061521.jpg"
              alt="KomaDrop logo"
              className="h-9 w-9 rounded-xl border border-white/15 object-cover shadow-md shadow-violet-500/20"
            />
            <span className="font-heading text-lg font-extrabold tracking-tight text-white">
              KomaDrop
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingEntry(null);
              setModalOpen(true);
            }}
            className="flex min-h-[44px] items-center gap-1.5 rounded-2xl border border-white/10 bg-white/5 px-4 text-xs font-semibold text-white backdrop-blur-xl active:scale-[0.98] whitespace-nowrap"
          >
            <Plus className="h-4 w-4 text-cyan-300" />
            Add Series
          </button>
        </header>

        {/* Main Content Viewport */}
        <main className="min-w-0 flex-1">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            >
              {activeTab === 'drops' && (
                <DropsView
                  series={series}
                  now={now}
                  showCompletedInDrops={settings.showCompletedInDrops}
                  isChecking={isChecking}
                  onCheckDrops={() => void evaluateScheduledDrops(true)}
                  onOpenSeries={(entry) => void handleOpenSeries(entry)}
                  onIncrement={handleIncrement}
                  onEdit={(entry) => {
                    setEditingEntry(entry);
                    setModalOpen(true);
                  }}
                  onAddNew={() => {
                    setEditingEntry(null);
                    setModalOpen(true);
                  }}
                />
              )}

              {activeTab === 'schedule' && (
                <ScheduleView
                  series={series}
                  now={now}
                  onOpenSeries={(entry) => void handleOpenSeries(entry)}
                  onIncrement={handleIncrement}
                  onAddNew={() => {
                    setEditingEntry(null);
                    setModalOpen(true);
                  }}
                />
              )}

              {activeTab === 'vault' && (
                <VaultView
                  series={series}
                  onOpenSeries={(entry) => void handleOpenSeries(entry)}
                  onIncrement={handleIncrement}
                  onDecrement={handleDecrement}
                  onEdit={(entry) => {
                    setEditingEntry(entry);
                    setModalOpen(true);
                  }}
                  onAddNew={() => {
                    setEditingEntry(null);
                    setModalOpen(true);
                  }}
                />
              )}

              {activeTab === 'settings' && (
                <SettingsWidgetView
                  settings={settings}
                  permissionState={permissionState}
                  widgetSnapshot={widgetSnapshot}
                  series={series}
                  onUpdateSettings={(patch) =>
                    setSettings((prev) => ({ ...prev, ...patch }))
                  }
                  onRequestPermission={() => void handleRequestPermission()}
                  onSimulateDropAlert={() => void handleSimulateDropAlert()}
                  onRefreshWidget={() => {
                    void evaluateScheduledDrops(true);
                  }}
                  onOpenUrl={(url, seriesId) =>
                    void handleOpenWidgetUrl(url, seriesId)
                  }
                  onExportJson={handleExportJson}
                  onImportJson={handleImportJson}
                  onClearSampleData={handleClearSampleData}
                  onRestoreSampleData={handleRestoreSampleData}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Mobile Floating Glass Bottom Dock */}
      <nav
        aria-label="Mobile navigation"
        className="pb-safe fixed bottom-3 left-3 right-3 z-40 rounded-3xl border border-white/15 bg-[#101422]/85 px-2 pt-1.5 shadow-2xl backdrop-blur-2xl lg:hidden"
      >
        <div className="grid grid-cols-4 gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-1 text-[11px] font-semibold transition-colors ${
                  active ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-nav-active"
                    transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                    className="absolute inset-0 rounded-2xl bg-white/10"
                  />
                )}
                <span className="relative z-10 flex items-center justify-center">
                  <Icon
                    className={`h-5 w-5 ${
                      active ? 'text-cyan-300' : 'text-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  {item.id === 'drops' && unreadCount > 0 && (
                    <span className="absolute -right-2.5 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-gradient-to-r from-violet-500 to-cyan-500 px-1 text-[9px] font-bold text-white tabular-nums">
                      {unreadCount}
                    </span>
                  )}
                </span>
                <span className="relative z-10 truncate">{item.mobileLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* In-App Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.18 }}
            role="status"
            aria-live="polite"
            className="fixed bottom-24 left-4 right-4 z-50 mx-auto max-w-md rounded-2xl border border-white/15 bg-[#13182A]/95 p-4 shadow-2xl backdrop-blur-2xl lg:bottom-6 lg:left-auto lg:right-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="font-heading text-sm font-bold text-white">
                  {toast.title}
                </p>
                {toast.body && (
                  <p className="mt-0.5 text-xs text-slate-300">{toast.body}</p>
                )}
                {toast.actionUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      void openExternalUrl(toast.actionUrl!);
                      setToast(null);
                    }}
                    className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300 hover:underline"
                  >
                    <span>Open Link</span>
                    <ExternalLink className="h-3 w-3" />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="Dismiss notification"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Add / Edit Series Modal */}
      <SeriesModal
        isOpen={modalOpen}
        editingEntry={editingEntry}
        onClose={() => {
          setModalOpen(false);
          setEditingEntry(null);
        }}
        onSave={handleSaveSeries}
        onDelete={handleDeleteSeries}
      />
    </div>
  );
}
