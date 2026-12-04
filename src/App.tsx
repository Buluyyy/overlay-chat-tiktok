import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Minimize2, X } from 'lucide-react';
import { FollowerGoalWidget } from './components/FollowerGoalWidget';
import { LiveAlertOverlay } from './components/LiveAlertOverlay';
import type { PreviewTab } from './components/PreviewStage';
import { StudioHeader } from './components/StudioHeader';
import { TikTokWidget } from './components/TikTokWidget';
import { useFloatingPip } from './hooks/useFloatingPip';
import type {
  AlertEventType,
  AnalyticsDataSource,
  AnalyticsSessionSummary,
  AudioChannelId,
  AudioMixerConfig,
  AuthorRole,
  ConnectionLogEntry,
  ConnectionMonitorState,
  ConnectionRetryConfig,
  CustomThemeData,
  ElectronUpdaterState,
  LiveAlertSystemConfig,
  OverlayThemePreset,
  QueuedAlertItem,
  StudioWorkspaceTab,
  TikTokConnectionMode,
  TikTokConnectionState,
  TikTokEventType,
  TikTokMessage,
  TikTokOverlayConfig,
  TikTokStats,
} from './types/chat';
import {
  DEFAULT_LIVE_ALERT_CONFIG,
  deleteAlertMedia,
  getAllAlertMediaDataUrls,
  loadLiveAlertConfig,
  preloadAllAlertMedia,
  revokeAllAlertObjectUrls,
  saveAlertMedia,
  saveLiveAlertConfig,
} from './utils/alertEngine';
import {
  buildAnalyticsCsv,
  clearAnalyticsHistory,
  cloneAnalyticsSnapshot,
  createEmptyAnalyticsState,
  loadAnalyticsHistory,
  mutateAnalyticsInPlace,
  saveAnalyticsSessionToHistory,
  type LiveSessionAnalyticsData,
} from './utils/analyticsStore';
import {
  downloadTextFile,
  generateStandaloneAlertsHtml,
  generateStandaloneFollowerGoalHtml,
  generateStandaloneTikTokHtml,
} from './utils/exportOverlay';
import {
  DEFAULT_TIKTOK_CONFIG,
  decodeConfigFromParams,
  encodeConfigToParams,
  encodeGoalConfigToParams,
  getAuthorAccentColor,
  getThemeDefinition,
} from './utils/presets';
import {
  createCustomTikTokMessage,
  createNextTikTokSimulatedMessage,
} from './utils/simulator';
import {
  AUDIO_CHANNEL_ORDER,
  DEFAULT_AUDIO_MIXER_CONFIG,
  deleteCustomSound,
  getAllStoredSoundDataUrls,
  listCustomSoundMetadata,
  loadAudioMixerConfig,
  playAlertSound,
  pruneAudioCaches,
  saveAudioMixerConfig,
  saveCustomSound,
  unlockAudioPlayback,
  type SoundSlot,
} from './utils/soundPlayer';
import {
  applyCustomThemeToOverlayConfig,
  BUILTIN_CUSTOM_THEMES,
  createNewCustomTheme,
  loadSavedThemes,
  parseImportedThemeJson,
  saveThemesToStorage,
} from './utils/themeBuilder';

const ControlSidebar = lazy(() =>
  import('./components/ControlSidebar').then((m) => ({ default: m.ControlSidebar })),
);
const PreviewStage = lazy(() =>
  import('./components/PreviewStage').then((m) => ({ default: m.PreviewStage })),
);
const LiveAlertsWorkspace = lazy(() =>
  import('./components/LiveAlertsWorkspace').then((m) => ({ default: m.LiveAlertsWorkspace })),
);
const AudioMixerWorkspace = lazy(() =>
  import('./components/AudioMixerWorkspace').then((m) => ({ default: m.AudioMixerWorkspace })),
);
const ThemeBuilderWorkspace = lazy(() =>
  import('./components/ThemeBuilderWorkspace').then((m) => ({ default: m.ThemeBuilderWorkspace })),
);
const AnalyticsWorkspace = lazy(() =>
  import('./components/AnalyticsWorkspace').then((m) => ({ default: m.AnalyticsWorkspace })),
);
const ConnectionMonitorWorkspace = lazy(() =>
  import('./components/ConnectionMonitorWorkspace').then((m) => ({
    default: m.ConnectionMonitorWorkspace,
  })),
);
const PerformanceMonitorWorkspace = lazy(() =>
  import('./components/PerformanceMonitorWorkspace').then((m) => ({
    default: m.PerformanceMonitorWorkspace,
  })),
);
const UpdateCenterWorkspace = lazy(() =>
  import('./components/UpdateCenterWorkspace').then((m) => ({ default: m.UpdateCenterWorkspace })),
);

function WorkspaceLoader() {
  return (
    <div className="flex-1 min-h-0 flex items-center justify-center bg-[#090A0F] text-xs text-zinc-400">
      Memuat modul studio...
    </div>
  );
}

const CONFIG_STORAGE_KEY = 'layarchat_tiktok_config_v1';
const RETRY_CONFIG_STORAGE_KEY = 'layarchat_retry_config_v1';
const SYNC_CHANNEL_NAME = 'layarchat_tiktok_sync';

const DEFAULT_RETRY_CONFIG: ConnectionRetryConfig = {
  autoReconnect: true,
  reconnectDelaySec: 5,
  maxRetries: 5,
  connectionTimeoutSec: 15,
};

const DEFAULT_UPDATER_STATE: ElectronUpdaterState = {
  supported: false,
  isPackaged: false,
  currentVersion: '1.0.0',
  latestVersion: null,
  status: 'unconfigured',
  progressPercent: 0,
  bytesPerSecond: 0,
  transferredBytes: 0,
  totalBytes: 0,
  releaseNotes: '',
  feedUrl: '',
  providerConfigured: false,
  lastCheckedAt: null,
  error: null,
};

function loadInitialConfig(): TikTokOverlayConfig {
  const search = typeof window !== 'undefined' ? window.location.search : '';
  if (
    search &&
    (search.includes('opacity=') ||
      search.includes('ws=') ||
      search.includes('u=') ||
      search.includes('gt=') ||
      search.includes('preset=') ||
      search.includes('cl=') ||
      search.includes('ca=') ||
      search.includes('mode=overlay') ||
      search.includes('mode=goal') ||
      search.includes('mode=alerts'))
  ) {
    return decodeConfigFromParams(search);
  }
  try {
    const saved = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as Partial<TikTokOverlayConfig>;
      const merged = { ...DEFAULT_TIKTOK_CONFIG, ...parsed };
      if (typeof parsed.transparentMode !== 'boolean' && merged.bgOpacity <= 0.01) {
        merged.transparentMode = true;
      }
      return merged;
    }
  } catch {
    // Ignore storage read error
  }
  return DEFAULT_TIKTOK_CONFIG;
}

function loadRetryConfig(): ConnectionRetryConfig {
  if (typeof window === 'undefined') return DEFAULT_RETRY_CONFIG;
  try {
    const raw = localStorage.getItem(RETRY_CONFIG_STORAGE_KEY);
    if (!raw) return DEFAULT_RETRY_CONFIG;
    const parsed = JSON.parse(raw) as Partial<ConnectionRetryConfig>;
    return {
      autoReconnect:
        typeof parsed.autoReconnect === 'boolean'
          ? parsed.autoReconnect
          : DEFAULT_RETRY_CONFIG.autoReconnect,
      reconnectDelaySec: Math.min(
        60,
        Math.max(2, Number(parsed.reconnectDelaySec) || DEFAULT_RETRY_CONFIG.reconnectDelaySec),
      ),
      maxRetries: Math.min(
        20,
        Math.max(1, Number(parsed.maxRetries) || DEFAULT_RETRY_CONFIG.maxRetries),
      ),
      connectionTimeoutSec: Math.min(
        30,
        Math.max(
          5,
          Number(parsed.connectionTimeoutSec) || DEFAULT_RETRY_CONFIG.connectionTimeoutSec,
        ),
      ),
    };
  } catch {
    return DEFAULT_RETRY_CONFIG;
  }
}

export function App() {
  const urlParams = useMemo(
    () => new URLSearchParams(typeof window !== 'undefined' ? window.location.search : ''),
    [],
  );
  const modeParam = urlParams.get('mode');
  const isChatOverlayMode = modeParam === 'overlay';
  const isGoalOverlayMode = modeParam === 'goal';
  const isAlertsOverlayMode = modeParam === 'alerts';
  const isOverlayMode = isChatOverlayMode || isGoalOverlayMode || isAlertsOverlayMode;
  const isElectronRuntime = Boolean(window.electronAPI?.isElectron);
  const isElectronOverlayWindow =
    isOverlayMode && (urlParams.get('electron') === '1' || isElectronRuntime);

  const [activeWorkspace, setActiveWorkspace] = useState<StudioWorkspaceTab>('studio');
  const [config, setConfig] = useState<TikTokOverlayConfig>(loadInitialConfig);
  const [previewTab, setPreviewTab] = useState<PreviewTab>('chat');
  const [chatCopied, setChatCopied] = useState(false);
  const [goalCopied, setGoalCopied] = useState(false);
  const [alertsCopied, setAlertsCopied] = useState(false);
  const [messages, setMessages] = useState<TikTokMessage[]>([]);
  const [stats, setStats] = useState<TikTokStats>({
    viewers: 0,
    diamonds: 0,
    followers: 0,
    likes: 0,
  });
  const [connection, setConnection] = useState<TikTokConnectionState>({
    status: 'offline',
    username: config.username,
    wsConnected: false,
  });
  const [isSimulating, setIsSimulating] = useState(false);
  const [isBrowserLocked, setIsBrowserLocked] = useState(false);
  const [isFullscreenPreview, setIsFullscreenPreview] = useState(false);
  const [soundError, setSoundError] = useState<string | null>(null);
  const [feedbackText, setFeedbackText] = useState<string | null>(null);

  // V2.1 Feature 1: Custom Live Alerts
  const [alertConfig, setAlertConfig] = useState<LiveAlertSystemConfig>(loadLiveAlertConfig);
  const [alertMediaMap, setAlertMediaMap] = useState<Record<AlertEventType, string | null>>({
    follow: null,
    gift: null,
    like: null,
    share: null,
    join: null,
    custom: null,
  });
  const [activeAlert, setActiveAlert] = useState<QueuedAlertItem | null>(null);
  const [alertQueueLength, setAlertQueueLength] = useState(0);

  // V2.1 Feature 2: Audio Mixer
  const [mixerConfig, setMixerConfig] = useState<AudioMixerConfig>(loadAudioMixerConfig);

  // V2.1 Feature 3: Custom Theme Builder
  const [customThemes, setCustomThemes] = useState<CustomThemeData[]>(loadSavedThemes);
  const [syncedCustomTheme, setSyncedCustomTheme] = useState<CustomThemeData | null>(null);

  // V2.1 Feature 4: Live Analytics (strictly separated Real vs Simulation)
  const [realAnalytics, setRealAnalytics] = useState<LiveSessionAnalyticsData>(() =>
    createEmptyAnalyticsState('real'),
  );
  const [simAnalytics, setSimAnalytics] = useState<LiveSessionAnalyticsData>(() =>
    createEmptyAnalyticsState('simulation'),
  );
  const [analyticsHistory, setAnalyticsHistory] =
    useState<AnalyticsSessionSummary[]>(loadAnalyticsHistory);

  // V2.1 Feature 5: Connection Monitor & Auto Reconnect
  const [retryConfig, setRetryConfig] = useState<ConnectionRetryConfig>(loadRetryConfig);
  const [monitor, setMonitor] = useState<ConnectionMonitorState>({
    monitorStatus: 'disconnected',
    connectedSince: null,
    lastConnectedAt: null,
    lastDisconnectedAt: null,
    reconnectAttempts: 0,
    nextRetryAt: null,
    lastError: null,
    serverHealth: { status: 'unknown' },
    logs: [],
  });

  // V2.1 Feature 6: Electron Updater
  const [updaterState, setUpdaterState] = useState<ElectronUpdaterState>(DEFAULT_UPDATER_STATE);

  // Refs for stable event callbacks & cleanup
  const wsRef = useRef<WebSocket | null>(null);
  const sseRef = useRef<EventSource | null>(null);
  const streakSeenRef = useRef<Map<string, number>>(new Map());
  const joinSeenRef = useRef<Map<string, number>>(new Map());
  const channelRef = useRef<BroadcastChannel | null>(null);
  const configRef = useRef<TikTokOverlayConfig>(config);
  const alertConfigRef = useRef<LiveAlertSystemConfig>(alertConfig);
  const mixerConfigRef = useRef<AudioMixerConfig>(mixerConfig);
  const retryConfigRef = useRef<ConnectionRetryConfig>(retryConfig);
  const monitorRef = useRef<ConnectionMonitorState>(monitor);
  const feedbackTimerRef = useRef<number | null>(null);

  const alertQueueRef = useRef<QueuedAlertItem[]>([]);
  const activeAlertRef = useRef<QueuedAlertItem | null>(null);
  const alertTimerRef = useRef<number | null>(null);
  const alertGapTimerRef = useRef<number | null>(null);
  const alertDedupeRef = useRef<Map<string, number>>(new Map());
  const realLikeMilestoneRef = useRef<number>(0);
  const simLikeMilestoneRef = useRef<number>(0);

  const realUniqueChattersRef = useRef<Set<string>>(new Set());
  const simUniqueChattersRef = useRef<Set<string>>(new Set());
  const realAnalyticsRef = useRef<LiveSessionAnalyticsData>(realAnalytics);
  const simAnalyticsRef = useRef<LiveSessionAnalyticsData>(simAnalytics);
  const realAnalyticsDirtyRef = useRef<boolean>(false);
  const simAnalyticsDirtyRef = useRef<boolean>(false);
  const activeWorkspaceRef = useRef<StudioWorkspaceTab>(activeWorkspace);
  const overlayPeerActiveRef = useRef<boolean>(false);
  const syncThrottleTimerRef = useRef<number | null>(null);
  const appStartedAtRef = useRef<number>(Date.now());

  const manualDisconnectRef = useRef<boolean>(false);
  const retryTimerRef = useRef<number | null>(null);
  const connectTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    configRef.current = config;
  }, [config]);
  useEffect(() => {
    alertConfigRef.current = alertConfig;
  }, [alertConfig]);
  useEffect(() => {
    mixerConfigRef.current = mixerConfig;
  }, [mixerConfig]);
  useEffect(() => {
    retryConfigRef.current = retryConfig;
  }, [retryConfig]);
  useEffect(() => {
    monitorRef.current = monitor;
  }, [monitor]);
  useEffect(() => {
    activeWorkspaceRef.current = activeWorkspace;
  }, [activeWorkspace]);

  const activeCustomTheme = useMemo(() => {
    if (isOverlayMode && syncedCustomTheme) return syncedCustomTheme;
    if (!config.activeCustomThemeId) return null;
    return customThemes.find((t) => t.id === config.activeCustomThemeId) || null;
  }, [config.activeCustomThemeId, customThemes, isOverlayMode, syncedCustomTheme]);

  // Lazy-load custom audio metadata (without decoding multi-MB strings) & managed Blob Object URLs for alert media
  useEffect(() => {
    let active = true;
    listCustomSoundMetadata().then((loaded) => {
      if (!active || isOverlayMode) return;
      setConfig((prev) => {
        const nextFollowName = loaded.follow?.name ?? '';
        const nextGiftName = loaded.gift?.name ?? '';
        if (prev.followSoundName === nextFollowName && prev.giftSoundName === nextGiftName) {
          return prev;
        }
        return {
          ...prev,
          followSoundName: nextFollowName,
          giftSoundName: nextGiftName,
        };
      });
      setMixerConfig((prev) => {
        const nextChannels = { ...prev.channels };
        let changed = false;
        for (const ch of AUDIO_CHANNEL_ORDER) {
          const fname = loaded[ch]?.name ?? '';
          if (nextChannels[ch].customFileName !== fname) {
            nextChannels[ch] = { ...nextChannels[ch], customFileName: fname };
            changed = true;
          }
        }
        return changed ? { ...prev, channels: nextChannels } : prev;
      });
    });

    preloadAllAlertMedia().then((map) => {
      if (!active) return;
      setAlertMediaMap(map);
    });

    return () => {
      active = false;
      revokeAllAlertObjectUrls();
    };
  }, [isOverlayMode]);

  // Enforce maxStoredMessages trim whenever user lowers the RAM limit
  useEffect(() => {
    const cap = Math.min(200, Math.max(20, config.maxStoredMessages || 60));
    setMessages((prev) => (prev.length > cap ? prev.slice(-cap) : prev));
  }, [config.maxStoredMessages]);

  useEffect(() => {
    if (isOverlayMode) {
      document.documentElement.classList.add('overlay-mode');
    } else {
      document.documentElement.classList.remove('overlay-mode');
    }
    return () => {
      document.documentElement.classList.remove('overlay-mode');
    };
  }, [isOverlayMode]);

  // Persist Studio configs locally
  useEffect(() => {
    if (isOverlayMode) return;
    try {
      localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
    } catch {
      // Ignore storage write error
    }
  }, [config, isOverlayMode]);

  useEffect(() => {
    if (!isOverlayMode) saveLiveAlertConfig(alertConfig);
  }, [alertConfig, isOverlayMode]);

  useEffect(() => {
    if (!isOverlayMode) saveAudioMixerConfig(mixerConfig);
  }, [mixerConfig, isOverlayMode]);

  useEffect(() => {
    if (!isOverlayMode) saveThemesToStorage(customThemes);
  }, [customThemes, isOverlayMode]);

  useEffect(() => {
    if (isOverlayMode) return;
    try {
      localStorage.setItem(RETRY_CONFIG_STORAGE_KEY, JSON.stringify(retryConfig));
    } catch {
      // Ignore storage write error
    }
  }, [retryConfig, isOverlayMode]);

  useEffect(() => {
    if (!isFullscreenPreview) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreenPreview(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFullscreenPreview]);

  // Electron Auto-Updater IPC Bridge
  useEffect(() => {
    const updaterApi = window.electronAPI?.updater;
    if (!updaterApi) return;
    updaterApi.getState().then((st) => setUpdaterState(st)).catch(() => {});
    const unsub = updaterApi.onStateChanged((st) => setUpdaterState(st));
    return () => unsub();
  }, []);

  const showFeedback = useCallback((text: string) => {
    setFeedbackText(text);
    if (feedbackTimerRef.current) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setFeedbackText(null);
    }, 2600);
  }, []);

  const appendMonitorLog = useCallback(
    (level: ConnectionLogEntry['level'], message: string) => {
      setMonitor((prev) => ({
        ...prev,
        logs: [
          {
            id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            ts: Date.now(),
            level,
            message,
          },
          ...prev.logs,
        ].slice(0, 40),
      }));
    },
    [],
  );

  const checkServerHealth = useCallback(async () => {
    try {
      const res = await fetch('/api/health', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as { ok?: boolean; runtime?: string; uptimeSec?: number };
      setMonitor((prev) => ({
        ...prev,
        serverHealth: {
          status: data.ok ? 'online' : 'offline',
          runtime: data.runtime || 'backend',
          uptimeSec: data.uptimeSec,
          checkedAt: Date.now(),
        },
      }));
    } catch {
      setMonitor((prev) => ({
        ...prev,
        serverHealth: {
          status: 'offline',
          checkedAt: Date.now(),
        },
      }));
    }
  }, []);

  useEffect(() => {
    if (!isOverlayMode) {
      void checkServerHealth();
    }
  }, [checkServerHealth, isOverlayMode]);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) window.clearTimeout(feedbackTimerRef.current);
      if (alertTimerRef.current) window.clearTimeout(alertTimerRef.current);
      if (alertGapTimerRef.current) window.clearTimeout(alertGapTimerRef.current);
      if (retryTimerRef.current) window.clearTimeout(retryTimerRef.current);
      if (connectTimeoutRef.current) window.clearTimeout(connectTimeoutRef.current);
      if (syncThrottleTimerRef.current) window.clearTimeout(syncThrottleTimerRef.current);
    };
  }, []);

  // Alert Queue Pump
  const pumpAlertQueue = useCallback(() => {
    if (activeAlertRef.current || alertQueueRef.current.length === 0) {
      setAlertQueueLength(alertQueueRef.current.length);
      return;
    }

    const cfg = alertConfigRef.current;
    if (!cfg.masterEnabled) {
      alertQueueRef.current = [];
      setAlertQueueLength(0);
      return;
    }

    const nextItem = alertQueueRef.current.shift()!;
    setAlertQueueLength(alertQueueRef.current.length);
    const rule = cfg.rules[nextItem.eventType] || cfg.rules.custom;
    if (!rule || !rule.enabled) {
      pumpAlertQueue();
      return;
    }

    activeAlertRef.current = nextItem;
    setActiveAlert(nextItem);

    if (!isElectronOverlayWindow) {
      void playAlertSound(rule.soundChannel, (rule.volume ?? 80) / 100, {
        eventId: `al-snd-${nextItem.id}`,
        mixerConfig: mixerConfigRef.current,
      });
    }

    const durationMs = Math.max(1500, Math.min(15000, Math.round((rule.durationSec || 4) * 1000)));
    if (alertTimerRef.current) window.clearTimeout(alertTimerRef.current);
    alertTimerRef.current = window.setTimeout(() => {
      activeAlertRef.current = null;
      setActiveAlert(null);
      if (alertGapTimerRef.current) window.clearTimeout(alertGapTimerRef.current);
      alertGapTimerRef.current = window.setTimeout(() => {
        pumpAlertQueue();
      }, Math.max(100, cfg.queue.gapMs || 350));
    }, durationMs);
  }, [isElectronOverlayWindow]);

  const enqueueAlert = useCallback(
    (
      item: Omit<QueuedAlertItem, 'priority' | 'createdAt'>,
      options?: { bypassDedupe?: boolean },
    ) => {
      const cfg = alertConfigRef.current;
      if (!cfg.masterEnabled) return;
      const rule = cfg.rules[item.eventType];
      if (!rule || !rule.enabled) return;

      const now = Date.now();
      if (!options?.bypassDedupe) {
        const dedupeKey = `${item.eventType}:${item.author}:${item.giftName || ''}:${item.likesCount || ''}`;
        const lastAt = alertDedupeRef.current.get(dedupeKey) || 0;
        if (now - lastAt < (cfg.queue.dedupeWindowMs || 1500)) {
          return;
        }
        alertDedupeRef.current.set(dedupeKey, now);
        if (alertDedupeRef.current.size > 120) {
          const first = alertDedupeRef.current.keys().next().value;
          if (first) alertDedupeRef.current.delete(first);
        }
      }

      const fullItem: QueuedAlertItem = {
        ...item,
        priority: rule.priority || 5,
        createdAt: now,
      };

      if (!cfg.queue.queueEnabled) {
        if (alertTimerRef.current) window.clearTimeout(alertTimerRef.current);
        if (alertGapTimerRef.current) window.clearTimeout(alertGapTimerRef.current);
        alertQueueRef.current = [fullItem];
        activeAlertRef.current = null;
        pumpAlertQueue();
        return;
      }

      alertQueueRef.current.push(fullItem);
      alertQueueRef.current.sort((a, b) => b.priority - a.priority || a.createdAt - b.createdAt);
      const maxLen = Math.max(1, cfg.queue.maxQueueSize || 25);
      if (alertQueueRef.current.length > maxLen) {
        alertQueueRef.current = alertQueueRef.current.slice(0, maxLen);
      }
      setAlertQueueLength(alertQueueRef.current.length);
      if (!activeAlertRef.current) {
        pumpAlertQueue();
      }
    },
    [pumpAlertQueue],
  );

  // Analytics Recorder: mutate in-place inside ref buffers, flush snapshots to React on throttled interval
  const flushAnalyticsToState = useCallback(() => {
    if (realAnalyticsDirtyRef.current) {
      realAnalyticsDirtyRef.current = false;
      setRealAnalytics(cloneAnalyticsSnapshot(realAnalyticsRef.current));
    }
    if (simAnalyticsDirtyRef.current) {
      simAnalyticsDirtyRef.current = false;
      setSimAnalytics(cloneAnalyticsSnapshot(simAnalyticsRef.current));
    }
  }, []);

  useEffect(() => {
    if (isOverlayMode) return;
    if (activeWorkspace === 'analytics' || activeWorkspace === 'performance') {
      flushAnalyticsToState();
    }
    const intervalMs = activeWorkspace === 'analytics' ? 1000 : 3000;
    const id = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      flushAnalyticsToState();
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [activeWorkspace, flushAnalyticsToState, isOverlayMode]);

  const recordAnalyticsEvent = useCallback(
    (
      source: AnalyticsDataSource,
      payload: {
        type: TikTokEventType | 'like';
        author: string;
        detail: string;
        value?: number;
        totalLikesExplicit?: number;
        viewerCount?: number;
      },
    ) => {
      if (source === 'real') {
        mutateAnalyticsInPlace(realAnalyticsRef.current, realUniqueChattersRef.current, payload);
        realAnalyticsDirtyRef.current = true;
      } else {
        mutateAnalyticsInPlace(simAnalyticsRef.current, simUniqueChattersRef.current, payload);
        simAnalyticsDirtyRef.current = true;
      }
    },
    [],
  );

  const saveAnalyticsSnapshot = useCallback(
    (source: AnalyticsDataSource) => {
      flushAnalyticsToState();
      const data = source === 'real' ? realAnalyticsRef.current : simAnalyticsRef.current;
      if (data.totalEvents === 0 && !data.totalLikes && !data.peakViewers) {
        return;
      }
      const summary: AnalyticsSessionSummary = {
        id: `sess-${data.startedAt}-${source}`,
        username: configRef.current.username || '',
        startedAt: data.startedAt,
        endedAt: Date.now(),
        source,
        newFollowers: data.newFollowers,
        totalLikes: data.totalLikes ?? data.sessionLikesDelta,
        totalGifts: data.totalGifts,
        totalGiftCoins: data.totalGiftCoins,
        totalShares: data.totalShares,
        chatMessages: data.chatMessages,
        uniqueChatters: data.uniqueChattersCount,
        totalEvents: data.totalEvents,
        peakViewers: data.peakViewers,
      };
      const updated = saveAnalyticsSessionToHistory(summary);
      setAnalyticsHistory(updated);
      showFeedback(`Riwayat sesi ${source === 'real' ? 'Live' : 'Simulasi'} disimpan`);
    },
    [flushAnalyticsToState, showFeedback],
  );

  const {
    floatingMode,
    goalFloatingOpen,
    pipContainer,
    pipError,
    electronClickThrough,
    electronHotkeys,
    openFloating,
    closeFloating,
    toggleClickThrough,
    toggleGoalFloating,
    updateElectronHotkeys,
    clearPipError,
  } = useFloatingPip(messages, config, stats, connection.status === 'live');

  useEffect(() => {
    if (floatingMode === 'electron' || goalFloatingOpen) {
      overlayPeerActiveRef.current = true;
    } else if (!isOverlayMode && floatingMode === 'none' && !goalFloatingOpen) {
      overlayPeerActiveRef.current = false;
    }
  }, [floatingMode, goalFloatingOpen, isOverlayMode]);

  const latestSyncRef = useRef({
    config,
    messages,
    stats,
    connection,
    isSimulating,
    alertConfig,
    mixerConfig,
    activeCustomTheme,
    activeAlert,
  });
  useEffect(() => {
    latestSyncRef.current = {
      config,
      messages,
      stats,
      connection,
      isSimulating,
      alertConfig,
      mixerConfig,
      activeCustomTheme,
      activeAlert,
    };
  }, [
    config,
    messages,
    stats,
    connection,
    isSimulating,
    alertConfig,
    mixerConfig,
    activeCustomTheme,
    activeAlert,
  ]);

  // BroadcastChannel sync between Studio mainWindow and floating Electron overlayWindow
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel(SYNC_CHANNEL_NAME);
    channelRef.current = ch;

    if (isOverlayMode) {
      ch.onmessage = (ev) => {
        const pkt = ev.data;
        if (!pkt || pkt.type !== 'STATE_SYNC') return;
        setConfig(pkt.config);
        setMessages(pkt.messages);
        setStats(pkt.stats);
        setConnection(pkt.connection);
        setIsSimulating(Boolean(pkt.isSimulating));
        if (pkt.alertConfig) setAlertConfig(pkt.alertConfig);
        if (pkt.mixerConfig) setMixerConfig(pkt.mixerConfig);
        if ('activeCustomTheme' in pkt) setSyncedCustomTheme(pkt.activeCustomTheme || null);
        if (isElectronOverlayWindow && 'activeAlert' in pkt) {
          setActiveAlert(pkt.activeAlert || null);
        }
      };
      ch.postMessage({ type: 'REQUEST_SYNC' });
    } else {
      ch.onmessage = (ev) => {
        if (ev.data && ev.data.type === 'REQUEST_SYNC') {
          overlayPeerActiveRef.current = true;
          const snap = latestSyncRef.current;
          ch.postMessage({
            type: 'STATE_SYNC',
            ...snap,
            messages: snap.messages.slice(-Math.max(snap.config.maxMessages, 40)),
          });
        } else if (ev.data && ev.data.type === 'CONFIG_FROM_OVERLAY') {
          setConfig(ev.data.config);
        }
      };
    }

    return () => {
      ch.close();
      channelRef.current = null;
    };
  }, [isElectronOverlayWindow, isOverlayMode]);

  useEffect(() => {
    if (isOverlayMode || !channelRef.current) return;
    if (!overlayPeerActiveRef.current && floatingMode !== 'electron' && !goalFloatingOpen) {
      return;
    }
    if (syncThrottleTimerRef.current) return;
    syncThrottleTimerRef.current = window.setTimeout(() => {
      syncThrottleTimerRef.current = null;
      if (!channelRef.current) return;
      const snap = latestSyncRef.current;
      channelRef.current.postMessage({
        type: 'STATE_SYNC',
        ...snap,
        messages: snap.messages.slice(-Math.max(snap.config.maxMessages, 40)),
      });
    }, 100);
  }, [
    config,
    messages,
    stats,
    connection,
    isSimulating,
    alertConfig,
    mixerConfig,
    activeCustomTheme,
    activeAlert,
    isOverlayMode,
    floatingMode,
    goalFloatingOpen,
  ]);

  const handleConfigChange = useCallback(
    (updater: (prev: TikTokOverlayConfig) => TikTokOverlayConfig) => {
      setConfig((prev) => {
        const next = updater(prev);
        if (
          next.followSoundEnabled !== prev.followSoundEnabled ||
          next.followSoundVolume !== prev.followSoundVolume ||
          next.giftSoundEnabled !== prev.giftSoundEnabled ||
          next.giftSoundVolume !== prev.giftSoundVolume
        ) {
          setMixerConfig((m) => ({
            ...m,
            channels: {
              ...m.channels,
              follow: {
                ...m.channels.follow,
                enabled: next.followSoundEnabled,
                volume: Math.round((next.followSoundVolume ?? 0.8) * 100),
              },
              gift: {
                ...m.channels.gift,
                enabled: next.giftSoundEnabled,
                volume: Math.round((next.giftSoundVolume ?? 0.85) * 100),
              },
            },
          }));
        }
        if (isOverlayMode && channelRef.current) {
          channelRef.current.postMessage({ type: 'CONFIG_FROM_OVERLAY', config: next });
        }
        return next;
      });
    },
    [isOverlayMode],
  );

  const handleApplyPreset = useCallback(
    (presetId: OverlayThemePreset) => {
      const def = getThemeDefinition(presetId);
      handleConfigChange((prev) => ({
        ...prev,
        activeCustomThemeId: null,
        themePreset: presetId,
        transparentMode: def.defaults.transparentMode,
        bgOpacity: def.defaults.bgOpacity,
        blurPx: def.defaults.blurPx,
        borderRadius: def.defaults.borderRadius,
        textShadow: def.defaults.textShadow,
      }));
      showFeedback(`Preset ${def.name} diterapkan`);
    },
    [handleConfigChange, showFeedback],
  );

  const handleResetConfig = useCallback(() => {
    handleConfigChange((prev) => ({
      ...DEFAULT_TIKTOK_CONFIG,
      username: prev.username,
      wsUrl: prev.wsUrl,
      connectionMode: prev.connectionMode,
      followSoundName: prev.followSoundName,
      giftSoundName: prev.giftSoundName,
    }));
    showFeedback('Pengaturan tampilan dikembalikan ke default');
  }, [handleConfigChange, showFeedback]);

  const cleanupTransport = useCallback(() => {
    if (retryTimerRef.current) {
      window.clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    if (connectTimeoutRef.current) {
      window.clearTimeout(connectTimeoutRef.current);
      connectTimeoutRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.onopen = null;
      wsRef.current.onmessage = null;
      wsRef.current.onclose = null;
      wsRef.current.onerror = null;
      wsRef.current.close();
      wsRef.current = null;
    }
    if (sseRef.current) {
      sseRef.current.onmessage = null;
      sseRef.current.onerror = null;
      sseRef.current.close();
      sseRef.current = null;
    }
  }, []);

  const disconnectTikTok = useCallback(() => {
    manualDisconnectRef.current = true;
    cleanupTransport();
    streakSeenRef.current.clear();
    joinSeenRef.current.clear();

    if (realAnalyticsRef.current.totalEvents > 0) {
      saveAnalyticsSnapshot('real');
    }

    setConnection((prev) => ({
      ...prev,
      status: 'offline',
      wsConnected: false,
      errorMessage: undefined,
      liveStartedAt: null,
    }));
    setMonitor((prev) => ({
      ...prev,
      monitorStatus: 'disconnected',
      connectedSince: null,
      lastDisconnectedAt: Date.now(),
      reconnectAttempts: 0,
      nextRetryAt: null,
      lastError: null,
    }));
    appendMonitorLog('info', 'Koneksi diputus secara manual oleh pengguna.');
    showFeedback('Koneksi TikTok Live diputus');
  }, [appendMonitorLog, cleanupTransport, saveAnalyticsSnapshot, showFeedback]);

  const processTikTokPacket = useCallback(
    (pkt: Record<string, unknown>) => {
      const evName = (pkt.event || pkt.type) as string | undefined;
      const d = (pkt.data && typeof pkt.data === 'object' ? pkt.data : pkt) as Record<string, any>;

      if (evName === 'roomUser' && typeof d.viewerCount === 'number') {
        const viewers = Number(d.viewerCount) || 0;
        setStats((prev) => ({ ...prev, viewers }));
        realAnalyticsRef.current.peakViewers = Math.max(
          realAnalyticsRef.current.peakViewers ?? 0,
          viewers,
        );
        realAnalyticsDirtyRef.current = true;
        return;
      }

      if (evName === 'like') {
        const deltaLikes = Math.max(1, Number(d.likeCount || 1));
        const explicitTotal = typeof d.totalLikeCount === 'number' ? d.totalLikeCount : undefined;
        let nextTotalLikes = explicitTotal;
        setStats((prev) => {
          const computed =
            typeof explicitTotal === 'number' ? explicitTotal : prev.likes + deltaLikes;
          nextTotalLikes = computed;
          return { ...prev, likes: computed };
        });

        recordAnalyticsEvent('real', {
          type: 'like',
          author: String(d.nickname || d.uniqueId || 'Viewers'),
          detail: `Tap-tap +${deltaLikes} Likes`,
          value: deltaLikes,
          totalLikesExplicit: explicitTotal,
        });

        const step = Math.max(50, alertConfigRef.current.rules.like?.likeMilestoneStep || 500);
        const totalForMilestone = nextTotalLikes ?? 0;
        const milestone = Math.floor(totalForMilestone / step) * step;
        if (milestone > 0 && milestone > realLikeMilestoneRef.current) {
          realLikeMilestoneRef.current = milestone;
          enqueueAlert({
            id: `al-like-${milestone}`,
            eventType: 'like',
            author: 'Viewers',
            message: `Target ${milestone} Likes Tercapai!`,
            likesCount: milestone,
          });
        }
        return;
      }

      if (evName === 'follow') {
        const rawHandle = String(d.uniqueId || d.displayId || '').replace(/^@/, '').trim();
        const rawNick = String(d.nickname || '').trim();
        const author = rawHandle ? `@${rawHandle}` : rawNick || 'Follower';
        const msgId = `tt-fl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        setStats((prev) => ({ ...prev, followers: prev.followers + 1 }));
        setConfig((prev) => ({ ...prev, goalCurrent: prev.goalCurrent + 1 }));
        if (!isElectronOverlayWindow && configRef.current.followSoundEnabled) {
          void playAlertSound('follow', configRef.current.followSoundVolume, {
            eventId: msgId,
            mixerConfig: mixerConfigRef.current,
          });
        }
        recordAnalyticsEvent('real', {
          type: 'follow',
          author,
          detail: 'Mulai mengikuti host',
          value: 1,
        });
        enqueueAlert({
          id: `al-${msgId}`,
          eventType: 'follow',
          author,
          message: 'Baru saja mengikuti host!',
          avatarUrl: d.profilePictureUrl,
        });
        const msgCap = Math.min(200, Math.max(20, configRef.current.maxStoredMessages || 60));
        setMessages((prev) => [
          ...prev.slice(-(msgCap - 1)),
          {
            id: msgId,
            author,
            role: 'viewer',
            type: 'follow',
            text:
              rawNick && rawHandle && rawNick.toLowerCase() !== rawHandle.toLowerCase()
                ? `${rawNick} baru saja mengikuti host!`
                : 'Baru saja mengikuti host!',
            authorColor: getAuthorAccentColor(author),
            avatarUrl: d.profilePictureUrl,
            timestamp: new Date().toLocaleTimeString('id-ID', {
              hour: '2-digit',
              minute: '2-digit',
              hour12: false,
            }),
            createdAt: Date.now(),
          },
        ]);
        return;
      }

      if (evName === 'share') {
        const rawHandle = String(d.uniqueId || d.displayId || '').replace(/^@/, '').trim();
        const rawNick = String(d.nickname || '').trim();
        const author = rawNick || (rawHandle ? `@${rawHandle}` : 'Penonton');
        const msgId = `tt-sh-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        if (!isElectronOverlayWindow) {
          void playAlertSound('share', 0.7, {
            eventId: msgId,
            mixerConfig: mixerConfigRef.current,
          });
        }
        recordAnalyticsEvent('real', {
          type: 'share',
          author,
          detail: 'Membagikan siaran live',
          value: 1,
        });
        enqueueAlert({
          id: `al-${msgId}`,
          eventType: 'share',
          author,
          message: 'Membagikan siaran live ini!',
          avatarUrl: d.profilePictureUrl,
        });
        const msgCap = Math.min(200, Math.max(20, configRef.current.maxStoredMessages || 60));
        setMessages((prev) => [
          ...prev.slice(-(msgCap - 1)),
          {
            id: msgId,
            author,
            role: 'viewer',
            type: 'share',
            text: 'Membagikan siaran live ini!',
            authorColor: getAuthorAccentColor(author),
            avatarUrl: d.profilePictureUrl,
            timestamp: new Date().toLocaleTimeString('id-ID', {
              hour: '2-digit',
              minute: '2-digit',
              hour12: false,
            }),
            createdAt: Date.now(),
          },
        ]);
        return;
      }

      if (evName === 'member' || evName === 'join' || evName === 'roomEnter') {
        const rawHandle = String(d.uniqueId || d.displayId || '').replace(/^@/, '').trim();
        const rawNick = String(d.nickname || '').trim();
        const author = rawNick || rawHandle || 'Penonton';
        const dedupeKey = (rawHandle || author).toLowerCase();
        const now = Date.now();
        const lastJoinedAt = joinSeenRef.current.get(dedupeKey) || 0;
        if (now - lastJoinedAt < 2500) return;
        joinSeenRef.current.set(dedupeKey, now);
        if (joinSeenRef.current.size > 120) {
          const oldestKey = joinSeenRef.current.keys().next().value;
          if (oldestKey) joinSeenRef.current.delete(oldestKey);
        }
        const msgId = `tt-jn-${now}-${Math.random().toString(36).slice(2, 6)}`;
        recordAnalyticsEvent('real', {
          type: 'join',
          author,
          detail: 'Bergabung ke room live',
        });
        enqueueAlert({
          id: `al-${msgId}`,
          eventType: 'join',
          author,
          message: 'joined',
          avatarUrl: d.profilePictureUrl,
        });
        const msgCap = Math.min(200, Math.max(20, configRef.current.maxStoredMessages || 60));
        setMessages((prev) => [
          ...prev.filter((m) => m.type !== 'join').slice(-(msgCap - 1)),
          {
            id: msgId,
            author,
            role: 'viewer',
            type: 'join',
            text: 'joined',
            authorColor: getAuthorAccentColor(author),
            avatarUrl: d.profilePictureUrl,
            timestamp: new Date().toLocaleTimeString('id-ID', {
              hour: '2-digit',
              minute: '2-digit',
              hour12: false,
            }),
            createdAt: now,
          },
        ]);
        return;
      }

      if (evName === 'chat' && d.comment) {
        const author = String(d.nickname || d.uniqueId || 'Penonton');
        const role: AuthorRole = d.isOwner
          ? 'owner'
          : d.isModerator
            ? 'moderator'
            : d.isSubscriber
              ? 'subscriber'
              : 'viewer';
        const followRole = Number(d.followRole ?? d.followInfo?.followStatus ?? 0);
        const teamLevel = Number(d.teamLevel ?? d.teamMemberLevel ?? d.fansLevel ?? 0);
        recordAnalyticsEvent('real', {
          type: 'chat',
          author,
          detail: String(d.comment).slice(0, 80),
        });
        const msgCap = Math.min(200, Math.max(20, configRef.current.maxStoredMessages || 60));
        setMessages((prev) => [
          ...prev.slice(-(msgCap - 1)),
          {
            id: `tt-c-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            author,
            role,
            type: 'chat',
            text: String(d.comment),
            authorColor: getAuthorAccentColor(author),
            avatarUrl: d.profilePictureUrl,
            isFollower: Boolean(d.isFollower ?? followRole >= 1),
            isFriend: Boolean(d.isFriend ?? followRole === 2),
            teamLevel: Number.isFinite(teamLevel) ? teamLevel : 0,
            isTopGifter: Boolean(d.isTopGifter ?? Number(d.topGifterRank || 0) > 0),
            timestamp: new Date().toLocaleTimeString('id-ID', {
              hour: '2-digit',
              minute: '2-digit',
              hour12: false,
            }),
            createdAt: Date.now(),
          },
        ]);
        return;
      }

      if (evName === 'gift' && d.giftName) {
        const count = Number(d.repeatCount || 1);
        const unitDiamond = Number(d.diamondCount || 0);
        const streakKey = String(
          d.msgId ||
            `${d.uniqueId || d.userId || 'u'}-${d.giftId || d.giftName}-${d.groupId || ''}`,
        );
        const prevCount = streakSeenRef.current.get(streakKey) || 0;
        const deltaCount = Math.max(0, count - prevCount);
        streakSeenRef.current.set(streakKey, count);
        if (streakSeenRef.current.size > 100) {
          const oldestStreakKey = streakSeenRef.current.keys().next().value;
          if (oldestStreakKey) streakSeenRef.current.delete(oldestStreakKey);
        }
        if (d.repeatEnd) streakSeenRef.current.delete(streakKey);

        if (deltaCount > 0 && unitDiamond > 0) {
          setStats((prev) => ({
            ...prev,
            diamonds: prev.diamonds + deltaCount * unitDiamond,
          }));
        }

        if (d.giftType !== 1 || d.repeatEnd) {
          const msgId = `tt-g-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
          const totalDiamonds = unitDiamond * count;
          if (!isElectronOverlayWindow && configRef.current.giftSoundEnabled) {
            void playAlertSound('gift', configRef.current.giftSoundVolume, {
              eventId: msgId,
              mixerConfig: mixerConfigRef.current,
            });
          }
          const author = String(d.nickname || d.uniqueId || 'Supporter');
          recordAnalyticsEvent('real', {
            type: 'gift',
            author,
            detail: `${d.giftName} ×${count}`,
            value: totalDiamonds,
          });
          enqueueAlert({
            id: `al-${msgId}`,
            eventType: 'gift',
            author,
            giftName: String(d.giftName),
            giftCount: count,
            diamonds: totalDiamonds,
            message: `Mengirim ${d.giftName} ×${count}`,
            avatarUrl: d.profilePictureUrl,
          });
          const msgCap = Math.min(200, Math.max(20, configRef.current.maxStoredMessages || 60));
          setMessages((prev) => [
            ...prev.slice(-(msgCap - 1)),
            {
              id: msgId,
              author,
              role: 'viewer',
              type: 'gift',
              giftName: String(d.giftName),
              giftCount: count,
              diamondValue: totalDiamonds,
              text: `Mengirim ${d.giftName} ×${count}`,
              authorColor: '#FFFFFF',
              avatarUrl: d.profilePictureUrl,
              timestamp: new Date().toLocaleTimeString('id-ID', {
                hour: '2-digit',
                minute: '2-digit',
                hour12: false,
              }),
              createdAt: Date.now(),
            },
          ]);
        }
      }
    },
    [enqueueAlert, isElectronOverlayWindow, recordAnalyticsEvent],
  );

  const connectTikTokRef = useRef<
    (
      rawUsername: string,
      rawWsUrl: string,
      explicitMode?: TikTokConnectionMode,
      internalOpts?: { isRetry?: boolean },
    ) => Promise<void>
  >(async () => {});

  const scheduleReconnect = useCallback(
    (username: string, wsUrl: string, mode: TikTokConnectionMode, reason: string) => {
      if (manualDisconnectRef.current || isOverlayMode) return;
      const rc = retryConfigRef.current;
      if (!rc.autoReconnect) {
        setMonitor((prev) => ({
          ...prev,
          monitorStatus: 'error',
          connectedSince: null,
          lastDisconnectedAt: Date.now(),
          nextRetryAt: null,
          lastError: reason,
        }));
        return;
      }

      const nextAttempt = monitorRef.current.reconnectAttempts + 1;
      if (nextAttempt > rc.maxRetries) {
        setMonitor((prev) => ({
          ...prev,
          monitorStatus: 'error',
          connectedSince: null,
          lastDisconnectedAt: Date.now(),
          nextRetryAt: null,
          lastError: `Batas maksimal retry (${rc.maxRetries}×) tercapai. ${reason}`,
        }));
        appendMonitorLog('error', `Auto reconnect dihentikan setelah ${rc.maxRetries}× percobaan.`);
        return;
      }

      const delayMs = Math.max(2000, rc.reconnectDelaySec * 1000);
      const retryAt = Date.now() + delayMs;
      setMonitor((prev) => ({
        ...prev,
        monitorStatus: 'reconnecting',
        connectedSince: null,
        lastDisconnectedAt: Date.now(),
        reconnectAttempts: nextAttempt,
        nextRetryAt: retryAt,
        lastError: reason,
      }));
      appendMonitorLog(
        'warn',
        `Jadwal reconnect #${nextAttempt}/${rc.maxRetries} dalam ${rc.reconnectDelaySec} detik (${reason}).`,
      );
      showFeedback(`Koneksi terputus — mencoba ulang (${nextAttempt}/${rc.maxRetries})...`);

      if (retryTimerRef.current) window.clearTimeout(retryTimerRef.current);
      retryTimerRef.current = window.setTimeout(() => {
        retryTimerRef.current = null;
        void connectTikTokRef.current(username, wsUrl, mode, { isRetry: true });
      }, delayMs);
    },
    [appendMonitorLog, isOverlayMode, showFeedback],
  );

  const connectTikTok = useCallback(
    async (
      rawUsername: string,
      rawWsUrl: string,
      explicitMode?: TikTokConnectionMode,
      internalOpts?: { isRetry?: boolean },
    ) => {
      unlockAudioPlayback();
      manualDisconnectRef.current = false;
      const mode: TikTokConnectionMode = explicitMode || configRef.current.connectionMode;
      const cleanUser = rawUsername
        .trim()
        .replace(/^https?:\/\/(www\.)?tiktok\.com\/@?/i, '')
        .replace(/\/live.*$/i, '')
        .replace(/^@/, '');
      const targetWs = rawWsUrl.trim() || DEFAULT_TIKTOK_CONFIG.wsUrl;

      setConfig((prev) => ({
        ...prev,
        connectionMode: mode,
        username: cleanUser,
        wsUrl: targetWs,
      }));

      cleanupTransport();
      streakSeenRef.current.clear();

      if (!internalOpts?.isRetry) {
        setMonitor((prev) => ({
          ...prev,
          reconnectAttempts: 0,
          nextRetryAt: null,
          lastError: null,
        }));
      }

      if (mode === 'direct') {
        if (!cleanUser) {
          const msg = 'Masukkan username TikTok yang sedang Live (contoh: @username).';
          setConnection({
            status: 'error',
            username: '',
            wsConnected: false,
            errorMessage: msg,
          });
          setMonitor((prev) => ({
            ...prev,
            monitorStatus: 'error',
            lastError: msg,
          }));
          return;
        }

        setConnection({
          status: 'connecting',
          username: cleanUser,
          wsConnected: false,
        });
        setMonitor((prev) => ({
          ...prev,
          monitorStatus: internalOpts?.isRetry ? 'reconnecting' : 'connecting',
          nextRetryAt: null,
        }));
        appendMonitorLog('info', `Menghubungkan langsung ke @${cleanUser} (SSE)...`);

        try {
          const es = new EventSource(`/api/tiktok/stream?username=${encodeURIComponent(cleanUser)}`);
          sseRef.current = es;

          const timeoutMs = Math.max(5000, retryConfigRef.current.connectionTimeoutSec * 1000);
          connectTimeoutRef.current = window.setTimeout(() => {
            if (sseRef.current === es) {
              es.close();
              sseRef.current = null;
              const errMsg = `Timeout ${retryConfigRef.current.connectionTimeoutSec} detik saat menghubungi @${cleanUser}.`;
              setConnection({
                status: 'error',
                username: cleanUser,
                wsConnected: false,
                errorMessage: errMsg,
              });
              scheduleReconnect(cleanUser, targetWs, mode, errMsg);
            }
          }, timeoutMs);

          es.onmessage = (event) => {
            try {
              const pkt = JSON.parse(event.data) as {
                event?: string;
                data?: Record<string, any>;
              };
              if (pkt.event === 'connected') {
                if (connectTimeoutRef.current) {
                  window.clearTimeout(connectTimeoutRef.current);
                  connectTimeoutRef.current = null;
                }
                setIsSimulating(false);
                const now = Date.now();
                setConnection({
                  status: 'live',
                  username: cleanUser,
                  roomId: String(pkt.data?.roomId || ''),
                  wsConnected: true,
                  liveStartedAt: now,
                });
                setMonitor((prev) => ({
                  ...prev,
                  monitorStatus: 'connected',
                  connectedSince: now,
                  lastConnectedAt: now,
                  reconnectAttempts: 0,
                  nextRetryAt: null,
                  lastError: null,
                }));
                appendMonitorLog('success', `Terhubung ke live @${cleanUser}.`);
                return;
              }
              if (pkt.event === 'disconnected') {
                es.close();
                if (sseRef.current === es) sseRef.current = null;
                if (connectTimeoutRef.current) {
                  window.clearTimeout(connectTimeoutRef.current);
                  connectTimeoutRef.current = null;
                }
                const reason = String(pkt.data?.reason || 'Siaran live berakhir atau terputus.');
                setConnection((prev) => ({
                  ...prev,
                  status: 'offline',
                  wsConnected: false,
                  liveStartedAt: null,
                }));
                scheduleReconnect(cleanUser, targetWs, mode, reason);
                return;
              }
              if (pkt.event === 'error') {
                es.close();
                if (sseRef.current === es) sseRef.current = null;
                if (connectTimeoutRef.current) {
                  window.clearTimeout(connectTimeoutRef.current);
                  connectTimeoutRef.current = null;
                }
                const errMsg = String(
                  pkt.data?.message || 'Gagal terhubung langsung ke live room TikTok.',
                );
                setConnection({
                  status: 'error',
                  username: cleanUser,
                  wsConnected: false,
                  errorMessage: errMsg,
                });
                scheduleReconnect(cleanUser, targetWs, mode, errMsg);
                return;
              }
              processTikTokPacket(pkt);
            } catch {
              // Ignore malformed SSE event
            }
          };

          es.onerror = () => {
            if (sseRef.current === es) {
              es.close();
              sseRef.current = null;
              if (connectTimeoutRef.current) {
                window.clearTimeout(connectTimeoutRef.current);
                connectTimeoutRef.current = null;
              }
              const errMsg = `Koneksi langsung ke @${cleanUser} terputus. Pastikan akun sedang Live.`;
              setConnection((prev) =>
                prev.status === 'error'
                  ? prev
                  : {
                      ...prev,
                      status: 'error',
                      wsConnected: false,
                      errorMessage: errMsg,
                    },
              );
              scheduleReconnect(cleanUser, targetWs, mode, errMsg);
            }
          };
        } catch {
          const errMsg = 'Tidak dapat membuka aliran live TikTok.';
          setConnection({
            status: 'error',
            username: cleanUser,
            wsConnected: false,
            errorMessage: errMsg,
          });
          setMonitor((prev) => ({ ...prev, monitorStatus: 'error', lastError: errMsg }));
        }
        return;
      }

      // Mode WebSocket Bridge (IndoFinity / TikFinity)
      setConnection({
        status: 'connecting',
        username: cleanUser,
        wsConnected: false,
      });
      setMonitor((prev) => ({
        ...prev,
        monitorStatus: internalOpts?.isRetry ? 'reconnecting' : 'connecting',
        nextRetryAt: null,
      }));
      appendMonitorLog('info', `Menghubungkan ke WebSocket bridge (${targetWs})...`);

      let resolvedRoomId = '';
      if (cleanUser) {
        try {
          const res = await fetch('/api/tiktok/resolve', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: cleanUser }),
          });
          if (res.ok) {
            const data = await res.json();
            resolvedRoomId = data.roomId || '';
          }
        } catch {
          // Non-blocking: local WebSocket bridge can still connect directly
        }
      }

      try {
        const ws = new WebSocket(targetWs);
        wsRef.current = ws;

        const timeoutMs = Math.max(5000, retryConfigRef.current.connectionTimeoutSec * 1000);
        connectTimeoutRef.current = window.setTimeout(() => {
          if (wsRef.current === ws && ws.readyState === WebSocket.CONNECTING) {
            ws.close();
            const errMsg = `Timeout ${retryConfigRef.current.connectionTimeoutSec} detik saat menghubungi WebSocket (${targetWs}).`;
            setConnection({
              status: 'error',
              username: cleanUser,
              roomId: resolvedRoomId,
              wsConnected: false,
              errorMessage: errMsg,
            });
            scheduleReconnect(cleanUser, targetWs, mode, errMsg);
          }
        }, timeoutMs);

        ws.onopen = () => {
          if (connectTimeoutRef.current) {
            window.clearTimeout(connectTimeoutRef.current);
            connectTimeoutRef.current = null;
          }
          setIsSimulating(false);
          const now = Date.now();
          setConnection({
            status: 'live',
            username: cleanUser,
            roomId: resolvedRoomId,
            wsConnected: true,
            liveStartedAt: now,
          });
          setMonitor((prev) => ({
            ...prev,
            monitorStatus: 'connected',
            connectedSince: now,
            lastConnectedAt: now,
            reconnectAttempts: 0,
            nextRetryAt: null,
            lastError: null,
          }));
          appendMonitorLog('success', `WebSocket bridge terhubung (${targetWs}).`);
        };

        ws.onmessage = (event) => {
          try {
            const pkt = JSON.parse(event.data);
            processTikTokPacket(pkt);
          } catch {
            // Ignore malformed WebSocket packet
          }
        };

        ws.onerror = () => {
          if (connectTimeoutRef.current) {
            window.clearTimeout(connectTimeoutRef.current);
            connectTimeoutRef.current = null;
          }
          const errMsg = `Gagal terhubung ke bridge (${targetWs}). Pastikan IndoFinity / TikFinity berjalan dan WebSocket aktif.`;
          setConnection({
            status: 'error',
            username: cleanUser,
            roomId: resolvedRoomId,
            wsConnected: false,
            errorMessage: errMsg,
          });
          setMonitor((prev) => ({ ...prev, monitorStatus: 'error', lastError: errMsg }));
        };

        ws.onclose = () => {
          if (wsRef.current === ws) wsRef.current = null;
          if (connectTimeoutRef.current) {
            window.clearTimeout(connectTimeoutRef.current);
            connectTimeoutRef.current = null;
          }
          setConnection((prev) =>
            prev.status === 'error'
              ? prev
              : {
                  ...prev,
                  status: 'offline',
                  wsConnected: false,
                  liveStartedAt: null,
                },
          );
          scheduleReconnect(cleanUser, targetWs, mode, `Koneksi WebSocket (${targetWs}) terputus.`);
        };
      } catch {
        const errMsg = 'URL WebSocket tidak valid.';
        setConnection({
          status: 'error',
          username: cleanUser,
          wsConnected: false,
          errorMessage: errMsg,
        });
        setMonitor((prev) => ({ ...prev, monitorStatus: 'error', lastError: errMsg }));
      }
    },
    [appendMonitorLog, cleanupTransport, processTikTokPacket, scheduleReconnect],
  );

  useEffect(() => {
    connectTikTokRef.current = connectTikTok;
  }, [connectTikTok]);

  useEffect(() => {
    return () => {
      cleanupTransport();
    };
  }, [cleanupTransport]);

  // Standalone OBS mode connects directly when query params exist
  useEffect(() => {
    if (!isOverlayMode || isElectronOverlayWindow) return;
    if (urlParams.get('ws') || urlParams.get('u') || urlParams.get('cm') === 'websocket') {
      void connectTikTok(config.username, config.wsUrl, config.connectionMode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOverlayMode, isElectronOverlayWindow]);

  // Simulation loop (runs in Studio / standalone only; Electron overlay receives synced messages)
  useEffect(() => {
    if (!isSimulating || isElectronOverlayWindow) return;

    setStats((prev) =>
      prev.viewers === 0 ? { viewers: 142, diamonds: 125, followers: 8, likes: 1240 } : prev,
    );

    const timer = window.setInterval(() => {
      const next = createNextTikTokSimulatedMessage();
      const msgCap = Math.min(200, Math.max(20, configRef.current.maxStoredMessages || 60));
      setMessages((prev) => {
        const base = next.type === 'join' ? prev.filter((m) => m.type !== 'join') : prev;
        return [...base.slice(-(msgCap - 1)), next];
      });

      if (next.type === 'follow') {
        setConfig((prev) => ({ ...prev, goalCurrent: prev.goalCurrent + 1 }));
        if (configRef.current.followSoundEnabled) {
          void playAlertSound('follow', configRef.current.followSoundVolume, {
            eventId: next.id,
            mixerConfig: mixerConfigRef.current,
          });
        }
        enqueueAlert({
          id: `al-${next.id}`,
          eventType: 'follow',
          author: next.author,
          message: next.text,
          isSimulation: true,
        });
      } else if (next.type === 'gift') {
        if (configRef.current.giftSoundEnabled) {
          void playAlertSound('gift', configRef.current.giftSoundVolume, {
            eventId: next.id,
            mixerConfig: mixerConfigRef.current,
          });
        }
        enqueueAlert({
          id: `al-${next.id}`,
          eventType: 'gift',
          author: next.author,
          giftName: next.giftName,
          giftCount: next.giftCount,
          diamonds: next.diamondValue,
          message: next.text,
          isSimulation: true,
        });
      } else if (next.type === 'share') {
        void playAlertSound('share', 0.7, {
          eventId: next.id,
          mixerConfig: mixerConfigRef.current,
        });
        enqueueAlert({
          id: `al-${next.id}`,
          eventType: 'share',
          author: next.author,
          message: next.text,
          isSimulation: true,
        });
      } else if (next.type === 'join') {
        enqueueAlert({
          id: `al-${next.id}`,
          eventType: 'join',
          author: next.author,
          message: next.text,
          isSimulation: true,
        });
      }

      const simLikesDelta = Math.floor(Math.random() * 14) + 3;
      recordAnalyticsEvent('simulation', {
        type: next.type,
        author: next.author,
        detail: next.text,
        value: next.type === 'gift' ? next.diamondValue || 5 : undefined,
      });

      setStats((prev) => {
        const nextLikes = prev.likes + simLikesDelta;
        const step = Math.max(50, alertConfigRef.current.rules.like?.likeMilestoneStep || 500);
        const m = Math.floor(nextLikes / step) * step;
        if (m > 0 && m > simLikeMilestoneRef.current) {
          simLikeMilestoneRef.current = m;
          enqueueAlert({
            id: `al-sim-lk-${m}`,
            eventType: 'like',
            author: 'Viewers (Simulasi)',
            likesCount: m,
            message: `${m} Likes!`,
            isSimulation: true,
          });
        }
        return {
          viewers: Math.max(18, prev.viewers + Math.floor(Math.random() * 5) - 2),
          diamonds: prev.diamonds + (next.type === 'gift' ? next.diamondValue || 5 : 0),
          followers: prev.followers + (next.type === 'follow' ? 1 : 0),
          likes: nextLikes,
        };
      });
    }, 2000);

    return () => window.clearInterval(timer);
  }, [enqueueAlert, isElectronOverlayWindow, isSimulating, recordAnalyticsEvent]);

  const handleSendTestMessage = useCallback(
    (payload: {
      author: string;
      text: string;
      role: AuthorRole;
      type: TikTokEventType;
      giftName?: string;
      giftCount?: number;
      diamondValue?: number;
    }) => {
      unlockAudioPlayback();
      const msg = createCustomTikTokMessage(payload);
      const msgCap = Math.min(200, Math.max(20, configRef.current.maxStoredMessages || 60));
      setMessages((prev) => {
        const base = msg.type === 'join' ? prev.filter((m) => m.type !== 'join') : prev;
        return [...base.slice(-(msgCap - 1)), msg];
      });
      recordAnalyticsEvent('simulation', {
        type: msg.type,
        author: msg.author,
        detail: msg.text,
        value: msg.type === 'gift' ? msg.diamondValue || 5 : undefined,
      });
      if (!isElectronOverlayWindow) {
        if (msg.type === 'follow') {
          setConfig((prev) => ({ ...prev, goalCurrent: prev.goalCurrent + 1 }));
          if (configRef.current.followSoundEnabled) {
            void playAlertSound('follow', configRef.current.followSoundVolume, {
              eventId: msg.id,
              mixerConfig: mixerConfigRef.current,
            });
          }
          enqueueAlert({
            id: `al-${msg.id}`,
            eventType: 'follow',
            author: msg.author,
            message: msg.text,
            isSimulation: true,
          });
        } else if (msg.type === 'gift') {
          if (configRef.current.giftSoundEnabled) {
            void playAlertSound('gift', configRef.current.giftSoundVolume, {
              eventId: msg.id,
              mixerConfig: mixerConfigRef.current,
            });
          }
          enqueueAlert({
            id: `al-${msg.id}`,
            eventType: 'gift',
            author: msg.author,
            giftName: msg.giftName,
            giftCount: msg.giftCount,
            diamonds: msg.diamondValue,
            message: msg.text,
            isSimulation: true,
          });
        } else if (msg.type === 'share') {
          enqueueAlert({
            id: `al-${msg.id}`,
            eventType: 'share',
            author: msg.author,
            message: msg.text,
            isSimulation: true,
          });
        } else if (msg.type === 'join') {
          enqueueAlert({
            id: `al-${msg.id}`,
            eventType: 'join',
            author: msg.author,
            message: msg.text,
            isSimulation: true,
          });
        }
      }
      setStats((prev) => ({
        viewers: prev.viewers === 0 ? 1 : prev.viewers,
        diamonds: prev.diamonds + (msg.type === 'gift' ? msg.diamondValue || 5 : 0),
        followers: prev.followers + (msg.type === 'follow' ? 1 : 0),
        likes: prev.likes + 5,
      }));
    },
    [enqueueAlert, isElectronOverlayWindow, recordAnalyticsEvent],
  );

  // Audio handlers (shared by ControlSidebar & AudioMixerWorkspace)
  const handleUploadSound = useCallback(async (slot: SoundSlot, file: File) => {
    setSoundError(null);
    unlockAudioPlayback();
    try {
      const saved = await saveCustomSound(slot, file);
      setMixerConfig((prev) => ({
        ...prev,
        channels: {
          ...prev.channels,
          [slot]: { ...prev.channels[slot], customFileName: saved.name, enabled: true, muted: false },
        },
      }));
      if (slot === 'follow' || slot === 'gift') {
        setConfig((prev) => ({
          ...prev,
          ...(slot === 'follow'
            ? { followSoundName: saved.name, followSoundEnabled: true }
            : { giftSoundName: saved.name, giftSoundEnabled: true }),
        }));
      }
      const ch = mixerConfigRef.current.channels[slot];
      void playAlertSound(slot, (ch?.volume ?? 80) / 100, {
        bypassThrottle: true,
        mixerConfig: mixerConfigRef.current,
      });
    } catch (err) {
      setSoundError(err instanceof Error ? err.message : 'Gagal menyimpan file suara.');
    }
  }, []);

  const handleRemoveSound = useCallback(async (slot: SoundSlot) => {
    setSoundError(null);
    await deleteCustomSound(slot);
    setMixerConfig((prev) => ({
      ...prev,
      channels: {
        ...prev.channels,
        [slot]: { ...prev.channels[slot], customFileName: '' },
      },
    }));
    if (slot === 'follow' || slot === 'gift') {
      setConfig((prev) => ({
        ...prev,
        ...(slot === 'follow' ? { followSoundName: '' } : { giftSoundName: '' }),
      }));
    }
  }, []);

  const handleTestSound = useCallback((slot: SoundSlot) => {
    setSoundError(null);
    unlockAudioPlayback();
    const ch = mixerConfigRef.current.channels[slot];
    const vol = (ch?.volume ?? 80) / 100;
    void playAlertSound(slot, vol > 0 ? vol : 0.8, {
      bypassThrottle: true,
      mixerConfig: mixerConfigRef.current,
    });
  }, []);

  const handleTestAllAudioChannels = useCallback(() => {
    unlockAudioPlayback();
    AUDIO_CHANNEL_ORDER.forEach((ch, idx) => {
      window.setTimeout(() => {
        const vol = (mixerConfigRef.current.channels[ch]?.volume ?? 80) / 100;
        void playAlertSound(ch, vol, {
          bypassThrottle: true,
          mixerConfig: mixerConfigRef.current,
        });
      }, idx * 240);
    });
  }, []);

  // Live Alerts Test & Media handlers
  const handleTestAlert = useCallback(
    (eventType: AlertEventType, customMessage?: string) => {
      unlockAudioPlayback();
      const id = `test-al-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      enqueueAlert(
        {
          id,
          eventType,
          author:
            eventType === 'gift'
              ? 'sultan_live'
              : eventType === 'follow'
                ? '@dinda.fyp'
                : eventType === 'share'
                  ? 'bintang.stream'
                  : eventType === 'join'
                    ? 'Jerry26'
                    : 'Host Studio',
          giftName: eventType === 'gift' ? 'Galaxy' : undefined,
          giftCount: eventType === 'gift' ? 1 : undefined,
          diamonds: eventType === 'gift' ? 1000 : undefined,
          likesCount: eventType === 'like' ? 1500 : undefined,
          message: customMessage || 'Selamat datang di LayarChat Studio!',
          isSimulation: true,
        },
        { bypassDedupe: true },
      );
    },
    [enqueueAlert],
  );

  const handleUploadAlertMedia = useCallback(async (eventType: AlertEventType, file: File) => {
    const record = await saveAlertMedia(eventType, file);
    setAlertMediaMap((prev) => ({ ...prev, [eventType]: record.objectUrl }));
    setAlertConfig((prev) => ({
      ...prev,
      rules: {
        ...prev.rules,
        [eventType]: { ...prev.rules[eventType], imageName: record.name },
      },
    }));
  }, []);

  const handleRemoveAlertMedia = useCallback(async (eventType: AlertEventType) => {
    await deleteAlertMedia(eventType);
    setAlertMediaMap((prev) => ({ ...prev, [eventType]: null }));
    setAlertConfig((prev) => ({
      ...prev,
      rules: {
        ...prev.rules,
        [eventType]: { ...prev.rules[eventType], imageName: '' },
      },
    }));
  }, []);

  const handleClearMessages = useCallback(() => {
    setMessages([]);
  }, []);

  const handleResetStats = useCallback(() => {
    setStats({ viewers: 0, diamonds: 0, followers: 0, likes: 0 });
  }, []);

  const handleCleanupMemory = useCallback(() => {
    pruneAudioCaches();
    joinSeenRef.current.clear();
    alertDedupeRef.current.clear();
    streakSeenRef.current.clear();
    const msgCap = Math.min(200, Math.max(20, configRef.current.maxStoredMessages || 60));
    setMessages((prev) => prev.slice(-msgCap));
    setMonitor((prev) => ({
      ...prev,
      logs: prev.logs.slice(0, 20),
    }));
    flushAnalyticsToState();
    showFeedback('Cache audio, dedupe event, & buffer memori dibersihkan');
  }, [flushAnalyticsToState, showFeedback]);

  const handleDownloadHtml = useCallback(async () => {
    const [customSounds, exportAlertMedia] = await Promise.all([
      getAllStoredSoundDataUrls(),
      getAllAlertMediaDataUrls(),
    ]);
    const html = generateStandaloneTikTokHtml(
      config,
      messages,
      stats,
      customSounds,
      activeCustomTheme,
      alertConfig,
      exportAlertMedia,
    );
    downloadTextFile('tiktok-live-overlay-obs.html', html, 'text/html;charset=utf-8');
  }, [activeCustomTheme, alertConfig, config, messages, stats]);

  const handleDownloadAlertsHtml = useCallback(async () => {
    const [customSounds, exportAlertMedia] = await Promise.all([
      getAllStoredSoundDataUrls(),
      getAllAlertMediaDataUrls(),
    ]);
    const html = generateStandaloneAlertsHtml(
      config,
      alertConfig,
      customSounds.channels,
      exportAlertMedia,
    );
    downloadTextFile('tiktok-live-alerts-obs.html', html, 'text/html;charset=utf-8');
  }, [alertConfig, config]);

  const chatUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const params = encodeConfigToParams(config, true);
    return `${window.location.origin}${window.location.pathname}?${params.toString()}`;
  }, [config]);

  const goalUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const params = encodeGoalConfigToParams(config);
    return `${window.location.origin}${window.location.pathname}?${params.toString()}`;
  }, [config]);

  const alertsObsUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const params = encodeConfigToParams(config, 'alerts');
    return `${window.location.origin}${window.location.pathname}?${params.toString()}`;
  }, [config]);

  const copyTextWithFallback = useCallback(async (text: string): Promise<boolean> => {
    if (!text) return false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // Fallback below
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }, []);

  const handleCopyChatUrl = useCallback(async () => {
    if (await copyTextWithFallback(chatUrl)) {
      setChatCopied(true);
      showFeedback('Link OBS (Chat & Animasi) disalin!');
      window.setTimeout(() => setChatCopied(false), 1800);
    }
  }, [chatUrl, copyTextWithFallback, showFeedback]);

  const handleCopyGoalUrl = useCallback(async () => {
    if (await copyTextWithFallback(goalUrl)) {
      setGoalCopied(true);
      showFeedback('Link OBS Follower Goal disalin!');
      window.setTimeout(() => setGoalCopied(false), 1800);
    }
  }, [copyTextWithFallback, goalUrl, showFeedback]);

  const handleCopyAlertsUrl = useCallback(async () => {
    if (await copyTextWithFallback(alertsObsUrl)) {
      setAlertsCopied(true);
      showFeedback('Link OBS Live Alerts disalin!');
      window.setTimeout(() => setAlertsCopied(false), 1800);
    }
  }, [alertsObsUrl, copyTextWithFallback, showFeedback]);

  const handleDownloadGoalHtml = useCallback(() => {
    const html = generateStandaloneFollowerGoalHtml(config);
    downloadTextFile('tiktok-follower-goal-obs.html', html, 'text/html;charset=utf-8');
  }, [config]);

  const widgetProps = {
    config,
    onChangeConfig: handleConfigChange,
    messages,
    stats,
    connection,
    onConnect: connectTikTok,
    onDisconnect: disconnectTikTok,
    isSimulating,
    onToggleSimulation: () => setIsSimulating((prev) => !prev),
    onClearMessages: handleClearMessages,
    onSendTestMessage: handleSendTestMessage,
    isLocked: isElectronOverlayWindow ? electronClickThrough : isBrowserLocked,
    onToggleLock: isElectronOverlayWindow
      ? toggleClickThrough
      : () => setIsBrowserLocked((prev) => !prev),
    onClose: isElectronOverlayWindow ? closeFloating : undefined,
    electronHotkeys,
    onUpdateHotkeys: updateElectronHotkeys,
    isElectron: isElectronOverlayWindow,
    isObsBrowserSource: isChatOverlayMode && !isElectronOverlayWindow,
    activeCustomTheme,
  };

  // Standalone Alerts OBS Browser Source
  if (isAlertsOverlayMode) {
    return (
      <div className="relative w-screen h-screen bg-transparent overflow-hidden">
        <LiveAlertOverlay
          activeAlert={activeAlert}
          alertConfig={alertConfig}
          mediaMap={alertMediaMap}
        />
      </div>
    );
  }

  // Follower Goal overlay-only window (Electron floating OR OBS browser source)
  if (isGoalOverlayMode) {
    return (
      <div className="w-screen h-screen bg-transparent overflow-hidden flex items-center justify-center p-2">
        <FollowerGoalWidget config={config} isStandaloneOverlay={isElectronOverlayWindow} />
      </div>
    );
  }

  // Chat Overlay-only window (Electron transparent desktop overlay OR OBS browser source)
  if (isOverlayMode) {
    return (
      <div className="relative w-screen h-screen bg-transparent overflow-hidden">
        <TikTokWidget {...widgetProps} />
        {config.showAlertsInOverlay !== false && (
          <LiveAlertOverlay
            activeAlert={activeAlert}
            alertConfig={alertConfig}
            mediaMap={alertMediaMap}
            compactStage
          />
        )}
      </div>
    );
  }

  // Fullscreen transparent preview inside browser/studio
  if (isFullscreenPreview) {
    return (
      <div className="relative w-screen h-screen overflow-hidden flex items-center justify-center bg-zinc-950 select-none">
        <div className="absolute inset-0 alpha-checkerboard" />

        <button
          type="button"
          onClick={() => setIsFullscreenPreview(false)}
          className="fixed top-4 right-4 z-40 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-950/80 border border-white/15 text-xs font-medium text-white hover:bg-zinc-900 backdrop-blur-md cursor-pointer"
        >
          <Minimize2 className="w-3.5 h-3.5" />
          <span>Keluar Layar Penuh (Esc)</span>
        </button>

        {previewTab === 'chat' ? (
          <div className="relative z-10 w-[calc(100vw-2rem)] max-w-[380px] h-[640px] max-h-[calc(100vh-3rem)]">
            <TikTokWidget {...widgetProps} />
          </div>
        ) : (
          <div className="relative z-10 w-[calc(100vw-2rem)] max-w-[680px]">
            <FollowerGoalWidget config={config} />
          </div>
        )}

        {config.showAlertsInOverlay !== false && (
          <LiveAlertOverlay
            activeAlert={activeAlert}
            alertConfig={alertConfig}
            mediaMap={alertMediaMap}
          />
        )}
      </div>
    );
  }

  // Main Studio App Layout (Header + Multi-Workspace Content)
  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-[#090A0F] text-zinc-100 lg:overflow-hidden">
      <StudioHeader
        activeWorkspace={activeWorkspace}
        onChangeWorkspace={setActiveWorkspace}
        connection={connection}
        monitorStatus={monitor.monitorStatus}
        isSimulating={isSimulating}
        floatingMode={floatingMode}
        isFullscreenPreview={isFullscreenPreview}
        onToggleFloating={openFloating}
        onDownloadHtml={handleDownloadHtml}
        onToggleFullscreenPreview={() => setIsFullscreenPreview(true)}
        isElectron={isElectronRuntime}
        updateAvailable={
          updaterState.status === 'available' || updaterState.status === 'downloaded'
        }
      />

      {activeWorkspace === 'studio' && (
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row">
          <Suspense fallback={<WorkspaceLoader />}>
            <ControlSidebar
              config={config}
              onChangeConfig={handleConfigChange}
              onApplyPreset={handleApplyPreset}
              onResetConfig={handleResetConfig}
              feedbackText={feedbackText}
              connection={connection}
              onConnect={connectTikTok}
              onDisconnect={disconnectTikTok}
              isSimulating={isSimulating}
              onToggleSimulation={() => {
                unlockAudioPlayback();
                setIsSimulating((prev) => !prev);
              }}
              onClearMessages={handleClearMessages}
              onResetStats={handleResetStats}
              onSendTestMessage={handleSendTestMessage}
              isElectron={isElectronRuntime}
              electronHotkeys={electronHotkeys}
              onUpdateHotkeys={updateElectronHotkeys}
              onUploadSound={handleUploadSound}
              onRemoveSound={handleRemoveSound}
              onTestSound={handleTestSound}
              soundError={soundError}
              onDownloadGoalHtml={handleDownloadGoalHtml}
              onCopyGoalUrl={handleCopyGoalUrl}
              goalCopied={goalCopied}
              chatUrl={chatUrl}
              onCopyChatUrl={handleCopyChatUrl}
              chatCopied={chatCopied}
              onSelectPreviewTab={setPreviewTab}
            />

            <PreviewStage
              floatingMode={floatingMode}
              electronClickThrough={electronClickThrough}
              onToggleClickThrough={toggleClickThrough}
              previewTab={previewTab}
              onChangePreviewTab={setPreviewTab}
              chatUrl={chatUrl}
              chatCopied={chatCopied}
              onCopyChatUrl={handleCopyChatUrl}
              goalNode={<FollowerGoalWidget config={config} />}
              goalUrl={goalUrl}
              goalCopied={goalCopied}
              onCopyGoalUrl={handleCopyGoalUrl}
              onDownloadGoalHtml={handleDownloadGoalHtml}
              onToggleFullscreenPreview={() => setIsFullscreenPreview(true)}
              isElectron={isElectronRuntime}
              goalFloatingOpen={goalFloatingOpen}
              onToggleGoalFloating={toggleGoalFloating}
              stats={stats}
              config={config}
              onQuickTestAlert={() => handleTestAlert('gift')}
              alertOverlayNode={
                config.showAlertsInOverlay !== false ? (
                  <LiveAlertOverlay
                    activeAlert={activeAlert}
                    alertConfig={alertConfig}
                    mediaMap={alertMediaMap}
                    compactStage
                  />
                ) : null
              }
            >
              <TikTokWidget {...widgetProps} />
            </PreviewStage>
          </Suspense>
        </div>
      )}

      {activeWorkspace === 'alerts' && (
        <Suspense fallback={<WorkspaceLoader />}>
          <LiveAlertsWorkspace
            alertConfig={alertConfig}
            onChangeAlertConfig={setAlertConfig}
            mediaMap={alertMediaMap}
            onUploadMedia={handleUploadAlertMedia}
            onRemoveMedia={handleRemoveAlertMedia}
            onTestAlert={handleTestAlert}
            activeAlert={activeAlert}
            queueLength={alertQueueLength}
            alertsObsUrl={alertsObsUrl}
            onCopyAlertsUrl={handleCopyAlertsUrl}
            alertsCopied={alertsCopied}
            onDownloadAlertsHtml={handleDownloadAlertsHtml}
          />
        </Suspense>
      )}

      {activeWorkspace === 'mixer' && (
        <Suspense fallback={<WorkspaceLoader />}>
          <AudioMixerWorkspace
            mixerConfig={mixerConfig}
            onChangeMixer={(updater) => {
              setMixerConfig((prev) => {
                const next = updater(prev);
                setConfig((c) => ({
                  ...c,
                  followSoundEnabled: next.channels.follow.enabled && !next.channels.follow.muted,
                  followSoundVolume: next.channels.follow.volume / 100,
                  giftSoundEnabled: next.channels.gift.enabled && !next.channels.gift.muted,
                  giftSoundVolume: next.channels.gift.volume / 100,
                }));
                return next;
              });
            }}
            onUploadChannelAudio={handleUploadSound}
            onDeleteChannelAudio={handleRemoveSound}
            onTestChannelAudio={handleTestSound}
            onTestAllChannels={handleTestAllAudioChannels}
            soundError={soundError}
          />
        </Suspense>
      )}

      {activeWorkspace === 'theme' && (
        <Suspense fallback={<WorkspaceLoader />}>
          <ThemeBuilderWorkspace
            themes={customThemes}
            activeThemeId={config.activeCustomThemeId || null}
            onSelectTheme={(theme) => {
              setConfig((prev) => applyCustomThemeToOverlayConfig(prev, theme));
              showFeedback(`Tema "${theme.name}" diterapkan`);
            }}
            onUpdateTheme={(updated) => {
              setCustomThemes((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
              setConfig((prev) => applyCustomThemeToOverlayConfig(prev, updated));
            }}
            onCreateTheme={(name) => {
              const created = createNewCustomTheme(activeCustomTheme || undefined, name);
              setCustomThemes((prev) => [...prev, created]);
              setConfig((prev) => applyCustomThemeToOverlayConfig(prev, created));
              showFeedback(`Tema baru "${created.name}" dibuat`);
            }}
            onDuplicateTheme={(base) => {
              const copy = createNewCustomTheme(base, `${base.name} Salinan`);
              setCustomThemes((prev) => [...prev, copy]);
              setConfig((prev) => applyCustomThemeToOverlayConfig(prev, copy));
              showFeedback(`Tema "${base.name}" diduplikasi`);
            }}
            onDeleteTheme={(id) => {
              setCustomThemes((prev) => {
                const remaining = prev.filter((t) => t.id !== id);
                if (config.activeCustomThemeId === id) {
                  const nextTheme = remaining[0] || null;
                  setConfig((c) =>
                    nextTheme
                      ? applyCustomThemeToOverlayConfig(c, nextTheme)
                      : { ...c, activeCustomThemeId: null },
                  );
                }
                return remaining;
              });
              showFeedback('Tema kustom dihapus');
            }}
            onImportTheme={(rawJson) => {
              const imported = parseImportedThemeJson(rawJson);
              setCustomThemes((prev) => [...prev, imported]);
              setConfig((prev) => applyCustomThemeToOverlayConfig(prev, imported));
              showFeedback(`Tema "${imported.name}" diimpor`);
            }}
            onResetTheme={(id) => {
              const original = BUILTIN_CUSTOM_THEMES.find((t) => t.id === id);
              if (!original) return;
              setCustomThemes((prev) => prev.map((t) => (t.id === id ? original : t)));
              setConfig((prev) => applyCustomThemeToOverlayConfig(prev, original));
              showFeedback(`Tema "${original.name}" dikembalikan ke bawaan`);
            }}
            previewWidget={<TikTokWidget {...widgetProps} />}
            feedbackText={feedbackText}
          />
        </Suspense>
      )}

      {activeWorkspace === 'analytics' && (
        <Suspense fallback={<WorkspaceLoader />}>
          <AnalyticsWorkspace
            realAnalytics={realAnalytics}
            simAnalytics={simAnalytics}
            connection={connection}
            isSimulating={isSimulating}
            history={analyticsHistory}
            onExportCsv={(source) => {
              flushAnalyticsToState();
              const data = source === 'real' ? realAnalyticsRef.current : simAnalyticsRef.current;
              const csv = buildAnalyticsCsv(data, config.username, connection.status);
              downloadTextFile(
                `layarchat-analytics-${source}-${Date.now()}.csv`,
                csv,
                'text/csv;charset=utf-8',
              );
              showFeedback('Data analytics diekspor ke CSV');
            }}
            onResetSession={(source) => {
              if (source === 'real') {
                realUniqueChattersRef.current.clear();
                realLikeMilestoneRef.current = 0;
                const emptyReal = createEmptyAnalyticsState('real');
                realAnalyticsRef.current = emptyReal;
                realAnalyticsDirtyRef.current = false;
                setRealAnalytics(emptyReal);
              } else {
                simUniqueChattersRef.current.clear();
                simLikeMilestoneRef.current = 0;
                const emptySim = createEmptyAnalyticsState('simulation');
                simAnalyticsRef.current = emptySim;
                simAnalyticsDirtyRef.current = false;
                setSimAnalytics(emptySim);
              }
              showFeedback(`Sesi analytics ${source === 'real' ? 'Live' : 'Simulasi'} direset`);
            }}
            onSaveSessionSnapshot={saveAnalyticsSnapshot}
            onClearHistory={() => {
              clearAnalyticsHistory();
              setAnalyticsHistory([]);
              showFeedback('Riwayat sesi analytics dihapus');
            }}
          />
        </Suspense>
      )}

      {activeWorkspace === 'monitor' && (
        <Suspense fallback={<WorkspaceLoader />}>
          <ConnectionMonitorWorkspace
            connection={connection}
            config={config}
            monitor={monitor}
            retryConfig={retryConfig}
            onChangeRetryConfig={setRetryConfig}
            onManualReconnect={() => {
              void connectTikTok(config.username, config.wsUrl, config.connectionMode);
            }}
            onDisconnect={disconnectTikTok}
            onCheckServerHealth={checkServerHealth}
            onClearLogs={() => setMonitor((prev) => ({ ...prev, logs: [] }))}
          />
        </Suspense>
      )}

      {activeWorkspace === 'performance' && (
        <Suspense fallback={<WorkspaceLoader />}>
          <PerformanceMonitorWorkspace
            connection={connection}
            monitorStatus={monitor.monitorStatus}
            config={config}
            messagesCount={messages.length}
            alertQueueLength={alertQueueLength}
            analyticsCounts={{
              realBuckets: realAnalyticsRef.current.buckets.length,
              simBuckets: simAnalyticsRef.current.buckets.length,
              realRecentEvents: realAnalyticsRef.current.recentEvents.length,
              simRecentEvents: simAnalyticsRef.current.recentEvents.length,
              uniqueChatters:
                realUniqueChattersRef.current.size + simUniqueChattersRef.current.size,
            }}
            runtimeSizes={{
              monitorLogsCount: monitor.logs.length,
              dedupeMapSize: alertDedupeRef.current.size + joinSeenRef.current.size,
              streakMapSize: streakSeenRef.current.size,
            }}
            appStartedAt={appStartedAtRef.current}
            isElectron={isElectronRuntime}
            onCleanupMemory={handleCleanupMemory}
          />
        </Suspense>
      )}

      {activeWorkspace === 'updates' && (
        <Suspense fallback={<WorkspaceLoader />}>
          <UpdateCenterWorkspace
            updaterState={updaterState}
            isElectron={isElectronRuntime}
            onCheckForUpdates={async () => {
              const api = window.electronAPI?.updater;
              if (!api) return;
              const next = await api.checkForUpdates();
              setUpdaterState(next);
            }}
            onDownloadUpdate={async () => {
              const api = window.electronAPI?.updater;
              if (!api) return;
              const next = await api.downloadUpdate();
              setUpdaterState(next);
            }}
            onInstallUpdate={async () => {
              const api = window.electronAPI?.updater;
              if (!api) return;
              await api.installUpdate();
            }}
            onSaveFeedUrl={async (url) => {
              const api = window.electronAPI?.updater;
              if (!api) return;
              const next = await api.setFeedUrl(url);
              setUpdaterState(next);
              showFeedback(
                next.error
                  ? next.error
                  : url
                    ? 'URL server update HTTPS disimpan'
                    : 'URL server update dikosongkan',
              );
            }}
          />
        </Suspense>
      )}

      {/* PiP Portal when browser Document PiP is active */}
      {pipContainer && createPortal(<TikTokWidget {...widgetProps} />, pipContainer)}

      {/* Non-intrusive Video PiP helper note */}
      {floatingMode === 'video-pip' && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 max-w-md px-3.5 py-2 rounded-xl bg-zinc-950/95 border border-white/15 text-[11px] text-zinc-200 text-center shadow-xl backdrop-blur-md">
          Mode Mengambang di browser memakai Video PiP (tidak transparan &amp; tidak bisa diklik). Untuk overlay transparan asli di Windows, gunakan <span className="font-semibold text-white">Buka Overlay (.exe)</span> lewat <span className="font-mono-tabular text-rose-300">BUILD_EXE.bat</span>.
        </div>
      )}

      {/* Feedback Toast */}
      {feedbackText && (
        <div className="fixed bottom-12 right-4 z-50 px-3.5 py-2 rounded-xl bg-zinc-950/95 border border-emerald-400/30 text-xs text-emerald-200 shadow-xl backdrop-blur-md">
          {feedbackText}
        </div>
      )}

      {/* PiP error toast */}
      {pipError && (
        <div className="fixed bottom-4 right-4 z-50 max-w-xs flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-zinc-950/95 border border-rose-500/30 text-xs text-rose-100 shadow-xl backdrop-blur-md">
          <span className="flex-1 leading-relaxed">{pipError}</span>
          <button
            type="button"
            onClick={clearPipError}
            className="p-0.5 text-white/60 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

export default App;
