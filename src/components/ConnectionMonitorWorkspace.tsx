import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Loader2,
  RefreshCw,
  Server,
  Trash2,
  Unplug,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type {
  ConnectionMonitorState,
  ConnectionRetryConfig,
  TikTokConnectionState,
  TikTokOverlayConfig,
} from '../types/chat';

interface ConnectionMonitorWorkspaceProps {
  connection: TikTokConnectionState;
  config: TikTokOverlayConfig;
  monitor: ConnectionMonitorState;
  retryConfig: ConnectionRetryConfig;
  onChangeRetryConfig: (updater: (prev: ConnectionRetryConfig) => ConnectionRetryConfig) => void;
  onManualReconnect: () => void;
  onDisconnect: () => void;
  onCheckServerHealth: () => Promise<void>;
  onClearLogs: () => void;
}

function fmtTime(ts: number | null): string {
  if (!ts) return 'Belum pernah';
  return new Date(ts).toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

function fmtDuration(startTs: number | null, nowMs: number): string {
  if (!startTs) return '00:00:00';
  const totalSec = Math.max(0, Math.floor((nowMs - startTs) / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
}

export const ConnectionMonitorWorkspace: React.FC<ConnectionMonitorWorkspaceProps> = ({
  connection,
  config,
  monitor,
  retryConfig,
  onChangeRetryConfig,
  onManualReconnect,
  onDisconnect,
  onCheckServerHealth,
  onClearLogs,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [checkingHealth, setCheckingHealth] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const statusMeta = (() => {
    switch (monitor.monitorStatus) {
      case 'connected':
        return {
          label: 'Connected',
          desc: 'Aliran TikTok Live aktif & stabil',
          color: 'text-emerald-300',
          border: 'border-emerald-400/30 bg-emerald-500/10',
          icon: CheckCircle2,
        };
      case 'connecting':
        return {
          label: 'Connecting',
          desc: 'Membuka koneksi ke room TikTok Live...',
          color: 'text-sky-300',
          border: 'border-sky-400/30 bg-sky-500/10',
          icon: Loader2,
        };
      case 'reconnecting':
        return {
          label: 'Reconnecting',
          desc: `Mencoba menghubungkan ulang (${monitor.reconnectAttempts}/${retryConfig.maxRetries})...`,
          color: 'text-amber-300',
          border: 'border-amber-400/30 bg-amber-500/10',
          icon: RefreshCw,
        };
      case 'error':
        return {
          label: 'Error',
          desc: monitor.lastError || 'Koneksi mengalami gangguan',
          color: 'text-rose-300',
          border: 'border-rose-400/30 bg-rose-500/10',
          icon: AlertTriangle,
        };
      case 'disconnected':
      default:
        return {
          label: 'Disconnected',
          desc: 'Tidak terhubung ke room live',
          color: 'text-zinc-300',
          border: 'border-white/10 bg-white/[0.04]',
          icon: WifiOff,
        };
    }
  })();

  const StatusIcon = statusMeta.icon;
  const countdownSec =
    monitor.nextRetryAt && monitor.nextRetryAt > nowMs
      ? Math.ceil((monitor.nextRetryAt - nowMs) / 1000)
      : 0;

  return (
    <div className="flex-1 min-h-0 overflow-y-auto studio-scroll bg-[#090A0F] p-5 sm:p-7">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Top Status Overview */}
        <div className="rounded-2xl bg-[#0C0D14] border border-white/[0.08] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 ${statusMeta.border}`}>
              <StatusIcon
                className={`w-5 h-5 ${statusMeta.color} ${
                  monitor.monitorStatus === 'connecting' || monitor.monitorStatus === 'reconnecting'
                    ? 'animate-spin'
                    : ''
                }`}
              />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="font-display text-lg font-semibold text-white">
                  Connection Monitor &amp; Auto Reconnect
                </h2>
                <span className={`text-xs font-semibold ${statusMeta.color}`}>
                  · {statusMeta.label}
                </span>
              </div>
              <p className="text-xs text-zinc-400 mt-0.5">{statusMeta.desc}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                setCheckingHealth(true);
                await onCheckServerHealth();
                setCheckingHealth(false);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-xs font-medium text-zinc-200 cursor-pointer whitespace-nowrap"
            >
              <Server className="w-3.5 h-3.5" />
              <span>{checkingHealth ? 'Memeriksa...' : 'Cek Server Health'}</span>
            </button>

            <button
              type="button"
              onClick={onManualReconnect}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FE2C55] hover:bg-[#E11D48] text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reconnect Manual</span>
            </button>

            {(connection.status === 'live' ||
              connection.status === 'connecting' ||
              monitor.monitorStatus === 'reconnecting') && (
              <button
                type="button"
                onClick={onDisconnect}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-xs font-medium text-zinc-200 cursor-pointer whitespace-nowrap"
              >
                <Unplug className="w-3.5 h-3.5" />
                <span>Putus Koneksi</span>
              </button>
            )}
          </div>
        </div>

        {/* Status Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="rounded-2xl bg-[#0C0D14] border border-white/[0.08] p-4">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Status TikTok Live</span>
              <Wifi className={`w-4 h-4 ${statusMeta.color}`} />
            </div>
            <div className={`font-mono-tabular text-base font-semibold mt-2 ${statusMeta.color}`}>
              {statusMeta.label}
            </div>
            <div className="text-[11px] text-zinc-500 mt-1 truncate">
              Mode: {config.connectionMode === 'direct' ? 'Langsung SSE' : 'WebSocket Bridge'} ·{' '}
              {config.username ? `@${config.username}` : 'Belum ada username'}
            </div>
          </div>

          <div className="rounded-2xl bg-[#0C0D14] border border-white/[0.08] p-4">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>WebSocket / Stream</span>
              <Activity className="w-4 h-4 text-sky-400" />
            </div>
            <div className="font-mono-tabular text-base font-semibold text-white mt-2">
              {connection.wsConnected ? 'Aktif (Terbuka)' : 'Tertutup'}
            </div>
            <div className="text-[11px] text-zinc-500 mt-1 truncate">
              {config.connectionMode === 'websocket' ? config.wsUrl : '/api/tiktok/stream'}
            </div>
          </div>

          <div className="rounded-2xl bg-[#0C0D14] border border-white/[0.08] p-4">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Server Health (/api/health)</span>
              <Server
                className={`w-4 h-4 ${
                  monitor.serverHealth.status === 'online'
                    ? 'text-emerald-400'
                    : monitor.serverHealth.status === 'offline'
                      ? 'text-rose-400'
                      : 'text-zinc-500'
                }`}
              />
            </div>
            <div className="font-mono-tabular text-base font-semibold text-white mt-2">
              {monitor.serverHealth.status === 'online'
                ? 'Online'
                : monitor.serverHealth.status === 'offline'
                  ? 'Offline'
                  : 'Memeriksa...'}
            </div>
            <div className="text-[11px] text-zinc-500 mt-1">
              {monitor.serverHealth.runtime
                ? `Runtime: ${monitor.serverHealth.runtime} · Uptime ${Math.floor(monitor.serverHealth.uptimeSec || 0)}d`
                : 'Backend Express / Electron'}
            </div>
          </div>

          <div className="rounded-2xl bg-[#0C0D14] border border-white/[0.08] p-4">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>Durasi Terhubung</span>
              <Clock className="w-4 h-4 text-amber-300" />
            </div>
            <div className="font-mono-tabular text-base font-semibold text-white mt-2">
              {fmtDuration(monitor.connectedSince, nowMs)}
            </div>
            <div className="text-[11px] text-zinc-500 mt-1 font-mono-tabular">
              Retry: {monitor.reconnectAttempts} / {retryConfig.maxRetries}
              {countdownSec > 0 ? ` · Coba lagi ${countdownSec}d` : ''}
            </div>
          </div>
        </div>

        {/* Auto Reconnect Config + Connection Diagnostics */}
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
          {/* Config Panel */}
          <div className="lg:col-span-2 rounded-2xl bg-[#0C0D14] border border-white/[0.08] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Pengaturan Auto Reconnect</h3>
              <button
                type="button"
                role="switch"
                aria-checked={retryConfig.autoReconnect}
                onClick={() =>
                  onChangeRetryConfig((p) => ({ ...p, autoReconnect: !p.autoReconnect }))
                }
                className={`relative w-10 h-5 rounded-full transition-colors cursor-pointer ${
                  retryConfig.autoReconnect ? 'bg-[#FE2C55]' : 'bg-zinc-700'
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform ${
                    retryConfig.autoReconnect ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <p className="text-xs text-zinc-400 leading-relaxed">
              Mencegah infinite loop dengan batas percobaan maksimal dan membersihkan WebSocket / EventSource lama sebelum membuka sesi baru.
            </p>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-zinc-300">Reconnect Delay</span>
                <span className="font-mono-tabular text-zinc-400">{retryConfig.reconnectDelaySec} detik</span>
              </div>
              <input
                type="range"
                min={2}
                max={60}
                step={1}
                value={retryConfig.reconnectDelaySec}
                onChange={(e) =>
                  onChangeRetryConfig((p) => ({
                    ...p,
                    reconnectDelaySec: parseInt(e.target.value, 10),
                  }))
                }
                className="w-full studio-slider"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-zinc-300">Batas Maksimal Retry</span>
                <span className="font-mono-tabular text-zinc-400">{retryConfig.maxRetries}× percobaan</span>
              </div>
              <input
                type="range"
                min={1}
                max={20}
                step={1}
                value={retryConfig.maxRetries}
                onChange={(e) =>
                  onChangeRetryConfig((p) => ({
                    ...p,
                    maxRetries: parseInt(e.target.value, 10),
                  }))
                }
                className="w-full studio-slider"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-zinc-300">Connection Timeout</span>
                <span className="font-mono-tabular text-zinc-400">{retryConfig.connectionTimeoutSec} detik</span>
              </div>
              <input
                type="range"
                min={5}
                max={30}
                step={1}
                value={retryConfig.connectionTimeoutSec}
                onChange={(e) =>
                  onChangeRetryConfig((p) => ({
                    ...p,
                    connectionTimeoutSec: parseInt(e.target.value, 10),
                  }))
                }
                className="w-full studio-slider"
              />
            </div>

            <div className="pt-3 border-t border-white/[0.07] space-y-1.5 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-zinc-500">Terakhir Terhubung</span>
                <span className="font-mono-tabular text-zinc-300">{fmtTime(monitor.lastConnectedAt)}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-zinc-500">Terakhir Terputus</span>
                <span className="font-mono-tabular text-zinc-300">{fmtTime(monitor.lastDisconnectedAt)}</span>
              </div>
              {monitor.lastError && (
                <div className="mt-2 p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/25 text-[11px] text-rose-200 leading-relaxed">
                  {monitor.lastError}
                </div>
              )}
            </div>
          </div>

          {/* Connection Activity Log */}
          <div className="lg:col-span-3 rounded-2xl bg-[#0C0D14] border border-white/[0.08] p-5 flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-white">
                Connection Activity Log ({monitor.logs.length})
              </h3>
              {monitor.logs.length > 0 && (
                <button
                  type="button"
                  onClick={onClearLogs}
                  className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-white cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Bersihkan Log</span>
                </button>
              )}
            </div>

            {monitor.logs.length === 0 ? (
              <div className="flex-1 flex items-center justify-center py-12 text-xs text-zinc-500">
                Belum ada log koneksi pada sesi ini.
              </div>
            ) : (
              <div className="space-y-1.5 max-h-[340px] overflow-y-auto studio-scroll pr-1">
                {monitor.logs.map((entry) => {
                  const dotClass =
                    entry.level === 'success'
                      ? 'bg-emerald-400'
                      : entry.level === 'warn'
                        ? 'bg-amber-400'
                        : entry.level === 'error'
                          ? 'bg-rose-400'
                          : 'bg-sky-400';
                  return (
                    <div
                      key={entry.id}
                      className="flex items-start gap-2.5 px-3 py-2 rounded-lg bg-white/[0.02] border border-white/[0.05] text-xs"
                    >
                      <span className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${dotClass}`} />
                      <span className="font-mono-tabular text-[11px] text-zinc-500 shrink-0">
                        {new Date(entry.ts).toLocaleTimeString('id-ID', {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                          hour12: false,
                        })}
                      </span>
                      <span className="text-zinc-200 leading-snug break-words flex-1">
                        {entry.message}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
