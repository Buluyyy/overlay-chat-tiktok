import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Gift,
  Heart,
  Play,
  RotateCcw,
  Share2,
  ShieldCheck,
  Trash2,
  Upload,
  UserPlus,
  Volume2,
  VolumeX,
  Bell,
  Sparkles,
} from 'lucide-react';
import type { AudioChannelId, AudioMixerConfig } from '../types/chat';
import {
  AUDIO_CHANNEL_ORDER,
  DEFAULT_AUDIO_MIXER_CONFIG,
  getAllChannelActivityLevels,
  hasActiveAudioPlayback,
  subscribeAudioActivity,
} from '../utils/soundPlayer';

interface AudioMixerWorkspaceProps {
  mixerConfig: AudioMixerConfig;
  onChangeMixer: (updater: (prev: AudioMixerConfig) => AudioMixerConfig) => void;
  onUploadChannelAudio: (channel: AudioChannelId, file: File) => Promise<void>;
  onDeleteChannelAudio: (channel: AudioChannelId) => Promise<void>;
  onTestChannelAudio: (channel: AudioChannelId) => void;
  onTestAllChannels: () => void;
  soundError?: string | null;
}

function getChannelIcon(id: AudioChannelId) {
  switch (id) {
    case 'gift':
      return Gift;
    case 'follow':
      return UserPlus;
    case 'like':
      return Heart;
    case 'share':
      return Share2;
    case 'alert':
      return Sparkles;
    case 'notification':
    default:
      return Bell;
  }
}

export const AudioMixerWorkspace: React.FC<AudioMixerWorkspaceProps> = React.memo(({
  mixerConfig,
  onChangeMixer,
  onUploadChannelAudio,
  onDeleteChannelAudio,
  onTestChannelAudio,
  onTestAllChannels,
  soundError,
}) => {
  const [uploadTarget, setUploadTarget] = useState<AudioChannelId>('gift');
  const [levels, setLevels] = useState<Record<AudioChannelId, number>>({
    gift: 0,
    follow: 0,
    like: 0,
    share: 0,
    alert: 0,
    notification: 0,
  });
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let rafId = 0;
    let mounted = true;
    let running = false;

    const tick = () => {
      if (!mounted) {
        running = false;
        return;
      }
      if (typeof document !== 'undefined' && document.hidden) {
        running = false;
        return;
      }
      const next = getAllChannelActivityLevels();
      setLevels(next);
      const anyNonZero =
        next.gift > 0.005 ||
        next.follow > 0.005 ||
        next.like > 0.005 ||
        next.share > 0.005 ||
        next.alert > 0.005 ||
        next.notification > 0.005;

      if (anyNonZero || hasActiveAudioPlayback()) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        running = false;
      }
    };

    const ensureRunning = () => {
      if (!mounted || running) return;
      if (typeof document !== 'undefined' && document.hidden) return;
      running = true;
      rafId = window.requestAnimationFrame(tick);
    };

    const unsubscribe = subscribeAudioActivity(() => {
      ensureRunning();
    });

    if (hasActiveAudioPlayback()) {
      ensureRunning();
    }

    return () => {
      mounted = false;
      running = false;
      unsubscribe();
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, []);

  return (
    <div className="flex-1 min-h-0 overflow-y-auto studio-scroll bg-[#090A0F] p-5 sm:p-7">
      <input
        ref={fileRef}
        type="file"
        accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac,.webm,.flac,.opus"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          await onUploadChannelAudio(uploadTarget, file);
        }}
      />

      <div className="max-w-6xl mx-auto space-y-6">
        {/* Top Header + Master Bus */}
        <div className="rounded-2xl bg-[#0C0D14] border border-white/[0.08] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">
              Advanced Audio Mixer
            </h2>
            <p className="text-xs text-zinc-400 mt-1">
              Mixer 6 channel independen berbasis Web Audio API dengan anti-duplikat &amp; proteksi tumpang tindih
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            {/* Master Volume */}
            <div className="flex items-center gap-3 px-3.5 py-2 rounded-xl bg-white/[0.03] border border-white/[0.08]">
              <button
                type="button"
                onClick={() =>
                  onChangeMixer((p) => ({ ...p, masterMuted: !p.masterMuted }))
                }
                title={mixerConfig.masterMuted ? 'Unmute Master' : 'Mute Master'}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  mixerConfig.masterMuted
                    ? 'bg-rose-500/20 text-rose-300'
                    : 'bg-white/[0.06] text-white hover:bg-white/[0.12]'
                }`}
              >
                {mixerConfig.masterMuted ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4 text-[#FE2C55]" />
                )}
              </button>
              <div className="w-36">
                <div className="flex justify-between text-[11px] text-zinc-400 mb-1">
                  <span>Master</span>
                  <span className="font-mono-tabular text-white">
                    {mixerConfig.masterMuted ? 'MUTED' : `${mixerConfig.masterVolume}%`}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={mixerConfig.masterVolume}
                  onChange={(e) =>
                    onChangeMixer((p) => ({
                      ...p,
                      masterVolume: parseInt(e.target.value, 10),
                    }))
                  }
                  className="w-full studio-slider"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={onTestAllChannels}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-xs font-medium text-white cursor-pointer whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5 text-emerald-400" />
              <span>Audio Test</span>
            </button>

            <button
              type="button"
              onClick={() => onChangeMixer(() => DEFAULT_AUDIO_MIXER_CONFIG)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.08] text-xs text-zinc-300 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Mixer</span>
            </button>
          </div>
        </div>

        {/* Overlap Protection Strip */}
        <div className="rounded-xl bg-[#0C0D14] border border-white/[0.08] px-4 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-zinc-300">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>
              Anti-Double Play aktif: sinkronisasi Electron &amp; event berulang otomatis disaring.
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs">
            <label className="inline-flex items-center gap-2 text-zinc-200 cursor-pointer">
              <input
                type="checkbox"
                checked={mixerConfig.preventOverlap}
                onChange={(e) =>
                  onChangeMixer((p) => ({ ...p, preventOverlap: e.target.checked }))
                }
                className="accent-[#FE2C55] w-4 h-4 cursor-pointer"
              />
              <span>Cegah Suara Bertumpuk</span>
            </label>

            <div className="flex items-center gap-2">
              <span className="text-zinc-400">Maks Suara Bersamaan:</span>
              <input
                type="number"
                min={1}
                max={8}
                value={mixerConfig.maxConcurrent}
                onChange={(e) =>
                  onChangeMixer((p) => ({
                    ...p,
                    maxConcurrent: Math.min(8, Math.max(1, parseInt(e.target.value, 10) || 3)),
                  }))
                }
                className="w-16 px-2 py-1 rounded-lg bg-white/[0.04] border border-white/[0.1] font-mono-tabular text-xs text-white text-center"
              />
            </div>
          </div>
        </div>

        {soundError && (
          <div className="rounded-xl bg-rose-950/40 border border-rose-500/30 px-4 py-2.5 text-xs text-rose-200">
            {soundError}
          </div>
        )}

        {/* 6 Channel Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {AUDIO_CHANNEL_ORDER.map((channelId) => {
            const ch = mixerConfig.channels[channelId];
            const Icon = getChannelIcon(channelId);
            const activity = levels[channelId] || 0;
            const isActiveNow = activity > 0.04;

            return (
              <div
                key={channelId}
                className={`rounded-2xl border p-4 space-y-4 transition-colors ${
                  ch.enabled && !ch.muted
                    ? 'bg-[#0C0D14] border-white/[0.09]'
                    : 'bg-[#0A0B10] border-white/[0.05] opacity-80'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                        isActiveNow
                          ? 'bg-[#FE2C55]/20 border-[#FE2C55]/50 text-[#FE2C55]'
                          : 'bg-white/[0.04] border-white/[0.08] text-zinc-300'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-white truncate">{ch.label}</h3>
                      <p className="text-[11px] text-zinc-400 truncate">{ch.description}</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={ch.enabled}
                    onClick={() =>
                      onChangeMixer((p) => ({
                        ...p,
                        channels: {
                          ...p.channels,
                          [channelId]: { ...p.channels[channelId], enabled: !ch.enabled },
                        },
                      }))
                    }
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer shrink-0 ${
                      ch.enabled
                        ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                        : 'bg-white/[0.04] border-white/[0.1] text-zinc-400'
                    }`}
                  >
                    {ch.enabled ? 'Aktif' : 'Nonaktif'}
                  </button>
                </div>

                {/* Live Activity VU Meter */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-zinc-400">
                    <span className="inline-flex items-center gap-1">
                      <Activity className="w-3 h-3 text-sky-400" />
                      <span>Indikator Audio</span>
                    </span>
                    <span className="font-mono-tabular">
                      {isActiveNow ? 'Aktif Memutar' : 'Siaga'}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden">
                    <div
                      style={{ width: `${Math.round(activity * 100)}%` }}
                      className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-sky-400 to-[#FE2C55] transition-[width] duration-75"
                    />
                  </div>
                </div>

                {/* Volume Slider + Mute */}
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      onChangeMixer((p) => ({
                        ...p,
                        channels: {
                          ...p.channels,
                          [channelId]: { ...p.channels[channelId], muted: !ch.muted },
                        },
                      }))
                    }
                    title={ch.muted ? 'Unmute Channel' : 'Mute Channel'}
                    className={`p-2 rounded-lg border transition-colors cursor-pointer shrink-0 ${
                      ch.muted
                        ? 'bg-rose-500/18 border-rose-400/40 text-rose-300'
                        : 'bg-white/[0.04] border-white/[0.08] text-zinc-300 hover:text-white'
                    }`}
                  >
                    {ch.muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                  </button>

                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={ch.volume}
                    onChange={(e) =>
                      onChangeMixer((p) => ({
                        ...p,
                        channels: {
                          ...p.channels,
                          [channelId]: {
                            ...p.channels[channelId],
                            volume: parseInt(e.target.value, 10),
                          },
                        },
                      }))
                    }
                    className="flex-1 studio-slider"
                  />

                  <span className="font-mono-tabular text-xs text-zinc-200 w-10 text-right">
                    {ch.muted ? '0%' : `${ch.volume}%`}
                  </span>
                </div>

                {/* Custom Audio File Actions */}
                <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between gap-2">
                  <span
                    className="text-[11px] text-zinc-400 truncate"
                    title={ch.customFileName || 'Chime bawaan Web Audio'}
                  >
                    {ch.customFileName || 'Chime bawaan Web Audio'}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setUploadTarget(channelId);
                        fileRef.current?.click();
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-[11px] text-zinc-200 cursor-pointer whitespace-nowrap"
                    >
                      <Upload className="w-3 h-3" />
                      <span>{ch.customFileName ? 'Ganti' : 'Unggah'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onTestChannelAudio(channelId)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/30 text-[11px] text-sky-200 cursor-pointer whitespace-nowrap"
                    >
                      <Play className="w-3 h-3" />
                      <span>Tes</span>
                    </button>
                    {ch.customFileName && (
                      <button
                        type="button"
                        onClick={() => onDeleteChannelAudio(channelId)}
                        title="Hapus audio custom"
                        className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-rose-500/20 border border-white/[0.08] text-zinc-400 hover:text-rose-300 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
});

