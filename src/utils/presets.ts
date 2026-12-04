import type {
  AllowedUserFilter,
  ChatAnimationType,
  ChatLayoutMode,
  CustomThemeData,
  GoalStyle,
  OverlayThemePreset,
  TextShadowMode,
  TikTokMessage,
  TikTokOverlayConfig,
} from '../types/chat';

export interface OverlayThemeDefinition {
  id: OverlayThemePreset;
  name: string;
  description: string;
  swatchPrimary: string;
  swatchSecondary: string;
  defaults: {
    transparentMode: boolean;
    bgOpacity: number;
    blurPx: number;
    borderRadius: number;
    textShadow: TextShadowMode;
  };
  tokens: {
    shellBgRgb: string;
    shellBorderColor: string;
    shellShadow: string;
    cardBg: string;
    cardBorder: string;
    giftBg: string;
    giftBorder: string;
    giftShadow: string;
    followBg: string;
    followBorder: string;
    followShadow: string;
    shareBg: string;
    shareBorder: string;
    shareShadow: string;
    statsDivider: string;
    accentColor: string;
    secondaryAccent: string;
    fontFamily?: string;
    cardRadius?: number;
    messageGap?: number;
    bubblePaddingX?: number;
    bubblePaddingY?: number;
    borderWidth?: number;
    borderStyle?: string;
    avatarShape?: CustomThemeData['avatarShape'];
    avatarBorderWidth?: number;
    shellGradient?: string;
  };
}

export const OVERLAY_THEME_PRESETS: OverlayThemeDefinition[] = [
  {
    id: 'minimal-clean',
    name: 'Minimal Clean',
    description: 'Ringkas, bersih, dan nyaris tanpa latar',
    swatchPrimary: '#E2E8F0',
    swatchSecondary: '#38BDF8',
    defaults: {
      transparentMode: true,
      bgOpacity: 0,
      blurPx: 0,
      borderRadius: 12,
      textShadow: 'strong',
    },
    tokens: {
      shellBgRgb: '10, 15, 28',
      shellBorderColor: 'rgba(255, 255, 255, 0.14)',
      shellShadow: '0 16px 40px rgba(0, 0, 0, 0.4)',
      cardBg: 'rgba(15, 23, 42, 0.36)',
      cardBorder: 'rgba(255, 255, 255, 0.12)',
      giftBg: 'linear-gradient(135deg, rgba(254, 44, 85, 0.34), rgba(190, 18, 60, 0.24))',
      giftBorder: 'rgba(254, 44, 85, 0.55)',
      giftShadow: '0 4px 18px rgba(254, 44, 85, 0.22)',
      followBg: 'rgba(14, 165, 233, 0.22)',
      followBorder: 'rgba(56, 189, 248, 0.42)',
      followShadow: '0 4px 14px rgba(56, 189, 248, 0.16)',
      shareBg: 'rgba(16, 185, 129, 0.2)',
      shareBorder: 'rgba(52, 211, 153, 0.4)',
      shareShadow: '0 4px 14px rgba(16, 185, 129, 0.14)',
      statsDivider: 'rgba(255, 255, 255, 0.08)',
      accentColor: '#38BDF8',
      secondaryAccent: '#F8FAFC',
    },
  },
  {
    id: 'tiktok-neon',
    name: 'TikTok Neon',
    description: 'Aksen merah & cyan dengan glow khas live',
    swatchPrimary: '#FE2C55',
    swatchSecondary: '#25F4EE',
    defaults: {
      transparentMode: false,
      bgOpacity: 0.54,
      blurPx: 14,
      borderRadius: 16,
      textShadow: 'medium',
    },
    tokens: {
      shellBgRgb: '11, 13, 24',
      shellBorderColor: 'rgba(254, 44, 85, 0.36)',
      shellShadow: '0 20px 52px rgba(0, 0, 0, 0.62), 0 0 28px rgba(254, 44, 85, 0.16)',
      cardBg: 'rgba(255, 255, 255, 0.075)',
      cardBorder: 'rgba(37, 244, 238, 0.22)',
      giftBg: 'linear-gradient(135deg, rgba(254, 44, 85, 0.38), rgba(37, 244, 238, 0.16))',
      giftBorder: 'rgba(254, 44, 85, 0.68)',
      giftShadow: '0 4px 22px rgba(254, 44, 85, 0.3)',
      followBg: 'linear-gradient(135deg, rgba(37, 244, 238, 0.18), rgba(14, 165, 233, 0.16))',
      followBorder: 'rgba(37, 244, 238, 0.45)',
      followShadow: '0 4px 18px rgba(37, 244, 238, 0.18)',
      shareBg: 'rgba(16, 185, 129, 0.18)',
      shareBorder: 'rgba(52, 211, 153, 0.4)',
      shareShadow: '0 4px 16px rgba(16, 185, 129, 0.15)',
      statsDivider: 'rgba(255, 255, 255, 0.1)',
      accentColor: '#FE2C55',
      secondaryAccent: '#25F4EE',
    },
  },
  {
    id: 'gaming-pro',
    name: 'Gaming Pro',
    description: 'Kontras tinggi untuk gameplay cepat',
    swatchPrimary: '#F59E0B',
    swatchSecondary: '#FE2C55',
    defaults: {
      transparentMode: false,
      bgOpacity: 0.66,
      blurPx: 10,
      borderRadius: 10,
      textShadow: 'strong',
    },
    tokens: {
      shellBgRgb: '12, 14, 20',
      shellBorderColor: 'rgba(255, 255, 255, 0.16)',
      shellShadow: '0 20px 55px rgba(0, 0, 0, 0.72)',
      cardBg: 'rgba(24, 27, 38, 0.78)',
      cardBorder: 'rgba(255, 255, 255, 0.12)',
      giftBg: 'linear-gradient(135deg, rgba(245, 158, 11, 0.28), rgba(254, 44, 85, 0.32))',
      giftBorder: 'rgba(251, 191, 36, 0.55)',
      giftShadow: '0 4px 20px rgba(245, 158, 11, 0.22)',
      followBg: 'rgba(14, 165, 233, 0.22)',
      followBorder: 'rgba(56, 189, 248, 0.42)',
      followShadow: '0 4px 16px rgba(14, 165, 233, 0.18)',
      shareBg: 'rgba(16, 185, 129, 0.2)',
      shareBorder: 'rgba(52, 211, 153, 0.4)',
      shareShadow: '0 4px 14px rgba(16, 185, 129, 0.15)',
      statsDivider: 'rgba(255, 255, 255, 0.1)',
      accentColor: '#F59E0B',
      secondaryAccent: '#FE2C55',
    },
  },
  {
    id: 'glass-premium',
    name: 'Glass Premium',
    description: 'Efek kaca lembut dan highlight tipis',
    swatchPrimary: '#FFFFFF',
    swatchSecondary: '#60A5FA',
    defaults: {
      transparentMode: false,
      bgOpacity: 0.44,
      blurPx: 20,
      borderRadius: 18,
      textShadow: 'subtle',
    },
    tokens: {
      shellBgRgb: '10, 16, 30',
      shellBorderColor: 'rgba(255, 255, 255, 0.22)',
      shellShadow: '0 24px 60px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.14)',
      cardBg: 'rgba(255, 255, 255, 0.085)',
      cardBorder: 'rgba(255, 255, 255, 0.14)',
      giftBg: 'linear-gradient(135deg, rgba(254, 44, 85, 0.28), rgba(244, 63, 94, 0.18))',
      giftBorder: 'rgba(254, 44, 85, 0.52)',
      giftShadow: '0 4px 20px rgba(254, 44, 85, 0.22)',
      followBg: 'rgba(56, 189, 248, 0.16)',
      followBorder: 'rgba(56, 189, 248, 0.34)',
      followShadow: '0 4px 16px rgba(56, 189, 248, 0.14)',
      shareBg: 'rgba(52, 211, 153, 0.15)',
      shareBorder: 'rgba(52, 211, 153, 0.32)',
      shareShadow: '0 4px 16px rgba(52, 211, 153, 0.12)',
      statsDivider: 'rgba(255, 255, 255, 0.11)',
      accentColor: '#FE2C55',
      secondaryAccent: '#60A5FA',
    },
  },
  {
    id: 'cyberpunk',
    name: 'Cyberpunk',
    description: 'Sudut tegas dengan nuansa futuristik HUD',
    swatchPrimary: '#06B6D4',
    swatchSecondary: '#EC4899',
    defaults: {
      transparentMode: false,
      bgOpacity: 0.62,
      blurPx: 10,
      borderRadius: 6,
      textShadow: 'strong',
    },
    tokens: {
      shellBgRgb: '9, 11, 26',
      shellBorderColor: 'rgba(6, 182, 212, 0.45)',
      shellShadow: '0 20px 55px rgba(0, 0, 0, 0.72), 0 0 24px rgba(6, 182, 212, 0.14)',
      cardBg: 'rgba(15, 23, 42, 0.72)',
      cardBorder: 'rgba(6, 182, 212, 0.28)',
      giftBg: 'linear-gradient(135deg, rgba(236, 72, 153, 0.34), rgba(6, 182, 212, 0.2))',
      giftBorder: 'rgba(236, 72, 153, 0.65)',
      giftShadow: '0 4px 20px rgba(236, 72, 153, 0.28)',
      followBg: 'rgba(6, 182, 212, 0.22)',
      followBorder: 'rgba(34, 211, 238, 0.5)',
      followShadow: '0 4px 16px rgba(6, 182, 212, 0.22)',
      shareBg: 'rgba(16, 185, 129, 0.2)',
      shareBorder: 'rgba(52, 211, 153, 0.44)',
      shareShadow: '0 4px 16px rgba(16, 185, 129, 0.16)',
      statsDivider: 'rgba(6, 182, 212, 0.18)',
      accentColor: '#22D3EE',
      secondaryAccent: '#EC4899',
    },
  },
  {
    id: 'elegant-stream',
    name: 'Elegant Stream',
    description: 'Charcoal rapi dengan aksen hangat profesional',
    swatchPrimary: '#FBBF24',
    swatchSecondary: '#94A3B8',
    defaults: {
      transparentMode: false,
      bgOpacity: 0.52,
      blurPx: 16,
      borderRadius: 16,
      textShadow: 'subtle',
    },
    tokens: {
      shellBgRgb: '15, 16, 22',
      shellBorderColor: 'rgba(251, 191, 36, 0.22)',
      shellShadow: '0 22px 58px rgba(0, 0, 0, 0.62)',
      cardBg: 'rgba(255, 255, 255, 0.06)',
      cardBorder: 'rgba(255, 255, 255, 0.1)',
      giftBg: 'linear-gradient(135deg, rgba(251, 191, 36, 0.24), rgba(245, 158, 11, 0.14))',
      giftBorder: 'rgba(251, 191, 36, 0.5)',
      giftShadow: '0 4px 18px rgba(251, 191, 36, 0.2)',
      followBg: 'rgba(56, 189, 248, 0.14)',
      followBorder: 'rgba(56, 189, 248, 0.28)',
      followShadow: '0 4px 14px rgba(56, 189, 248, 0.12)',
      shareBg: 'rgba(52, 211, 153, 0.14)',
      shareBorder: 'rgba(52, 211, 153, 0.28)',
      shareShadow: '0 4px 14px rgba(52, 211, 153, 0.12)',
      statsDivider: 'rgba(255, 255, 255, 0.08)',
      accentColor: '#FBBF24',
      secondaryAccent: '#E2E8F0',
    },
  },
];

export function hexToRgbString(hex: string, fallback = '10, 15, 28'): string {
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return fallback;
  const num = parseInt(clean, 16);
  return `${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}`;
}

export function customThemeToDefinition(theme: CustomThemeData): OverlayThemeDefinition {
  const shellRgb = hexToRgbString(theme.bgColor, '10, 15, 28');
  const cardRgb = hexToRgbString(theme.cardBgColor, '20, 26, 42');
  const primaryRgb = hexToRgbString(theme.primaryColor, '254, 44, 85');
  const secondaryRgb = hexToRgbString(theme.secondaryColor, '37, 244, 238');
  const borderRgb = hexToRgbString(theme.borderColor, '255, 255, 255');

  const glowAlpha = Math.min(0.65, (theme.glowIntensity / 100) * 0.6);
  const shadowAlpha = Math.min(0.85, (theme.boxShadowStrength / 100) * 0.78);
  const borderAlpha = theme.borderStyle === 'glow' ? 0.55 : 0.24;

  const shellGradient = theme.useGradient
    ? `linear-gradient(${theme.gradientAngle}deg, rgba(${hexToRgbString(theme.gradientStart, shellRgb)}, ${theme.bgOpacity}), rgba(${hexToRgbString(theme.gradientEnd, shellRgb)}, ${theme.bgOpacity}))`
    : undefined;

  return {
    id: 'glass-premium',
    name: theme.name,
    description: 'Tema kustom Theme Builder',
    swatchPrimary: theme.primaryColor,
    swatchSecondary: theme.secondaryColor,
    defaults: {
      transparentMode: theme.transparentMode,
      bgOpacity: theme.bgOpacity,
      blurPx: theme.blurPx,
      borderRadius: theme.borderRadius,
      textShadow: theme.textShadow,
    },
    tokens: {
      shellBgRgb: shellRgb,
      shellGradient,
      shellBorderColor:
        theme.borderWidth <= 0
          ? 'transparent'
          : `rgba(${borderRgb}, ${borderAlpha})`,
      shellShadow:
        theme.boxShadowStrength <= 0 && theme.glowIntensity <= 0
          ? 'none'
          : `0 20px 54px rgba(0, 0, 0, ${shadowAlpha})${
              theme.glowIntensity > 0
                ? `, 0 0 ${Math.round(theme.glowIntensity * 0.36)}px rgba(${primaryRgb}, ${glowAlpha})`
                : ''
            }`,
      cardBg: `rgba(${cardRgb}, ${theme.cardBgOpacity})`,
      cardBorder:
        theme.borderWidth <= 0
          ? 'transparent'
          : `rgba(${borderRgb}, ${theme.borderStyle === 'glow' ? 0.36 : 0.14})`,
      giftBg: `linear-gradient(135deg, rgba(${primaryRgb}, 0.36), rgba(${secondaryRgb}, 0.2))`,
      giftBorder: `rgba(${primaryRgb}, 0.62)`,
      giftShadow: `0 4px 20px rgba(${primaryRgb}, 0.28)`,
      followBg: `rgba(${secondaryRgb}, 0.2)`,
      followBorder: `rgba(${secondaryRgb}, 0.45)`,
      followShadow: `0 4px 16px rgba(${secondaryRgb}, 0.18)`,
      shareBg: 'rgba(16, 185, 129, 0.18)',
      shareBorder: 'rgba(52, 211, 153, 0.4)',
      shareShadow: '0 4px 14px rgba(16, 185, 129, 0.15)',
      statsDivider: `rgba(${borderRgb}, 0.12)`,
      accentColor: theme.primaryColor,
      secondaryAccent: theme.secondaryColor,
      fontFamily: theme.fontFamily,
      cardRadius: theme.cardRadius,
      messageGap: theme.messageGap,
      bubblePaddingX: theme.bubblePaddingX,
      bubblePaddingY: theme.bubblePaddingY,
      borderWidth: theme.borderWidth,
      borderStyle: theme.borderStyle,
      avatarShape: theme.avatarShape,
      avatarBorderWidth: theme.avatarBorderWidth,
    },
  };
}

export function getThemeDefinition(
  presetId?: OverlayThemePreset,
  customTheme?: CustomThemeData | null,
): OverlayThemeDefinition {
  if (customTheme) {
    return customThemeToDefinition(customTheme);
  }
  return (
    OVERLAY_THEME_PRESETS.find((t) => t.id === presetId) || OVERLAY_THEME_PRESETS[3]
  );
}

export const DEFAULT_TIKTOK_CONFIG: TikTokOverlayConfig = {
  connectionMode: 'direct',
  username: '',
  wsUrl: 'ws://localhost:62024',
  themePreset: 'glass-premium',
  chatLayout: 'classic',
  chatAnimation: 'pop-bounce',
  allowedUsers: ['all'],
  minTeamLevel: 1,
  transparentMode: false,
  textShadow: 'subtle',
  bgOpacity: 0.44,
  blurPx: 16,
  fontScale: 1,
  maxMessages: 25,
  maxStoredMessages: 60,
  fadeAfterSec: 0,
  showAvatars: true,
  showFollowEvents: true,
  showShareEvents: true,
  showJoinEvents: true,
  borderRadius: 16,
  followSoundEnabled: true,
  followSoundName: '',
  followSoundVolume: 0.8,
  giftSoundEnabled: true,
  giftSoundName: '',
  giftSoundVolume: 0.85,
  goalTitle: 'Follow gw',
  goalCurrent: 0,
  goalTarget: 500,
  goalUnit: 'Followers',
  goalColor: '#00897B',
  goalStyle: 'modern-pill',
  showAlertsInOverlay: true,
  activeCustomThemeId: null,
};

const VALID_PRESETS = new Set<OverlayThemePreset>([
  'minimal-clean',
  'tiktok-neon',
  'gaming-pro',
  'glass-premium',
  'cyberpunk',
  'elegant-stream',
]);

const VALID_SHADOWS = new Set<TextShadowMode>(['none', 'subtle', 'medium', 'strong']);

const VALID_GOAL_STYLES = new Set<GoalStyle>([
  'modern-pill',
  'neon-glow',
  'minimal-bar',
  'glass-capsule',
]);

const VALID_CHAT_LAYOUTS = new Set<ChatLayoutMode>(['classic', 'modern']);

const VALID_CHAT_ANIMATIONS = new Set<ChatAnimationType>([
  'pop-bounce',
  'slide-left',
  'slide-up',
  'zoom-fade',
]);

const VALID_ALLOWED_USERS = new Set<AllowedUserFilter>([
  'all',
  'follower',
  'friend',
  'subscriber',
  'moderator',
  'team-level',
  'top-gifter',
]);

export function shouldDisplayTikTokMessage(
  msg: TikTokMessage,
  config: TikTokOverlayConfig,
): boolean {
  if (msg.type === 'follow' && !config.showFollowEvents) return false;
  if (msg.type === 'share' && !config.showShareEvents) return false;
  if (msg.type === 'join' && !config.showJoinEvents) return false;

  if (msg.type !== 'chat') return true;

  const allowed = config.allowedUsers;
  if (!allowed || allowed.length === 0 || allowed.includes('all')) return true;
  if (msg.role === 'owner') return true;

  const minLevel = Math.max(1, Number(config.minTeamLevel) || 1);
  if (allowed.includes('follower') && msg.isFollower) return true;
  if (allowed.includes('friend') && msg.isFriend) return true;
  if (allowed.includes('subscriber') && msg.role === 'subscriber') return true;
  if (allowed.includes('moderator') && msg.role === 'moderator') return true;
  if (allowed.includes('team-level') && (msg.teamLevel ?? 0) >= minLevel) return true;
  if (allowed.includes('top-gifter') && msg.isTopGifter) return true;

  return false;
}

export function encodeConfigToParams(
  config: TikTokOverlayConfig,
  includeOverlayMode: boolean | 'alerts' = true,
): URLSearchParams {
  const params = new URLSearchParams();
  if (includeOverlayMode === 'alerts') params.set('mode', 'alerts');
  else if (includeOverlayMode) params.set('mode', 'overlay');
  params.set('cm', config.connectionMode);
  if (config.username) params.set('u', config.username);
  if (
    config.wsUrl &&
    (config.connectionMode === 'websocket' || config.wsUrl !== DEFAULT_TIKTOK_CONFIG.wsUrl)
  ) {
    params.set('ws', config.wsUrl);
  }
  params.set('preset', config.themePreset);
  if (config.activeCustomThemeId) params.set('ct', config.activeCustomThemeId);
  params.set('cl', config.chatLayout);
  params.set('ca', config.chatAnimation);
  params.set('au', (config.allowedUsers.length > 0 ? config.allowedUsers : ['all']).join(','));
  params.set('mtl', String(Math.max(1, config.minTeamLevel || 1)));
  params.set('tm', config.transparentMode ? '1' : '0');
  params.set('ts', config.textShadow);
  params.set('opacity', String(config.bgOpacity));
  params.set('blur', String(config.blurPx));
  params.set('scale', String(config.fontScale));
  params.set('max', String(config.maxMessages));
  if (typeof config.maxStoredMessages === 'number') {
    params.set('ms', String(Math.min(200, Math.max(20, config.maxStoredMessages))));
  }
  params.set('fade', String(config.fadeAfterSec));
  params.set('avatars', config.showAvatars ? '1' : '0');
  params.set('follow', config.showFollowEvents ? '1' : '0');
  params.set('share', config.showShareEvents ? '1' : '0');
  params.set('join', config.showJoinEvents ? '1' : '0');
  params.set('alerts', config.showAlertsInOverlay !== false ? '1' : '0');
  params.set('radius', String(config.borderRadius));
  params.set('fsnd', config.followSoundEnabled ? '1' : '0');
  params.set('fvol', String(config.followSoundVolume));
  params.set('gsnd', config.giftSoundEnabled ? '1' : '0');
  params.set('gvol', String(config.giftSoundVolume));
  params.set('gt', config.goalTitle);
  params.set('gc', String(config.goalCurrent));
  params.set('gtg', String(config.goalTarget));
  params.set('gu', config.goalUnit);
  params.set('gcol', config.goalColor);
  params.set('gs', config.goalStyle);
  return params;
}

export function encodeGoalConfigToParams(config: TikTokOverlayConfig): URLSearchParams {
  const params = new URLSearchParams();
  params.set('mode', 'goal');
  params.set('cm', config.connectionMode);
  if (config.username) params.set('u', config.username);
  if (
    config.wsUrl &&
    (config.connectionMode === 'websocket' || config.wsUrl !== DEFAULT_TIKTOK_CONFIG.wsUrl)
  ) {
    params.set('ws', config.wsUrl);
  }
  params.set('gt', config.goalTitle);
  params.set('gc', String(config.goalCurrent));
  params.set('gtg', String(config.goalTarget));
  params.set('gu', config.goalUnit);
  params.set('gcol', config.goalColor);
  params.set('gs', config.goalStyle);
  return params;
}

export function decodeConfigFromParams(search: string): TikTokOverlayConfig {
  const params = new URLSearchParams(search);
  const clamp = (val: number, min: number, max: number, fallback: number) =>
    Number.isFinite(val) ? Math.min(Math.max(val, min), max) : fallback;

  const rawPreset = params.get('preset') as OverlayThemePreset | null;
  const themePreset =
    rawPreset && VALID_PRESETS.has(rawPreset) ? rawPreset : DEFAULT_TIKTOK_CONFIG.themePreset;

  const rawShadow = params.get('ts') as TextShadowMode | null;
  const textShadow =
    rawShadow && VALID_SHADOWS.has(rawShadow) ? rawShadow : DEFAULT_TIKTOK_CONFIG.textShadow;

  const rawGoalStyle = params.get('gs') as GoalStyle | null;
  const goalStyle =
    rawGoalStyle && VALID_GOAL_STYLES.has(rawGoalStyle)
      ? rawGoalStyle
      : DEFAULT_TIKTOK_CONFIG.goalStyle;

  const rawLayout = params.get('cl') as ChatLayoutMode | null;
  const chatLayout =
    rawLayout && VALID_CHAT_LAYOUTS.has(rawLayout)
      ? rawLayout
      : DEFAULT_TIKTOK_CONFIG.chatLayout;

  const rawAnim = params.get('ca') as ChatAnimationType | null;
  const chatAnimation =
    rawAnim && VALID_CHAT_ANIMATIONS.has(rawAnim)
      ? rawAnim
      : DEFAULT_TIKTOK_CONFIG.chatAnimation;

  const rawAllowed = (params.get('au') || '')
    .split(',')
    .map((s) => s.trim() as AllowedUserFilter)
    .filter((s) => VALID_ALLOWED_USERS.has(s));
  const allowedUsers: AllowedUserFilter[] =
    rawAllowed.length > 0 ? rawAllowed : DEFAULT_TIKTOK_CONFIG.allowedUsers;

  const minTeamLevel = clamp(
    parseInt(params.get('mtl') ?? '', 10),
    1,
    100,
    DEFAULT_TIKTOK_CONFIG.minTeamLevel,
  );

  const bgOpacity = clamp(
    parseFloat(params.get('opacity') ?? ''),
    0,
    0.85,
    DEFAULT_TIKTOK_CONFIG.bgOpacity,
  );
  const transparentMode = params.get('tm')
    ? params.get('tm') === '1'
    : bgOpacity === 0;

  return {
    connectionMode:
      params.get('cm') === 'websocket' ? 'websocket' : DEFAULT_TIKTOK_CONFIG.connectionMode,
    username: params.get('u') || '',
    wsUrl: params.get('ws') || DEFAULT_TIKTOK_CONFIG.wsUrl,
    themePreset,
    activeCustomThemeId: params.get('ct') || null,
    chatLayout,
    chatAnimation,
    allowedUsers,
    minTeamLevel,
    transparentMode,
    textShadow,
    bgOpacity,
    blurPx: clamp(parseInt(params.get('blur') ?? '', 10), 0, 24, DEFAULT_TIKTOK_CONFIG.blurPx),
    fontScale: clamp(
      parseFloat(params.get('scale') ?? ''),
      0.8,
      1.35,
      DEFAULT_TIKTOK_CONFIG.fontScale,
    ),
    maxMessages: clamp(
      parseInt(params.get('max') ?? '', 10),
      5,
      50,
      DEFAULT_TIKTOK_CONFIG.maxMessages,
    ),
    maxStoredMessages: clamp(
      parseInt(params.get('ms') ?? '', 10),
      20,
      200,
      DEFAULT_TIKTOK_CONFIG.maxStoredMessages ?? 60,
    ),
    fadeAfterSec: clamp(
      parseInt(params.get('fade') ?? '', 10),
      0,
      3600,
      DEFAULT_TIKTOK_CONFIG.fadeAfterSec,
    ),
    showAvatars: params.get('avatars')
      ? params.get('avatars') === '1'
      : DEFAULT_TIKTOK_CONFIG.showAvatars,
    showFollowEvents: params.get('follow')
      ? params.get('follow') === '1'
      : DEFAULT_TIKTOK_CONFIG.showFollowEvents,
    showShareEvents: params.get('share')
      ? params.get('share') === '1'
      : DEFAULT_TIKTOK_CONFIG.showShareEvents,
    showJoinEvents: params.get('join')
      ? params.get('join') === '1'
      : DEFAULT_TIKTOK_CONFIG.showJoinEvents,
    showAlertsInOverlay: params.get('alerts')
      ? params.get('alerts') === '1'
      : true,
    borderRadius: clamp(
      parseInt(params.get('radius') ?? '', 10),
      0,
      24,
      DEFAULT_TIKTOK_CONFIG.borderRadius,
    ),
    followSoundEnabled: params.get('fsnd')
      ? params.get('fsnd') === '1'
      : DEFAULT_TIKTOK_CONFIG.followSoundEnabled,
    followSoundName: '',
    followSoundVolume: clamp(
      parseFloat(params.get('fvol') ?? ''),
      0,
      1,
      DEFAULT_TIKTOK_CONFIG.followSoundVolume,
    ),
    giftSoundEnabled: params.get('gsnd')
      ? params.get('gsnd') === '1'
      : DEFAULT_TIKTOK_CONFIG.giftSoundEnabled,
    giftSoundName: '',
    giftSoundVolume: clamp(
      parseFloat(params.get('gvol') ?? ''),
      0,
      1,
      DEFAULT_TIKTOK_CONFIG.giftSoundVolume,
    ),
    goalTitle: params.get('gt') ?? DEFAULT_TIKTOK_CONFIG.goalTitle,
    goalCurrent: clamp(
      parseInt(params.get('gc') ?? '', 10),
      0,
      10000000,
      DEFAULT_TIKTOK_CONFIG.goalCurrent,
    ),
    goalTarget: clamp(
      parseInt(params.get('gtg') ?? '', 10),
      1,
      10000000,
      DEFAULT_TIKTOK_CONFIG.goalTarget,
    ),
    goalUnit: params.get('gu') ?? DEFAULT_TIKTOK_CONFIG.goalUnit,
    goalColor: params.get('gcol') || DEFAULT_TIKTOK_CONFIG.goalColor,
    goalStyle,
  };
}

const AUTHOR_PALETTE = [
  '#38BDF8',
  '#34D399',
  '#FBBF24',
  '#FB7185',
  '#A78BFA',
  '#2DD4BF',
  '#FB923C',
];

export function getAuthorAccentColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AUTHOR_PALETTE[Math.abs(hash) % AUTHOR_PALETTE.length];
}

export function getInitials(name: string): string {
  const clean = name.replace(/^@/, '').trim();
  if (!clean) return 'T';
  const parts = clean.split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
}
