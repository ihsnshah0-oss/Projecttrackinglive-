import { MotionConfig } from 'framer-motion';
import {
  BatteryFull,
  Calendar,
  Folder,
  Search,
  Signal,
  Smartphone,
  Sparkles,
  Wifi,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { BoardTask } from '../types/board';
import { BOARD_THEMES, type BoardTheme } from '../utils/theme';
import {
  WIDGET_SIZE_OPTIONS,
  WIDGET_WALLPAPERS,
  computeWidgetSnapshot,
  persistWidgetPreferences,
  readWidgetPreferences,
  type WidgetPreferences,
} from '../utils/widget';
import { AndroidWidgetCard } from './AndroidWidgetCard';
import { PWAInstallButton } from './PWAInstallButton';

interface WidgetPreviewViewProps {
  boardTitle: string;
  tasks: BoardTask[];
  boardTheme: BoardTheme;
  onToggleComplete: (task: BoardTask) => Promise<void> | void;
  onQuickAddTask: (title: string) => Promise<void> | void;
  onJumpToBoard: (options?: { filterBlocked?: boolean; openTaskId?: string }) => void;
}

export function WidgetPreviewView({
  boardTitle,
  tasks,
  boardTheme,
  onToggleComplete,
  onQuickAddTask,
  onJumpToBoard,
}: WidgetPreviewViewProps) {
  const [prefs, setPrefs] = useState<WidgetPreferences>(() => readWidgetPreferences());
  const [clockLabel, setClockLabel] = useState(() => formatClock(new Date()));
  const [dateLabel, setDateLabel] = useState(() => formatDate(new Date()));

  useEffect(() => {
    persistWidgetPreferences(prefs);
  }, [prefs]);

  useEffect(() => {
    const id = window.setInterval(() => {
      const now = new Date();
      setClockLabel(formatClock(now));
      setDateLabel(formatDate(now));
    }, 30_000);
    return () => window.clearInterval(id);
  }, []);

  const snapshot = useMemo(() => computeWidgetSnapshot(tasks), [tasks]);
  const wallpaper =
    WIDGET_WALLPAPERS.find((w) => w.id === prefs.wallpaper) ?? WIDGET_WALLPAPERS[0];
  const activeBoardThemeName =
    BOARD_THEMES.find((t) => t.id === boardTheme)?.name ?? boardTheme;

  return (
    <MotionConfig reducedMotion="user">
      <section
        aria-label="Android home-screen widget studio"
        className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(320px,380px)_1fr] lg:items-start"
      >
        {/* Left Studio Controls */}
        <div className="order-2 space-y-4 lg:order-1">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-2">
              <Smartphone className="h-4 w-4 text-[#2563EB]" aria-hidden="true" />
              <h1 className="text-lg font-bold tracking-tight text-slate-900">
                Android Widget Studio
              </h1>
            </div>
            <p className="mt-1.5 text-xs text-slate-500 leading-relaxed">
              Preview how your live <strong>{boardTitle}</strong> To Do, Pending, and Done tasks look on an Android home screen. Every tap updates the real board instantly.
            </p>

            {/* Size Switcher */}
            <div className="mt-5">
              <p className="text-xs font-semibold text-slate-700">Widget size</p>
              <div
                role="radiogroup"
                aria-label="Widget size"
                className="mt-2 grid grid-cols-3 gap-2"
              >
                {WIDGET_SIZE_OPTIONS.map((opt) => {
                  const selected = prefs.size === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setPrefs((prev) => ({ ...prev, size: opt.id }))}
                      className={`flex min-h-[54px] flex-col items-center justify-center rounded-xl border px-2 py-2 text-center transition-all cursor-pointer ${
                        selected
                          ? 'border-[#2563EB] bg-blue-50/40 text-slate-900 ring-1 ring-[#2563EB]/25'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <span className="text-xs font-semibold">{opt.label}</span>
                      <span className="mt-0.5 font-mono text-[10px] text-slate-500">
                        {opt.gridLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Visual Style Toggle */}
            <div className="mt-5">
              <p className="text-xs font-semibold text-slate-700">Widget appearance</p>
              <div
                role="radiogroup"
                aria-label="Widget appearance style"
                className="mt-2 grid grid-cols-2 gap-2"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={prefs.style === 'board'}
                  onClick={() => setPrefs((prev) => ({ ...prev, style: 'board' }))}
                  className={`flex min-h-[48px] flex-col items-start justify-center rounded-xl border px-3 py-2 text-left transition-all cursor-pointer ${
                    prefs.style === 'board'
                      ? 'border-[#2563EB] bg-blue-50/40 ring-1 ring-[#2563EB]/25'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <span className="text-xs font-semibold text-slate-900">SyncBoard Theme</span>
                  <span className="text-[10px] text-slate-500">{activeBoardThemeName}</span>
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={prefs.style === 'material_glass'}
                  onClick={() => setPrefs((prev) => ({ ...prev, style: 'material_glass' }))}
                  className={`flex min-h-[48px] flex-col items-start justify-center rounded-xl border px-3 py-2 text-left transition-all cursor-pointer ${
                    prefs.style === 'material_glass'
                      ? 'border-[#2563EB] bg-blue-50/40 ring-1 ring-[#2563EB]/25'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <span className="text-xs font-semibold text-slate-900">Material You</span>
                  <span className="text-[10px] text-slate-500">Frosted glass</span>
                </button>
              </div>
            </div>

            {/* Wallpaper Selector */}
            <div className="mt-5">
              <p className="text-xs font-semibold text-slate-700">Home-screen wallpaper</p>
              <div
                role="radiogroup"
                aria-label="Simulated Android wallpaper"
                className="mt-2 grid grid-cols-2 gap-2"
              >
                {WIDGET_WALLPAPERS.map((wp) => {
                  const selected = prefs.wallpaper === wp.id;
                  return (
                    <button
                      key={wp.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setPrefs((prev) => ({ ...prev, wallpaper: wp.id }))}
                      className={`flex min-h-[44px] items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left transition-all cursor-pointer ${
                        selected
                          ? 'border-[#2563EB] bg-blue-50/40 ring-1 ring-[#2563EB]/25'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        style={{ background: wp.swatchStyle }}
                        className="h-6 w-6 shrink-0 rounded-lg border border-white/25 shadow-inner"
                      />
                      <span className="truncate text-xs font-medium text-slate-800">
                        {wp.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <PWAInstallButton variant="card" />

          <div className="flex items-start gap-2.5 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 leading-relaxed">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#2563EB]" aria-hidden="true" />
            <span>
              Switching your board theme in <strong>Settings</strong> updates the <em>SyncBoard Theme</em> widget live. Use <strong>Material You</strong> to preview translucent Android adaptive styling on any wallpaper.
            </span>
          </div>
        </div>

        {/* Right Interactive Android Home-Screen Stage */}
        <div className="order-1 flex justify-center lg:order-2">
          <div className="w-full max-w-[412px] rounded-[40px] border border-slate-300/60 bg-slate-950 p-2.5 shadow-2xl sb-phone-shell">
            <div
              data-testid="android-home-screen"
              className={`relative flex min-h-[680px] flex-col justify-between overflow-hidden rounded-[32px] px-4 py-3 ${wallpaper.className}`}
            >
              {/* Android Status Bar */}
              <div
                className={`flex items-center justify-between px-1 text-[11px] font-semibold ${
                  wallpaper.isDark ? 'text-white/90' : 'text-slate-900/85'
                }`}
              >
                <span className="font-mono tabular-nums">{clockLabel}</span>
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  <Signal className="h-3.5 w-3.5" />
                  <Wifi className="h-3.5 w-3.5" />
                  <BatteryFull className="h-4 w-4" />
                </div>
              </div>

              {/* Minimal Launcher Clock & Date Header */}
              <div className="my-5 text-center select-none">
                <p
                  className={`font-display text-5xl font-semibold tracking-tight tabular-nums ${
                    wallpaper.isDark ? 'text-white' : 'text-slate-900'
                  }`}
                >
                  {clockLabel}
                </p>
                <p
                  className={`mt-1 text-xs font-medium ${
                    wallpaper.isDark ? 'text-white/75' : 'text-slate-700'
                  }`}
                >
                  {dateLabel}
                </p>
              </div>

              {/* Active Interactive SyncBoard Widget */}
              <div className="my-auto py-2">
                <AndroidWidgetCard
                  boardTitle={boardTitle}
                  snapshot={snapshot}
                  size={prefs.size}
                  styleMode={prefs.style}
                  boardTheme={boardTheme}
                  isLightWallpaper={!wallpaper.isDark}
                  onToggleComplete={onToggleComplete}
                  onQuickAddTask={onQuickAddTask}
                  onJumpToBoard={onJumpToBoard}
                />
              </div>

              {/* Bottom Android Launcher Dock */}
              <div className="mt-6 space-y-3">
                <div
                  className={`mx-auto flex items-center justify-around rounded-[26px] border px-3 py-2.5 backdrop-blur-xl ${
                    wallpaper.isDark
                      ? 'border-white/15 bg-slate-950/45'
                      : 'border-slate-900/10 bg-white/60'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onJumpToBoard()}
                    title="Open SyncBoard"
                    aria-label="Open SyncBoard board from dock"
                    className="flex h-12 w-12 items-center justify-center rounded-2xl transition-transform hover:scale-105 active:scale-95 cursor-pointer"
                  >
                    <img
                      src="/pwa-192x192.png"
                      alt="SyncBoard"
                      className="h-11 w-11 rounded-2xl shadow-md"
                    />
                  </button>
                  <DockIcon icon={Search} isDark={wallpaper.isDark} />
                  <DockIcon icon={Calendar} isDark={wallpaper.isDark} />
                  <DockIcon icon={Folder} isDark={wallpaper.isDark} />
                </div>
                <div
                  aria-hidden="true"
                  className={`mx-auto h-1 w-28 rounded-full ${
                    wallpaper.isDark ? 'bg-white/45' : 'bg-slate-900/35'
                  }`}
                />
              </div>
            </div>
          </div>
        </div>
      </section>
    </MotionConfig>
  );
}

function DockIcon({
  icon: Icon,
  isDark,
}: {
  icon: typeof Search;
  isDark: boolean;
}) {
  return (
    <span
      aria-hidden="true"
      className={`flex h-11 w-11 items-center justify-center rounded-2xl ${
        isDark ? 'bg-white/10 text-white/80' : 'bg-slate-900/8 text-slate-700'
      }`}
    >
      <Icon className="h-5 w-5" />
    </span>
  );
}

function formatClock(date: Date): string {
  const h = date.getHours();
  const hours = h % 12 === 0 ? 12 : h % 12;
  const mins = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${mins}`;
}

function formatDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}
