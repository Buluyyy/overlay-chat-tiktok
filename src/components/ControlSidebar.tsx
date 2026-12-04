import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  Copy,
  Download,
  Eye,
  Gift,
  HelpCircle,
  Keyboard,
  LogIn,
  MessageSquare,
  Palette,
  Play,
  Radio,
  RotateCcw,
  Send,
  Settings2,
  Share2,
  Shield,
  Sliders,
  Sparkles,
  Square,
  Target,
  Trash2,
  Upload,
  UserPlus,
  Volume2,
} from 'lucide-react';
import type { ElectronHotkeysState } from '../hooks/useFloatingPip';
import type { SoundSlot } from '../utils/soundPlayer';
import { OVERLAY_THEME_PRESETS } from '../utils/presets';
import { nextSampleJoinAuthor } from '../utils/simulator';
import type {
  AllowedUserFilter,
  AuthorRole,
  ChatAnimationType,
  ChatLayoutMode,
  GoalStyle,
  OverlayThemePreset,
  TextShadowMode,
  TikTokConnectionMode,
  TikTokConnectionState,
  TikTokEventType,
  TikTokOverlayConfig,
} from '../types/chat';

type SidebarTab = 'connect' | 'style' | 'goals' | 'sound';

interface ControlSidebarProps {
  config: TikTokOverlayConfig;
  onChangeConfig: (updater: (prev: TikTokOverlayConfig) => TikTokOverlayConfig) => void;
  onApplyPreset: (presetId: OverlayThemePreset) => void;
  onResetConfig: () => void;
  feedbackText?: string | null;
  connection: TikTokConnectionState;
  onConnect: (username: string, wsUrl: string, mode?: TikTokConnectionMode) => Promise<void>;
  onDisconnect: () => void;
  isSimulating: boolean;
  onToggleSimulation: () => void;
  onClearMessages: () => void;
  onResetStats: () => void;
  onSendTestMessage: (payload: {
    author: string;
    text: string;
    role: AuthorRole;
    type: TikTokEventType;
    giftName?: string;
    giftCount?: number;
    diamondValue?: number;
  }) => void;
  isElectron: boolean;
  electronHotkeys: ElectronHotkeysState;
  onUpdateHotkeys: (next: { clickThroughKey?: string; toggleKey?: string }) => Promise<void>;
  onUploadSound: (slot: SoundSlot, file: File) => Promise<void>;
  onRemoveSound: (slot: SoundSlot) => Promise<void>;
  onTestSound: (slot: SoundSlot) => void;
  soundError?: string | null;
  onDownloadGoalHtml: () => void;
  onCopyGoalUrl: () => void;
  goalCopied: boolean;
  chatUrl: string;
  onCopyChatUrl: () => void;
  chatCopied: boolean;
  onSelectPreviewTab?: (tab: 'chat' | 'goal') => void;
}

function formatKeyEventToAccelerator(e: React.KeyboardEvent): string | null {
  const ignoreKeys = new Set(['Control', 'Shift', 'Alt', 'Meta', 'CapsLock', 'Tab', 'Escape']);
  if (ignoreKeys.has(e.key)) return null;

  const parts: string[] = [];
  if (e.ctrlKey) parts.push('Ctrl');
  if (e.altKey) parts.push('Alt');
  if (e.shiftKey) parts.push('Shift');

  let mainKey = e.key;
  if (mainKey === ' ') mainKey = 'Space';
  else if (mainKey.length === 1) mainKey = mainKey.toUpperCase();
  else if (mainKey.startsWith('Arrow')) mainKey = mainKey.replace('Arrow', '');

  parts.push(mainKey);
  return parts.join('+');
}

function InfoTip({ text }: { text: string }) {
  return (
    <span className="relative inline-flex items-center group/tip ml-1 align-middle">
      <button
        type="button"
        aria-label={text}
        onClick={(e) => e.stopPropagation()}
        className="text-zinc-500 hover:text-zinc-300 focus-visible:text-zinc-200 focus:outline-none cursor-help"
      >
        <HelpCircle className="w-3.5 h-3.5" />
      </button>
      <span
        role="tooltip"
        className="pointer-events-none opacity-0 group-hover/tip:opacity-100 group-focus-within/tip:opacity-100 transition-opacity duration-150 absolute left-1/2 -translate-x-1/2 bottom-full mb-1.5 w-52 px-2.5 py-2 rounded-lg bg-[#161925] border border-white/15 text-[11px] leading-snug text-zinc-200 shadow-xl z-50 text-left font-normal"
      >
        {text}
      </span>
    </span>
  );
}

function StudioSwitch({
  checked,
  onChange,
  label,
  tip,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  tip?: string;
}) {
  return (
    <div className="w-full flex items-center justify-between gap-3 py-1.5 text-left group">
      <div className="text-[13px] text-zinc-200 group-hover:text-white transition-colors flex items-center flex-wrap">
        <span onClick={() => onChange(!checked)} className="cursor-pointer select-none">
          {label}
        </span>
        {tip && <InfoTip text={tip} />}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 cursor-pointer ${
          checked ? 'bg-[#FE2C55]' : 'bg-white/15 group-hover:bg-white/22'
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform duration-200 ${
            checked ? 'translate-x-4.5' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}

const SIDEBAR_TABS: {
  id: SidebarTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'connect', label: 'Koneksi', icon: Radio },
  { id: 'style', label: 'Tampilan', icon: Sliders },
  { id: 'goals', label: 'Goals', icon: Target },
  { id: 'sound', label: 'Suara', icon: Volume2 },
];

const SHADOW_OPTIONS: { id: TextShadowMode; label: string }[] = [
  { id: 'none', label: 'Mati' },
  { id: 'subtle', label: 'Tipis' },
  { id: 'medium', label: 'Sedang' },
  { id: 'strong', label: 'Tebal' },
];

const GOAL_STYLE_OPTIONS: { id: GoalStyle; label: string }[] = [
  { id: 'modern-pill', label: 'Modern Pill' },
  { id: 'neon-glow', label: 'Neon Glow' },
  { id: 'minimal-bar', label: 'Minimal Bar' },
  { id: 'glass-capsule', label: 'Glass Capsule' },
];

const CHAT_LAYOUT_OPTIONS: { id: ChatLayoutMode; label: string }[] = [
  { id: 'classic', label: 'Tema Klasik' },
  { id: 'modern', label: 'Kartu Modern' },
];

const CHAT_ANIMATION_OPTIONS: { id: ChatAnimationType; label: string }[] = [
  { id: 'pop-bounce', label: 'Pop Membal' },
  { id: 'slide-left', label: 'Geser Kiri' },
  { id: 'slide-up', label: 'Naik Halus' },
  { id: 'zoom-fade', label: 'Zoom Halus' },
];

const ALLOWED_USER_CHIPS: { id: AllowedUserFilter; label: string }[] = [
  { id: 'all', label: 'Semua Orang' },
  { id: 'follower', label: 'Follower' },
  { id: 'friend', label: 'Teman' },
  { id: 'subscriber', label: 'Subscriber / SuperFan' },
  { id: 'moderator', label: 'Moderator' },
  { id: 'team-level', label: 'Level Tim' },
  { id: 'top-gifter', label: 'Top Gifter' },
];

const inputClass =
  'w-full px-3 py-2 rounded-lg bg-white/[0.035] border border-white/[0.09] text-[13px] text-white placeholder-zinc-500 transition-all focus:outline-none focus:border-[#FE2C55]/55 focus:ring-2 focus:ring-[#FE2C55]/15 focus:bg-white/[0.05]';

export const ControlSidebar: React.FC<ControlSidebarProps> = React.memo(({
  config,
  onChangeConfig,
  onApplyPreset,
  onResetConfig,
  feedbackText,
  connection,
  onConnect,
  onDisconnect,
  isSimulating,
  onToggleSimulation,
  onClearMessages,
  onResetStats,
  onSendTestMessage,
  isElectron,
  electronHotkeys,
  onUpdateHotkeys,
  onUploadSound,
  onRemoveSound,
  onTestSound,
  soundError,
  onDownloadGoalHtml,
  onCopyGoalUrl,
  goalCopied,
  chatUrl,
  onCopyChatUrl,
  chatCopied,
  onSelectPreviewTab,
}) => {
  const [activeTab, setActiveTab] = useState<SidebarTab>('connect');
  const [userInput, setUserInput] = useState(config.username || '');
  const [wsInput, setWsInput] = useState(config.wsUrl || 'ws://localhost:62024');
  const [manualFadeInput, setManualFadeInput] = useState(
    config.fadeAfterSec > 0 ? String(config.fadeAfterSec) : '',
  );
  const [recordingTarget, setRecordingTarget] = useState<'click' | 'toggle' | null>(null);
  const followFileRef = useRef<HTMLInputElement | null>(null);
  const giftFileRef = useRef<HTMLInputElement | null>(null);

  const [testAuthor, setTestAuthor] = useState('Normal User');
  const [testRole, setTestRole] = useState<AuthorRole>('viewer');
  const [testText, setTestText] = useState('Ini komentar saya.');
  const [animPreviewNonce, setAnimPreviewNonce] = useState(0);

  useEffect(() => {
    setUserInput(config.username || '');
  }, [config.username]);

  useEffect(() => {
    setWsInput(config.wsUrl || 'ws://localhost:62024');
  }, [config.wsUrl]);

  useEffect(() => {
    setManualFadeInput(config.fadeAfterSec > 0 ? String(config.fadeAfterSec) : '');
  }, [config.fadeAfterSec]);

  const applyManualFade = (raw: string) => {
    setManualFadeInput(raw);
    if (raw.trim() === '') {
      onChangeConfig((prev) => ({ ...prev, fadeAfterSec: 0 }));
      return;
    }
    const parsed = parseInt(raw, 10);
    if (Number.isFinite(parsed)) {
      onChangeConfig((prev) => ({
        ...prev,
        fadeAfterSec: Math.min(Math.max(parsed, 0), 3600),
      }));
    }
  };

  const handleRecordKeyDown = async (
    e: React.KeyboardEvent,
    target: 'click' | 'toggle',
  ) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.key === 'Escape') {
      setRecordingTarget(null);
      return;
    }
    const accel = formatKeyEventToAccelerator(e);
    if (!accel) return;
    setRecordingTarget(null);
    if (target === 'click') {
      await onUpdateHotkeys({ clickThroughKey: accel });
    } else {
      await onUpdateHotkeys({ toggleKey: accel });
    }
  };

  const handleTabSwitch = (tab: SidebarTab) => {
    setActiveTab(tab);
    if (tab === 'goals') {
      onSelectPreviewTab?.('goal');
    } else if (tab === 'style') {
      onSelectPreviewTab?.('chat');
    }
  };

  const toggleAllowedUser = (id: AllowedUserFilter) => {
    onChangeConfig((p) => {
      if (id === 'all') {
        return { ...p, allowedUsers: ['all'] };
      }
      const current = p.allowedUsers.filter((item) => item !== 'all');
      const exists = current.includes(id);
      const next = exists ? current.filter((item) => item !== id) : [...current, id];
      return {
        ...p,
        allowedUsers: next.length > 0 ? next : ['all'],
      };
    });
  };

  const goalTarget = Math.max(1, Number(config.goalTarget) || 500);
  const goalCurrent = Math.max(0, Number(config.goalCurrent) || 0);
  const goalPct = Math.min(100, Math.max(0, Math.floor((goalCurrent / goalTarget) * 100)));

  return (
    <aside className="relative w-full lg:w-[396px] xl:w-[416px] shrink-0 bg-[#0C0D14] border-b lg:border-b-0 lg:border-r border-white/[0.08] lg:h-full flex flex-col overflow-hidden">
      {/* Subtle Top Studio Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-[radial-gradient(ellipse_at_top,rgba(254,44,85,0.07),transparent_65%)]"
      />

      {/* Studio Sidebar Tab Strip */}
      <div className="relative z-10 px-4 pt-3.5 pb-3 border-b border-white/[0.07] shrink-0">
        <div
          className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-white/[0.035] border border-white/[0.07]"
          role="tablist"
          aria-label="Menu Studio"
        >
          {SIDEBAR_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleTabSwitch(tab.id)}
                className={`relative inline-flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive ? 'text-white' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {isActive && (
                  <motion.div
                    layoutId="sidebarActiveTab"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                    className="absolute inset-0 rounded-lg bg-white/[0.11] ring-1 ring-white/[0.12] shadow-sm"
                  />
                )}
                <Icon className="relative z-10 w-3.5 h-3.5 shrink-0" />
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Hidden File Inputs for Custom Follow & Gift Sounds */}
      <input
        ref={followFileRef}
        type="file"
        accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.webm,.flac"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) await onUploadSound('follow', file);
        }}
      />
      <input
        ref={giftFileRef}
        type="file"
        accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.webm,.flac"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) await onUploadSound('gift', file);
        }}
      />

      {/* Feedback Banner */}
      <AnimatePresence>
        {feedbackText && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
            className="relative z-20 mx-4 mt-3 px-3 py-2 rounded-lg bg-emerald-500/12 border border-emerald-400/25 flex items-center gap-2 text-xs text-emerald-200 shrink-0"
          >
            <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="truncate">{feedbackText}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Active Tab Content */}
      <div className="relative z-10 flex-1 min-h-0 overflow-y-auto studio-scroll p-5">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-6"
          >
            {activeTab === 'connect' && (
              <>
                {/* Koneksi TikTok Live */}
                <section className="space-y-3.5">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-sm font-semibold text-white">
                      Koneksi TikTok Live
                      <InfoTip text="Pilih Langsung (@user) untuk connect otomatis tanpa aplikasi tambahan, atau WebSocket Bridge jika memakai IndoFinity / TikFinity." />
                    </h2>
                    <span className="text-xs text-zinc-400">
                      {config.connectionMode === 'direct' ? 'Tanpa WebSocket' : 'WebSocket Bridge'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-white/[0.035] border border-white/[0.07]">
                    <button
                      type="button"
                      onClick={() => onChangeConfig((p) => ({ ...p, connectionMode: 'direct' }))}
                      className={`relative py-1.5 px-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        config.connectionMode === 'direct'
                          ? 'text-white'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {config.connectionMode === 'direct' && (
                        <motion.div
                          layoutId="connectionModeActive"
                          transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                          className="absolute inset-0 rounded-lg bg-gradient-to-b from-[#FE2C55] to-[#E11D48] shadow-[0_2px_10px_rgba(254,44,85,0.28)]"
                        />
                      )}
                      <span className="relative z-10">Langsung (@user)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeConfig((p) => ({ ...p, connectionMode: 'websocket' }))}
                      className={`relative py-1.5 px-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        config.connectionMode === 'websocket'
                          ? 'text-white'
                          : 'text-zinc-400 hover:text-white'
                      }`}
                    >
                      {config.connectionMode === 'websocket' && (
                        <motion.div
                          layoutId="connectionModeActive"
                          transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                          className="absolute inset-0 rounded-lg bg-gradient-to-b from-[#FE2C55] to-[#E11D48] shadow-[0_2px_10px_rgba(254,44,85,0.28)]"
                        />
                      )}
                      <span className="relative z-10">WebSocket Bridge</span>
                    </button>
                  </div>

                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await onConnect(userInput.trim(), wsInput.trim(), config.connectionMode);
                    }}
                    className="space-y-3"
                  >
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1.5">Username TikTok</label>
                      <input
                        type="text"
                        value={userInput}
                        onChange={(e) => setUserInput(e.target.value)}
                        placeholder="@username (wajib sedang Live)"
                        className={inputClass}
                      />
                    </div>

                    {config.connectionMode === 'websocket' && (
                      <div className="space-y-2">
                        <label className="block text-xs text-zinc-400">
                          Alamat WebSocket Bridge
                        </label>
                        <input
                          type="text"
                          value={wsInput}
                          onChange={(e) => setWsInput(e.target.value)}
                          placeholder="ws://localhost:62024"
                          className="w-full px-3 py-2 rounded-lg bg-white/[0.035] border border-white/[0.09] font-mono-tabular text-xs text-white placeholder-zinc-500 transition-all focus:outline-none focus:border-[#FE2C55]/55 focus:ring-2 focus:ring-[#FE2C55]/15"
                        />
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => setWsInput('ws://localhost:62024')}
                            className="px-2.5 py-1 rounded-md bg-white/[0.04] border border-white/[0.08] hover:bg-white/[0.08] font-mono-tabular text-[11px] text-zinc-300 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            IndoFinity :62024
                          </button>
                          <button
                            type="button"
                            onClick={() => setWsInput('ws://localhost:21213/')}
                            className="px-2.5 py-1 rounded-md bg-white/[0.04] border border-white/[0.08] hover:bg-white/[0.08] font-mono-tabular text-[11px] text-zinc-300 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            TikFinity :21213
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="flex items-center gap-2 pt-0.5">
                      <button
                        type="submit"
                        className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-xs font-semibold bg-gradient-to-b from-[#FE2C55] to-[#E11D48] hover:from-[#FF3B62] hover:to-[#E11D48] text-white shadow-[0_2px_12px_rgba(254,44,85,0.28),inset_0_1px_0_rgba(255,255,255,0.18)] transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap"
                      >
                        <Radio className="w-3.5 h-3.5" />
                        <span>
                          {connection.status === 'connecting'
                            ? 'Menghubungkan...'
                            : connection.status === 'live'
                              ? 'Hubungkan Ulang'
                              : 'Hubungkan Live'}
                        </span>
                      </button>

                      {(connection.status === 'live' || connection.status === 'connecting') && (
                        <button
                          type="button"
                          onClick={onDisconnect}
                          className="py-2.5 px-3.5 rounded-lg text-xs font-medium bg-white/[0.06] border border-white/[0.1] hover:bg-white/[0.1] text-zinc-200 transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap"
                        >
                          Putus
                        </button>
                      )}
                    </div>

                    {connection.errorMessage && (
                      <p className="text-xs text-rose-300 bg-rose-950/40 border border-rose-500/25 rounded-lg px-3 py-2 leading-relaxed">
                        {connection.errorMessage}
                      </p>
                    )}
                  </form>

                  <div className="pt-1 space-y-1.5">
                    <label className="block text-xs text-zinc-400">
                      Link Overlay Chat (OBS)
                      <InfoTip text="Tempelkan link ini ke OBS Studio → Sources (+) → Browser untuk menampilkan overlay chat secara transparan." />
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        readOnly
                        value={chatUrl}
                        onFocus={(e) => e.target.select()}
                        className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.08] font-mono-tabular text-[11px] text-zinc-300 focus:outline-none focus:border-white/25"
                      />
                      <button
                        type="button"
                        onClick={onCopyChatUrl}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white text-zinc-950 hover:bg-zinc-200 text-xs font-semibold transition-all active:scale-[0.98] cursor-pointer shrink-0 whitespace-nowrap"
                      >
                        {chatCopied ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{chatCopied ? 'Tersalin' : 'Salin'}</span>
                      </button>
                    </div>
                  </div>
                </section>

                {/* Simulasi & Uji Pesan */}
                <section className="pt-5 border-t border-white/[0.07] space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-sm font-semibold text-white">
                      Simulasi &amp; Uji Pesan
                    </h2>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={onToggleSimulation}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap ${
                          isSimulating
                            ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
                            : 'bg-white/[0.05] border-white/[0.1] text-zinc-200 hover:bg-white/[0.1]'
                        }`}
                      >
                        {isSimulating ? <Square className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                        <span>{isSimulating ? 'Hentikan' : 'Simulasi'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={onClearMessages}
                        title="Bersihkan Chat"
                        className="p-2 rounded-lg bg-white/[0.04] border border-white/[0.08] hover:bg-white/[0.09] text-zinc-300 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={onResetStats}
                        title="Reset Statistik ke 0"
                        className="p-2 rounded-lg bg-white/[0.04] border border-white/[0.08] hover:bg-white/[0.09] text-zinc-300 transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={testAuthor}
                      onChange={(e) => setTestAuthor(e.target.value)}
                      placeholder="Nama penonton"
                      className="px-3 py-2 rounded-lg bg-white/[0.035] border border-white/[0.09] text-xs text-white focus:outline-none focus:border-[#FE2C55]/55 focus:ring-2 focus:ring-[#FE2C55]/15"
                    />
                    <select
                      value={testRole}
                      onChange={(e) => setTestRole(e.target.value as AuthorRole)}
                      className="px-3 py-2 rounded-lg bg-[#151722] border border-white/[0.09] text-xs text-white focus:outline-none focus:border-[#FE2C55]/55"
                    >
                      <option value="viewer">Penonton</option>
                      <option value="subscriber">Subscriber</option>
                      <option value="moderator">Moderator</option>
                      <option value="owner">Host / Owner</option>
                    </select>
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={testText}
                      onChange={(e) => setTestText(e.target.value)}
                      placeholder="Tulis komentar uji..."
                      className="flex-1 px-3 py-2 rounded-lg bg-white/[0.035] border border-white/[0.09] text-xs text-white focus:outline-none focus:border-[#FE2C55]/55 focus:ring-2 focus:ring-[#FE2C55]/15"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!testText.trim()) return;
                        onSendTestMessage({
                          author: testAuthor,
                          text: testText,
                          role: testRole,
                          type: 'chat',
                        });
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white text-zinc-950 text-xs font-semibold hover:bg-zinc-200 transition-all active:scale-[0.98] cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Kirim</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onSendTestMessage({
                          author: 'sultan_malam',
                          text: 'Mengirim Mawar ×5',
                          role: 'viewer',
                          type: 'gift',
                          giftName: 'Mawar',
                          giftCount: 5,
                          diamondValue: 5,
                        })
                      }
                      className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg bg-rose-500/12 border border-rose-400/25 text-xs font-medium text-rose-200 hover:bg-rose-500/20 transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Gift className="w-3.5 h-3.5" />
                      <span>Uji Gift</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onSendTestMessage({
                          author: '@rizky.fyp',
                          text: 'Baru saja mengikuti host!',
                          role: 'viewer',
                          type: 'follow',
                        })
                      }
                      className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg bg-sky-500/12 border border-sky-400/25 text-xs font-medium text-sky-200 hover:bg-sky-500/20 transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>Uji Follow</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onSendTestMessage({
                          author: 'bintang.live',
                          text: 'Membagikan siaran live ini!',
                          role: 'viewer',
                          type: 'share',
                        })
                      }
                      className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg bg-emerald-500/12 border border-emerald-400/25 text-xs font-medium text-emerald-200 hover:bg-emerald-500/20 transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Uji Share</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onSendTestMessage({
                          author: nextSampleJoinAuthor(),
                          text: 'joined',
                          role: 'viewer',
                          type: 'join',
                        })
                      }
                      className="inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg bg-white/[0.06] border border-white/[0.14] text-xs font-medium text-zinc-200 hover:bg-white/[0.12] transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>Uji Join</span>
                    </button>
                  </div>
                </section>
              </>
            )}

            {activeTab === 'style' && (
              <>
                {/* Gaya Bubble & Animasi Chat Masuk */}
                <section className="space-y-3.5">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-sm font-semibold text-white flex items-center gap-1.5">
                      <MessageSquare className="w-3.5 h-3.5 text-[#FE2C55]" />
                      <span>Gaya &amp; Animasi Chat</span>
                    </h2>
                    <button
                      type="button"
                      onClick={() => setAnimPreviewNonce((n) => n + 1)}
                      className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Play className="w-3 h-3" />
                      <span>Putar Animasi</span>
                    </button>
                  </div>

                  {/* Mini Transparent Bubble Preview (matching Classic / Modern) */}
                  <div className="rounded-xl p-2.5 bg-white/[0.025] border border-white/[0.08] space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-zinc-400 px-0.5">
                      <span>{config.chatLayout === 'classic' ? 'Tema Klasik' : 'Kartu Modern'}</span>
                      <span className="text-zinc-500">
                        {CHAT_ANIMATION_OPTIONS.find((a) => a.id === config.chatAnimation)?.label}
                      </span>
                    </div>
                    <div className="alpha-checkerboard rounded-lg px-3 py-3.5 overflow-hidden border border-white/[0.08]">
                      <motion.div
                        key={`${config.chatLayout}-${config.chatAnimation}-${animPreviewNonce}`}
                        initial={
                          config.chatAnimation === 'pop-bounce'
                            ? { opacity: 0, x: -16, y: 8, scale: 0.85 }
                            : config.chatAnimation === 'slide-up'
                              ? { opacity: 0, y: 18, scale: 0.96 }
                              : config.chatAnimation === 'zoom-fade'
                                ? { opacity: 0, scale: 0.86 }
                                : { opacity: 0, x: -24 }
                        }
                        animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
                        transition={
                          config.chatAnimation === 'pop-bounce'
                            ? { type: 'spring', stiffness: 460, damping: 24, mass: 0.78 }
                            : { duration: 0.3, ease: [0.16, 1, 0.3, 1] }
                        }
                        className={
                          config.chatLayout === 'classic'
                            ? 'inline-flex items-center gap-2.5 px-3 py-1.5 rounded-[18px] bg-[#181A20]/65 border border-white/15 shadow-sm max-w-full'
                            : 'flex items-start gap-2.5 px-3 py-2 rounded-xl bg-[#0A0F1C]/70 border border-white/15 shadow-sm'
                        }
                      >
                        <div className="w-7 h-7 rounded-full bg-gradient-to-br from-rose-500 to-amber-400 border border-white/30 flex items-center justify-center text-[10px] font-bold text-white shrink-0">
                          NU
                        </div>
                        {config.chatLayout === 'classic' ? (
                          <p className="text-[13px] leading-snug text-white chat-classic-outline truncate">
                            <span className="font-bold">Normal User:</span>{' '}
                            <span className="font-semibold">Ini komentar saya.</span>
                          </p>
                        ) : (
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold text-sky-300 leading-tight">
                              Normal User
                            </div>
                            <div className="text-[12.5px] text-white/95 leading-snug mt-0.5 truncate">
                              Ini komentar saya.
                            </div>
                          </div>
                        )}
                      </motion.div>
                    </div>
                  </div>

                  {/* Chat Layout Toggle */}
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-white/[0.035] border border-white/[0.07]">
                    {CHAT_LAYOUT_OPTIONS.map((opt) => {
                      const active = config.chatLayout === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            onChangeConfig((p) => ({ ...p, chatLayout: opt.id }));
                            setAnimPreviewNonce((n) => n + 1);
                          }}
                          className={`relative py-1.5 px-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            active ? 'text-white' : 'text-zinc-400 hover:text-white'
                          }`}
                        >
                          {active && (
                            <motion.div
                              layoutId="chatLayoutActive"
                              transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                              className="absolute inset-0 rounded-lg bg-[#FE2C55] shadow-[0_2px_10px_rgba(254,44,85,0.28)]"
                            />
                          )}
                          <span className="relative z-10">{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Chat Entrance Animation Selector */}
                  <div className="space-y-1.5">
                    <span className="block text-xs text-zinc-400">
                      Animasi Masuk Saat Chat Dikirim
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {CHAT_ANIMATION_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            onChangeConfig((p) => ({ ...p, chatAnimation: opt.id }));
                            setAnimPreviewNonce((n) => n + 1);
                          }}
                          className={`py-1.5 px-2.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                            config.chatAnimation === opt.id
                              ? 'bg-white/15 border-white/30 text-white'
                              : 'bg-white/[0.03] border-white/[0.08] text-zinc-400 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Direct OBS Link Copy (includes chosen chat style + animation) */}
                  <div className="rounded-xl p-2.5 bg-white/[0.025] border border-white/[0.08] space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-zinc-200">
                        Link OBS Overlay (Chat &amp; Animasi)
                      </span>
                      <span className="font-mono-tabular text-[10px] text-zinc-400">
                        {config.chatLayout} · {config.chatAnimation}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        readOnly
                        value={chatUrl}
                        onFocus={(e) => e.target.select()}
                        aria-label="Link OBS Overlay Chat dan Animasi"
                        className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-white/[0.035] border border-white/[0.08] font-mono-tabular text-[11px] text-zinc-300 focus:outline-none focus:border-white/25"
                      />
                      <button
                        type="button"
                        onClick={onCopyChatUrl}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white text-zinc-950 hover:bg-zinc-200 text-xs font-semibold transition-all active:scale-[0.98] cursor-pointer shrink-0 whitespace-nowrap"
                      >
                        {chatCopied ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{chatCopied ? 'Tersalin!' : 'Salin Link'}</span>
                      </button>
                    </div>
                    <p className="text-[11px] text-zinc-400 leading-snug">
                      Tempel link ini ke OBS → <span className="text-zinc-200">Browser Source</span>. Gaya &amp; animasi chat otomatis terbawa.
                    </p>
                  </div>
                </section>

                {/* Pengaturan Umum — Allowed Users */}
                <section className="pt-5 border-t border-white/[0.07] space-y-3">
                  <div>
                    <h2 className="font-display text-sm font-semibold text-white flex items-center gap-1.5">
                      <Settings2 className="w-3.5 h-3.5 text-zinc-300" />
                      <span>Pengaturan Umum</span>
                    </h2>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      Siapa saja yang ditampilkan di overlay chat
                    </p>
                  </div>

                  <div className="space-y-2">
                    <span className="block text-xs text-zinc-400">Allowed Users</span>
                    <div className="flex flex-wrap gap-1.5">
                      {ALLOWED_USER_CHIPS.map((chip) => {
                        const isActive =
                          chip.id === 'all'
                            ? config.allowedUsers.includes('all') || config.allowedUsers.length === 0
                            : config.allowedUsers.includes(chip.id);
                        return (
                          <button
                            key={chip.id}
                            type="button"
                            onClick={() => toggleAllowedUser(chip.id)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap ${
                              isActive
                                ? 'bg-white/[0.14] border-white/35 text-white shadow-sm'
                                : 'bg-white/[0.025] border-white/[0.1] text-zinc-400 hover:text-zinc-200 hover:border-white/20'
                            }`}
                          >
                            {isActive && <Check className="w-3 h-3 text-emerald-400 shrink-0" />}
                            <span>{chip.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-1">
                    <span className="inline-flex items-center gap-1.5 text-xs text-zinc-400">
                      <Shield className="w-3.5 h-3.5 text-zinc-500" />
                      <span>Level Requirement (Level Tim)</span>
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={config.minTeamLevel}
                      onChange={(e) => {
                        const v = parseInt(e.target.value, 10);
                        onChangeConfig((p) => ({
                          ...p,
                          minTeamLevel: Number.isFinite(v) ? Math.min(Math.max(v, 1), 100) : 1,
                        }));
                      }}
                      className="w-20 px-2.5 py-1 rounded-lg bg-white/[0.035] border border-white/[0.09] font-mono-tabular text-xs text-white text-center focus:outline-none focus:border-[#FE2C55]/55"
                    />
                  </div>
                </section>

                {/* Preset Tema Overlay */}
                <section className="pt-5 border-t border-white/[0.07] space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-sm font-semibold text-white flex items-center gap-1.5">
                      <Palette className="w-3.5 h-3.5 text-[#FE2C55]" />
                      <span>Preset Desain Overlay</span>
                    </h2>
                    <button
                      type="button"
                      onClick={onResetConfig}
                      title="Kembalikan pengaturan tampilan ke default"
                      className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset Default</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {OVERLAY_THEME_PRESETS.map((preset) => {
                      const active = config.themePreset === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => onApplyPreset(preset.id)}
                          className={`group text-left p-2.5 rounded-xl border transition-all active:scale-[0.98] cursor-pointer ${
                            active
                              ? 'bg-white/[0.1] border-[#FE2C55]/60 shadow-[0_0_18px_rgba(254,44,85,0.14)]'
                              : 'bg-white/[0.025] border-white/[0.08] hover:bg-white/[0.055] hover:border-white/[0.16]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="text-xs font-semibold text-white truncate">
                              {preset.name}
                            </span>
                            <span className="flex items-center gap-1 shrink-0">
                              <span
                                style={{ backgroundColor: preset.swatchPrimary }}
                                className="w-2.5 h-2.5 rounded-full ring-1 ring-white/25"
                              />
                              <span
                                style={{ backgroundColor: preset.swatchSecondary }}
                                className="w-2.5 h-2.5 rounded-full ring-1 ring-white/25"
                              />
                            </span>
                          </div>
                          <p className="text-[11px] text-zinc-400 leading-snug line-clamp-1">
                            {preset.description}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* Transparansi & Keterbacaan OBS */}
                <section className="pt-5 border-t border-white/[0.07] space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-sm font-semibold text-white flex items-center gap-1.5">
                      <Eye className="w-3.5 h-3.5 text-sky-400" />
                      <span>Transparansi &amp; Teks</span>
                    </h2>
                  </div>

                  <StudioSwitch
                    label="Mode Transparan Penuh (OBS)"
                    tip="Menghapus latar belakang kotak & border agar chat melayang bersih di atas gameplay tanpa kotak hitam."
                    checked={config.transparentMode}
                    onChange={(next) =>
                      onChangeConfig((p) => ({
                        ...p,
                        transparentMode: next,
                        bgOpacity: next ? 0 : p.bgOpacity <= 0.01 ? 0.44 : p.bgOpacity,
                        textShadow: next && p.textShadow === 'none' ? 'strong' : p.textShadow,
                      }))
                    }
                  />

                  <div className="space-y-3.5">
                    <div>
                      <div className="flex justify-between text-xs text-zinc-300 mb-1.5">
                        <span>Opasitas Latar</span>
                        <span className="font-mono-tabular text-zinc-400">
                          {Math.round(config.bgOpacity * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={0.85}
                        step={0.02}
                        value={config.bgOpacity}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value);
                          onChangeConfig((p) => ({
                            ...p,
                            bgOpacity: v,
                            transparentMode: v <= 0.01,
                          }));
                        }}
                        className="w-full studio-slider"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-xs text-zinc-300 mb-1.5">
                        <span>Blur Kaca (Glass)</span>
                        <span className="font-mono-tabular text-zinc-400">{config.blurPx}px</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={24}
                        step={1}
                        value={config.blurPx}
                        onChange={(e) =>
                          onChangeConfig((p) => ({ ...p, blurPx: parseInt(e.target.value, 10) }))
                        }
                        className="w-full studio-slider"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-xs text-zinc-300 mb-1.5">
                        <span>Ukuran Teks</span>
                        <span className="font-mono-tabular text-zinc-400">
                          {config.fontScale.toFixed(2)}×
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.8}
                        max={1.35}
                        step={0.05}
                        value={config.fontScale}
                        onChange={(e) =>
                          onChangeConfig((p) => ({ ...p, fontScale: parseFloat(e.target.value) }))
                        }
                        className="w-full studio-slider"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-xs text-zinc-300 mb-1.5">
                        <span>Sudut Lengkung</span>
                        <span className="font-mono-tabular text-zinc-400">
                          {config.borderRadius}px
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={24}
                        step={2}
                        value={config.borderRadius}
                        onChange={(e) =>
                          onChangeConfig((p) => ({
                            ...p,
                            borderRadius: parseInt(e.target.value, 10),
                          }))
                        }
                        className="w-full studio-slider"
                      />
                    </div>
                  </div>

                  {/* Text Shadow Selector */}
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-zinc-300">
                        Bayangan Teks (Text Shadow)
                        <InfoTip text="Pilih Tebal agar teks komentar tetap sangat tajam dan mudah dibaca di atas gameplay yang cerah atau cepat." />
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {SHADOW_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => onChangeConfig((p) => ({ ...p, textShadow: opt.id }))}
                          className={`py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                            config.textShadow === opt.id
                              ? 'bg-white/15 border-white/30 text-white'
                              : 'bg-white/[0.03] border-white/[0.08] text-zinc-400 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Auto-fade timer */}
                  <div className="pt-2 space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-zinc-300">
                        Hilangkan Pesan Lama
                        <InfoTip text="Pesan chat akan otomatis hilang dengan efek fade-out setelah sekian detik agar layar gameplay tetap lega." />
                      </span>
                      <span className="font-mono-tabular text-zinc-400">
                        {config.fadeAfterSec === 0 ? 'Tetap' : `${config.fadeAfterSec} dtk`}
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {[
                        { sec: 0, label: 'Tetap' },
                        { sec: 15, label: '15d' },
                        { sec: 30, label: '30d' },
                        { sec: 60, label: '60d' },
                      ].map((opt) => (
                        <button
                          key={opt.sec}
                          type="button"
                          onClick={() => onChangeConfig((p) => ({ ...p, fadeAfterSec: opt.sec }))}
                          className={`py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                            config.fadeAfterSec === opt.sec
                              ? 'bg-white/15 border-white/30 text-white'
                              : 'bg-white/[0.03] border-white/[0.08] text-zinc-400 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-zinc-400 whitespace-nowrap">Atur manual:</span>
                      <input
                        type="number"
                        min={0}
                        max={3600}
                        placeholder="0 = Tetap"
                        value={manualFadeInput}
                        onChange={(e) => applyManualFade(e.target.value)}
                        className="flex-1 px-3 py-1.5 rounded-lg bg-white/[0.035] border border-white/[0.09] font-mono-tabular text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#FE2C55]/55"
                      />
                      <span className="text-xs text-zinc-400">detik</span>
                    </div>
                  </div>

                  {/* Batas Chat di Memori (RAM) & Layar */}
                  <div className="pt-2 border-t border-white/[0.07] space-y-3">
                    <div>
                      <div className="flex justify-between text-xs text-zinc-300 mb-1.5">
                        <span>
                          Pesan Tampil di Layar
                          <InfoTip text="Jumlah maksimum gelembung chat yang dirender di layar overlay pada satu waktu." />
                        </span>
                        <span className="font-mono-tabular text-zinc-400">
                          {config.maxMessages} pesan
                        </span>
                      </div>
                      <input
                        type="range"
                        min={5}
                        max={40}
                        step={1}
                        value={config.maxMessages}
                        onChange={(e) =>
                          onChangeConfig((p) => ({
                            ...p,
                            maxMessages: parseInt(e.target.value, 10),
                          }))
                        }
                        className="w-full studio-slider"
                      />
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-zinc-300">
                          Batas Chat di Memori (RAM)
                          <InfoTip text="Pesan paling lama otomatis dibuang agar pemakaian RAM tetap rendah selama live berjam-jam. Pesan terbaru tetap aman." />
                        </span>
                        <span className="font-mono-tabular text-emerald-300 font-semibold">
                          Maks {config.maxStoredMessages || 60}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={20}
                        max={200}
                        step={10}
                        value={config.maxStoredMessages || 60}
                        onChange={(e) =>
                          onChangeConfig((p) => ({
                            ...p,
                            maxStoredMessages: Math.min(
                              200,
                              Math.max(20, parseInt(e.target.value, 10) || 60),
                            ),
                          }))
                        }
                        className="w-full studio-slider"
                      />
                      <div className="grid grid-cols-4 gap-1.5">
                        {[30, 60, 100, 150].map((cap) => (
                          <button
                            key={cap}
                            type="button"
                            onClick={() =>
                              onChangeConfig((p) => ({ ...p, maxStoredMessages: cap }))
                            }
                            className={`py-1 rounded-lg text-[11px] font-mono-tabular border transition-colors cursor-pointer ${
                              (config.maxStoredMessages || 60) === cap
                                ? 'bg-emerald-500/20 border-emerald-400/45 text-emerald-200'
                                : 'bg-white/[0.03] border-white/[0.08] text-zinc-400 hover:text-white'
                            }`}
                          >
                            {cap}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Event Filters */}
                  <div className="pt-2 border-t border-white/[0.07] space-y-1">
                    <StudioSwitch
                      label="Tampilkan Avatar Penonton"
                      checked={config.showAvatars}
                      onChange={(next) => onChangeConfig((p) => ({ ...p, showAvatars: next }))}
                    />
                    <StudioSwitch
                      label="Tampilkan Notif Follow di Chat"
                      checked={config.showFollowEvents}
                      onChange={(next) => onChangeConfig((p) => ({ ...p, showFollowEvents: next }))}
                    />
                    <StudioSwitch
                      label="Tampilkan Notif Share di Chat"
                      checked={config.showShareEvents}
                      onChange={(next) => onChangeConfig((p) => ({ ...p, showShareEvents: next }))}
                    />
                    <StudioSwitch
                      label="Tampilkan Notif Join di Chat"
                      checked={config.showJoinEvents}
                      onChange={(next) => onChangeConfig((p) => ({ ...p, showJoinEvents: next }))}
                    />
                  </div>
                </section>

                {/* Shortcut Global Desktop (.exe) */}
                <section className="pt-5 border-t border-white/[0.07] space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-sm font-semibold text-white flex items-center gap-1.5">
                      <Keyboard className="w-3.5 h-3.5 text-zinc-400" />
                      <span>Shortcut Overlay (.exe)</span>
                      <InfoTip text="Kunci / Tembus Klik membuat jendela overlay di desktop tidak menghalangi klik mouse saat bermain game." />
                    </h2>
                    {!isElectron && (
                      <span className="text-[11px] text-zinc-500">Aktif di Desktop .exe</span>
                    )}
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-zinc-300">Kunci / Tembus Klik</span>
                      <button
                        type="button"
                        disabled={!isElectron}
                        onClick={() => setRecordingTarget('click')}
                        onKeyDown={(e) =>
                          recordingTarget === 'click' && handleRecordKeyDown(e, 'click')
                        }
                        onBlur={() => recordingTarget === 'click' && setRecordingTarget(null)}
                        className={`px-3 py-1.5 rounded-lg font-mono-tabular text-xs border transition-colors ${
                          !isElectron
                            ? 'bg-white/[0.03] border-white/[0.08] text-zinc-500 cursor-default'
                            : recordingTarget === 'click'
                              ? 'bg-[#FE2C55]/25 border-[#FE2C55] text-white cursor-pointer'
                              : electronHotkeys.clickThroughRegistered
                                ? 'bg-white/[0.05] border-white/[0.15] text-white hover:bg-white/[0.1] cursor-pointer'
                                : 'bg-rose-950/50 border-rose-500/50 text-rose-200 cursor-pointer'
                        }`}
                      >
                        {recordingTarget === 'click'
                          ? 'Tekan tombol...'
                          : electronHotkeys.clickThroughKey}
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-zinc-300">Sembunyi / Tampil</span>
                      <button
                        type="button"
                        disabled={!isElectron}
                        onClick={() => setRecordingTarget('toggle')}
                        onKeyDown={(e) =>
                          recordingTarget === 'toggle' && handleRecordKeyDown(e, 'toggle')
                        }
                        onBlur={() => recordingTarget === 'toggle' && setRecordingTarget(null)}
                        className={`px-3 py-1.5 rounded-lg font-mono-tabular text-xs border transition-colors ${
                          !isElectron
                            ? 'bg-white/[0.03] border-white/[0.08] text-zinc-500 cursor-default'
                            : recordingTarget === 'toggle'
                              ? 'bg-[#FE2C55]/25 border-[#FE2C55] text-white cursor-pointer'
                              : electronHotkeys.toggleRegistered
                                ? 'bg-white/[0.05] border-white/[0.15] text-white hover:bg-white/[0.1] cursor-pointer'
                                : 'bg-rose-950/50 border-rose-500/50 text-rose-200 cursor-pointer'
                        }`}
                      >
                        {recordingTarget === 'toggle' ? 'Tekan tombol...' : electronHotkeys.toggleKey}
                      </button>
                    </div>

                    {isElectron && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {[
                          { label: 'Alt+Shift+L / O', click: 'Alt+Shift+L', toggle: 'Alt+Shift+O' },
                          { label: 'F8 / F9', click: 'F8', toggle: 'F9' },
                          { label: 'Alt+Shift+C / V', click: 'Alt+Shift+C', toggle: 'Alt+Shift+V' },
                        ].map((p) => (
                          <button
                            key={p.label}
                            type="button"
                            onClick={() =>
                              onUpdateHotkeys({ clickThroughKey: p.click, toggleKey: p.toggle })
                            }
                            className="px-2.5 py-1 rounded-md bg-white/[0.04] border border-white/[0.08] hover:bg-white/[0.09] font-mono-tabular text-[11px] text-zinc-300 cursor-pointer"
                          >
                            {p.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </section>
              </>
            )}

            {activeTab === 'goals' && (
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-sm font-semibold text-white">Goals Follower</h2>
                  <button
                    type="button"
                    onClick={() => onChangeConfig((p) => ({ ...p, goalCurrent: 0 }))}
                    className="text-xs text-zinc-400 hover:text-white transition-colors cursor-pointer"
                  >
                    Reset 0
                  </button>
                </div>

                {/* Quiet Tabular Progress Readout */}
                <div className="flex items-baseline justify-between py-2.5 border-y border-white/[0.07] text-xs">
                  <span className="text-zinc-400 truncate pr-2">
                    {config.goalTitle.trim() || 'Follow gw'}
                  </span>
                  <span className="font-mono-tabular font-semibold text-white whitespace-nowrap">
                    {goalCurrent} / {goalTarget} · {goalPct}%
                  </span>
                </div>

                {/* Desain Progress Bar */}
                <div className="space-y-2">
                  <label className="block text-xs text-zinc-400 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Gaya Progress Bar</span>
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {GOAL_STYLE_OPTIONS.map((gs) => (
                      <button
                        key={gs.id}
                        type="button"
                        onClick={() => onChangeConfig((p) => ({ ...p, goalStyle: gs.id }))}
                        className={`py-2 px-2.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                          config.goalStyle === gs.id
                            ? 'bg-emerald-500/18 border-emerald-400/45 text-white'
                            : 'bg-white/[0.03] border-white/[0.08] text-zinc-400 hover:text-white'
                        }`}
                      >
                        {gs.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1.5">Judul Goal</label>
                    <input
                      type="text"
                      value={config.goalTitle}
                      onChange={(e) =>
                        onChangeConfig((p) => ({ ...p, goalTitle: e.target.value }))
                      }
                      placeholder="Follow gw"
                      className={inputClass}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1.5">Saat Ini</label>
                      <input
                        type="number"
                        min={0}
                        max={10000000}
                        value={config.goalCurrent}
                        onChange={(e) => {
                          const v = parseInt(e.target.value, 10);
                          onChangeConfig((p) => ({
                            ...p,
                            goalCurrent: Number.isFinite(v) ? Math.max(0, v) : 0,
                          }));
                        }}
                        className="w-full px-3 py-2 rounded-lg bg-white/[0.035] border border-white/[0.09] font-mono-tabular text-xs text-white focus:outline-none focus:border-[#FE2C55]/55 focus:ring-2 focus:ring-[#FE2C55]/15"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1.5">Target</label>
                      <input
                        type="number"
                        min={1}
                        max={10000000}
                        value={config.goalTarget}
                        onChange={(e) => {
                          const v = parseInt(e.target.value, 10);
                          onChangeConfig((p) => ({
                            ...p,
                            goalTarget: Number.isFinite(v) ? Math.max(1, v) : 1,
                          }));
                        }}
                        className="w-full px-3 py-2 rounded-lg bg-white/[0.035] border border-white/[0.09] font-mono-tabular text-xs text-white focus:outline-none focus:border-[#FE2C55]/55 focus:ring-2 focus:ring-[#FE2C55]/15"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 items-end">
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1.5">Label Satuan</label>
                      <input
                        type="text"
                        value={config.goalUnit}
                        onChange={(e) =>
                          onChangeConfig((p) => ({ ...p, goalUnit: e.target.value }))
                        }
                        placeholder="Followers"
                        className="w-full px-3 py-2 rounded-lg bg-white/[0.035] border border-white/[0.09] text-xs text-white focus:outline-none focus:border-[#FE2C55]/55 focus:ring-2 focus:ring-[#FE2C55]/15"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1.5">Warna Bar</label>
                      <div className="flex items-center gap-1.5 h-[34px]">
                        {['#00897B', '#FE2C55', '#0284C7', '#7C3AED', '#16A34A'].map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => onChangeConfig((p) => ({ ...p, goalColor: hex }))}
                            style={{ backgroundColor: hex }}
                            aria-label={`Warna ${hex}`}
                            className={`w-5 h-5 rounded-full cursor-pointer border transition-transform ${
                              config.goalColor.toLowerCase() === hex.toLowerCase()
                                ? 'border-white scale-110'
                                : 'border-white/20 opacity-80 hover:opacity-100'
                            }`}
                          />
                        ))}
                        <input
                          type="color"
                          value={config.goalColor}
                          onChange={(e) =>
                            onChangeConfig((p) => ({ ...p, goalColor: e.target.value }))
                          }
                          className="w-6 h-6 rounded bg-transparent border-0 cursor-pointer p-0"
                          title="Pilih warna kustom"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2">
                    <button
                      type="button"
                      onClick={onCopyGoalUrl}
                      className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-white/[0.05] border border-white/[0.12] hover:bg-white/[0.1] text-xs font-medium text-white transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap"
                    >
                      {goalCopied ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{goalCopied ? 'Tersalin!' : 'Salin Link'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={onDownloadGoalHtml}
                      className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-[#00897B] hover:bg-[#00796B] text-xs font-semibold text-white transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>HTML Goal</span>
                    </button>
                  </div>
                </div>
              </section>
            )}

            {activeTab === 'sound' && (
              <section className="space-y-6">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-sm font-semibold text-white">
                    Suara Notifikasi Live
                  </h2>
                  <span className="text-xs text-zinc-500">MP3 / WAV / OGG</span>
                </div>

                {/* Sound Follow */}
                <div className="space-y-3">
                  <StudioSwitch
                    label="Aktifkan Suara Follow"
                    checked={config.followSoundEnabled}
                    onChange={(next) =>
                      onChangeConfig((p) => ({ ...p, followSoundEnabled: next }))
                    }
                  />

                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="text-xs text-zinc-400 truncate"
                      title={config.followSoundName || 'Suara bawaan (Chime)'}
                    >
                      {config.followSoundName || 'Suara bawaan (Chime)'}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => followFileRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-xs text-zinc-200 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>Pilih</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onTestSound('follow')}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/30 text-xs text-sky-200 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>Uji</span>
                      </button>
                      {config.followSoundName && (
                        <button
                          type="button"
                          onClick={() => onRemoveSound('follow')}
                          title="Hapus suara kustom"
                          className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-rose-500/20 border border-white/[0.08] text-zinc-400 hover:text-rose-300 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-xs text-zinc-400 w-12">Volume</span>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={config.followSoundVolume}
                      onChange={(e) =>
                        onChangeConfig((p) => ({
                          ...p,
                          followSoundVolume: parseFloat(e.target.value),
                        }))
                      }
                      className="flex-1 studio-slider"
                    />
                    <span className="font-mono-tabular text-xs text-zinc-400 w-9 text-right">
                      {Math.round(config.followSoundVolume * 100)}%
                    </span>
                  </div>
                </div>

                {/* Sound Gift */}
                <div className="pt-5 border-t border-white/[0.07] space-y-3">
                  <StudioSwitch
                    label="Aktifkan Suara Gift"
                    checked={config.giftSoundEnabled}
                    onChange={(next) =>
                      onChangeConfig((p) => ({ ...p, giftSoundEnabled: next }))
                    }
                  />

                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="text-xs text-zinc-400 truncate"
                      title={config.giftSoundName || 'Suara bawaan (Chime)'}
                    >
                      {config.giftSoundName || 'Suara bawaan (Chime)'}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => giftFileRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-xs text-zinc-200 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        <span>Pilih</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onTestSound('gift')}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-xs text-rose-200 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>Uji</span>
                      </button>
                      {config.giftSoundName && (
                        <button
                          type="button"
                          onClick={() => onRemoveSound('gift')}
                          title="Hapus suara kustom"
                          className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-rose-500/20 border border-white/[0.08] text-zinc-400 hover:text-rose-300 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-xs text-zinc-400 w-12">Volume</span>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={config.giftSoundVolume}
                      onChange={(e) =>
                        onChangeConfig((p) => ({
                          ...p,
                          giftSoundVolume: parseFloat(e.target.value),
                        }))
                      }
                      className="flex-1 studio-slider"
                    />
                    <span className="font-mono-tabular text-xs text-zinc-400 w-9 text-right">
                      {Math.round(config.giftSoundVolume * 100)}%
                    </span>
                  </div>
                </div>

                {soundError && (
                  <p className="text-xs text-rose-300 bg-rose-950/40 border border-rose-500/25 rounded-lg px-3 py-2 leading-relaxed">
                    {soundError}
                  </p>
                )}
              </section>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </aside>
  );
});
