export type AuthorRole = 'viewer' | 'subscriber' | 'moderator' | 'owner';

export type TikTokEventType = 'chat' | 'gift' | 'follow' | 'share' | 'join';

export type BackdropScene = 'mountain' | 'alpha' | 'gaming' | 'studio';

export type TikTokConnectionMode = 'direct' | 'websocket';

export type OverlayThemePreset =
  | 'minimal-clean'
  | 'tiktok-neon'
  | 'gaming-pro'
  | 'glass-premium'
  | 'cyberpunk'
  | 'elegant-stream';

export type TextShadowMode = 'none' | 'subtle' | 'medium' | 'strong';

export type GoalStyle = 'modern-pill' | 'neon-glow' | 'minimal-bar' | 'glass-capsule';

export type ChatLayoutMode = 'classic' | 'modern';

export type ChatAnimationType = 'pop-bounce' | 'slide-left' | 'slide-up' | 'zoom-fade';

export type AllowedUserFilter =
  | 'all'
  | 'follower'
  | 'friend'
  | 'subscriber'
  | 'moderator'
  | 'team-level'
  | 'top-gifter';

export type StudioWorkspaceTab =
  | 'studio'
  | 'alerts'
  | 'mixer'
  | 'theme'
  | 'analytics'
  | 'monitor'
  | 'performance'
  | 'updates';

export interface TikTokMessage {
  id: string;
  author: string;
  role: AuthorRole;
  type: TikTokEventType;
  text: string;
  timestamp: string;
  createdAt: number;
  avatarUrl?: string;
  giftName?: string;
  giftCount?: number;
  diamondValue?: number;
  authorColor?: string;
  isFollower?: boolean;
  isFriend?: boolean;
  teamLevel?: number;
  isTopGifter?: boolean;
}

export interface TikTokStats {
  viewers: number;
  diamonds: number;
  followers: number;
  likes: number;
}

export interface TikTokOverlayConfig {
  connectionMode: TikTokConnectionMode;
  username: string;
  wsUrl: string;
  themePreset: OverlayThemePreset;
  chatLayout: ChatLayoutMode;
  chatAnimation: ChatAnimationType;
  allowedUsers: AllowedUserFilter[];
  minTeamLevel: number;
  transparentMode: boolean;
  textShadow: TextShadowMode;
  bgOpacity: number; // 0 to 0.85
  blurPx: number; // 0 to 24
  fontScale: number; // 0.8 to 1.35
  maxMessages: number; // 5 to 50 displayed
  maxStoredMessages?: number; // 20 to 200 stored in memory
  fadeAfterSec: number; // 0 = never, else seconds
  showAvatars: boolean;
  showFollowEvents: boolean;
  showShareEvents: boolean;
  showJoinEvents: boolean;
  borderRadius: number; // 0 to 24
  followSoundEnabled: boolean;
  followSoundName: string;
  followSoundVolume: number; // 0 to 1
  giftSoundEnabled: boolean;
  giftSoundName: string;
  giftSoundVolume: number; // 0 to 1
  goalTitle: string;
  goalCurrent: number;
  goalTarget: number;
  goalUnit: string;
  goalColor: string;
  goalStyle: GoalStyle;
  showAlertsInOverlay?: boolean;
  activeCustomThemeId?: string | null;
}

export interface TikTokConnectionState {
  status: 'offline' | 'connecting' | 'live' | 'error';
  username: string;
  roomId?: string;
  wsConnected: boolean;
  errorMessage?: string;
  liveStartedAt?: number | null;
}

/* =========================================================
   FITUR 1 — CUSTOM LIVE ALERT SYSTEM
   ========================================================= */

export type AlertEventType = 'follow' | 'gift' | 'like' | 'share' | 'join' | 'custom';

export type AlertAnimationPreset =
  | 'neon-pop'
  | 'smooth-fade'
  | 'slide-in'
  | 'cyber-glow'
  | 'glass-notification'
  | 'gaming-explosion';

export type AlertPosition =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'center'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right';

export type AlertFontFamily =
  | 'Outfit'
  | 'Plus Jakarta Sans'
  | 'DM Sans'
  | 'JetBrains Mono'
  | 'Oswald'
  | 'Playfair Display';

export interface AlertRuleConfig {
  eventType: AlertEventType;
  label: string;
  enabled: boolean;
  preset: AlertAnimationPreset;
  templateText: string;
  subText: string;
  fontFamily: AlertFontFamily;
  fontSize: number; // px 14 to 34
  primaryColor: string;
  secondaryColor: string;
  useGradient: boolean;
  imageName: string;
  soundChannel: AudioChannelId;
  volume: number; // 0 to 100
  durationSec: number; // 2 to 15
  position: AlertPosition;
  scale: number; // 0.7 to 1.5
  priority: number; // 1 to 10
  likeMilestoneStep?: number; // for 'like' event
}

export interface AlertQueueSettings {
  queueEnabled: boolean;
  gapMs: number;
  maxQueueSize: number;
  dedupeWindowMs: number;
}

export interface LiveAlertSystemConfig {
  masterEnabled: boolean;
  queue: AlertQueueSettings;
  rules: Record<AlertEventType, AlertRuleConfig>;
}

export interface QueuedAlertItem {
  id: string;
  eventType: AlertEventType;
  author: string;
  message: string;
  subMessage?: string;
  giftName?: string;
  giftCount?: number;
  diamonds?: number;
  likesCount?: number;
  avatarUrl?: string;
  priority: number;
  createdAt: number;
  isSimulation?: boolean;
}

/* =========================================================
   FITUR 2 — ADVANCED AUDIO MIXER
   ========================================================= */

export type AudioChannelId = 'gift' | 'follow' | 'like' | 'share' | 'alert' | 'notification';

export interface AudioChannelConfig {
  id: AudioChannelId;
  label: string;
  description: string;
  enabled: boolean;
  muted: boolean;
  volume: number; // 0 to 100
  customFileName: string;
  cooldownMs: number;
}

export interface AudioMixerConfig {
  masterVolume: number; // 0 to 100
  masterMuted: boolean;
  preventOverlap: boolean;
  maxConcurrent: number;
  channels: Record<AudioChannelId, AudioChannelConfig>;
}

/* =========================================================
   FITUR 3 — CUSTOM THEME BUILDER
   ========================================================= */

export type ThemeFontFamily =
  | 'Plus Jakarta Sans'
  | 'Outfit'
  | 'DM Sans'
  | 'JetBrains Mono'
  | 'Oswald'
  | 'Playfair Display';

export type AvatarShape = 'circle' | 'rounded' | 'square' | 'hidden';

export type BorderStyleMode = 'solid' | 'dashed' | 'glow';

export interface CustomThemeData {
  id: string;
  name: string;
  isBuiltIn: boolean;
  primaryColor: string;
  secondaryColor: string;
  useGradient: boolean;
  gradientAngle: number;
  gradientStart: string;
  gradientEnd: string;
  bgColor: string;
  cardBgColor: string;
  bgOpacity: number; // 0 to 0.9
  cardBgOpacity: number; // 0 to 0.95
  blurPx: number; // 0 to 24
  transparentMode: boolean;
  borderColor: string;
  borderWidth: number; // 0 to 3
  borderStyle: BorderStyleMode;
  borderRadius: number; // 0 to 28
  cardRadius: number; // 0 to 24
  boxShadowStrength: number; // 0 to 100
  glowIntensity: number; // 0 to 100
  textShadow: TextShadowMode;
  fontFamily: ThemeFontFamily;
  fontScale: number; // 0.8 to 1.4
  avatarShape: AvatarShape;
  avatarBorderWidth: number; // 0 to 3
  chatLayout: ChatLayoutMode;
  bubblePaddingX: number; // 8 to 20
  bubblePaddingY: number; // 4 to 14
  messageGap: number; // 4 to 20
  chatAnimation: ChatAnimationType;
}

/* =========================================================
   FITUR 4 — LIVE ANALYTICS DASHBOARD
   ========================================================= */

export type AnalyticsDataSource = 'real' | 'simulation';

export type AnalyticsTimeRange = '1m' | '5m' | '15m' | 'all';

export interface AnalyticsBucket {
  ts: number; // minute or 30s bucket start ms
  label: string;
  chats: number;
  followers: number;
  likes: number;
  gifts: number;
  giftCoins: number;
  shares: number;
  joins: number;
  source: AnalyticsDataSource;
}

export interface AnalyticsEventRecord {
  id: string;
  ts: number;
  type: TikTokEventType | 'like';
  author: string;
  detail: string;
  value?: number;
  source: AnalyticsDataSource;
}

export interface AnalyticsSessionSummary {
  id: string;
  username: string;
  startedAt: number;
  endedAt: number;
  source: AnalyticsDataSource;
  newFollowers: number;
  totalLikes: number;
  totalGifts: number;
  totalGiftCoins: number | null;
  totalShares: number;
  chatMessages: number;
  uniqueChatters: number;
  totalEvents: number;
  peakViewers: number | null;
}

/* =========================================================
   FITUR 5 — CONNECTION MONITOR & AUTO RECONNECT
   ========================================================= */

export type ConnectionMonitorStatus =
  | 'connected'
  | 'connecting'
  | 'reconnecting'
  | 'disconnected'
  | 'error';

export interface ConnectionRetryConfig {
  autoReconnect: boolean;
  reconnectDelaySec: number; // 2 to 60
  maxRetries: number; // 1 to 20
  connectionTimeoutSec: number; // 5 to 30
}

export interface ConnectionLogEntry {
  id: string;
  ts: number;
  level: 'info' | 'success' | 'warn' | 'error';
  message: string;
}

export interface ServerHealthState {
  status: 'unknown' | 'online' | 'offline';
  runtime?: string;
  uptimeSec?: number;
  checkedAt?: number;
}

export interface ConnectionMonitorState {
  monitorStatus: ConnectionMonitorStatus;
  connectedSince: number | null;
  lastConnectedAt: number | null;
  lastDisconnectedAt: number | null;
  reconnectAttempts: number;
  nextRetryAt: number | null;
  lastError: string | null;
  serverHealth: ServerHealthState;
  logs: ConnectionLogEntry[];
}

/* =========================================================
   FITUR 6 — AUTO UPDATE SYSTEM (ELECTRON)
   ========================================================= */

export type ElectronUpdaterStatus =
  | 'idle'
  | 'checking'
  | 'available'
  | 'not-available'
  | 'downloading'
  | 'downloaded'
  | 'error'
  | 'unconfigured';

export interface ElectronUpdaterState {
  supported: boolean;
  isPackaged: boolean;
  currentVersion: string;
  latestVersion: string | null;
  status: ElectronUpdaterStatus;
  progressPercent: number;
  bytesPerSecond: number;
  transferredBytes: number;
  totalBytes: number;
  releaseNotes: string;
  feedUrl: string;
  providerConfigured: boolean;
  lastCheckedAt: number | null;
  error: string | null;
}
