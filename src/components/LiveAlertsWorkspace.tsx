import React, { useMemo, useRef, useState } from 'react';
import {
  Bell,
  Check,
  Copy,
  Download,
  Gift,
  Heart,
  ImagePlus,
  Layers,
  LogIn,
  Play,
  RotateCcw,
  Share2,
  Trash2,
  UserPlus,
  Volume2,
} from 'lucide-react';
import type {
  AlertAnimationPreset,
  AlertEventType,
  AlertFontFamily,
  AlertPosition,
  AlertRuleConfig,
  AudioChannelId,
  BackdropScene,
  LiveAlertSystemConfig,
  QueuedAlertItem,
} from '../types/chat';
import { ALERT_EVENT_ORDER, DEFAULT_LIVE_ALERT_CONFIG } from '../utils/alertEngine';
import { AUDIO_CHANNEL_ORDER } from '../utils/soundPlayer';
import { LiveAlertOverlay } from './LiveAlertOverlay';
import { MountainBackdrop } from './MountainBackdrop';
import gamingBackdrop from '../assets/images/stream_gaming_backdrop_1796025282496.jpg';
import studioBackdrop from '../assets/images/stream_studio_backdrop_1796025283458.jpg';

interface LiveAlertsWorkspaceProps {
  alertConfig: LiveAlertSystemConfig;
  onChangeAlertConfig: (updater: (prev: LiveAlertSystemConfig) => LiveAlertSystemConfig) => void;
  mediaMap: Record<AlertEventType, string | null>;
  onUploadMedia: (eventType: AlertEventType, file: File) => Promise<void>;
  onRemoveMedia: (eventType: AlertEventType) => Promise<void>;
  onTestAlert: (eventType: AlertEventType, customMessage?: string) => void;
  activeAlert: QueuedAlertItem | null;
  queueLength: number;
  alertsObsUrl: string;
  onCopyAlertsUrl: () => void;
  alertsCopied: boolean;
  onDownloadAlertsHtml: () => void;
}

const PRESET_OPTIONS: { id: AlertAnimationPreset; label: string; desc: string }[] = [
  { id: 'neon-pop', label: 'Neon Pop', desc: 'Spring membal & pendar neon' },
  { id: 'smooth-fade', label: 'Smooth Fade', desc: 'Masuk lembut sinematik' },
  { id: 'slide-in', label: 'Slide In', desc: 'Geser cepat gaya broadcast' },
  { id: 'cyber-glow', label: 'Cyber Glow', desc: 'HUD futuristik & aksen garis' },
  { id: 'glass-notification', label: 'Glass Notification', desc: 'Kaca buram elegan' },
  { id: 'gaming-explosion', label: 'Gaming Explosion', desc: 'Ledakan gelombang & dampak' },
];

const POSITION_OPTIONS: { id: AlertPosition; label: string }[] = [
  { id: 'top-left', label: 'Kiri Atas' },
  { id: 'top-center', label: 'Tengah Atas' },
  { id: 'top-right', label: 'Kanan Atas' },
  { id: 'center', label: 'Tengah Layar' },
  { id: 'bottom-left', label: 'Kiri Bawah' },
  { id: 'bottom-center', label: 'Tengah Bawah' },
  { id: 'bottom-right', label: 'Kanan Bawah' },
];

const FONT_OPTIONS: AlertFontFamily[] = [
  'Outfit',
  'Plus Jakarta Sans',
  'DM Sans',
  'JetBrains Mono',
  'Oswald',
  'Playfair Display',
];

function getEventIcon(eventType: AlertEventType) {
  switch (eventType) {
    case 'gift':
      return Gift;
    case 'follow':
      return UserPlus;
    case 'like':
      return Heart;
    case 'share':
      return Share2;
    case 'join':
      return LogIn;
    case 'custom':
    default:
      return Bell;
  }
}

export const LiveAlertsWorkspace: React.FC<LiveAlertsWorkspaceProps> = ({
  alertConfig,
  onChangeAlertConfig,
  mediaMap,
  onUploadMedia,
  onRemoveMedia,
  onTestAlert,
  activeAlert,
  queueLength,
  alertsObsUrl,
  onCopyAlertsUrl,
  alertsCopied,
  onDownloadAlertsHtml,
}) => {
  const [selectedEvent, setSelectedEvent] = useState<AlertEventType>('follow');
  const [previewNonce, setPreviewNonce] = useState(0);
  const [stageBg, setStageBg] = useState<BackdropScene>('alpha');
  const [customTestText, setCustomTestText] = useState('Selamat datang di live malam ini!');
  const [mediaError, setMediaError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const rule = alertConfig.rules[selectedEvent];

  const updateRule = (patch: Partial<AlertRuleConfig>) => {
    onChangeAlertConfig((prev) => ({
      ...prev,
      rules: {
        ...prev.rules,
        [selectedEvent]: {
          ...prev.rules[selectedEvent],
          ...patch,
        },
      },
    }));
  };

  // Synthetic preview item when no live alert is currently playing so user sees live changes immediately
  const previewItem: QueuedAlertItem = useMemo(() => {
    if (activeAlert && activeAlert.eventType === selectedEvent) return activeAlert;
    return {
      id: `preview-${selectedEvent}-${previewNonce}`,
      eventType: selectedEvent,
      author:
        selectedEvent === 'gift'
          ? 'sultan_malam'
          : selectedEvent === 'follow'
            ? '@nadia_fyp'
            : selectedEvent === 'share'
              ? 'bintang.live'
              : selectedEvent === 'join'
                ? 'Jerry26'
                : 'Host Studio',
      message: customTestText || 'Notifikasi Live Penting!',
      giftName: 'Corgi',
      giftCount: 3,
      diamonds: 897,
      likesCount: rule.likeMilestoneStep || 500,
      priority: rule.priority,
      createdAt: Date.now(),
    };
  }, [activeAlert, customTestText, previewNonce, rule.likeMilestoneStep, rule.priority, selectedEvent]);

  return (
    <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden bg-[#090A0F]">
      {/* Left Event & Queue Sidebar */}
      <aside className="w-full lg:w-[440px] shrink-0 border-b lg:border-b-0 lg:border-r border-white/[0.08] bg-[#0C0D14] flex flex-col overflow-hidden">
        <div className="p-4 border-b border-white/[0.07] flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-sm font-semibold text-white">
              Custom Live Alert System
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Antrean pintar, prioritas, animasi, media GIF, &amp; OBS source
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={alertConfig.masterEnabled}
            onClick={() =>
              onChangeAlertConfig((p) => ({ ...p, masterEnabled: !p.masterEnabled }))
            }
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
              alertConfig.masterEnabled
                ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                : 'bg-white/[0.04] border-white/[0.1] text-zinc-400'
            }`}
          >
            {alertConfig.masterEnabled ? 'Alerts ON' : 'Alerts OFF'}
          </button>
        </div>

        {/* Event Selector Grid */}
        <div className="px-4 py-3 border-b border-white/[0.07] grid grid-cols-3 gap-1.5">
          {ALERT_EVENT_ORDER.map((evt) => {
            const item = alertConfig.rules[evt];
            const Icon = getEventIcon(evt);
            const active = selectedEvent === evt;
            return (
              <button
                key={evt}
                type="button"
                onClick={() => {
                  setSelectedEvent(evt);
                  setPreviewNonce((n) => n + 1);
                }}
                className={`flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
                  active
                    ? 'bg-[#FE2C55]/18 border-[#FE2C55]/60 text-white'
                    : 'bg-white/[0.03] border-white/[0.07] text-zinc-400 hover:text-white'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 truncate">
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                    item.enabled ? 'bg-emerald-400' : 'bg-zinc-600'
                  }`}
                />
              </button>
            );
          })}
        </div>

        {/* Hidden File Input for Alert Image / GIF */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="hidden"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) return;
            setMediaError(null);
            try {
              await onUploadMedia(selectedEvent, file);
            } catch (err) {
              setMediaError(err instanceof Error ? err.message : 'Gagal mengunggah gambar/GIF.');
            }
          }}
        />

        {/* Selected Rule Controls */}
        <div className="flex-1 min-h-0 overflow-y-auto studio-scroll p-4 space-y-5">
          {/* Enable & Priority */}
          <div className="flex items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-zinc-200 cursor-pointer">
              <input
                type="checkbox"
                checked={rule.enabled}
                onChange={(e) => updateRule({ enabled: e.target.checked })}
                className="accent-[#FE2C55] w-4 h-4 rounded cursor-pointer"
              />
              <span>Aktifkan Alert {rule.label}</span>
            </label>

            <button
              type="button"
              onClick={() => updateRule(DEFAULT_LIVE_ALERT_CONFIG.rules[selectedEvent])}
              className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-white cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset Event</span>
            </button>
          </div>

          {selectedEvent === 'like' && (
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">
                Kelipatan Like Milestone (Setiap N Likes)
              </label>
              <input
                type="number"
                min={10}
                max={100000}
                step={50}
                value={rule.likeMilestoneStep || 500}
                onChange={(e) =>
                  updateRule({
                    likeMilestoneStep: Math.max(10, parseInt(e.target.value, 10) || 500),
                  })
                }
                className="w-full px-3 py-2 rounded-lg bg-white/[0.035] border border-white/[0.09] font-mono-tabular text-xs text-white focus:outline-none focus:border-[#FE2C55]/55"
              />
            </div>
          )}

          {/* Preset Animasi */}
          <div className="space-y-2">
            <span className="block text-xs font-medium text-zinc-300">Preset Animasi</span>
            <div className="grid grid-cols-2 gap-1.5">
              {PRESET_OPTIONS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    updateRule({ preset: p.id });
                    setPreviewNonce((n) => n + 1);
                  }}
                  className={`text-left p-2 rounded-lg border transition-colors cursor-pointer ${
                    rule.preset === p.id
                      ? 'bg-[#FE2C55]/15 border-[#FE2C55]/55 text-white'
                      : 'bg-white/[0.025] border-white/[0.08] text-zinc-400 hover:text-white'
                  }`}
                >
                  <div className="text-xs font-semibold">{p.label}</div>
                  <div className="text-[11px] text-zinc-400 truncate">{p.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Custom Text Templates */}
          <div className="space-y-2.5 pt-3 border-t border-white/[0.07]">
            <div>
              <label className="block text-xs text-zinc-400 mb-1">
                Teks Utama (Token: {'{user}'}, {'{gift}'}, {'{count}'}, {'{diamonds}'}, {'{likes}'})
              </label>
              <input
                type="text"
                value={rule.templateText}
                onChange={(e) => updateRule({ templateText: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-white/[0.035] border border-white/[0.09] text-xs text-white focus:outline-none focus:border-[#FE2C55]/55"
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Sub-teks Notifikasi</label>
              <input
                type="text"
                value={rule.subText}
                onChange={(e) => updateRule({ subText: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-white/[0.035] border border-white/[0.09] text-xs text-white focus:outline-none focus:border-[#FE2C55]/55"
              />
            </div>
          </div>

          {/* Font, Size, Colors & Gradient */}
          <div className="space-y-3 pt-3 border-t border-white/[0.07]">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Jenis Font</label>
                <select
                  value={rule.fontFamily}
                  onChange={(e) => updateRule({ fontFamily: e.target.value as AlertFontFamily })}
                  className="w-full px-2.5 py-2 rounded-lg bg-[#151722] border border-white/[0.09] text-xs text-white focus:outline-none"
                >
                  {FONT_OPTIONS.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <div className="flex justify-between text-xs text-zinc-400 mb-1">
                  <span>Ukuran Font</span>
                  <span className="font-mono-tabular text-zinc-300">{rule.fontSize}px</span>
                </div>
                <input
                  type="range"
                  min={14}
                  max={34}
                  step={1}
                  value={rule.fontSize}
                  onChange={(e) => updateRule({ fontSize: parseInt(e.target.value, 10) })}
                  className="w-full studio-slider mt-2"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 items-center">
              <label className="flex items-center gap-2 text-xs text-zinc-300">
                <input
                  type="color"
                  value={rule.primaryColor}
                  onChange={(e) => updateRule({ primaryColor: e.target.value })}
                  className="w-7 h-7 rounded bg-transparent border-0 cursor-pointer p-0"
                />
                <span>Utama</span>
              </label>
              <label className="flex items-center gap-2 text-xs text-zinc-300">
                <input
                  type="color"
                  value={rule.secondaryColor}
                  onChange={(e) => updateRule({ secondaryColor: e.target.value })}
                  className="w-7 h-7 rounded bg-transparent border-0 cursor-pointer p-0"
                />
                <span>Sekunder</span>
              </label>
              <label className="inline-flex items-center gap-1.5 text-xs text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={rule.useGradient}
                  onChange={(e) => updateRule({ useGradient: e.target.checked })}
                  className="accent-[#FE2C55] w-3.5 h-3.5 cursor-pointer"
                />
                <span>Gradient</span>
              </label>
            </div>
          </div>

          {/* Media Gambar / GIF & Audio */}
          <div className="space-y-3 pt-3 border-t border-white/[0.07]">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="block text-xs font-medium text-zinc-200">Gambar / GIF Alert</span>
                <span className="block text-[11px] text-zinc-400 truncate">
                  {rule.imageName || 'Menggunakan ikon bawaan'}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-xs text-white cursor-pointer whitespace-nowrap"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>Unggah GIF/Img</span>
                </button>
                {mediaMap[selectedEvent] && (
                  <button
                    type="button"
                    onClick={() => onRemoveMedia(selectedEvent)}
                    title="Hapus media"
                    className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-rose-500/20 border border-white/[0.08] text-zinc-400 hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
            {mediaError && <p className="text-xs text-rose-300">{mediaError}</p>}

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs text-zinc-400 mb-1 flex items-center gap-1">
                  <Volume2 className="w-3 h-3" />
                  <span>Channel Suara</span>
                </label>
                <select
                  value={rule.soundChannel}
                  onChange={(e) => updateRule({ soundChannel: e.target.value as AudioChannelId })}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#151722] border border-white/[0.09] text-xs text-white focus:outline-none"
                >
                  {AUDIO_CHANNEL_ORDER.map((ch) => (
                    <option key={ch} value={ch}>
                      {ch.toUpperCase()}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <div className="flex justify-between text-xs text-zinc-400 mb-1">
                  <span>Volume Event</span>
                  <span className="font-mono-tabular text-zinc-300">{rule.volume}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={rule.volume}
                  onChange={(e) => updateRule({ volume: parseInt(e.target.value, 10) })}
                  className="w-full studio-slider mt-2"
                />
              </div>
            </div>
          </div>

          {/* Posisi, Durasi, Ukuran, Prioritas */}
          <div className="space-y-3 pt-3 border-t border-white/[0.07]">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Posisi Alert</label>
                <select
                  value={rule.position}
                  onChange={(e) => updateRule({ position: e.target.value as AlertPosition })}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#151722] border border-white/[0.09] text-xs text-white focus:outline-none"
                >
                  {POSITION_OPTIONS.map((pos) => (
                    <option key={pos.id} value={pos.id}>
                      {pos.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <div className="flex justify-between text-xs text-zinc-400 mb-1">
                  <span>Durasi Tampil</span>
                  <span className="font-mono-tabular text-zinc-300">{rule.durationSec} dtk</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={12}
                  step={0.5}
                  value={rule.durationSec}
                  onChange={(e) => updateRule({ durationSec: parseFloat(e.target.value) })}
                  className="w-full studio-slider mt-2"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <div className="flex justify-between text-xs text-zinc-400 mb-1">
                  <span>Ukuran Alert</span>
                  <span className="font-mono-tabular text-zinc-300">{rule.scale.toFixed(2)}×</span>
                </div>
                <input
                  type="range"
                  min={0.7}
                  max={1.45}
                  step={0.05}
                  value={rule.scale}
                  onChange={(e) => updateRule({ scale: parseFloat(e.target.value) })}
                  className="w-full studio-slider mt-1"
                />
              </div>
              <div>
                <div className="flex justify-between text-xs text-zinc-400 mb-1">
                  <span>Prioritas Antrean</span>
                  <span className="font-mono-tabular text-zinc-300">{rule.priority}/10</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={10}
                  step={1}
                  value={rule.priority}
                  onChange={(e) => updateRule({ priority: parseInt(e.target.value, 10) })}
                  className="w-full studio-slider mt-1"
                />
              </div>
            </div>
          </div>

          {/* Queue Settings */}
          <div className="space-y-2.5 pt-3 border-t border-white/[0.07]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-zinc-200 inline-flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-sky-400" />
                <span>Sistem Antrean Alert</span>
              </span>
              <span className="font-mono-tabular text-[11px] text-zinc-400">
                Antrean: {queueLength}
              </span>
            </div>
            <label className="flex items-center justify-between text-xs text-zinc-300 cursor-pointer">
              <span>Antrekan Alert (Hindari Bertumpuk)</span>
              <input
                type="checkbox"
                checked={alertConfig.queue.queueEnabled}
                onChange={(e) =>
                  onChangeAlertConfig((p) => ({
                    ...p,
                    queue: { ...p.queue, queueEnabled: e.target.checked },
                  }))
                }
                className="accent-[#FE2C55] w-4 h-4 cursor-pointer"
              />
            </label>
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="text-zinc-400">Jeda Antar Alert (ms)</span>
              <input
                type="number"
                min={0}
                max={3000}
                step={100}
                value={alertConfig.queue.gapMs}
                onChange={(e) =>
                  onChangeAlertConfig((p) => ({
                    ...p,
                    queue: {
                      ...p.queue,
                      gapMs: Math.min(3000, Math.max(0, parseInt(e.target.value, 10) || 0)),
                    },
                  }))
                }
                className="w-24 px-2.5 py-1 rounded-lg bg-white/[0.035] border border-white/[0.09] font-mono-tabular text-xs text-white text-center"
              />
            </div>
          </div>
        </div>
      </aside>

      {/* Right Stage: Live Alert Preview & OBS Integration */}
      <section className="flex-1 min-w-0 flex flex-col overflow-hidden studio-stage-grid">
        <div className="px-5 py-3 bg-[#0B0C12]/92 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            {(['alpha', 'gaming', 'studio', 'mountain'] as BackdropScene[]).map((bg) => (
              <button
                key={bg}
                type="button"
                onClick={() => setStageBg(bg)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  stageBg === bg
                    ? 'bg-white/[0.12] text-white'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {bg === 'alpha'
                  ? 'Transparan'
                  : bg === 'gaming'
                    ? 'Gameplay'
                    : bg === 'studio'
                      ? 'Studio'
                      : 'Pegunungan'}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {selectedEvent === 'custom' && (
              <input
                type="text"
                value={customTestText}
                onChange={(e) => setCustomTestText(e.target.value)}
                placeholder="Pesan custom alert..."
                className="px-3 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.1] text-xs text-white w-52 focus:outline-none focus:border-[#FE2C55]/55"
              />
            )}
            <button
              type="button"
              onClick={() => setPreviewNonce((n) => n + 1)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-xs font-medium text-white cursor-pointer whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Preview Animasi</span>
            </button>
            <button
              type="button"
              onClick={() => onTestAlert(selectedEvent, customTestText)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-gradient-to-b from-[#FE2C55] to-[#E11D48] hover:from-[#FF3B62] hover:to-[#E11D48] text-xs font-semibold text-white shadow-[0_2px_12px_rgba(254,44,85,0.28)] cursor-pointer whitespace-nowrap"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>Test Alert + Suara</span>
            </button>
          </div>
        </div>

        <div className="relative flex-1 min-h-[380px] overflow-hidden flex items-center justify-center">
          {stageBg === 'mountain' && <MountainBackdrop />}
          {stageBg === 'alpha' && <div className="absolute inset-0 alpha-checkerboard" />}
          {stageBg === 'gaming' && (
            <img src={gamingBackdrop} alt="" className="absolute inset-0 w-full h-full object-cover" />
          )}
          {stageBg === 'studio' && (
            <img src={studioBackdrop} alt="" className="absolute inset-0 w-full h-full object-cover" />
          )}

          <LiveAlertOverlay
            activeAlert={previewItem}
            alertConfig={{ ...alertConfig, masterEnabled: true }}
            mediaMap={mediaMap}
          />
        </div>

        {/* OBS Browser Source & Standalone HTML Bar */}
        <div className="px-5 py-3 bg-[#0B0C12]/95 border-t border-white/[0.08] flex flex-wrap items-center gap-2.5 shrink-0">
          <span className="text-xs font-medium text-zinc-400">OBS Alerts URL</span>
          <input
            type="text"
            readOnly
            value={alertsObsUrl}
            onFocus={(e) => e.target.select()}
            className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.1] font-mono-tabular text-xs text-zinc-200 focus:outline-none"
          />
          <button
            type="button"
            onClick={onCopyAlertsUrl}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white text-zinc-950 hover:bg-zinc-200 text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            {alertsCopied ? (
              <Check className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>{alertsCopied ? 'Tersalin' : 'Salin Link Alerts'}</span>
          </button>
          <button
            type="button"
            onClick={onDownloadAlertsHtml}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FE2C55] hover:bg-[#E11D48] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor HTML Alerts</span>
          </button>
        </div>
      </section>
    </div>
  );
};
