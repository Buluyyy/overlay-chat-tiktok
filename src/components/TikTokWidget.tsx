import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Crown,
  Gem,
  Gift,
  Heart,
  Keyboard,
  Lock,
  LogIn,
  Play,
  Radio,
  Settings,
  Share2,
  Shield,
  Square,
  Star,
  Trash2,
  Unlock,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  AuthorRole,
  AvatarShape,
  ChatAnimationType,
  CustomThemeData,
  TextShadowMode,
  TikTokConnectionMode,
  TikTokConnectionState,
  TikTokEventType,
  TikTokMessage,
  TikTokOverlayConfig,
  TikTokStats,
} from '../types/chat';
import type { ElectronHotkeysState } from '../hooks/useFloatingPip';
import {
  getAuthorAccentColor,
  getInitials,
  getThemeDefinition,
  shouldDisplayTikTokMessage,
} from '../utils/presets';
import { nextSampleJoinAuthor } from '../utils/simulator';

interface TikTokWidgetProps {
  config: TikTokOverlayConfig;
  onChangeConfig: (updater: (prev: TikTokOverlayConfig) => TikTokOverlayConfig) => void;
  messages: TikTokMessage[];
  stats: TikTokStats;
  connection: TikTokConnectionState;
  onConnect: (username: string, wsUrl: string, mode?: TikTokConnectionMode) => Promise<void>;
  onDisconnect: () => void;
  isSimulating: boolean;
  onToggleSimulation: () => void;
  onClearMessages: () => void;
  onSendTestMessage: (payload: {
    author: string;
    text: string;
    role: AuthorRole;
    type: TikTokEventType;
    giftName?: string;
    giftCount?: number;
    diamondValue?: number;
  }) => void;
  isLocked: boolean;
  onToggleLock: () => void;
  onClose?: () => void;
  electronHotkeys?: ElectronHotkeysState;
  onUpdateHotkeys?: (next: { clickThroughKey?: string; toggleKey?: string }) => Promise<void>;
  isElectron?: boolean;
  isObsBrowserSource?: boolean;
  activeCustomTheme?: CustomThemeData | null;
  className?: string;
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

function formatCompactCount(num: number): string {
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
  if (num >= 10_000) return `${(num / 1_000).toFixed(1)}K`;
  return String(num);
}

function formatLiveDuration(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) {
    return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
  }
  return [m, s].map((v) => String(v).padStart(2, '0')).join(':');
}

function getTextShadowClass(mode: TextShadowMode): string {
  if (mode === 'strong') return 'chat-text-shadow-strong';
  if (mode === 'medium') return 'chat-text-shadow-medium';
  if (mode === 'subtle') return 'chat-text-shadow-subtle';
  return '';
}

function getChatAnimationClass(
  anim: ChatAnimationType,
  isGift: boolean,
  isJoin: boolean,
  disabled: boolean,
): string {
  if (disabled) return '';
  if (isJoin) return 'chat-anim-join';
  if (isGift) return 'chat-anim-gift';
  switch (anim) {
    case 'pop-bounce':
      return 'chat-anim-pop-bounce';
    case 'slide-up':
      return 'chat-anim-slide-up';
    case 'zoom-fade':
      return 'chat-anim-zoom-fade';
    case 'slide-left':
    default:
      return 'chat-anim-slide-left';
  }
}

const RoleBadge = React.memo(function RoleBadge({ role }: { role: AuthorRole }) {
  if (role === 'owner') {
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold tracking-wide uppercase bg-amber-500/20 text-amber-300 border border-amber-400/35 shrink-0">
        <Crown className="w-2.5 h-2.5 text-amber-300" strokeWidth={2.4} />
        <span>Host</span>
      </span>
    );
  }
  if (role === 'moderator') {
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold tracking-wide uppercase bg-sky-500/20 text-sky-300 border border-sky-400/35 shrink-0">
        <Shield className="w-2.5 h-2.5 text-sky-300" strokeWidth={2.4} />
        <span>Mod</span>
      </span>
    );
  }
  if (role === 'subscriber') {
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold tracking-wide uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-400/35 shrink-0">
        <Star className="w-2.5 h-2.5 text-emerald-300 fill-emerald-300/30" strokeWidth={2.4} />
        <span>Sub</span>
      </span>
    );
  }
  return null;
});

const ViewerAvatar = React.memo(function ViewerAvatar({
  author,
  avatarUrl,
  role,
  avatarShape = 'circle',
  avatarBorderWidth,
}: {
  author: string;
  avatarUrl?: string;
  role: AuthorRole;
  avatarShape?: AvatarShape;
  avatarBorderWidth?: number;
}) {
  const [failed, setFailed] = useState(false);
  const accent = useMemo(() => getAuthorAccentColor(author), [author]);
  const initials = useMemo(() => getInitials(author), [author]);

  if (avatarShape === 'hidden') return null;

  const shapeClass =
    avatarShape === 'square'
      ? 'rounded-sm'
      : avatarShape === 'rounded'
        ? 'rounded-lg'
        : 'rounded-full';

  const roleRing =
    role === 'owner'
      ? 'ring-amber-400/70'
      : role === 'moderator'
        ? 'ring-sky-400/70'
        : role === 'subscriber'
          ? 'ring-emerald-400/60'
          : 'ring-white/20';

  const borderStyle: React.CSSProperties | undefined =
    typeof avatarBorderWidth === 'number'
      ? { borderWidth: `${avatarBorderWidth}px` }
      : undefined;

  if (avatarUrl && !failed) {
    return (
      <img
        src={avatarUrl}
        alt={author}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        style={borderStyle}
        className={`w-7 h-7 ${shapeClass} object-cover shrink-0 ${
          avatarBorderWidth === 0 ? '' : `ring-[1.5px] ${roleRing}`
        } border-white/25 shadow-sm`}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      style={{
        backgroundColor: `${accent}26`,
        borderColor: `${accent}70`,
        color: accent,
        borderWidth: typeof avatarBorderWidth === 'number' ? `${avatarBorderWidth}px` : '1px',
      }}
      className={`w-7 h-7 ${shapeClass} border flex items-center justify-center text-[10px] font-bold shrink-0 select-none ${
        avatarBorderWidth === 0 ? '' : `ring-1 ${roleRing}`
      }`}
    >
      {initials}
    </div>
  );
});

interface ChatMessageRowProps {
  msg: TikTokMessage;
  chatLayout: TikTokOverlayConfig['chatLayout'];
  chatAnimation: ChatAnimationType;
  isPureTransparent: boolean;
  showAvatarNow: boolean;
  avatarShape: AvatarShape;
  avatarBorderWidth?: number;
  baseFontPx: number;
  fontScale: number;
  tokens: ReturnType<typeof getThemeDefinition>['tokens'];
  cardRadiusStyle?: React.CSSProperties;
  bubblePaddingStyle?: React.CSSProperties;
  disableAnimation: boolean;
}

const ChatMessageRow = React.memo(function ChatMessageRow({
  msg,
  chatLayout,
  chatAnimation,
  isPureTransparent,
  showAvatarNow,
  avatarShape,
  avatarBorderWidth,
  baseFontPx,
  fontScale,
  tokens,
  cardRadiusStyle,
  bubblePaddingStyle,
  disableAnimation,
}: ChatMessageRowProps) {
  const isJoin = msg.type === 'join';
  const isGift = msg.type === 'gift';
  const isFollow = msg.type === 'follow';
  const isShare = msg.type === 'share';
  const animClass = getChatAnimationClass(chatAnimation, isGift, isJoin, disableAnimation);

  if (isJoin) {
    return (
      <div
        style={
          isPureTransparent
            ? {
                background:
                  'linear-gradient(90deg, rgba(148, 163, 184, 0.14), rgba(15, 23, 42, 0.06))',
              }
            : {
                background:
                  'linear-gradient(90deg, rgba(255, 255, 255, 0.065), rgba(255, 255, 255, 0.018))',
              }
        }
        className={`chat-card-optimize flex items-center gap-2 px-2.5 py-1 rounded-full border border-white/[0.07] opacity-95 ${animClass}`}
      >
        <div className="w-6 h-6 rounded-full bg-white/[0.09] border border-white/[0.08] flex items-center justify-center shrink-0">
          <LogIn className="w-3 h-3 text-white/80" strokeWidth={1.85} />
        </div>
        <p
          style={{
            fontSize: `${Math.max(11.5, Math.round(12.5 * fontScale))}px`,
            lineHeight: 1.35,
          }}
          className="min-w-0 flex-1 truncate"
        >
          <span className="text-white/60 font-medium">{msg.author}</span>{' '}
          <span className="text-white/90 font-medium">{msg.text || 'joined'}</span>
        </p>
        <span
          aria-hidden="true"
          className="w-1.5 h-1.5 rounded-full bg-emerald-300/55 shrink-0 mr-1"
        />
      </div>
    );
  }

  const isImportantChat =
    !isGift && !isFollow && !isShare && (msg.role === 'owner' || msg.role === 'moderator');

  const authorColor =
    msg.role === 'owner'
      ? '#FDE047'
      : msg.role === 'moderator'
        ? '#7DD3FC'
        : msg.role === 'subscriber'
          ? '#6EE7B7'
          : msg.authorColor || '#F1F5F9';

  if (chatLayout === 'classic' && msg.type === 'chat') {
    const classicAuthorColor =
      msg.role === 'owner'
        ? '#FDE047'
        : msg.role === 'moderator'
          ? '#7DD3FC'
          : msg.role === 'subscriber'
            ? '#6EE7B7'
            : '#FFFFFF';

    return (
      <div
        style={{
          ...(isImportantChat
            ? {
                background:
                  msg.role === 'owner'
                    ? 'rgba(251, 191, 36, 0.22)'
                    : 'rgba(56, 189, 248, 0.2)',
                borderColor:
                  msg.role === 'owner'
                    ? 'rgba(251, 191, 36, 0.42)'
                    : 'rgba(56, 189, 248, 0.36)',
              }
            : {
                background: isPureTransparent
                  ? 'rgba(24, 26, 32, 0.56)'
                  : tokens.cardBg,
                borderColor: isPureTransparent
                  ? 'rgba(255, 255, 255, 0.1)'
                  : tokens.cardBorder,
              }),
          ...cardRadiusStyle,
          ...bubblePaddingStyle,
        }}
        className={`chat-card-optimize flex items-start gap-2.5 px-3 py-1.5 rounded-[18px] border shadow-[0_2px_10px_rgba(0,0,0,0.22)] ${animClass}`}
      >
        {showAvatarNow && (
          <div className="pt-0.5 shrink-0">
            <ViewerAvatar
              author={msg.author}
              avatarUrl={msg.avatarUrl}
              role={msg.role}
              avatarShape={avatarShape}
              avatarBorderWidth={avatarBorderWidth}
            />
          </div>
        )}
        <p
          style={{ fontSize: `${baseFontPx}px`, lineHeight: 1.42 }}
          className="min-w-0 flex-1 break-words chat-classic-outline py-0.5"
        >
          <span style={{ color: classicAuthorColor }} className="font-bold">
            {msg.author}:
          </span>{' '}
          <span className="text-white font-semibold">{msg.text}</span>
        </p>
      </div>
    );
  }

  const cardStyle: React.CSSProperties = isGift
    ? {
        background: tokens.giftBg,
        borderColor: tokens.giftBorder,
        boxShadow: tokens.giftShadow,
      }
    : isFollow
      ? {
          background: tokens.followBg,
          borderColor: tokens.followBorder,
          boxShadow: tokens.followShadow,
        }
      : isShare
        ? {
            background: tokens.shareBg,
            borderColor: tokens.shareBorder,
            boxShadow: tokens.shareShadow,
          }
        : isImportantChat
          ? {
              background:
                msg.role === 'owner'
                  ? 'rgba(251, 191, 36, 0.12)'
                  : 'rgba(56, 189, 248, 0.11)',
              borderColor:
                msg.role === 'owner'
                  ? 'rgba(251, 191, 36, 0.34)'
                  : 'rgba(56, 189, 248, 0.3)',
            }
          : {
              background: isPureTransparent
                ? 'rgba(10, 15, 28, 0.42)'
                : tokens.cardBg,
              borderColor: tokens.cardBorder,
            };

  return (
    <div
      style={{
        ...cardStyle,
        ...cardRadiusStyle,
        ...bubblePaddingStyle,
      }}
      className={`chat-card-optimize relative overflow-hidden rounded-xl px-3.5 py-2.5 border ${
        isGift && !disableAnimation ? 'gift-shimmer-once' : ''
      } ${animClass}`}
    >
      {isGift && (
        <div className="flex items-center justify-between gap-2 pb-1.5 mb-1.5 border-b border-white/15 text-[11px] font-semibold text-rose-100">
          <span className="inline-flex items-center gap-1.5">
            <Gift className="w-3.5 h-3.5 text-rose-200" />
            <span>Gift Live</span>
          </span>
          <span className="inline-flex items-center gap-2 font-mono-tabular">
            {typeof msg.diamondValue === 'number' && msg.diamondValue > 0 && (
              <span className="inline-flex items-center gap-0.5 text-amber-200">
                <Gem className="w-3 h-3" />
                {msg.diamondValue}
              </span>
            )}
            <span className="text-white">
              {msg.giftName} ×{msg.giftCount || 1}
            </span>
          </span>
        </div>
      )}

      <div className="flex items-start gap-2.5">
        {showAvatarNow && (
          <div className="pt-0.5">
            <ViewerAvatar
              author={msg.author}
              avatarUrl={msg.avatarUrl}
              role={msg.role}
              avatarShape={avatarShape}
              avatarBorderWidth={avatarBorderWidth}
            />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            {isFollow && <UserPlus className="w-3.5 h-3.5 text-sky-300 shrink-0" />}
            {isShare && <Share2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" />}
            <span
              style={{ color: isGift ? '#FFFFFF' : authorColor }}
              className="text-[13px] font-bold tracking-tight truncate max-w-[180px]"
            >
              {msg.author}
            </span>
            <RoleBadge role={msg.role} />
            {isFollow && (
              <span className="text-[10px] font-semibold text-sky-200/90 ml-auto">
                Follow
              </span>
            )}
            {isShare && (
              <span className="text-[10px] font-semibold text-emerald-200/90 ml-auto">
                Share
              </span>
            )}
          </div>
          <p
            style={{ fontSize: `${baseFontPx}px`, lineHeight: 1.44 }}
            className="text-white/95 break-words mt-0.5 font-normal"
          >
            {msg.text}
          </p>
        </div>
      </div>
    </div>
  );
});

export const TikTokWidget: React.FC<TikTokWidgetProps> = React.memo(({
  config,
  onChangeConfig,
  messages,
  stats,
  connection,
  onConnect,
  onDisconnect,
  isSimulating,
  onToggleSimulation,
  onClearMessages,
  onSendTestMessage,
  isLocked,
  onToggleLock,
  onClose,
  electronHotkeys,
  onUpdateHotkeys,
  isElectron = false,
  isObsBrowserSource = false,
  activeCustomTheme = null,
  className = '',
}) => {
  const [showSettings, setShowSettings] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [isPageHidden, setIsPageHidden] = useState(() =>
    typeof document !== 'undefined' ? document.hidden : false,
  );
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const lastScrollMsRef = useRef<number>(0);
  const liveFallbackStartRef = useRef<number | null>(null);
  const [liveNowMs, setLiveNowMs] = useState(() => Date.now());
  const isLiveTimerActive = connection.status === 'live' || isSimulating;

  // Settings form states
  const [userInput, setUserInput] = useState(config.username || '');
  const [wsInput, setWsInput] = useState(config.wsUrl || 'ws://localhost:62024');
  const [manualFadeInput, setManualFadeInput] = useState(
    config.fadeAfterSec > 0 ? String(config.fadeAfterSec) : '',
  );
  const [recordingTarget, setRecordingTarget] = useState<'click' | 'toggle' | null>(null);

  // Quick test message form
  const [testAuthor, setTestAuthor] = useState('dinda.live');
  const [testText, setTestText] = useState('Halo kak! Semangat live-nya!');

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const handleVisibility = () => {
      const hidden = document.hidden;
      setIsPageHidden(hidden);
      if (!hidden) {
        const now = Date.now();
        setNowMs(now);
        setLiveNowMs(now);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  useEffect(() => {
    if (!isLiveTimerActive) {
      liveFallbackStartRef.current = null;
      return;
    }
    if (connection.status === 'live' && connection.liveStartedAt) {
      liveFallbackStartRef.current = connection.liveStartedAt;
    } else if (!liveFallbackStartRef.current) {
      liveFallbackStartRef.current = Date.now();
    }
    setLiveNowMs(Date.now());
    if (isPageHidden) return;
    const id = window.setInterval(() => setLiveNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [isLiveTimerActive, connection.status, connection.liveStartedAt, isPageHidden]);

  useEffect(() => {
    setManualFadeInput(config.fadeAfterSec > 0 ? String(config.fadeAfterSec) : '');
  }, [config.fadeAfterSec]);

  useEffect(() => {
    if (config.fadeAfterSec <= 0 || messages.length === 0 || isPageHidden) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [config.fadeAfterSec, messages.length, isPageHidden]);

  const visibleChatMessages = useMemo(() => {
    return messages
      .filter((m) => m.type !== 'join')
      .filter((m) => shouldDisplayTikTokMessage(m, config))
      .filter((m) =>
        config.fadeAfterSec > 0 ? nowMs - m.createdAt < config.fadeAfterSec * 1000 : true,
      )
      .slice(-config.maxMessages);
  }, [messages, config, nowMs]);

  const latestJoin = useMemo(() => {
    if (!config.showJoinEvents) return null;
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i];
      if (m.type === 'join') {
        if (config.fadeAfterSec > 0 && nowMs - m.createdAt >= config.fadeAfterSec * 1000) {
          return null;
        }
        return m;
      }
    }
    return null;
  }, [messages, config.showJoinEvents, config.fadeAfterSec, nowMs]);

  const lastChatMsg = visibleChatMessages[visibleChatMessages.length - 1];
  const latestChatSignature = lastChatMsg
    ? `${lastChatMsg.id}:${visibleChatMessages.length}:${lastChatMsg.text}`
    : 'empty';

  useEffect(() => {
    if (showSettings) return;
    const rafId = window.requestAnimationFrame(() => {
      const el = scrollRef.current;
      if (!el) return;
      const now = performance.now();
      const elapsed = now - lastScrollMsRef.current;
      lastScrollMsRef.current = now;
      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

      if (!isPageHidden && !prefersReduced && elapsed >= 220 && typeof el.scrollTo === 'function') {
        el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
      } else {
        el.scrollTop = el.scrollHeight;
      }
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [latestChatSignature, showSettings, isPageHidden]);

  useEffect(() => {
    if (showSettings || typeof ResizeObserver === 'undefined') return;
    const listEl = listRef.current;
    if (!listEl) return;
    const ro = new ResizeObserver(() => {
      const el = scrollRef.current;
      if (!el) return;
      el.scrollTop = el.scrollHeight;
    });
    ro.observe(listEl);
    return () => ro.disconnect();
  }, [showSettings, visibleChatMessages.length > 0]);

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
    if (!accel || !onUpdateHotkeys) return;
    setRecordingTarget(null);
    if (target === 'click') {
      await onUpdateHotkeys({ clickThroughKey: accel });
    } else {
      await onUpdateHotkeys({ toggleKey: accel });
    }
  };

  const theme = getThemeDefinition(config.themePreset, activeCustomTheme);
  const isPureTransparent = config.transparentMode || config.bgOpacity <= 0.01;
  const shadowClass = getTextShadowClass(
    isPureTransparent && config.textShadow === 'none' ? 'strong' : config.textShadow,
  );

  const statusText =
    connection.status === 'live'
      ? 'Live'
      : connection.status === 'connecting'
        ? 'Menghubungkan'
        : isSimulating
          ? 'Simulasi'
          : 'Offline';

  const statusBadgeClass =
    connection.status === 'live'
      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/35'
      : connection.status === 'connecting'
        ? 'bg-sky-500/20 text-sky-300 border-sky-400/30'
        : isSimulating
          ? 'bg-amber-500/20 text-amber-300 border-amber-400/30'
          : 'bg-white/[0.08] text-white/75 border-white/15';

  const baseFontPx = Math.round(13.5 * config.fontScale);
  const fontFamilyCss = theme.tokens.fontFamily
    ? `'${theme.tokens.fontFamily}', 'Plus Jakarta Sans', system-ui, sans-serif`
    : undefined;

  const shellStyle: React.CSSProperties = isPureTransparent
    ? {
        backgroundColor: 'transparent',
        background: 'transparent',
        borderColor: 'transparent',
        boxShadow: 'none',
        borderRadius: `${config.borderRadius}px`,
        fontFamily: fontFamilyCss,
      }
    : {
        ...(theme.tokens.shellGradient
          ? { background: theme.tokens.shellGradient }
          : { backgroundColor: `rgba(${theme.tokens.shellBgRgb}, ${config.bgOpacity})` }),
        backdropFilter: config.blurPx > 0 ? `blur(${config.blurPx}px)` : undefined,
        WebkitBackdropFilter: config.blurPx > 0 ? `blur(${config.blurPx}px)` : undefined,
        borderColor: theme.tokens.shellBorderColor,
        borderWidth:
          typeof theme.tokens.borderWidth === 'number' ? `${theme.tokens.borderWidth}px` : undefined,
        borderStyle: theme.tokens.borderStyle === 'dashed' ? 'dashed' : 'solid',
        boxShadow: theme.tokens.shellShadow,
        borderRadius: `${config.borderRadius}px`,
        fontFamily: fontFamilyCss,
      };

  const avatarShape = theme.tokens.avatarShape ?? 'circle';
  const avatarBorderWidth = theme.tokens.avatarBorderWidth;
  const showAvatarNow = config.showAvatars && avatarShape !== 'hidden';
  const messageGapPx = theme.tokens.messageGap ?? 10;
  const cardRadiusStyle =
    typeof theme.tokens.cardRadius === 'number'
      ? { borderRadius: `${theme.tokens.cardRadius}px` }
      : undefined;
  const bubblePaddingStyle =
    typeof theme.tokens.bubblePaddingX === 'number' && typeof theme.tokens.bubblePaddingY === 'number'
      ? {
          paddingLeft: `${theme.tokens.bubblePaddingX}px`,
          paddingRight: `${theme.tokens.bubblePaddingX}px`,
          paddingTop: `${theme.tokens.bubblePaddingY}px`,
          paddingBottom: `${theme.tokens.bubblePaddingY}px`,
        }
      : undefined;

  return (
    <div
      style={shellStyle}
      className={`group/widget w-full h-full flex flex-col border overflow-hidden text-white select-none transition-[border-radius] duration-200 ${shadowClass} ${isPageHidden ? 'doc-hidden' : ''} ${className}`}
    >
      {/* Top Bar (Draggable in Electron when unlocked) */}
      <div
        style={
          isElectron && !isLocked
            ? ({ WebkitAppRegion: 'drag' } as React.CSSProperties)
            : undefined
        }
        className="px-4 pt-3 pb-2 flex items-center justify-between gap-3 shrink-0"
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border whitespace-nowrap ${statusBadgeClass}`}
          >
            {connection.status === 'live' && (
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
            )}
            <span>{statusText}</span>
          </span>
          {(connection.status === 'live' || isSimulating) && (
            <>
              {(connection.username || config.username) && (
                <span className="text-xs font-medium text-white/85 truncate">
                  @{(connection.username || config.username).replace(/^@/, '')}
                </span>
              )}
              <span
                title="Durasi Live Realtime"
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-white/[0.08] border border-white/[0.12] font-mono-tabular text-[11px] font-semibold text-white/90 shrink-0"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-rose-400 shrink-0" />
                <span>
                  {formatLiveDuration(
                    liveNowMs -
                      ((connection.status === 'live' && connection.liveStartedAt) ||
                        liveFallbackStartRef.current ||
                        liveNowMs),
                  )}
                </span>
              </span>
            </>
          )}
        </div>

        <div
          style={
            isElectron ? ({ WebkitAppRegion: 'no-drag' } as React.CSSProperties) : undefined
          }
          className={`flex items-center gap-1 shrink-0 transition-opacity duration-200 ${
            isObsBrowserSource && !showSettings
              ? 'opacity-0 group-hover/widget:opacity-100'
              : isPureTransparent && !showSettings
                ? 'opacity-65 hover:opacity-100'
                : 'opacity-100'
          }`}
        >
          <button
            type="button"
            onClick={() => setShowSettings((prev) => !prev)}
            title="Pengaturan TikTok Overlay"
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              showSettings
                ? 'bg-white/20 text-white'
                : 'text-white/80 hover:text-white hover:bg-white/10'
            }`}
          >
            <Settings className="w-[17px] h-[17px]" strokeWidth={1.75} />
          </button>

          <button
            type="button"
            onClick={onToggleLock}
            title={
              isElectron
                ? `Kunci / Tembus Klik (${electronHotkeys?.clickThroughKey || 'Alt+Shift+L'})`
                : 'Kunci Posisi'
            }
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              isLocked
                ? 'bg-amber-500/25 text-amber-200'
                : 'text-white/80 hover:text-white hover:bg-white/10'
            }`}
          >
            {isLocked ? (
              <Lock className="w-[17px] h-[17px]" strokeWidth={1.75} />
            ) : (
              <Unlock className="w-[17px] h-[17px]" strokeWidth={1.75} />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              if (showSettings) {
                setShowSettings(false);
              } else if (onClose) {
                onClose();
              } else {
                onClearMessages();
              }
            }}
            title={showSettings ? 'Tutup Pengaturan' : isElectron ? 'Tutup Overlay' : 'Bersihkan Chat'}
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-[17px] h-[17px]" strokeWidth={1.75} />
          </button>
        </div>
      </div>

      {/* 4-Column TikTok Live Stats Row */}
      <div
        style={{
          borderColor: isPureTransparent ? 'transparent' : theme.tokens.statsDivider,
        }}
        className="mx-3 px-2 py-2 border-b grid grid-cols-4 gap-1.5 items-center shrink-0"
      >
        <div className="flex items-center justify-center gap-1.5 text-white/95" title="Penonton">
          <Users className="w-3.5 h-3.5 text-white/80 shrink-0" strokeWidth={1.85} />
          <span className="font-mono-tabular text-[13px] font-semibold">
            {formatCompactCount(stats.viewers)}
          </span>
        </div>

        <div className="flex items-center justify-center gap-1.5 text-white/95" title="Diamonds">
          <Gem className="w-3.5 h-3.5 text-rose-300 shrink-0" strokeWidth={1.85} />
          <span className="font-mono-tabular text-[13px] font-semibold">
            {formatCompactCount(stats.diamonds)}
          </span>
        </div>

        <div className="flex items-center justify-center gap-1.5 text-white/95" title="Follower Baru">
          <UserPlus className="w-3.5 h-3.5 text-sky-300 shrink-0" strokeWidth={1.85} />
          <span className="font-mono-tabular text-[13px] font-semibold">
            {formatCompactCount(stats.followers)}
          </span>
        </div>

        <div className="flex items-center justify-center gap-1.5 text-white/95" title="Likes">
          <Heart className="w-3.5 h-3.5 text-pink-300 shrink-0" strokeWidth={1.85} />
          <span className="font-mono-tabular text-[13px] font-semibold">
            {formatCompactCount(stats.likes)}
          </span>
        </div>
      </div>

      {/* Main Content Area: Either Settings Drawer or Live Chat Feed */}
      {showSettings ? (
        <div className="flex-1 min-h-0 overflow-y-auto px-4 pb-4 pt-3 space-y-4 border-t border-white/10 bg-[#0A0E1B]/90 backdrop-blur-md no-scrollbar [text-shadow:none]">
          {/* Connection Section */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await onConnect(userInput.trim(), wsInput.trim(), config.connectionMode);
            }}
            className="space-y-2.5"
          >
            <span className="block text-xs font-semibold text-white/90">
              Koneksi TikTok Live
            </span>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-white/5 border border-white/10">
              <button
                type="button"
                onClick={() => onChangeConfig((p) => ({ ...p, connectionMode: 'direct' }))}
                className={`py-1 px-2 rounded text-[11px] font-medium cursor-pointer ${
                  config.connectionMode === 'direct'
                    ? 'bg-[#FE2C55] text-white'
                    : 'text-white/65 hover:text-white'
                }`}
              >
                Langsung
              </button>
              <button
                type="button"
                onClick={() => onChangeConfig((p) => ({ ...p, connectionMode: 'websocket' }))}
                className={`py-1 px-2 rounded text-[11px] font-medium cursor-pointer ${
                  config.connectionMode === 'websocket'
                    ? 'bg-[#FE2C55] text-white'
                    : 'text-white/65 hover:text-white'
                }`}
              >
                WebSocket
              </button>
            </div>
            <input
              type="text"
              value={userInput}
              onChange={(e) => setUserInput(e.target.value)}
              placeholder="Username TikTok (cth: @username)"
              className="w-full px-3 py-2 rounded-lg bg-white/10 border border-white/15 text-xs text-white placeholder-white/45 focus:outline-none focus:border-white/35"
            />
            {config.connectionMode === 'websocket' && (
              <input
                type="text"
                value={wsInput}
                onChange={(e) => setWsInput(e.target.value)}
                placeholder="ws://localhost:62024"
                className="w-full px-3 py-2 rounded-lg bg-white/10 border border-white/15 font-mono-tabular text-xs text-white placeholder-white/45 focus:outline-none focus:border-white/35"
              />
            )}
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold bg-[#FE2C55] hover:bg-[#E11D48] text-white transition-colors cursor-pointer"
              >
                <Radio className="w-3.5 h-3.5" />
                <span>Hubungkan</span>
              </button>
              {(connection.status === 'live' || connection.status === 'connecting') && (
                <button
                  type="button"
                  onClick={onDisconnect}
                  className="py-2 px-3 rounded-lg text-xs font-medium bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
                >
                  Putus
                </button>
              )}
            </div>
            {connection.errorMessage && (
              <p className="text-[11px] text-rose-300 leading-snug">{connection.errorMessage}</p>
            )}
          </form>

          {/* Simulation & Quick Test */}
          <div className="pt-3 border-t border-white/10 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white/90">Simulasi &amp; Uji Chat</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onToggleSimulation}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
                    isSimulating
                      ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                      : 'bg-white/10 border-white/15 text-white hover:bg-white/20'
                  }`}
                >
                  {isSimulating ? <Square className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                  <span>{isSimulating ? 'Hentikan' : 'Simulasi'}</span>
                </button>
                <button
                  type="button"
                  onClick={onClearMessages}
                  title="Bersihkan Chat"
                  className="p-1.5 rounded-md bg-white/10 hover:bg-white/20 text-white/80 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex gap-1.5">
              <input
                type="text"
                value={testAuthor}
                onChange={(e) => setTestAuthor(e.target.value)}
                placeholder="Nama"
                className="w-24 px-2.5 py-1.5 rounded-md bg-white/10 border border-white/15 text-[11px] text-white focus:outline-none"
              />
              <input
                type="text"
                value={testText}
                onChange={(e) => setTestText(e.target.value)}
                placeholder="Komentar uji..."
                className="flex-1 px-2.5 py-1.5 rounded-md bg-white/10 border border-white/15 text-[11px] text-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  if (!testText.trim()) return;
                  onSendTestMessage({
                    author: testAuthor,
                    text: testText,
                    role: 'viewer',
                    type: 'chat',
                  });
                }}
                className="px-2.5 py-1.5 rounded-md bg-white text-zinc-950 text-[11px] font-semibold hover:bg-white/90 cursor-pointer shrink-0"
              >
                Kirim
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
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
                className="py-1.5 px-2 rounded-md bg-rose-500/20 border border-rose-400/30 text-[11px] font-medium text-rose-100 hover:bg-rose-500/30 cursor-pointer whitespace-nowrap"
              >
                + Gift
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
                className="py-1.5 px-2 rounded-md bg-sky-500/20 border border-sky-400/30 text-[11px] font-medium text-sky-100 hover:bg-sky-500/30 cursor-pointer whitespace-nowrap"
              >
                + Follow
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
                className="py-1.5 px-2 rounded-md bg-emerald-500/20 border border-emerald-400/30 text-[11px] font-medium text-emerald-100 hover:bg-emerald-500/30 cursor-pointer whitespace-nowrap"
              >
                + Share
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
                className="py-1.5 px-2 rounded-md bg-white/10 border border-white/20 text-[11px] font-medium text-zinc-100 hover:bg-white/20 cursor-pointer whitespace-nowrap"
              >
                + Join
              </button>
            </div>
          </div>

          {/* Appearance & Auto-Fade Manual */}
          <div className="pt-3 border-t border-white/10 space-y-3">
            <span className="block text-xs font-semibold text-white/90">
              Gaya, Animasi &amp; Tampilan
            </span>

            <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-white/5 border border-white/10">
              <button
                type="button"
                onClick={() => onChangeConfig((p) => ({ ...p, chatLayout: 'classic' }))}
                className={`py-1 px-2 rounded text-[11px] font-medium cursor-pointer ${
                  config.chatLayout === 'classic'
                    ? 'bg-[#FE2C55] text-white'
                    : 'text-white/65 hover:text-white'
                }`}
              >
                Tema Klasik
              </button>
              <button
                type="button"
                onClick={() => onChangeConfig((p) => ({ ...p, chatLayout: 'modern' }))}
                className={`py-1 px-2 rounded text-[11px] font-medium cursor-pointer ${
                  config.chatLayout === 'modern'
                    ? 'bg-[#FE2C55] text-white'
                    : 'text-white/65 hover:text-white'
                }`}
              >
                Kartu Modern
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1">
              {[
                { id: 'pop-bounce', label: 'Pop Membal' },
                { id: 'slide-left', label: 'Geser Kiri' },
                { id: 'slide-up', label: 'Naik Halus' },
                { id: 'zoom-fade', label: 'Zoom Halus' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    onChangeConfig((p) => ({ ...p, chatAnimation: opt.id as ChatAnimationType }))
                  }
                  className={`py-1 px-2 rounded text-[11px] font-medium border cursor-pointer ${
                    config.chatAnimation === opt.id
                      ? 'bg-white/25 border-white/40 text-white'
                      : 'bg-white/5 border-white/10 text-white/75 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div>
              <div className="flex justify-between text-[11px] text-white/80 mb-1">
                <span>Opasitas Kaca</span>
                <span className="font-mono-tabular">{Math.round(config.bgOpacity * 100)}%</span>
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
              <div className="flex justify-between text-[11px] text-white/80 mb-1">
                <span>Blur Latar</span>
                <span className="font-mono-tabular">{config.blurPx}px</span>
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
              <div className="flex justify-between text-[11px] text-white/80 mb-1">
                <span>Ukuran Teks</span>
                <span className="font-mono-tabular">{config.fontScale.toFixed(2)}×</span>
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

            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-white/85">Hilangkan Pesan Lama Otomatis</span>
                <span className="font-mono-tabular text-white/70">
                  {config.fadeAfterSec === 0 ? 'Tetap' : `${config.fadeAfterSec} dtk`}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1">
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
                    className={`py-1 rounded text-[11px] font-medium border cursor-pointer ${
                      config.fadeAfterSec === opt.sec
                        ? 'bg-white/25 border-white/40 text-white'
                        : 'bg-white/5 border-white/10 text-white/75 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-white/75 whitespace-nowrap">Atur manual:</span>
                <input
                  type="number"
                  min={0}
                  max={3600}
                  placeholder="0 = Tetap"
                  value={manualFadeInput}
                  onChange={(e) => applyManualFade(e.target.value)}
                  className="flex-1 px-2.5 py-1 rounded bg-white/10 border border-white/15 font-mono-tabular text-xs text-white placeholder-white/40 focus:outline-none"
                />
                <span className="text-[11px] text-white/75">detik</span>
              </div>
            </div>

            <div className="space-y-1.5 pt-1">
              <label className="flex items-center justify-between text-[11px] text-white/85 cursor-pointer">
                <span>Tampilkan Avatar</span>
                <input
                  type="checkbox"
                  checked={config.showAvatars}
                  onChange={(e) => onChangeConfig((p) => ({ ...p, showAvatars: e.target.checked }))}
                  className="accent-[#FE2C55] w-3.5 h-3.5 cursor-pointer"
                />
              </label>
              <label className="flex items-center justify-between text-[11px] text-white/85 cursor-pointer">
                <span>Tampilkan Notif Follow di Chat</span>
                <input
                  type="checkbox"
                  checked={config.showFollowEvents}
                  onChange={(e) =>
                    onChangeConfig((p) => ({ ...p, showFollowEvents: e.target.checked }))
                  }
                  className="accent-[#FE2C55] w-3.5 h-3.5 cursor-pointer"
                />
              </label>
              <label className="flex items-center justify-between text-[11px] text-white/85 cursor-pointer">
                <span>Tampilkan Notif Share di Chat</span>
                <input
                  type="checkbox"
                  checked={config.showShareEvents}
                  onChange={(e) =>
                    onChangeConfig((p) => ({ ...p, showShareEvents: e.target.checked }))
                  }
                  className="accent-[#FE2C55] w-3.5 h-3.5 cursor-pointer"
                />
              </label>
              <label className="flex items-center justify-between text-[11px] text-white/85 cursor-pointer">
                <span>Tampilkan Notif Join di Chat</span>
                <input
                  type="checkbox"
                  checked={config.showJoinEvents}
                  onChange={(e) =>
                    onChangeConfig((p) => ({ ...p, showJoinEvents: e.target.checked }))
                  }
                  className="accent-[#FE2C55] w-3.5 h-3.5 cursor-pointer"
                />
              </label>
            </div>
          </div>

          {/* Electron Global Hotkeys */}
          {isElectron && electronHotkeys && onUpdateHotkeys && (
            <div className="pt-3 border-t border-white/10 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-white/90">
                <Keyboard className="w-3.5 h-3.5" />
                <span>Shortcut Desktop (.exe)</span>
              </div>

              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="text-white/80">Kunci / Tembus Klik</span>
                <button
                  type="button"
                  onClick={() => setRecordingTarget('click')}
                  onKeyDown={(e) =>
                    recordingTarget === 'click' && handleRecordKeyDown(e, 'click')
                  }
                  onBlur={() => recordingTarget === 'click' && setRecordingTarget(null)}
                  className={`px-2 py-1 rounded font-mono-tabular border cursor-pointer ${
                    recordingTarget === 'click'
                      ? 'bg-[#FE2C55]/30 border-[#FE2C55] text-white'
                      : electronHotkeys.clickThroughRegistered
                        ? 'bg-white/10 border-white/20 text-white'
                        : 'bg-red-500/20 border-red-400 text-red-200'
                  }`}
                >
                  {recordingTarget === 'click'
                    ? 'Tekan tombol...'
                    : electronHotkeys.clickThroughKey}
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="text-white/80">Sembunyi / Tampil</span>
                <button
                  type="button"
                  onClick={() => setRecordingTarget('toggle')}
                  onKeyDown={(e) =>
                    recordingTarget === 'toggle' && handleRecordKeyDown(e, 'toggle')
                  }
                  onBlur={() => recordingTarget === 'toggle' && setRecordingTarget(null)}
                  className={`px-2 py-1 rounded font-mono-tabular border cursor-pointer ${
                    recordingTarget === 'toggle'
                      ? 'bg-[#FE2C55]/30 border-[#FE2C55] text-white'
                      : electronHotkeys.toggleRegistered
                        ? 'bg-white/10 border-white/20 text-white'
                        : 'bg-red-500/20 border-red-400 text-red-200'
                  }`}
                >
                  {recordingTarget === 'toggle' ? 'Tekan tombol...' : electronHotkeys.toggleKey}
                </button>
              </div>

              <div className="flex flex-wrap gap-1 pt-0.5">
                {[
                  { label: 'F8 / F9', click: 'F8', toggle: 'F9' },
                  { label: 'Alt+Shift+C / V', click: 'Alt+Shift+C', toggle: 'Alt+Shift+V' },
                ].map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() =>
                      onUpdateHotkeys({ clickThroughKey: p.click, toggleKey: p.toggle })
                    }
                    className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 font-mono-tabular text-[10px] text-white/85 cursor-pointer"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <>
          <div
            ref={scrollRef}
            className={`flex-1 min-h-0 overflow-y-auto px-3.5 ${
              latestJoin ? 'pb-2' : 'pb-4'
            } pt-2.5 flex flex-col no-scrollbar`}
          >
            {visibleChatMessages.length === 0 ? (
              <div className="flex-1 flex items-center justify-center px-4 pb-12">
                <p className="text-center text-sm leading-relaxed text-white/75 max-w-[270px] font-normal">
                  Selamat datang di live chat, komentar dan gift akan muncul di sini saat TikTok Live
                  terhubung ke siaran Anda.
                </p>
              </div>
            ) : (
              <div
                ref={listRef}
                style={{ gap: `${messageGapPx}px` }}
                className="mt-auto flex flex-col"
              >
                {visibleChatMessages.map((msg) => (
                  <ChatMessageRow
                    key={msg.id}
                    msg={msg}
                    chatLayout={config.chatLayout}
                    chatAnimation={config.chatAnimation}
                    isPureTransparent={isPureTransparent}
                    showAvatarNow={showAvatarNow}
                    avatarShape={avatarShape}
                    avatarBorderWidth={avatarBorderWidth}
                    baseFontPx={baseFontPx}
                    fontScale={config.fontScale}
                    tokens={theme.tokens}
                    cardRadiusStyle={cardRadiusStyle}
                    bubblePaddingStyle={bubblePaddingStyle}
                    disableAnimation={isPageHidden}
                  />
                ))}
              </div>
            )}
          </div>

          {latestJoin && (
            <div className="px-3.5 pb-3 pt-0.5 shrink-0">
              <div
                style={
                  isPureTransparent
                    ? {
                        background:
                          'linear-gradient(90deg, rgba(148, 163, 184, 0.14), rgba(15, 23, 42, 0.06))',
                      }
                    : {
                        background:
                          'linear-gradient(90deg, rgba(255, 255, 255, 0.065), rgba(255, 255, 255, 0.018))',
                      }
                }
                className={`chat-card-optimize flex items-center gap-2 px-2.5 py-1 rounded-full border border-white/[0.07] opacity-95 ${
                  isPageHidden ? '' : 'chat-anim-join'
                }`}
              >
                <div className="w-6 h-6 rounded-full bg-white/[0.09] border border-white/[0.08] flex items-center justify-center shrink-0">
                  <LogIn className="w-3 h-3 text-white/80" strokeWidth={1.85} />
                </div>
                <p
                  key={latestJoin.id}
                  style={{
                    fontSize: `${Math.max(11.5, Math.round(12.5 * config.fontScale))}px`,
                    lineHeight: 1.35,
                  }}
                  className={`min-w-0 flex-1 truncate ${isPageHidden ? '' : 'join-user-swap'}`}
                >
                  <span className="text-white/75 font-semibold">{latestJoin.author}</span>{' '}
                  <span className="text-white/90 font-medium">{latestJoin.text || 'joined'}</span>
                </p>
                <span
                  aria-hidden="true"
                  className="w-1.5 h-1.5 rounded-full bg-emerald-300/60 shrink-0 mr-1"
                />
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
});
