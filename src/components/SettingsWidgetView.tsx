import React, { useRef, useState } from 'react';
import {
  Bell,
  BellRing,
  Download,
  ExternalLink,
  RefreshCw,
  RotateCcw,
  Smartphone,
  Trash2,
  Upload,
} from 'lucide-react';
import { PermissionStateLabel } from '../services/capacitorBridge';
import {
  AppSettings,
  CheckIntervalMinutes,
  SeriesEntry,
  WidgetSnapshot,
} from '../types';
import { getTypeAccent } from '../utils/scheduler';

interface SettingsWidgetViewProps {
  settings: AppSettings;
  permissionState: PermissionStateLabel;
  widgetSnapshot: WidgetSnapshot;
  series: SeriesEntry[];
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onRequestPermission: () => void;
  onSimulateDropAlert: () => void;
  onRefreshWidget: () => void;
  onOpenUrl: (url: string, seriesId?: string) => void;
  onExportJson: () => void;
  onImportJson: (entries: SeriesEntry[]) => void;
  onClearSampleData: () => void;
  onRestoreSampleData: () => void;
}

const INTERVAL_OPTIONS: CheckIntervalMinutes[] = [5, 15, 30, 60];

export function SettingsWidgetView({
  settings,
  permissionState,
  widgetSnapshot,
  series,
  onUpdateSettings,
  onRequestPermission,
  onSimulateDropAlert,
  onRefreshWidget,
  onOpenUrl,
  onExportJson,
  onImportJson,
  onClearSampleData,
  onRestoreSampleData,
}: SettingsWidgetViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importFeedback, setImportFeedback] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const list = Array.isArray(parsed)
          ? parsed
          : Array.isArray(parsed?.series)
          ? parsed.series
          : null;
        if (!list) {
          setImportFeedback('Invalid backup file format.');
          return;
        }
        onImportJson(list);
        setImportFeedback(`Imported ${list.length} series into your vault.`);
      } catch {
        setImportFeedback('Could not read JSON file.');
      } finally {
        e.target.value = '';
      }
    };
    reader.readAsText(file);
  };

  const hasSampleItems = series.some((s) => s.id.startsWith('starter-'));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-heading text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
          Settings &amp; Android Widget
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Manage drop notifications, vault backups, and preview your Android Home Screen widget.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Notification & Backup Controls */}
        <div className="space-y-6 lg:col-span-7">
          {/* Notifications Card */}
          <section className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-2xl backdrop-blur-xl">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-violet-400/30 bg-violet-500/15 text-violet-300">
                  <Bell className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-heading text-lg font-bold text-white">
                    Drop Notifications
                  </h2>
                  <p className="text-xs text-slate-400">
                    Permission:{' '}
                    <span className="font-semibold text-slate-200">
                      {permissionState === 'granted'
                        ? 'Allowed'
                        : permissionState === 'denied'
                        ? 'Blocked in browser/OS'
                        : permissionState === 'prompt'
                        ? 'Not requested yet'
                        : 'Browser unsupported'}
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {permissionState !== 'granted' && permissionState !== 'unsupported' && (
                  <button
                    type="button"
                    onClick={onRequestPermission}
                    className="min-h-[42px] rounded-2xl border border-violet-400/40 bg-violet-500/20 px-4 text-xs font-semibold text-violet-100 transition-colors hover:bg-violet-500/30 whitespace-nowrap"
                  >
                    Enable Permission
                  </button>
                )}

                <button
                  type="button"
                  onClick={onSimulateDropAlert}
                  className="flex min-h-[42px] items-center gap-2 rounded-2xl bg-gradient-to-r from-violet-500 to-cyan-500 px-4 text-xs font-semibold text-white shadow-lg shadow-violet-500/20 transition-transform hover:brightness-110 active:scale-[0.98] whitespace-nowrap"
                >
                  <BellRing className="h-4 w-4" />
                  Simulate Drop Alert
                </button>
              </div>
            </div>

            <div className="mt-6 space-y-4 border-t border-white/10 pt-5">
              {/* Background Interval */}
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-semibold text-slate-100">
                    Background Check Interval
                  </p>
                  <p className="text-xs text-slate-400">
                    How often KomaDrop evaluates scheduled release windows
                  </p>
                </div>

                <div className="flex items-center gap-1 rounded-2xl border border-white/10 bg-white/5 p-1">
                  {INTERVAL_OPTIONS.map((mins) => {
                    const active = settings.checkIntervalMinutes === mins;
                    return (
                      <button
                        key={mins}
                        type="button"
                        onClick={() =>
                          onUpdateSettings({ checkIntervalMinutes: mins })
                        }
                        className={`min-h-[36px] rounded-xl px-3 text-xs font-semibold tabular-nums transition-colors ${
                          active
                            ? 'bg-white text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {mins}m
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Toggles */}
              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-white/5 bg-white/[0.03] p-3.5">
                <div>
                  <p className="text-sm font-semibold text-slate-100">
                    Enable Drop Alerts
                  </p>
                  <p className="text-xs text-slate-400">
                    Send push notifications when a scheduled time arrives
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.notificationsEnabled}
                  onChange={(e) =>
                    onUpdateSettings({ notificationsEnabled: e.target.checked })
                  }
                  className="h-5 w-5 accent-violet-500"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl border border-white/5 bg-white/[0.03] p-3.5">
                <div>
                  <p className="text-sm font-semibold text-slate-100">
                    Auto-Increment Chapter on Open
                  </p>
                  <p className="text-xs text-slate-400">
                    Automatically bump unread series count by +1 when launched
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.autoIncrementOnOpen}
                  onChange={(e) =>
                    onUpdateSettings({ autoIncrementOnOpen: e.target.checked })
                  }
                  className="h-5 w-5 accent-violet-500"
                />
              </label>
            </div>
          </section>

          {/* Vault Backup & Sample Data */}
          <section className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-2xl backdrop-blur-xl">
            <h2 className="font-heading text-lg font-bold text-white">
              Vault Backup &amp; Starter Data
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Export your entire Link Vault as JSON or restore from an earlier backup.
            </p>

            {importFeedback && (
              <div className="mt-4 rounded-2xl border border-cyan-400/30 bg-cyan-500/15 px-4 py-2.5 text-xs text-cyan-100">
                {importFeedback}
              </div>
            )}

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onExportJson}
                className="flex min-h-[44px] items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 text-xs font-semibold text-slate-100 transition-colors hover:bg-white/10 whitespace-nowrap"
              >
                <Download className="h-4 w-4 text-cyan-300" />
                Export JSON
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex min-h-[44px] items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 text-xs font-semibold text-slate-100 transition-colors hover:bg-white/10 whitespace-nowrap"
              >
                <Upload className="h-4 w-4 text-violet-300" />
                Import JSON
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                onChange={handleFileImport}
                className="hidden"
              />

              {hasSampleItems ? (
                confirmClear ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClearSampleData();
                        setConfirmClear(false);
                      }}
                      className="min-h-[44px] rounded-2xl border border-rose-400/40 bg-rose-500/25 px-4 text-xs font-semibold text-rose-100 hover:bg-rose-500/40 whitespace-nowrap"
                    >
                      Confirm Clear Samples
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="min-h-[44px] px-3 text-xs text-slate-400 hover:text-white"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClear(true)}
                    className="flex min-h-[44px] items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 text-xs font-semibold text-rose-300 transition-colors hover:bg-rose-500/15 whitespace-nowrap"
                  >
                    <Trash2 className="h-4 w-4" />
                    Clear Sample Data
                  </button>
                )
              ) : (
                <button
                  type="button"
                  onClick={onRestoreSampleData}
                  className="flex min-h-[44px] items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/10 whitespace-nowrap"
                >
                  <RotateCcw className="h-4 w-4 text-cyan-300" />
                  Restore Sample Data
                </button>
              )}
            </div>
          </section>
        </div>

        {/* Right Column: Live Android Widget Preview & Setup Guide */}
        <div className="space-y-6 lg:col-span-5">
          <section className="rounded-3xl border border-white/10 bg-white/5 p-6 shadow-2xl backdrop-blur-xl">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Smartphone className="h-5 w-5 text-cyan-300" />
                <h2 className="font-heading text-lg font-bold text-white">
                  Android Widget Preview
                </h2>
              </div>
              <span className="text-xs text-slate-400">4×2 Home Screen</span>
            </div>

            {/* Simulated Android Launcher Wallpaper + Translucent Dark Widget */}
            <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#13182B] via-[#0E1220] to-[#0B0D14] p-5">
              <div
                className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-violet-500/25 blur-2xl"
                aria-hidden="true"
              />
              <div
                className="pointer-events-none absolute -bottom-10 -left-10 h-32 w-32 rounded-full bg-cyan-500/20 blur-2xl"
                aria-hidden="true"
              />

              {/* Native Widget Surface Preview */}
              <div className="relative rounded-2xl border border-white/15 bg-[#101423]/90 p-4 shadow-xl backdrop-blur-xl">
                <div className="mb-3 flex items-center justify-between">
                  <span className="font-heading text-sm font-bold text-white">
                    KomaDrop • Today&apos;s Drops
                  </span>
                  <button
                    type="button"
                    onClick={onRefreshWidget}
                    aria-label="Refresh widget preview"
                    className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/5 text-cyan-300 transition-colors hover:bg-white/15"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                </div>

                {widgetSnapshot.items.length === 0 ? (
                  <p className="py-4 text-center text-xs text-slate-400">
                    No drops scheduled today. Tap to open KomaDrop.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {widgetSnapshot.items.slice(0, 4).map((item) => {
                      const accent = getTypeAccent(item.type);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onOpenUrl(item.url, item.id)}
                          className="flex w-full items-center justify-between gap-2.5 rounded-xl border border-white/5 bg-white/[0.04] px-3 py-2 text-left transition-colors hover:bg-white/10"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span
                                className={`h-2 w-2 shrink-0 rounded-full ${accent.dot}`}
                              />
                              <span className="truncate text-xs font-semibold text-white">
                                {item.title}
                              </span>
                            </div>
                            <p className="mt-0.5 pl-4 text-[11px] text-slate-400 tabular-nums">
                              {item.progressLabel} · {item.dropTime}
                            </p>
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5">
                            {item.isUnread && (
                              <span className="rounded-md bg-gradient-to-r from-violet-500 to-cyan-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                NEW
                              </span>
                            )}
                            <ExternalLink
                              className="h-3.5 w-3.5 text-slate-400"
                              aria-hidden="true"
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Setup Guide */}
            <div className="mt-5 space-y-2.5 text-xs text-slate-300">
              <h3 className="font-heading text-sm font-bold text-white">
                Android Home Screen Setup
              </h3>
              <ol className="list-inside list-decimal space-y-1.5 text-slate-400">
                <li>
                  Build &amp; install the APK from GitHub Actions or{' '}
                  <code className="rounded bg-white/10 px-1.5 py-0.5 text-slate-200">
                    npx cap sync android
                  </code>
                  .
                </li>
                <li>
                  KomaDrop automatically syncs today&apos;s drops to Android{' '}
                  <code className="rounded bg-white/10 px-1.5 py-0.5 text-slate-200">
                    KomaDropWidgetPrefs
                  </code>{' '}
                  SharedPreferences.
                </li>
                <li>
                  Long-press your Android Home Screen, choose{' '}
                  <span className="font-semibold text-slate-200">Widgets</span>, and
                  drag <span className="font-semibold text-slate-200">KomaDrop</span>{' '}
                  onto your home screen.
                </li>
                <li>
                  Tap any row on the widget to launch the reader URL directly in Chrome.
                </li>
              </ol>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
