import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Cpu,
  Database,
  Gauge,
  HardDrive,
  MessageSquare,
  Radio,
  RefreshCw,
  Trash2,
  Volume2,
  Zap,
} from 'lucide-react';
import type { ElectronPerformanceMetrics } from '../hooks/useFloatingPip';
import type {
  ConnectionMonitorStatus,
  TikTokConnectionState,
  TikTokOverlayConfig,
} from '../types/chat';
import { getActiveAlertObjectUrlCount } from '../utils/alertEngine';
import { getAudioRuntimeStatus } from '../utils/soundPlayer';

interface PerformanceMemoryInfo {
  usedJSHeapSize: number;
  totalJSHeapSize: number;
  jsHeapSizeLimit: number;
}

interface PerformanceMonitorWorkspaceProps {
  connection: TikTokConnectionState;
  monitorStatus: ConnectionMonitorStatus;
  config: TikTokOverlayConfig;
  messagesCount: number;
  alertQueueLength: number;
  analyticsCounts: {
    realBuckets: number;
    simBuckets: number;
    realRecentEvents: number;
    simRecentEvents: number;
    uniqueChatters: number;
  };
  runtimeSizes: {
    monitorLogsCount: number;
    dedupeMapSize: number;
    streakMapSize: number;
  };
  appStartedAt: number;
  isElectron: boolean;
  onCleanupMemory: () => void;
}

function formatMb(bytes: number | null | undefined): string {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) return 'N/A';
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatKbToMb(kb: number | null | undefined): string {
  if (typeof kb !== 'number' || !Number.isFinite(kb) || kb <= 0) return 'N/A';
  return `${(kb / 1024).toFixed(1)} MB`;
}

function formatUptime(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
}

function readBrowserHeap(): PerformanceMemoryInfo | null {
  if (typeof performance === 'undefined') return null;
  const perfAny = performance as Performance & { memory?: PerformanceMemoryInfo };
  if (!perfAny.memory || typeof perfAny.memory.usedJSHeapSize !== 'number') return null;
  return {
    usedJSHeapSize: perfAny.memory.usedJSHeapSize,
    totalJSHeapSize: perfAny.memory.totalJSHeapSize,
    jsHeapSizeLimit: perfAny.memory.jsHeapSizeLimit,
  };
}

export const PerformanceMonitorWorkspace: React.FC<PerformanceMonitorWorkspaceProps> = React.memo(({
  connection,
  monitorStatus,
  config,
  messagesCount,
  alertQueueLength,
  analyticsCounts,
  runtimeSizes,
  appStartedAt,
  isElectron,
  onCleanupMemory,
}) => {
  const [browserHeap, setBrowserHeap] = useState<PerformanceMemoryInfo | null>(() =>
    readBrowserHeap(),
  );
  const [electronMetrics, setElectronMetrics] = useState<ElectronPerformanceMetrics | null>(null);
  const [audioStatus, setAudioStatus] = useState(() => getAudioRuntimeStatus());
  const [alertBlobCount, setAlertBlobCount] = useState(() => getActiveAlertObjectUrlCount());
  const [visibilityState, setVisibilityState] = useState<'visible' | 'hidden'>(() =>
    typeof document !== 'undefined' && document.hidden ? 'hidden' : 'visible',
  );
  const [fps, setFps] = useState<number | null>(null);
  const [uptimeMs, setUptimeMs] = useState(() => Date.now() - appStartedAt);
  const [lastCleanedAt, setLastCleanedAt] = useState<number | null>(null);

  const sampleMetrics = useCallback(async () => {
    setBrowserHeap(readBrowserHeap());
    setAudioStatus(getAudioRuntimeStatus());
    setAlertBlobCount(getActiveAlertObjectUrlCount());
    setUptimeMs(Date.now() - appStartedAt);
    setVisibilityState(
      typeof document !== 'undefined' && document.hidden ? 'hidden' : 'visible',
    );
    if (isElectron && window.electronAPI?.performance?.getMetrics) {
      try {
        const m = await window.electronAPI.performance.getMetrics();
        setElectronMetrics(m);
      } catch {
        setElectronMetrics(null);
      }
    }
  }, [appStartedAt, isElectron]);

  // Poll real runtime metrics every 2s (paused when hidden)
  useEffect(() => {
    void sampleMetrics();
    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      void sampleMetrics();
    }, 2000);
    return () => window.clearInterval(timer);
  }, [sampleMetrics]);

  // Lightweight FPS sampler active ONLY while Performa tab is open & visible
  useEffect(() => {
    let rafId = 0;
    let frames = 0;
    let lastSample = performance.now();
    let active = true;

    const step = (now: number) => {
      if (!active) return;
      if (typeof document !== 'undefined' && document.hidden) {
        setVisibilityState('hidden');
        frames = 0;
        lastSample = now;
        return;
      }
      frames += 1;
      const elapsed = now - lastSample;
      if (elapsed >= 1000) {
        setFps(Math.round((frames * 1000) / elapsed));
        frames = 0;
        lastSample = now;
      }
      rafId = window.requestAnimationFrame(step);
    };

    const handleVisibility = () => {
      const hidden = document.hidden;
      setVisibilityState(hidden ? 'hidden' : 'visible');
      if (!hidden && active) {
        frames = 0;
        lastSample = performance.now();
        window.cancelAnimationFrame(rafId);
        rafId = window.requestAnimationFrame(step);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    if (typeof document === 'undefined' || !document.hidden) {
      rafId = window.requestAnimationFrame(step);
    }

    return () => {
      active = false;
      document.removeEventListener('visibilitychange', handleVisibility);
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  const maxCap = Math.min(200, Math.max(20, config.maxStoredMessages || 60));
  const ramDisplay = electronMetrics
    ? `${formatKbToMb(electronMetrics.totalWorkingSetKb)} (Total App)`
    : browserHeap
      ? formatMb(browserHeap.usedJSHeapSize)
      : 'N/A';

  const ramSub = electronMetrics
    ? `Main RSS: ${formatMb(electronMetrics.rssBytes)} · JS Heap: ${browserHeap ? formatMb(browserHeap.usedJSHeapSize) : formatMb(electronMetrics.heapUsedBytes)}`
    : browserHeap
      ? `Alokasi JS Heap: ${formatMb(browserHeap.totalJSHeapSize)} / Batas: ${formatMb(browserHeap.jsHeapSizeLimit)}`
      : 'API performance.memory hanya tersedia di Chromium / Electron';

  const cpuDisplay = electronMetrics ? `${electronMetrics.cpuPercentSystem.toFixed(1)}%` : 'N/A';
  const cpuSub = electronMetrics
    ? `${electronMetrics.processCount} proses Electron · ${electronMetrics.windowCount} jendela`
    : 'Metrik CPU tersedia di Desktop (.exe / Electron)';

  const connLabel =
    connection.status === 'live'
      ? `Live (@${connection.username || 'tiktok'})`
      : monitorStatus === 'reconnecting'
        ? 'Reconnecting'
        : connection.status === 'connecting'
          ? 'Menghubungkan'
          : 'Offline';

  return (
    <div className="flex-1 min-h-0 overflow-y-auto studio-scroll bg-[#090A0F] p-5 sm:p-7">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Top Header Card */}
        <div className="rounded-2xl bg-[#0C0D14] border border-white/[0.08] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-white flex items-center gap-2">
              <Gauge className="w-5 h-5 text-[#FE2C55]" />
              <span>Performance &amp; Resource Monitor</span>
            </h2>
            <p className="text-xs text-zinc-400 mt-1">
              Pemantauan real-time penggunaan RAM, CPU, antrean memori, dan status mesin render. Nilai yang tidak diekspos browser ditampilkan sebagai N/A.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void sampleMetrics()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-xs font-medium text-zinc-200 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Segarkan</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onCleanupMemory();
                setLastCleanedAt(Date.now());
                window.setTimeout(() => void sampleMetrics(), 120);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-xs font-semibold text-emerald-200 cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Bersihkan Cache &amp; Memori</span>
            </button>
          </div>
        </div>

        {lastCleanedAt && (
          <div className="rounded-xl bg-emerald-500/[0.08] border border-emerald-400/25 px-4 py-2.5 text-xs text-emerald-200">
            Cache audio terdekode, dedupe event kedaluwarsa, dan pesan di luar batas telah dibersihkan pada{' '}
            {new Date(lastCleanedAt).toLocaleTimeString('id-ID', { hour12: false })}.
          </div>
        )}

        {/* Primary Telemetry Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-[#0C0D14] border border-white/[0.08] p-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Penggunaan RAM</span>
              <HardDrive className="w-4 h-4 text-sky-400" />
            </div>
            <div className="font-mono-tabular text-xl font-semibold text-white">{ramDisplay}</div>
            <p className="text-[11px] text-zinc-500 leading-snug">{ramSub}</p>
          </div>

          <div className="rounded-2xl bg-[#0C0D14] border border-white/[0.08] p-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Penggunaan CPU</span>
              <Cpu className="w-4 h-4 text-amber-400" />
            </div>
            <div className="font-mono-tabular text-xl font-semibold text-white">{cpuDisplay}</div>
            <p className="text-[11px] text-zinc-500 leading-snug">{cpuSub}</p>
          </div>

          <div className="rounded-2xl bg-[#0C0D14] border border-white/[0.08] p-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Status Renderer</span>
              <Zap className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="font-mono-tabular text-xl font-semibold text-white">
              {visibilityState === 'visible' ? 'Aktif' : 'Terjeda'}
              {fps !== null ? ` · ${fps} FPS` : ''}
            </div>
            <p className="text-[11px] text-zinc-500 leading-snug">
              Animasi &amp; timer non-esensial otomatis terjeda saat jendela disembunyikan.
            </p>
          </div>

          <div className="rounded-2xl bg-[#0C0D14] border border-white/[0.08] p-4 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Koneksi &amp; Uptime</span>
              <Radio className="w-4 h-4 text-[#FE2C55]" />
            </div>
            <div className="font-mono-tabular text-xl font-semibold text-white truncate">
              {formatUptime(uptimeMs)}
            </div>
            <p className="text-[11px] text-zinc-500 leading-snug truncate">
              Status: {connLabel}
            </p>
          </div>
        </div>

        {/* Bounded Buffers & Caches Audit */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="rounded-2xl bg-[#0C0D14] border border-white/[0.08] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-[#FE2C55]" />
                <span>Buffer Memori Pesan &amp; Event</span>
              </h3>
              <span className="font-mono-tabular text-xs text-emerald-300">
                Terbatas Otomatis
              </span>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <div className="flex justify-between text-zinc-300 mb-1">
                  <span>Pesan Chat di Memori</span>
                  <span className="font-mono-tabular text-white">
                    {messagesCount} / {maxCap}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden">
                  <div
                    style={{ width: `${Math.min(100, Math.round((messagesCount / maxCap) * 100))}%` }}
                    className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-sky-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="p-3 rounded-xl bg-white/[0.025] border border-white/[0.06]">
                  <div className="text-zinc-400">Antrean Live Alert</div>
                  <div className="font-mono-tabular text-base font-semibold text-white mt-0.5">
                    {alertQueueLength} item
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-white/[0.025] border border-white/[0.06]">
                  <div className="text-zinc-400">Bucket Analytics</div>
                  <div className="font-mono-tabular text-base font-semibold text-white mt-0.5">
                    {analyticsCounts.realBuckets} real · {analyticsCounts.simBuckets} sim
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-white/[0.025] border border-white/[0.06]">
                  <div className="text-zinc-400">Ring Buffer Event</div>
                  <div className="font-mono-tabular text-base font-semibold text-white mt-0.5">
                    {analyticsCounts.realRecentEvents + analyticsCounts.simRecentEvents} / 60 maks
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-white/[0.025] border border-white/[0.06]">
                  <div className="text-zinc-400">Cache Dedupe &amp; Log</div>
                  <div className="font-mono-tabular text-base font-semibold text-white mt-0.5">
                    {runtimeSizes.dedupeMapSize + runtimeSizes.streakMapSize} key · {runtimeSizes.monitorLogsCount} log
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-[#0C0D14] border border-white/[0.08] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Volume2 className="w-4 h-4 text-sky-400" />
                <span>Audio Engine &amp; Media Object URL</span>
              </h3>
              <span className="font-mono-tabular text-xs text-zinc-400">
                Lazy-Loaded Blob
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-white/[0.025] border border-white/[0.06]">
                <div className="text-zinc-400">Status Web Audio</div>
                <div className="font-mono-tabular text-base font-semibold text-white mt-0.5 capitalize">
                  {audioStatus.contextState}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-white/[0.025] border border-white/[0.06]">
                <div className="text-zinc-400">Suara Aktif Memutar</div>
                <div className="font-mono-tabular text-base font-semibold text-white mt-0.5">
                  {audioStatus.activeSources} channel
                </div>
              </div>
              <div className="p-3 rounded-xl bg-white/[0.025] border border-white/[0.06]">
                <div className="text-zinc-400">Buffer Audio LRU</div>
                <div className="font-mono-tabular text-base font-semibold text-white mt-0.5">
                  {audioStatus.cachedBuffers} / {audioStatus.maxCachedBuffers} slot
                </div>
              </div>
              <div className="p-3 rounded-xl bg-white/[0.025] border border-white/[0.06]">
                <div className="text-zinc-400">Blob Alert Media Aktif</div>
                <div className="font-mono-tabular text-base font-semibold text-white mt-0.5">
                  {alertBlobCount} Object URL
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-white/[0.025] border border-white/[0.06] p-3 flex items-start gap-2.5 text-[11px] text-zinc-400 leading-relaxed">
              <Database className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                Audio kustom dan gambar alert disimpan sebagai <span className="text-zinc-200">Blob</span> di IndexedDB. Audio hanya didekode ke RAM saat diputar (maks 4 slot LRU), dan Object URL otomatis dibersihkan dengan <span className="font-mono-tabular text-zinc-200">revokeObjectURL</span> saat diganti atau dilepas.
              </span>
            </div>
          </div>
        </div>

        {/* Optimization Summary Footer */}
        <div className="rounded-xl bg-[#0C0D14] border border-white/[0.08] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-zinc-400">
          <span className="inline-flex items-center gap-2">
            <Activity className="w-4 h-4 text-emerald-400" />
            <span>
              Pipeline analytics diproses di buffer ref terpisah agar pesan chat berkecepatan tinggi tidak memicu render ulang penuh pada Studio.
            </span>
          </span>
          <span className="font-mono-tabular text-[11px] text-zinc-500">
            Unique Chatters tercatat: {analyticsCounts.uniqueChatters}
          </span>
        </div>
      </div>
    </div>
  );
});
