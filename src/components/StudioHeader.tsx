import React from 'react';
import {
  Activity,
  BarChart3,
  Bell,
  Download,
  Gauge,
  Maximize2,
  Minimize2,
  Palette,
  PictureInPicture2,
  RefreshCw,
  Sliders,
  SlidersHorizontal,
} from 'lucide-react';
import type { FloatingMode } from '../hooks/useFloatingPip';
import type {
  ConnectionMonitorStatus,
  StudioWorkspaceTab,
  TikTokConnectionState,
} from '../types/chat';

interface StudioHeaderProps {
  activeWorkspace: StudioWorkspaceTab;
  onChangeWorkspace: (tab: StudioWorkspaceTab) => void;
  connection: TikTokConnectionState;
  monitorStatus: ConnectionMonitorStatus;
  isSimulating: boolean;
  floatingMode: FloatingMode;
  isFullscreenPreview: boolean;
  onToggleFloating: () => void;
  onDownloadHtml: () => void;
  onToggleFullscreenPreview: () => void;
  isElectron: boolean;
  updateAvailable?: boolean;
}

const WORKSPACE_TABS: {
  id: StudioWorkspaceTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'studio', label: 'Overlay Studio', icon: SlidersHorizontal },
  { id: 'alerts', label: 'Live Alerts', icon: Bell },
  { id: 'mixer', label: 'Audio Mixer', icon: Sliders },
  { id: 'theme', label: 'Theme Builder', icon: Palette },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'monitor', label: 'Monitor', icon: Activity },
  { id: 'performance', label: 'Performa', icon: Gauge },
  { id: 'updates', label: 'Updates', icon: RefreshCw },
];

export const StudioHeader: React.FC<StudioHeaderProps> = React.memo(({
  activeWorkspace,
  onChangeWorkspace,
  connection,
  monitorStatus,
  isSimulating,
  floatingMode,
  isFullscreenPreview,
  onToggleFloating,
  onDownloadHtml,
  onToggleFullscreenPreview,
  isElectron,
  updateAvailable = false,
}) => {
  const statusText =
    connection.status === 'live'
      ? `Live · @${connection.username || 'tiktok'}`
      : monitorStatus === 'reconnecting'
        ? 'Reconnecting...'
        : connection.status === 'connecting'
          ? 'Menghubungkan...'
          : connection.status === 'error'
            ? 'Error Koneksi'
            : isSimulating
              ? 'Mode Simulasi'
              : 'Offline';

  const statusColor =
    connection.status === 'live'
      ? 'text-emerald-400'
      : monitorStatus === 'reconnecting'
        ? 'text-amber-400'
        : connection.status === 'connecting'
          ? 'text-sky-400'
          : connection.status === 'error'
            ? 'text-rose-400'
            : isSimulating
              ? 'text-amber-400'
              : 'text-zinc-400';

  const floatingActive = floatingMode !== 'none';

  return (
    <div className="relative bg-[#0B0C12]/94 backdrop-blur-xl border-b border-white/[0.08] shrink-0 z-30">
      {/* Subtle Studio Top Hairline Accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-[#FE2C55]/55 via-white/15 to-sky-400/25"
      />

      {/* Primary Top Bar */}
      <header className="h-14 px-4 sm:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src="/assets/aistudio/LayarChat_Studio_Neon_Streaming_Logo_67952776.png"
            alt="LayarChat Studio"
            referrerPolicy="no-referrer"
            className="w-8 h-8 rounded-lg object-cover shrink-0 shadow-[0_2px_14px_rgba(254,44,85,0.34)] ring-1 ring-white/15 bg-[#090A0F]"
          />
          <div className="flex items-center gap-2.5 min-w-0">
            <h1 className="font-display text-sm sm:text-base font-semibold tracking-tight text-white whitespace-nowrap shrink-0">
              LayarChat Studio
            </h1>
            <span className="hidden sm:inline text-zinc-700" aria-hidden="true">
              ·
            </span>
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap truncate ${statusColor}`}
            >
              {(connection.status === 'live' || monitorStatus === 'reconnecting') && (
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    connection.status === 'live' ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                />
              )}
              <span>{statusText}</span>
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleFullscreenPreview}
            title={isFullscreenPreview ? 'Keluar Preview Penuh' : 'Preview Penuh'}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-300 hover:text-white hover:bg-white/[0.06] border border-transparent hover:border-white/[0.08] transition-all active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isFullscreenPreview ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
            <span className="hidden md:inline">
              {isFullscreenPreview ? 'Tutup Penuh' : 'Layar Penuh'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleFloating}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer ${
              floatingActive
                ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200 hover:bg-emerald-500/25'
                : 'bg-white/[0.05] border-white/[0.1] text-zinc-100 hover:bg-white/[0.09] hover:border-white/[0.16]'
            }`}
          >
            <PictureInPicture2 className="w-3.5 h-3.5" />
            <span>
              {floatingActive
                ? 'Tutup Overlay'
                : isElectron
                  ? 'Buka Overlay (.exe)'
                  : 'Mode Mengambang'}
            </span>
          </button>

          <button
            type="button"
            onClick={onDownloadHtml}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-gradient-to-b from-[#FE2C55] to-[#E11D48] hover:from-[#FF3B62] hover:to-[#E11D48] text-white shadow-[0_2px_14px_rgba(254,44,85,0.34),inset_0_1px_0_rgba(255,255,255,0.2)] transition-all active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Unduh HTML</span>
          </button>
        </div>
      </header>

      {/* Workspace Sub-Navigation */}
      <nav
        aria-label="Navigasi Workspace LayarChat Studio"
        className="px-4 sm:px-6 border-t border-white/[0.05] flex items-center gap-1 overflow-x-auto no-scrollbar"
      >
        {WORKSPACE_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeWorkspace === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeWorkspace(tab.id)}
              className={`relative inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${active ? 'text-[#FE2C55]' : ''}`} />
              <span>{tab.label}</span>
              {tab.id === 'updates' && updateAvailable && (
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
              )}
              {tab.id === 'monitor' && monitorStatus === 'error' && (
                <span className="w-1.5 h-1.5 rounded-full bg-rose-400 shrink-0" />
              )}
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-2 bottom-0 h-[2px] rounded-full bg-[#FE2C55]"
                />
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
});

