import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bell,
  Check,
  Copy,
  Download,
  Gem,
  Grid3x3,
  Heart,
  Lock,
  Maximize2,
  MessageSquare,
  PictureInPicture2,
  Target,
  Unlock,
  UserPlus,
  Users,
} from 'lucide-react';
import type { FloatingMode } from '../hooks/useFloatingPip';
import type { TikTokOverlayConfig, TikTokStats } from '../types/chat';

export type PreviewTab = 'chat' | 'goal';

interface PreviewStageProps {
  floatingMode: FloatingMode;
  electronClickThrough: boolean;
  onToggleClickThrough: () => void;
  previewTab: PreviewTab;
  onChangePreviewTab: (tab: PreviewTab) => void;
  chatUrl: string;
  chatCopied: boolean;
  onCopyChatUrl: () => void;
  goalNode: React.ReactNode;
  goalUrl: string;
  goalCopied: boolean;
  onCopyGoalUrl: () => void;
  onDownloadGoalHtml: () => void;
  onToggleFullscreenPreview: () => void;
  isElectron: boolean;
  goalFloatingOpen: boolean;
  onToggleGoalFloating: () => void;
  stats: TikTokStats;
  config: TikTokOverlayConfig;
  alertOverlayNode?: React.ReactNode;
  onQuickTestAlert?: () => void;
  children: React.ReactNode;
}

function formatNumber(n: number): string {
  return new Intl.NumberFormat('id-ID').format(Math.max(0, n));
}

export const PreviewStage: React.FC<PreviewStageProps> = React.memo(({
  floatingMode,
  electronClickThrough,
  onToggleClickThrough,
  previewTab,
  onChangePreviewTab,
  chatUrl,
  chatCopied,
  onCopyChatUrl,
  goalNode,
  goalUrl,
  goalCopied,
  onCopyGoalUrl,
  onDownloadGoalHtml,
  onToggleFullscreenPreview,
  isElectron,
  goalFloatingOpen,
  onToggleGoalFloating,
  stats,
  config,
  alertOverlayNode,
  onQuickTestAlert,
  children,
}) => {
  const [showGuides, setShowGuides] = useState(false);

  const safeTarget = Math.max(1, config.goalTarget || 500);
  const safeCurrent = Math.max(0, config.goalCurrent || 0);
  const goalPct = Math.min(100, Math.max(0, Math.floor((safeCurrent / safeTarget) * 100)));
  const isPureTransparent = config.transparentMode || config.bgOpacity <= 0.01;

  return (
    <main className="flex-1 min-w-0 flex flex-col studio-stage-grid relative overflow-hidden">
      {/* Stage Toolbar */}
      <div className="relative z-20 px-4 sm:px-5 py-2.5 bg-[#0B0C12]/92 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2.5 shrink-0 backdrop-blur-xl">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Widget Mode Switcher with Gliding Pill */}
          <div className="inline-flex items-center p-1 rounded-xl bg-white/[0.035] border border-white/[0.07]">
            <button
              type="button"
              onClick={() => onChangePreviewTab('chat')}
              className={`relative inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                previewTab === 'chat' ? 'text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {previewTab === 'chat' && (
                <motion.div
                  layoutId="stageModePill"
                  transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                  className="absolute inset-0 rounded-lg bg-gradient-to-b from-[#FE2C55] to-[#E11D48] shadow-[0_2px_10px_rgba(254,44,85,0.28)]"
                />
              )}
              <MessageSquare className="relative z-10 w-3.5 h-3.5" />
              <span className="relative z-10">Live Chat</span>
            </button>
            <button
              type="button"
              onClick={() => onChangePreviewTab('goal')}
              className={`relative inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                previewTab === 'goal' ? 'text-white' : 'text-zinc-400 hover:text-white'
              }`}
            >
              {previewTab === 'goal' && (
                <motion.div
                  layoutId="stageModePill"
                  transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                  className="absolute inset-0 rounded-lg bg-[#00897B] shadow-[0_2px_10px_rgba(0,137,123,0.3)]"
                />
              )}
              <Target className="relative z-10 w-3.5 h-3.5" />
              <span className="relative z-10">Goals Follower</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onQuickTestAlert && (
            <button
              type="button"
              onClick={onQuickTestAlert}
              title="Uji Live Alert di Preview"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white/[0.04] border border-white/[0.08] text-zinc-300 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Bell className="w-3.5 h-3.5 text-[#FE2C55]" />
              <span className="hidden xl:inline">Test Alert</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowGuides((v) => !v)}
            title="Tampilkan / Sembunyikan Garis Panduan Posisi OBS"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              showGuides
                ? 'bg-sky-500/15 border-sky-400/35 text-sky-200'
                : 'bg-white/[0.04] border-white/[0.08] text-zinc-300 hover:bg-white/[0.08]'
            }`}
          >
            <Grid3x3 className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Panduan</span>
          </button>

          <button
            type="button"
            onClick={onToggleFullscreenPreview}
            title="Preview Layar Penuh"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white/[0.04] border border-white/[0.08] text-zinc-300 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>

          {floatingMode === 'electron' && previewTab === 'chat' && (
            <button
              type="button"
              onClick={onToggleClickThrough}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer transition-all active:scale-[0.98] whitespace-nowrap shrink-0 ${
                electronClickThrough
                  ? 'bg-amber-500/15 border-amber-400/35 text-amber-200'
                  : 'bg-white/[0.05] border-white/[0.1] text-zinc-300 hover:bg-white/[0.1]'
              }`}
            >
              {electronClickThrough ? (
                <Lock className="w-3.5 h-3.5" />
              ) : (
                <Unlock className="w-3.5 h-3.5" />
              )}
              <span>{electronClickThrough ? 'Tembus Klik' : 'Dapat Digeser'}</span>
            </button>
          )}
          {previewTab === 'chat' && (
            <button
              type="button"
              onClick={onCopyChatUrl}
              title={chatUrl}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white/[0.055] hover:bg-white/[0.11] border border-white/[0.1] text-white cursor-pointer transition-all active:scale-[0.98] whitespace-nowrap shrink-0"
            >
              {chatCopied ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{chatCopied ? 'Link Tersalin' : 'Salin Link Chat'}</span>
            </button>
          )}
          <span className="hidden sm:inline font-mono-tabular text-[11px] text-zinc-400 whitespace-nowrap">
            {previewTab === 'chat'
              ? `380×640 · ${isPureTransparent ? 'Transparan' : `${Math.round(config.bgOpacity * 100)}%`}`
              : '640×110'}
          </span>
        </div>
      </div>

      {/* Preview Stage Canvas */}
      <div className="relative flex-1 min-h-[420px] flex items-center justify-center p-4 sm:p-6 xl:p-8 overflow-y-auto studio-scroll">
        <div className="absolute inset-0 alpha-checkerboard" />

        {/* Broadcast Alignment Guides (Studio Preview Only — Never Rendered in Overlay) */}
        {showGuides && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10">
            <div className="absolute inset-x-0 top-1/3 border-t border-dashed border-sky-400/25" />
            <div className="absolute inset-x-0 top-2/3 border-t border-dashed border-sky-400/25" />
            <div className="absolute inset-y-0 left-1/3 border-l border-dashed border-sky-400/25" />
            <div className="absolute inset-y-0 left-2/3 border-l border-dashed border-sky-400/25" />
            <div className="absolute inset-5 border border-dashed border-white/15 rounded-xl" />
          </div>
        )}

        {/* Subtle Edge Vignette for Broadcast Monitor Depth */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_50%,rgba(9,10,15,0.4)_100%)]"
        />

        <AnimatePresence mode="wait" initial={false}>
          {previewTab === 'chat' ? (
            <motion.div
              key="stage-chat"
              initial={{ opacity: 0, scale: 0.985, y: 6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.985, y: -4 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              style={{ borderRadius: `${config.borderRadius}px` }}
              className={`relative z-10 w-[calc(100%-1rem)] max-w-[380px] h-[640px] max-h-full transition-shadow ${
                showGuides
                  ? 'ring-1 ring-dashed ring-sky-400/60'
                  : isPureTransparent
                    ? ''
                    : 'shadow-[0_28px_80px_rgba(0,0,0,0.72)]'
              }`}
            >
              {children}
              {alertOverlayNode}
            </motion.div>
          ) : (
            <motion.div
              key="stage-goal"
              initial={{ opacity: 0, scale: 0.985, y: 6 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.985, y: -4 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-full max-w-[680px] flex flex-col gap-4"
            >
              <div
                className={`px-5 py-7 rounded-2xl transition-all ${
                  showGuides ? 'border border-dashed border-sky-400/60 bg-black/10' : ''
                }`}
              >
                {goalNode}
              </div>

              {/* Overlay URL & Export Strip */}
              <div className="p-3.5 rounded-xl bg-[#0B0C12]/95 border border-white/[0.12] flex flex-wrap items-center gap-2 shadow-2xl backdrop-blur-xl">
                <span className="text-xs font-medium text-zinc-400 px-1">Overlay</span>
                <input
                  type="text"
                  readOnly
                  value={goalUrl}
                  onFocus={(e) => e.target.select()}
                  className="flex-1 min-w-[180px] px-3 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.1] font-mono-tabular text-xs text-zinc-200 focus:outline-none focus:border-white/25"
                />
                <button
                  type="button"
                  onClick={onCopyGoalUrl}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-white text-zinc-950 hover:bg-zinc-200 text-xs font-semibold transition-all active:scale-[0.98] cursor-pointer shrink-0 whitespace-nowrap"
                >
                  {goalCopied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{goalCopied ? 'Tersalin' : 'Salin'}</span>
                </button>
                <button
                  type="button"
                  onClick={onDownloadGoalHtml}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#00897B] hover:bg-[#00796B] text-white text-xs font-semibold transition-all active:scale-[0.98] cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Unduh HTML</span>
                </button>
                {isElectron && (
                  <button
                    type="button"
                    onClick={onToggleGoalFloating}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all active:scale-[0.98] cursor-pointer shrink-0 whitespace-nowrap ${
                      goalFloatingOpen
                        ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                        : 'bg-white/[0.05] border-white/[0.12] text-zinc-200 hover:bg-white/[0.1]'
                    }`}
                  >
                    <PictureInPicture2 className="w-3.5 h-3.5" />
                    <span>{goalFloatingOpen ? 'Tutup Goal (.exe)' : 'Buka Goal (.exe)'}</span>
                  </button>
                )}
                <p className="w-full text-[11px] text-zinc-400 px-1 pt-0.5 leading-relaxed">
                  OBS Studio: pilih <span className="text-zinc-200 font-medium">Sources (+) → Browser</span>, tempel link di atas (<span className="font-mono-tabular text-zinc-300">640×110</span>), atau klik <span className="text-zinc-200 font-medium">Unduh HTML</span> lalu centang <span className="text-zinc-200 font-medium">Local file</span>.
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Quiet Docked Live Session Summary Bar */}
      <footer className="relative z-20 h-10 px-4 sm:px-5 bg-[#0B0C12]/92 backdrop-blur-xl border-t border-white/[0.08] flex items-center justify-between gap-4 text-xs text-zinc-400 shrink-0 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-4 sm:gap-5 whitespace-nowrap">
          <div className="inline-flex items-center gap-1.5" title="Penonton aktif">
            <Users className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
            <span className="text-zinc-500">Penonton</span>
            <span className="font-mono-tabular font-medium text-zinc-200">
              {formatNumber(stats.viewers)}
            </span>
          </div>

          <span className="text-zinc-700" aria-hidden="true">
            ·
          </span>

          <div className="inline-flex items-center gap-1.5" title="Total Diamonds">
            <Gem className="w-3.5 h-3.5 text-rose-400/80 shrink-0" />
            <span className="text-zinc-500">Diamonds</span>
            <span className="font-mono-tabular font-medium text-zinc-200">
              {formatNumber(stats.diamonds)}
            </span>
          </div>

          <span className="text-zinc-700" aria-hidden="true">
            ·
          </span>

          <div className="inline-flex items-center gap-1.5" title="Follower baru sesi ini">
            <UserPlus className="w-3.5 h-3.5 text-sky-400/80 shrink-0" />
            <span className="text-zinc-500">Follower</span>
            <span className="font-mono-tabular font-medium text-zinc-200">
              {formatNumber(stats.followers)}
            </span>
          </div>

          <span className="hidden sm:inline text-zinc-700" aria-hidden="true">
            ·
          </span>

          <div className="hidden sm:inline-flex items-center gap-1.5" title="Total Likes">
            <Heart className="w-3.5 h-3.5 text-pink-400/80 shrink-0" />
            <span className="text-zinc-500">Likes</span>
            <span className="font-mono-tabular font-medium text-zinc-200">
              {formatNumber(stats.likes)}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onChangePreviewTab(previewTab === 'chat' ? 'goal' : 'chat')}
          className="hidden md:inline-flex items-center gap-2 text-zinc-400 hover:text-zinc-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          title="Klik untuk beralih ke Goals Follower"
        >
          <span className="text-zinc-500">Goal</span>
          <span className="font-mono-tabular font-medium text-zinc-200">
            {formatNumber(safeCurrent)} / {formatNumber(safeTarget)} ({goalPct}%)
          </span>
        </button>
      </footer>
    </main>
  );
});
