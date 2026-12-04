import type {
  AlertEventType,
  AudioChannelId,
  CustomThemeData,
  LiveAlertSystemConfig,
  TikTokMessage,
  TikTokOverlayConfig,
  TikTokStats,
} from '../types/chat';
import { DEFAULT_LIVE_ALERT_CONFIG } from './alertEngine';
import { getThemeDefinition } from './presets';

function adjustHex(hex: string, amount: number): string {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return hex;
  const num = parseInt(clean, 16);
  const r = Math.min(255, Math.max(0, ((num >> 16) & 0xff) + amount));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0xff) + amount));
  const b = Math.min(255, Math.max(0, (num & 0xff) + amount));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

export function generateStandaloneTikTokHtml(
  config: TikTokOverlayConfig,
  messages: TikTokMessage[],
  stats: TikTokStats,
  customSounds?: {
    followDataUrl?: string | null;
    giftDataUrl?: string | null;
    channels?: Partial<Record<AudioChannelId, string | null>>;
  },
  activeCustomTheme?: CustomThemeData | null,
  alertConfig?: LiveAlertSystemConfig,
  alertMedia?: Partial<Record<AlertEventType, string | null>>,
): string {
  const theme = getThemeDefinition(config.themePreset, activeCustomTheme);
  const isPureTransparent = config.transparentMode || config.bgOpacity <= 0.01;
  const effectiveShadow =
    isPureTransparent && config.textShadow === 'none' ? 'strong' : config.textShadow;

  const textShadowCss =
    effectiveShadow === 'strong'
      ? '0 1px 2px rgba(0,0,0,0.96), 0 2px 8px rgba(0,0,0,0.8), 0 0 1px rgba(0,0,0,0.98)'
      : effectiveShadow === 'medium'
        ? '0 1px 2px rgba(0,0,0,0.78), 0 2px 6px rgba(0,0,0,0.55)'
        : effectiveShadow === 'subtle'
          ? '0 1px 2px rgba(0,0,0,0.45)'
          : 'none';

  const fontFamilyCss = theme.tokens.fontFamily
    ? `'${theme.tokens.fontFamily}', 'Plus Jakarta Sans', system-ui, sans-serif`
    : "'Plus Jakarta Sans', system-ui, sans-serif";
  const shellBackgroundCss = isPureTransparent
    ? 'transparent'
    : theme.tokens.shellGradient || `rgba(${theme.tokens.shellBgRgb}, ${config.bgOpacity})`;
  const borderWidthPx =
    isPureTransparent ? 0 : typeof theme.tokens.borderWidth === 'number' ? theme.tokens.borderWidth : 1;
  const borderStyleCss = theme.tokens.borderStyle === 'dashed' ? 'dashed' : 'solid';
  const cardRadiusPx = typeof theme.tokens.cardRadius === 'number' ? theme.tokens.cardRadius : 12;
  const msgGapPx = typeof theme.tokens.messageGap === 'number' ? theme.tokens.messageGap : 10;
  const padX = typeof theme.tokens.bubblePaddingX === 'number' ? theme.tokens.bubblePaddingX : 14;
  const padY = typeof theme.tokens.bubblePaddingY === 'number' ? theme.tokens.bubblePaddingY : 10;
  const avatarRadiusCss =
    theme.tokens.avatarShape === 'square'
      ? '4px'
      : theme.tokens.avatarShape === 'rounded'
        ? '8px'
        : '9999px';
  const showAvatarFinal = config.showAvatars && theme.tokens.avatarShape !== 'hidden';

  const maxStoreCap = Math.min(200, Math.max(20, Number(config.maxStoredMessages) || 60));
  const safeMessages = JSON.stringify(messages.slice(-maxStoreCap));
  const safeConfig = JSON.stringify({ ...config, showAvatars: showAvatarFinal });
  const safeStats = JSON.stringify(stats);
  const safeSounds = JSON.stringify({
    follow: customSounds?.channels?.follow || customSounds?.followDataUrl || '',
    gift: customSounds?.channels?.gift || customSounds?.giftDataUrl || '',
    like: customSounds?.channels?.like || '',
    share: customSounds?.channels?.share || '',
    alert: customSounds?.channels?.alert || '',
    notification: customSounds?.channels?.notification || '',
  });
  const safeAlertCfg = JSON.stringify(alertConfig || DEFAULT_LIVE_ALERT_CONFIG);
  const safeAlertMedia = JSON.stringify(alertMedia || {});

  return `<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>LayarChat</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@500;600;700&family=Oswald:wght@500;600;700&family=Outfit:wght@500;600;700&family=Playfair+Display:wght@600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 100%;
      height: 100%;
      background: transparent !important;
      overflow: hidden;
      font-family: ${fontFamilyCss};
      color: #ffffff;
      -webkit-font-smoothing: antialiased;
    }
    .widget {
      position: relative;
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      background: ${shellBackgroundCss};
      ${!isPureTransparent && config.blurPx > 0 ? `backdrop-filter: blur(${config.blurPx}px); -webkit-backdrop-filter: blur(${config.blurPx}px);` : ''}
      border: ${borderWidthPx}px ${borderStyleCss} ${isPureTransparent ? 'transparent' : theme.tokens.shellBorderColor};
      box-shadow: ${isPureTransparent ? 'none' : theme.tokens.shellShadow};
      border-radius: ${config.borderRadius}px;
      text-shadow: ${textShadowCss};
      overflow: hidden;
    }
    .topbar {
      padding: 12px 16px 8px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      flex-shrink: 0;
    }
    .top-left {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }
    .live-user {
      font-size: 12px;
      font-weight: 500;
      color: rgba(255, 255, 255, 0.85);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .live-timer {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 2px 7px;
      border-radius: 6px;
      background: rgba(255, 255, 255, 0.08);
      border: 1px solid rgba(255, 255, 255, 0.12);
      font-family: 'JetBrains Mono', monospace;
      font-size: 11px;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      color: rgba(255, 255, 255, 0.92);
      flex-shrink: 0;
    }
    .live-timer-dot {
      width: 6px;
      height: 6px;
      border-radius: 9999px;
      background: #fb7185;
      flex-shrink: 0;
    }
    .status-badge {
      padding: 2px 10px;
      border-radius: 9999px;
      font-size: 11px;
      font-weight: 600;
      border: 1px solid rgba(255, 255, 255, 0.16);
      background: rgba(255, 255, 255, 0.08);
      color: rgba(255, 255, 255, 0.78);
    }
    .status-badge.live {
      border-color: rgba(52, 211, 153, 0.35);
      background: rgba(16, 185, 129, 0.2);
      color: #6ee7b7;
    }
    .stats {
      margin: 0 12px;
      padding: 8px 8px;
      border-bottom: 1px solid ${isPureTransparent ? 'transparent' : theme.tokens.statsDivider};
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 6px;
      flex-shrink: 0;
    }
    .stat-item {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      font-family: 'JetBrains Mono', monospace;
      font-size: 13px;
      font-weight: 600;
      font-variant-numeric: tabular-nums;
      color: rgba(255, 255, 255, 0.95);
    }
    .feed {
      flex: 1;
      min-height: 0;
      overflow-y: auto;
      padding: 10px 14px 16px;
      display: flex;
      flex-direction: column;
      scrollbar-width: none;
    }
    .feed::-webkit-scrollbar { display: none; }
    .empty {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 0 16px 64px;
      text-align: center;
      font-size: 14px;
      line-height: 1.55;
      color: rgba(255, 255, 255, 0.75);
    }
    .list {
      margin-top: auto;
      display: flex;
      flex-direction: column;
      gap: ${msgGapPx}px;
    }
    .card {
      border-radius: ${cardRadiusPx}px;
      padding: ${padY}px ${padX}px;
      border: 1px solid ${theme.tokens.cardBorder};
      background: ${isPureTransparent ? 'rgba(10, 15, 28, 0.42)' : theme.tokens.cardBg};
      animation: fadeSlideIn 280ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }
    .card.owner {
      background: rgba(251, 191, 36, 0.12);
      border-color: rgba(251, 191, 36, 0.34);
    }
    .card.mod {
      background: rgba(56, 189, 248, 0.11);
      border-color: rgba(56, 189, 248, 0.3);
    }
    .card.gift {
      background: ${theme.tokens.giftBg};
      border-color: ${theme.tokens.giftBorder};
      box-shadow: ${theme.tokens.giftShadow};
      animation: giftSlideIn 380ms cubic-bezier(0.22, 1.25, 0.36, 1) forwards;
    }
    .card.follow {
      background: ${theme.tokens.followBg};
      border-color: ${theme.tokens.followBorder};
      box-shadow: ${theme.tokens.followShadow};
    }
    .card.share {
      background: ${theme.tokens.shareBg};
      border-color: ${theme.tokens.shareBorder};
      box-shadow: ${theme.tokens.shareShadow};
    }
    .join-slot {
      padding: 2px 14px 12px;
      flex-shrink: 0;
    }
    .card.join {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 4px 10px;
      border-radius: 9999px;
      border: 1px solid rgba(255, 255, 255, 0.07);
      background: ${isPureTransparent ? 'linear-gradient(90deg, rgba(148, 163, 184, 0.14), rgba(15, 23, 42, 0.06))' : 'linear-gradient(90deg, rgba(255, 255, 255, 0.065), rgba(255, 255, 255, 0.018))'};
      box-shadow: none;
      opacity: 0.95;
      animation: joinGentleIn 400ms cubic-bezier(0.22, 1, 0.36, 1) forwards;
    }
    .join-user-swap {
      animation: joinUserSwap 260ms cubic-bezier(0.22, 1, 0.36, 1) both;
    }
    .card.classic {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: ${Math.max(4, padY - 2)}px ${Math.max(8, padX - 2)}px;
      border-radius: ${cardRadiusPx}px;
      background: ${isPureTransparent ? 'rgba(24, 26, 32, 0.56)' : theme.tokens.cardBg};
      border-color: ${isPureTransparent ? 'rgba(255, 255, 255, 0.1)' : theme.tokens.cardBorder};
      box-shadow: 0 2px 10px rgba(0, 0, 0, 0.22);
    }
    .card.classic.owner {
      background: rgba(251, 191, 36, 0.22);
      border-color: rgba(251, 191, 36, 0.42);
    }
    .card.classic.mod {
      background: rgba(56, 189, 248, 0.2);
      border-color: rgba(56, 189, 248, 0.36);
    }
    .classic-line {
      min-width: 0;
      flex: 1;
      padding: 2px 0;
      font-size: ${Math.round(13.5 * config.fontScale)}px;
      line-height: 1.42;
      word-break: break-word;
      text-shadow: 0 1px 2px rgba(0, 0, 0, 0.96), 0 0 5px rgba(0, 0, 0, 0.85), 0 2px 6px rgba(0, 0, 0, 0.6);
    }
    .classic-user { font-weight: 700; }
    .classic-text { color: #ffffff; font-weight: 600; }
    .join-icon {
      width: 24px;
      height: 24px;
      border-radius: 9999px;
      background: rgba(255, 255, 255, 0.09);
      border: 1px solid rgba(255, 255, 255, 0.08);
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      color: rgba(255, 255, 255, 0.8);
    }
    .join-text {
      min-width: 0;
      flex: 1;
      font-size: ${Math.max(11.5, Math.round(12.5 * config.fontScale))}px;
      line-height: 1.35;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .join-user { color: rgba(255, 255, 255, 0.6); font-weight: 500; }
    .join-word { color: rgba(255, 255, 255, 0.9); font-weight: 500; }
    .join-dot {
      width: 6px;
      height: 6px;
      border-radius: 9999px;
      background: rgba(110, 231, 183, 0.55);
      flex-shrink: 0;
      margin-right: 4px;
    }
    .gift-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-bottom: 5px;
      margin-bottom: 5px;
      border-bottom: 1px solid rgba(255, 255, 255, 0.15);
      font-size: 11px;
      font-weight: 600;
      color: #ffe4e6;
    }
    .row {
      display: flex;
      align-items: flex-start;
      gap: 10px;
    }
    .avatar {
      width: 28px;
      height: 28px;
      border-radius: ${avatarRadiusCss};
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 10px;
      font-weight: 700;
      flex-shrink: 0;
      object-fit: cover;
      margin-top: 2px;
    }
    .meta {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }
    .author {
      font-size: 13px;
      font-weight: 700;
    }
    .role-badge {
      padding: 1px 6px;
      border-radius: 4px;
      font-size: 9px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .role-owner { background: rgba(245, 158, 11, 0.22); color: #fde047; border: 1px solid rgba(251, 191, 36, 0.38); }
    .role-mod { background: rgba(14, 165, 233, 0.22); color: #7dd3fc; border: 1px solid rgba(56, 189, 248, 0.38); }
    .role-sub { background: rgba(16, 185, 129, 0.22); color: #6ee7b7; border: 1px solid rgba(52, 211, 153, 0.38); }
    .text {
      font-size: ${Math.round(13.5 * config.fontScale)}px;
      line-height: 1.44;
      color: rgba(255, 255, 255, 0.95);
      word-break: break-word;
      margin-top: 2px;
    }
    .alert-layer {
      pointer-events: none;
      position: absolute;
      inset: 0;
      z-index: 30;
      display: flex;
      padding: 14px;
    }
    .alert-card {
      max-width: 92%;
      border-radius: 14px;
      border: 1px solid rgba(255,255,255,0.22);
      padding: 10px 14px;
      display: flex;
      align-items: center;
      gap: 10px;
      color: #fff;
      text-shadow: none;
      animation: popBounceIn 360ms cubic-bezier(0.22, 1.25, 0.36, 1) forwards;
    }
    .card.anim-pop-bounce {
      animation: popBounceIn 340ms cubic-bezier(0.22, 1.28, 0.36, 1) forwards;
    }
    .card.anim-slide-up {
      animation: slideUpIn 280ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }
    .card.anim-zoom-fade {
      animation: zoomFadeIn 240ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }
    @keyframes fadeSlideIn {
      from { opacity: 0; transform: translate3d(-18px, 6px, 0); }
      to { opacity: 1; transform: translate3d(0, 0, 0); }
    }
    @keyframes popBounceIn {
      0% { opacity: 0; transform: translate3d(-14px, 10px, 0) scale(0.85); }
      65% { opacity: 1; transform: translate3d(2px, -1px, 0) scale(1.02); }
      100% { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
    }
    @keyframes slideUpIn {
      from { opacity: 0; transform: translate3d(0, 18px, 0) scale(0.96); }
      to { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
    }
    @keyframes zoomFadeIn {
      from { opacity: 0; transform: scale(0.86); }
      to { opacity: 1; transform: scale(1); }
    }
    @keyframes joinGentleIn {
      from { opacity: 0; transform: translate3d(-10px, 6px, 0) scale(0.97); }
      to { opacity: 0.95; transform: translate3d(0, 0, 0) scale(1); }
    }
    @keyframes giftSlideIn {
      from { opacity: 0; transform: translate3d(-22px, 10px, 0) scale(0.95); }
      to { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
    }
    @keyframes joinUserSwap {
      0% { opacity: 0; transform: translate3d(0, 5px, 0); }
      100% { opacity: 1; transform: translate3d(0, 0, 0); }
    }
    @media (prefers-reduced-motion: reduce) {
      .card, .card.gift, .alert-card, .join-user-swap { animation: none !important; }
    }
  </style>
</head>
<body>
  <div class="widget">
    <div id="alert-layer" class="alert-layer" style="display:none;align-items:flex-start;justify-content:center"></div>
    <div class="topbar">
      <div class="top-left">
        <span id="status-pill" class="status-badge">Offline</span>
        <span id="live-user" class="live-user" style="display:none"></span>
        <span id="live-timer" class="live-timer" style="display:none"><span class="live-timer-dot"></span><span id="live-timer-val">00:00</span></span>
      </div>
    </div>
    <div class="stats">
      <div class="stat-item" title="Penonton">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
        <span id="stat-viewers">0</span>
      </div>
      <div class="stat-item" title="Diamonds">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fda4af" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12l4 6-10 13L2 9Z"/><path d="M11 3 8 9l4 13 4-13-3-6"/><path d="M2 9h20"/></svg>
        <span id="stat-diamonds">0</span>
      </div>
      <div class="stat-item" title="Follower">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#7dd3fc" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" x2="19" y1="8" y2="14"/><line x1="22" x2="16" y1="11" y2="11"/></svg>
        <span id="stat-followers">0</span>
      </div>
      <div class="stat-item" title="Likes">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#f9a8d4" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>
        <span id="stat-likes">0</span>
      </div>
    </div>
    <div id="feed" class="feed"></div>
    <div id="join-slot" class="join-slot" style="display:none"></div>
  </div>
  <script>
    const cfg = ${safeConfig};
    const customSounds = ${safeSounds};
    const alertCfg = ${safeAlertCfg};
    const alertMedia = ${safeAlertMedia};
    const initialRaw = ${safeMessages};
    let latestJoin = null;
    for (let i = initialRaw.length - 1; i >= 0; i--) {
      if (initialRaw[i] && initialRaw[i].type === 'join') {
        latestJoin = initialRaw[i];
        break;
      }
    }
    let list = initialRaw.filter((m) => m && m.type !== 'join');
    const maxListCap = Math.min(200, Math.max(20, Number(cfg.maxStoredMessages) || 60));
    let stats = ${safeStats};
    const streakSeen = new Map();
    const playedEventIds = new Set();
    let audioCtx = null;
    let alertQueue = [];
    let showingAlert = false;
    let lastLikeMilestone = 0;

    function playObsChime(slot, vol) {
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        if (!audioCtx) audioCtx = new Ctx();
        if (audioCtx.state === 'suspended') audioCtx.resume().catch(function(){});
        const now = audioCtx.currentTime;
        const gain = audioCtx.createGain();
        gain.gain.setValueAtTime(Math.max(0.001, Math.min(vol, 1)) * 0.28, now);
        gain.connect(audioCtx.destination);
        const notes = slot === 'follow'
          ? [{ f: 587.33, s: 0, d: 0.14 }, { f: 880, s: 0.09, d: 0.22 }]
          : slot === 'share'
            ? [{ f: 440, s: 0, d: 0.11 }, { f: 659.25, s: 0.08, d: 0.14 }, { f: 880, s: 0.16, d: 0.2 }]
            : slot === 'like'
              ? [{ f: 698.46, s: 0, d: 0.1 }, { f: 987.77, s: 0.08, d: 0.18 }]
              : [{ f: 523.25, s: 0, d: 0.12 }, { f: 659.25, s: 0.07, d: 0.12 }, { f: 783.99, s: 0.14, d: 0.14 }, { f: 1046.5, s: 0.21, d: 0.28 }];
        notes.forEach(function(n) {
          const osc = audioCtx.createOscillator();
          const env = audioCtx.createGain();
          osc.type = slot === 'follow' || slot === 'like' ? 'sine' : 'triangle';
          osc.frequency.setValueAtTime(n.f, now + n.s);
          env.gain.setValueAtTime(0.001, now + n.s);
          env.gain.exponentialRampToValueAtTime(1, now + n.s + 0.02);
          env.gain.exponentialRampToValueAtTime(0.001, now + n.s + n.d);
          osc.connect(env);
          env.connect(gain);
          osc.start(now + n.s);
          osc.stop(now + n.s + n.d + 0.02);
        });
      } catch (_) {}
    }

    function playObsSound(slot, eventId, customVol) {
      if (eventId) {
        if (playedEventIds.has(eventId)) return;
        playedEventIds.add(eventId);
        if (playedEventIds.size > 150) {
          const first = playedEventIds.values().next().value;
          if (first) playedEventIds.delete(first);
        }
      }
      if (slot === 'follow' && cfg.followSoundEnabled === false) return;
      if (slot === 'gift' && cfg.giftSoundEnabled === false) return;
      const rawVol = typeof customVol === 'number' ? customVol : (slot === 'follow' ? cfg.followSoundVolume : cfg.giftSoundVolume);
      const vol = Math.max(0, Math.min(typeof rawVol === 'number' ? rawVol : 0.8, 1));
      if (vol <= 0) return;
      const src = customSounds[slot];
      if (src) {
        try {
          const a = new Audio(src);
          a.volume = vol;
          a.play().catch(function(){});
          return;
        } catch (_) {}
      }
      playObsChime(slot, vol);
    }

    const alertLayerEl = document.getElementById('alert-layer');
    function fmtTpl(tpl, item) {
      return String(tpl || '')
        .replace(/\\{user\\}/gi, item.author || 'Penonton')
        .replace(/\\{gift\\}/gi, item.giftName || 'Gift')
        .replace(/\\{count\\}/gi, String(item.giftCount || 1))
        .replace(/\\{diamonds\\}/gi, String(item.diamonds || 0))
        .replace(/\\{likes\\}/gi, String(item.likesCount || 0))
        .replace(/\\{message\\}/gi, item.message || '');
    }

    function pumpAlertQueue() {
      if (showingAlert || alertQueue.length === 0) return;
      if (!cfg.showAlertsInOverlay || !alertCfg.masterEnabled) { alertQueue = []; return; }
      const item = alertQueue.shift();
      const rule = (alertCfg.rules && alertCfg.rules[item.eventType]) || alertCfg.rules.custom;
      if (!rule || !rule.enabled) { pumpAlertQueue(); return; }
      showingAlert = true;
      const head = fmtTpl(rule.templateText, item);
      const sub = fmtTpl(rule.subText, item);
      const img = alertMedia[item.eventType];
      const pos = rule.position || 'top-center';
      alertLayerEl.style.alignItems = pos.indexOf('bottom') === 0 ? 'flex-end' : pos === 'center' ? 'center' : 'flex-start';
      alertLayerEl.style.justifyContent = pos.indexOf('left') !== -1 ? 'flex-start' : pos.indexOf('right') !== -1 ? 'flex-end' : 'center';
      alertLayerEl.style.display = 'flex';
      alertLayerEl.innerHTML = '<div class="alert-card" style="background:linear-gradient(135deg, rgba(11,14,26,0.92), ' + (rule.primaryColor || '#FE2C55') + '40);border-color:' + (rule.primaryColor || '#FE2C55') + ';box-shadow:0 12px 32px rgba(0,0,0,0.6),0 0 24px ' + (rule.primaryColor || '#FE2C55') + '55;font-family:\\'' + (rule.fontFamily || 'Outfit') + '\\',sans-serif">' +
        (img ? '<img src="' + img + '" style="width:40px;height:40px;border-radius:10px;object-fit:cover;flex-shrink:0" />' : '') +
        '<div style="min-width:0;flex:1"><div style="font-size:10px;text-transform:uppercase;letter-spacing:0.06em;color:rgba(255,255,255,0.75)">' + esc(rule.label) + '</div><div style="font-size:' + Math.max(13, Math.round((rule.fontSize || 18) * 0.85)) + 'px;font-weight:700;line-height:1.2">' + esc(head) + '</div>' + (sub ? '<div style="font-size:11px;color:rgba(255,255,255,0.82);margin-top:2px">' + esc(sub) + '</div>' : '') + '</div></div>';

      playObsSound(rule.soundChannel || 'alert', item.id, (rule.volume || 80) / 100);
      setTimeout(function() {
        alertLayerEl.style.display = 'none';
        alertLayerEl.innerHTML = '';
        showingAlert = false;
        setTimeout(pumpAlertQueue, (alertCfg.queue && alertCfg.queue.gapMs) || 350);
      }, Math.max(1500, (rule.durationSec || 4) * 1000));
    }

    function enqueueObsAlert(item) {
      if (cfg.showAlertsInOverlay === false || !alertCfg.masterEnabled) return;
      const rule = alertCfg.rules && alertCfg.rules[item.eventType];
      if (!rule || !rule.enabled) return;
      item.priority = rule.priority || 5;
      alertQueue.push(item);
      alertQueue.sort(function(a, b) { return (b.priority || 5) - (a.priority || 5); });
      alertQueue = alertQueue.slice(0, (alertCfg.queue && alertCfg.queue.maxQueueSize) || 20);
      pumpAlertQueue();
    }

    const feedEl = document.getElementById('feed');
    const joinSlotEl = document.getElementById('join-slot');
    const pillEl = document.getElementById('status-pill');
    const liveUserEl = document.getElementById('live-user');
    const liveTimerEl = document.getElementById('live-timer');
    const liveTimerValEl = document.getElementById('live-timer-val');
    let liveStartedAt = 0;
    let liveTimerId = null;
    let lastJoinRenderedId = '';

    function fmtLiveDur(ms) {
      const totalSec = Math.max(0, Math.floor(ms / 1000));
      const h = Math.floor(totalSec / 3600);
      const m = Math.floor((totalSec % 3600) / 60);
      const s = totalSec % 60;
      const pad = function(v) { return String(v).padStart(2, '0'); };
      return h > 0 ? (pad(h) + ':' + pad(m) + ':' + pad(s)) : (pad(m) + ':' + pad(s));
    }

    function updateLiveHeader(isLiveNow) {
      if (!isLiveNow) {
        if (liveTimerId) { clearInterval(liveTimerId); liveTimerId = null; }
        liveStartedAt = 0;
        if (liveUserEl) liveUserEl.style.display = 'none';
        if (liveTimerEl) liveTimerEl.style.display = 'none';
        return;
      }
      if (!liveStartedAt) liveStartedAt = Date.now();
      const uname = String(cfg.username || '').replace(/^@/, '').trim();
      if (liveUserEl) {
        if (uname) {
          liveUserEl.textContent = '@' + uname;
          liveUserEl.style.display = 'inline';
        } else {
          liveUserEl.style.display = 'none';
        }
      }
      if (liveTimerEl) liveTimerEl.style.display = 'inline-flex';
      if (liveTimerValEl) liveTimerValEl.textContent = fmtLiveDur(Date.now() - liveStartedAt);
      if (!liveTimerId) {
        liveTimerId = setInterval(function() {
          if (!document.hidden && liveStartedAt && liveTimerValEl) {
            liveTimerValEl.textContent = fmtLiveDur(Date.now() - liveStartedAt);
          }
        }, 1000);
      }
    }

    function esc(s) {
      const d = document.createElement('div');
      d.textContent = s || '';
      return d.innerHTML;
    }

    function fmtNum(n) {
      if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M';
      if (n >= 10000) return (n / 1000).toFixed(1) + 'K';
      return String(n || 0);
    }

    function renderStats() {
      document.getElementById('stat-viewers').textContent = fmtNum(stats.viewers);
      document.getElementById('stat-diamonds').textContent = fmtNum(stats.diamonds);
      document.getElementById('stat-followers').textContent = fmtNum(stats.followers);
      document.getElementById('stat-likes').textContent = fmtNum(stats.likes);
    }

    function renderJoinSlot() {
      if (!joinSlotEl) return;
      const now = Date.now();
      if (cfg.showJoinEvents === false || !latestJoin || (cfg.fadeAfterSec > 0 && latestJoin.createdAt && (now - latestJoin.createdAt) >= cfg.fadeAfterSec * 1000)) {
        joinSlotEl.style.display = 'none';
        joinSlotEl.innerHTML = '';
        lastJoinRenderedId = '';
        return;
      }
      joinSlotEl.style.display = 'block';
      if (!joinSlotEl.firstElementChild) {
        joinSlotEl.innerHTML = '<div class="card join">' +
          '<div class="join-icon"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" x2="3" y1="12" y2="12"/></svg></div>' +
          '<div id="join-text-el" class="join-text"><span class="join-user">' + esc(latestJoin.author) + '</span> <span class="join-word">' + esc(latestJoin.text || 'joined') + '</span></div>' +
          '<span class="join-dot"></span>' +
        '</div>';
        lastJoinRenderedId = latestJoin.id || latestJoin.author;
        return;
      }
      const nextKey = latestJoin.id || latestJoin.author;
      if (nextKey !== lastJoinRenderedId) {
        lastJoinRenderedId = nextKey;
        const textEl = document.getElementById('join-text-el');
        if (textEl) {
          textEl.classList.remove('join-user-swap');
          void textEl.offsetWidth;
          textEl.innerHTML = '<span class="join-user">' + esc(latestJoin.author) + '</span> <span class="join-word">' + esc(latestJoin.text || 'joined') + '</span>';
          textEl.classList.add('join-user-swap');
        }
      }
    }

    function isAllowedUser(m) {
      if (m.type !== 'chat') return true;
      const au = Array.isArray(cfg.allowedUsers) ? cfg.allowedUsers : ['all'];
      if (au.length === 0 || au.indexOf('all') !== -1) return true;
      if (m.role === 'owner') return true;
      const minLvl = Math.max(1, Number(cfg.minTeamLevel) || 1);
      if (au.indexOf('follower') !== -1 && m.isFollower) return true;
      if (au.indexOf('friend') !== -1 && m.isFriend) return true;
      if (au.indexOf('subscriber') !== -1 && m.role === 'subscriber') return true;
      if (au.indexOf('moderator') !== -1 && m.role === 'moderator') return true;
      if (au.indexOf('team-level') !== -1 && (Number(m.teamLevel) || 0) >= minLvl) return true;
      if (au.indexOf('top-gifter') !== -1 && m.isTopGifter) return true;
      return false;
    }

    let lastFeedScrollAt = 0;
    function scrollFeedToBottom() {
      if (!feedEl) return;
      requestAnimationFrame(function() {
        const now = performance.now();
        const elapsed = now - lastFeedScrollAt;
        lastFeedScrollAt = now;
        if (!document.hidden && elapsed >= 200 && typeof feedEl.scrollTo === 'function') {
          feedEl.scrollTo({ top: feedEl.scrollHeight, behavior: 'smooth' });
        } else {
          feedEl.scrollTop = feedEl.scrollHeight;
        }
      });
    }

    function renderFeed() {
      const now = Date.now();
      const prevTop = feedEl.scrollTop;
      const animCls = cfg.chatAnimation ? 'anim-' + cfg.chatAnimation : 'anim-pop-bounce';
      const active = list
        .filter((m) => m.type !== 'join')
        .filter((m) => cfg.showFollowEvents ? true : m.type !== 'follow')
        .filter((m) => cfg.showShareEvents !== false ? true : m.type !== 'share')
        .filter(isAllowedUser)
        .filter((m) => cfg.fadeAfterSec > 0 ? (!m.createdAt || (now - m.createdAt) < cfg.fadeAfterSec * 1000) : true)
        .slice(-cfg.maxMessages);

      if (active.length === 0) {
        feedEl.innerHTML = '<div class="empty">Selamat datang di live chat, komentar dan gift akan muncul di sini saat TikTok Live terhubung ke siaran Anda.</div>';
        return;
      }

      feedEl.innerHTML = '<div class="list">' + active.map((m) => {
        const isGift = m.type === 'gift';
        const isFollow = m.type === 'follow';
        const isShare = m.type === 'share';
        const roleClass = !isGift && !isFollow && !isShare
          ? (m.role === 'owner' ? 'owner' : m.role === 'moderator' ? 'mod' : '')
          : '';
        const initials = (m.author || 'T').replace(/^@/, '').slice(0, 2).toUpperCase();
        const accent = m.role === 'owner' ? '#FDE047' : m.role === 'moderator' ? '#7DD3FC' : (m.authorColor || '#38BDF8');

        if (cfg.chatLayout === 'classic' && m.type === 'chat') {
          const classicUserColor = m.role === 'owner' ? '#FDE047' : m.role === 'moderator' ? '#7DD3FC' : m.role === 'subscriber' ? '#6EE7B7' : '#FFFFFF';
          return '<div class="card classic ' + roleClass + ' ' + animCls + '">' +
            (cfg.showAvatars ? '<div class="avatar" style="background:' + accent + '26;border:1px solid ' + accent + '70;color:' + accent + '">' + esc(initials) + '</div>' : '') +
            '<div class="classic-line"><span class="classic-user" style="color:' + classicUserColor + '">' + esc(m.author) + ':</span> <span class="classic-text">' + esc(m.text) + '</span></div>' +
          '</div>';
        }

        const cardCls = isGift ? 'gift' : isFollow ? 'follow' : isShare ? 'share' : roleClass;
        const roleBadge = m.role === 'owner'
          ? '<span class="role-badge role-owner">Host</span>'
          : m.role === 'moderator'
            ? '<span class="role-badge role-mod">Mod</span>'
            : m.role === 'subscriber'
              ? '<span class="role-badge role-sub">Sub</span>'
              : '';
        return '<div class="card ' + cardCls + ' ' + animCls + '">' +
          (isGift ? '<div class="gift-head"><span>Gift Live</span><span>' + esc(m.giftName || 'Gift') + ' ×' + esc(String(m.giftCount || 1)) + '</span></div>' : '') +
          '<div class="row">' +
            (cfg.showAvatars ? '<div class="avatar" style="background:' + accent + '26;border:1px solid ' + accent + '70;color:' + accent + '">' + esc(initials) + '</div>' : '') +
            '<div style="min-width:0;flex:1">' +
              '<div class="meta"><span class="author" style="color:' + (isGift ? '#FFFFFF' : accent) + '">' + esc(m.author) + '</span>' + roleBadge + '</div>' +
              '<div class="text">' + esc(m.text) + '</div>' +
            '</div>' +
          '</div></div>';
      }).join('') + '</div>';
      feedEl.scrollTop = prevTop;
      scrollFeedToBottom();
    }

    renderStats();
    renderFeed();
    renderJoinSlot();
    if (cfg.fadeAfterSec > 0) {
      setInterval(function() {
        if (!document.hidden) {
          renderFeed();
          renderJoinSlot();
        }
      }, 1000);
    }

    function connectWs() {
      if (!cfg.wsUrl) return;
      try {
        const ws = new WebSocket(cfg.wsUrl);
        ws.onopen = function() {
          pillEl.textContent = 'Live';
          pillEl.classList.add('live');
          updateLiveHeader(true);
        };
        ws.onmessage = function(ev) {
          try {
            const pkt = JSON.parse(ev.data);
            const evName = pkt.event || pkt.type;
            const d = pkt.data || pkt;
            if (evName === 'roomUser' && typeof d.viewerCount === 'number') {
              stats.viewers = d.viewerCount;
              renderStats();
            } else if (evName === 'like') {
              if (typeof d.totalLikeCount === 'number') stats.likes = d.totalLikeCount;
              else stats.likes += Number(d.likeCount || 1);
              renderStats();
              const likeStep = (alertCfg.rules && alertCfg.rules.like && alertCfg.rules.like.likeMilestoneStep) || 500;
              const milestone = Math.floor(stats.likes / likeStep) * likeStep;
              if (milestone > 0 && milestone > lastLikeMilestone) {
                lastLikeMilestone = milestone;
                enqueueObsAlert({ id: 'al-like-' + milestone, eventType: 'like', author: 'Viewers', likesCount: milestone, message: milestone + ' Likes!' });
              }
            } else if (evName === 'follow') {
              stats.followers += 1;
              renderStats();
              const id = 'tt-fl-' + Date.now() + '-' + Math.random();
              const handle = String(d.uniqueId || d.displayId || '').replace(/^@/, '').trim();
              const nick = String(d.nickname || '').trim();
              const author = handle ? '@' + handle : (nick || 'Follower');
              playObsSound('follow', id);
              enqueueObsAlert({ id: 'al-' + id, eventType: 'follow', author: author, message: 'Baru saja follow!' });
              list.push({
                id: id,
                author: author,
                role: 'viewer',
                type: 'follow',
                text: nick && handle && nick.toLowerCase() !== handle.toLowerCase() ? (nick + ' baru saja mengikuti host!') : 'Baru saja mengikuti host!',
                authorColor: '#38BDF8',
                createdAt: Date.now()
              });
              list = list.slice(-maxListCap);
              renderFeed();
            } else if (evName === 'share') {
              const id = 'tt-sh-' + Date.now() + '-' + Math.random();
              const handle = String(d.uniqueId || d.displayId || '').replace(/^@/, '').trim();
              const nick = String(d.nickname || '').trim();
              const author = nick || (handle ? '@' + handle : 'Penonton');
              playObsSound('share', id, 0.7);
              enqueueObsAlert({ id: 'al-' + id, eventType: 'share', author: author, message: 'Membagikan siaran!' });
              list.push({
                id: id,
                author: author,
                role: 'viewer',
                type: 'share',
                text: 'Membagikan siaran live ini!',
                authorColor: '#34D399',
                createdAt: Date.now()
              });
              list = list.slice(-maxListCap);
              renderFeed();
            } else if (evName === 'member' || evName === 'join' || evName === 'roomEnter') {
              const id = 'tt-jn-' + Date.now() + '-' + Math.random();
              const handle = String(d.uniqueId || d.displayId || '').replace(/^@/, '').trim();
              const nick = String(d.nickname || '').trim();
              const author = nick || handle || 'Penonton';
              enqueueObsAlert({ id: 'al-' + id, eventType: 'join', author: author, message: 'Bergabung ke live' });
              latestJoin = {
                id: id,
                author: author,
                role: 'viewer',
                type: 'join',
                text: 'joined',
                authorColor: '#E2E8F0',
                createdAt: Date.now()
              };
              renderJoinSlot();
            } else if (evName === 'chat' && d.comment) {
              const role = d.isOwner ? 'owner' : d.isModerator ? 'moderator' : d.isSubscriber ? 'subscriber' : 'viewer';
              const followRole = Number(d.followRole || (d.followInfo && d.followInfo.followStatus) || 0);
              const teamLevel = Number(d.teamLevel || d.teamMemberLevel || d.fansLevel || 0);
              list.push({
                id: 'tt-c-' + Date.now() + '-' + Math.random(),
                author: d.nickname || d.uniqueId || 'Penonton',
                role: role,
                type: 'chat',
                text: d.comment,
                authorColor: '#E2E8F0',
                isFollower: Boolean(d.isFollower !== undefined ? d.isFollower : followRole >= 1),
                isFriend: Boolean(d.isFriend !== undefined ? d.isFriend : followRole === 2),
                teamLevel: isFinite(teamLevel) ? teamLevel : 0,
                isTopGifter: Boolean(d.isTopGifter || Number(d.topGifterRank || 0) > 0),
                createdAt: Date.now()
              });
              list = list.slice(-maxListCap);
              renderFeed();
            } else if (evName === 'gift' && d.giftName) {
              const count = Number(d.repeatCount || 1);
              const unitDiamond = Number(d.diamondCount || 0);
              const key = String(d.msgId || ((d.uniqueId || d.userId || '') + '-' + (d.giftId || d.giftName) + '-' + (d.groupId || '')));
              const prevCount = streakSeen.get(key) || 0;
              const deltaCount = Math.max(0, count - prevCount);
              streakSeen.set(key, count);
              if (streakSeen.size > 100) {
                const oldestKey = streakSeen.keys().next().value;
                if (oldestKey) streakSeen.delete(oldestKey);
              }
              if (d.repeatEnd) streakSeen.delete(key);
              if (deltaCount > 0) stats.diamonds += deltaCount * unitDiamond;
              renderStats();
              if (d.giftType !== 1 || d.repeatEnd) {
                const id = 'tt-g-' + Date.now() + '-' + Math.random();
                const author = d.nickname || d.uniqueId || 'Supporter';
                playObsSound('gift', id);
                enqueueObsAlert({ id: 'al-' + id, eventType: 'gift', author: author, giftName: d.giftName, giftCount: count, diamonds: unitDiamond * count, message: 'Mengirim ' + d.giftName + ' ×' + count });
                list.push({
                  id: id,
                  author: author,
                  role: 'viewer',
                  type: 'gift',
                  giftName: d.giftName,
                  giftCount: count,
                  text: 'Mengirim ' + d.giftName + ' ×' + count,
                  authorColor: '#FFFFFF',
                  createdAt: Date.now()
                });
                list = list.slice(-maxListCap);
                renderFeed();
              }
            }
          } catch (_) {}
        };
        ws.onclose = function() {
          pillEl.textContent = 'Offline';
          pillEl.classList.remove('live');
          updateLiveHeader(false);
          setTimeout(connectWs, 3500);
        };
      } catch (_) {}
    }
    connectWs();
  </script>
</body>
</html>`;
}

export function generateStandaloneAlertsHtml(
  config: TikTokOverlayConfig,
  alertConfig: LiveAlertSystemConfig,
  customSounds?: Partial<Record<AudioChannelId, string | null>>,
  alertMedia?: Partial<Record<AlertEventType, string | null>>,
): string {
  const safeCfg = JSON.stringify({
    wsUrl: config.wsUrl || 'ws://localhost:62024',
    alertConfig,
    sounds: customSounds || {},
    media: alertMedia || {},
  });

  return `<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>TikTok Live Alerts Overlay — OBS</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@500;700&family=JetBrains+Mono:wght@600;700&family=Oswald:wght@600;700&family=Outfit:wght@600;700&family=Playfair+Display:wght@600;700&family=Plus+Jakarta+Sans:wght@500;700&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 100%;
      height: 100%;
      background: transparent !important;
      overflow: hidden;
      color: #ffffff;
      font-family: 'Outfit', 'Plus Jakarta Sans', system-ui, sans-serif;
    }
    #stage {
      width: 100%;
      height: 100%;
      display: flex;
      padding: 24px;
    }
    .alert-box {
      max-width: 92%;
      min-width: 260px;
      border-radius: 16px;
      border: 1px solid rgba(255,255,255,0.22);
      padding: 14px 18px;
      display: flex;
      align-items: center;
      gap: 14px;
      box-shadow: 0 18px 46px rgba(0, 0, 0, 0.58);
      animation: neonPopIn 360ms cubic-bezier(0.22, 1.28, 0.36, 1) forwards;
    }
    .preset-smooth-fade { animation: smoothFadeIn 420ms ease-out forwards; }
    .preset-slide-in { animation: slideLeftIn 340ms cubic-bezier(0.16, 1, 0.3, 1) forwards; }
    .preset-gaming-explosion { animation: explosionIn 460ms cubic-bezier(0.16, 1, 0.3, 1) forwards; }
    @keyframes neonPopIn {
      from { opacity: 0; transform: scale(0.75) translateY(14px); }
      to { opacity: 1; transform: scale(1) translateY(0); }
    }
    @keyframes smoothFadeIn {
      from { opacity: 0; transform: translateY(10px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @keyframes slideLeftIn {
      from { opacity: 0; transform: translateX(-48px); }
      to { opacity: 1; transform: translateX(0); }
    }
    @keyframes explosionIn {
      0% { opacity: 0; transform: scale(0.45) rotate(-4deg); }
      65% { opacity: 1; transform: scale(1.07) rotate(1deg); }
      100% { opacity: 1; transform: scale(1) rotate(0); }
    }
    @media (prefers-reduced-motion: reduce) {
      .alert-box { animation: none !important; }
    }
  </style>
</head>
<body>
  <div id="stage"></div>
  <script>
    const payload = ${safeCfg};
    const cfg = payload.alertConfig;
    const stage = document.getElementById('stage');
    const queue = [];
    const seenIds = new Set();
    let busy = false;
    let totalLikes = 0;
    let lastMilestone = 0;
    let audioCtx = null;

    function esc(s) {
      const d = document.createElement('div');
      d.textContent = s || '';
      return d.innerHTML;
    }

    function fmtTpl(tpl, item) {
      return String(tpl || '')
        .replace(/\\{user\\}/gi, item.author || 'Penonton')
        .replace(/\\{gift\\}/gi, item.giftName || 'Gift')
        .replace(/\\{count\\}/gi, String(item.giftCount || 1))
        .replace(/\\{diamonds\\}/gi, String(item.diamonds || 0))
        .replace(/\\{likes\\}/gi, String(item.likesCount || 0))
        .replace(/\\{message\\}/gi, item.message || '');
    }

    function playSound(ch, volPct) {
      const vol = Math.max(0, Math.min((volPct || 80) / 100, 1));
      if (vol <= 0) return;
      const src = payload.sounds && payload.sounds[ch];
      if (src) {
        try {
          const a = new Audio(src);
          a.volume = vol;
          a.play().catch(function(){});
          return;
        } catch (_) {}
      }
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        if (!audioCtx) audioCtx = new Ctx();
        if (audioCtx.state === 'suspended') audioCtx.resume().catch(function(){});
        const now = audioCtx.currentTime;
        const g = audioCtx.createGain();
        g.gain.setValueAtTime(vol * 0.28, now);
        g.connect(audioCtx.destination);
        [523.25, 783.99, 1046.5].forEach(function(freq, i) {
          const o = audioCtx.createOscillator();
          const e = audioCtx.createGain();
          o.frequency.setValueAtTime(freq, now + i * 0.08);
          e.gain.setValueAtTime(0.001, now + i * 0.08);
          e.gain.exponentialRampToValueAtTime(1, now + i * 0.08 + 0.02);
          e.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.16);
          o.connect(e);
          e.connect(g);
          o.start(now + i * 0.08);
          o.stop(now + i * 0.08 + 0.18);
        });
      } catch (_) {}
    }

    function nextAlert() {
      if (busy || queue.length === 0) return;
      if (!cfg.masterEnabled) { queue.length = 0; return; }
      const item = queue.shift();
      const rule = cfg.rules[item.eventType] || cfg.rules.custom;
      if (!rule || !rule.enabled) { nextAlert(); return; }
      busy = true;
      const pos = rule.position || 'top-center';
      stage.style.alignItems = pos.indexOf('bottom') === 0 ? 'flex-end' : pos === 'center' ? 'center' : 'flex-start';
      stage.style.justifyContent = pos.indexOf('left') !== -1 ? 'flex-start' : pos.indexOf('right') !== -1 ? 'flex-end' : 'center';
      const img = payload.media && payload.media[item.eventType];
      const head = fmtTpl(rule.templateText, item);
      const sub = fmtTpl(rule.subText, item);
      stage.innerHTML = '<div class="alert-box preset-' + esc(rule.preset) + '" style="transform:scale(' + (rule.scale || 1) + ');font-family:\\'' + esc(rule.fontFamily || 'Outfit') + '\\',sans-serif;background:linear-gradient(135deg, rgba(10,14,26,0.92), ' + esc(rule.primaryColor) + '40);border-color:' + esc(rule.primaryColor) + ';box-shadow:0 16px 40px rgba(0,0,0,0.6),0 0 28px ' + esc(rule.primaryColor) + '55">' +
        (img ? '<img src="' + img + '" style="width:48px;height:48px;border-radius:12px;object-fit:cover;flex-shrink:0" />' : '') +
        '<div><div style="font-size:10px;text-transform:uppercase;letter-spacing:0.08em;color:rgba(255,255,255,0.75);margin-bottom:2px">' + esc(rule.label) + '</div>' +
        '<div style="font-size:' + (rule.fontSize || 20) + 'px;font-weight:700;line-height:1.2">' + esc(head) + '</div>' +
        (sub ? '<div style="font-size:12px;color:rgba(255,255,255,0.82);margin-top:3px">' + esc(sub) + '</div>' : '') +
        '</div></div>';

      playSound(rule.soundChannel || 'alert', rule.volume || 80);
      setTimeout(function() {
        stage.innerHTML = '';
        busy = false;
        setTimeout(nextAlert, (cfg.queue && cfg.queue.gapMs) || 400);
      }, Math.max(1500, (rule.durationSec || 4) * 1000));
    }

    function pushAlert(item) {
      if (!cfg.masterEnabled) return;
      const rule = cfg.rules[item.eventType];
      if (!rule || !rule.enabled) return;
      if (item.id && seenIds.has(item.id)) return;
      if (item.id) {
        seenIds.add(item.id);
        if (seenIds.size > 150) {
          const oldest = seenIds.values().next().value;
          if (oldest) seenIds.delete(oldest);
        }
      }
      item.priority = rule.priority || 5;
      queue.push(item);
      queue.sort(function(a, b) { return (b.priority || 5) - (a.priority || 5); });
      const maxQ = (cfg.queue && cfg.queue.maxQueueSize) || 20;
      if (queue.length > maxQ) queue.length = maxQ;
      nextAlert();
    }

    function connectWs() {
      if (!payload.wsUrl) return;
      try {
        const ws = new WebSocket(payload.wsUrl);
        ws.onmessage = function(ev) {
          try {
            const pkt = JSON.parse(ev.data);
            const evName = pkt.event || pkt.type;
            const d = pkt.data || pkt;
            if (evName === 'follow') {
              const handle = String(d.uniqueId || d.displayId || '').replace(/^@/, '').trim();
              const nick = String(d.nickname || '').trim();
              pushAlert({ id: 'fl-' + Date.now() + '-' + Math.random(), eventType: 'follow', author: handle ? '@' + handle : (nick || 'Follower') });
            } else if (evName === 'gift' && d.giftName && (d.giftType !== 1 || d.repeatEnd)) {
              const count = Number(d.repeatCount || 1);
              const unit = Number(d.diamondCount || 0);
              pushAlert({ id: 'gf-' + Date.now() + '-' + Math.random(), eventType: 'gift', author: d.nickname || d.uniqueId || 'Supporter', giftName: d.giftName, giftCount: count, diamonds: unit * count });
            } else if (evName === 'share') {
              pushAlert({ id: 'sh-' + Date.now() + '-' + Math.random(), eventType: 'share', author: d.nickname || d.uniqueId || 'Penonton' });
            } else if (evName === 'member' || evName === 'join' || evName === 'roomEnter') {
              pushAlert({ id: 'jn-' + Date.now() + '-' + Math.random(), eventType: 'join', author: d.nickname || d.uniqueId || 'Penonton' });
            } else if (evName === 'like') {
              if (typeof d.totalLikeCount === 'number') totalLikes = d.totalLikeCount;
              else totalLikes += Number(d.likeCount || 1);
              const step = (cfg.rules.like && cfg.rules.like.likeMilestoneStep) || 500;
              const m = Math.floor(totalLikes / step) * step;
              if (m > 0 && m > lastMilestone) {
                lastMilestone = m;
                pushAlert({ id: 'lk-' + m, eventType: 'like', author: 'Viewers', likesCount: m });
              }
            }
          } catch (_) {}
        };
        ws.onclose = function() { setTimeout(connectWs, 3500); };
      } catch (_) {}
    }
    connectWs();
  </script>
</body>
</html>`;
}

export function generateStandaloneFollowerGoalHtml(config: TikTokOverlayConfig): string {
  const barColor = config.goalColor || '#00897B';
  const lighterColor = adjustHex(barColor, 34);
  const goalStyle = config.goalStyle || 'modern-pill';
  const safeCfg = JSON.stringify({
    wsUrl: config.wsUrl || 'ws://localhost:62024',
    title: config.goalTitle || 'Follow gw',
    current: Math.max(0, Number(config.goalCurrent) || 0),
    target: Math.max(1, Number(config.goalTarget) || 500),
    unit: config.goalUnit ?? 'Followers',
    color: barColor,
    lighter: lighterColor,
    style: goalStyle,
  });

  return `<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>TikTok Follower Goal Overlay — OBS</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@600;700&family=Plus+Jakarta+Sans:wght@600;700&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 100%;
      height: 100%;
      background: transparent !important;
      overflow: hidden;
      font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
      color: #ffffff;
      -webkit-font-smoothing: antialiased;
    }
    .wrap {
      width: 100%;
      padding: ${goalStyle === 'glass-capsule' ? '12px 16px' : '6px 8px'};
      ${goalStyle === 'glass-capsule' ? 'background: rgba(10, 15, 30, 0.65); backdrop-filter: blur(18px); border: 1px solid rgba(255,255,255,0.2); border-radius: 16px;' : ''}
    }
    .head {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 14px;
      margin-bottom: 6px;
      padding: 0 2px;
    }
    .title-wrap {
      display: flex;
      align-items: center;
      gap: 8px;
      min-width: 0;
    }
    .title {
      font-size: 18px;
      font-weight: 700;
      line-height: 1.2;
      text-shadow: 0 1px 4px rgba(0, 0, 0, 0.75);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .done-badge {
      display: none;
      padding: 2px 8px;
      border-radius: 9999px;
      font-size: 10px;
      font-weight: 700;
      background: rgba(16, 185, 129, 0.28);
      border: 1px solid rgba(110, 231, 183, 0.45);
      color: #d1fae5;
      white-space: nowrap;
    }
    .done-badge.show { display: inline-flex; }
    .counter {
      font-family: 'JetBrains Mono', monospace;
      font-size: 17px;
      font-weight: 700;
      line-height: 1.2;
      font-variant-numeric: tabular-nums;
      text-shadow: 0 1px 4px rgba(0, 0, 0, 0.75);
      white-space: nowrap;
    }
    .track {
      width: 100%;
      height: ${goalStyle === 'minimal-bar' ? '12px' : goalStyle === 'glass-capsule' ? '28px' : '34px'};
      border-radius: 9999px;
      background: ${goalStyle === 'modern-pill' ? 'rgba(255, 255, 255, 0.92)' : goalStyle === 'neon-glow' ? 'rgba(9, 13, 26, 0.9)' : 'rgba(15, 23, 42, 0.55)'};
      ${goalStyle === 'neon-glow' ? `border: 1px solid rgba(255,255,255,0.2); box-shadow: 0 0 22px ${barColor}45;` : ''}
      overflow: hidden;
      display: flex;
      align-items: center;
      padding: ${goalStyle === 'minimal-bar' ? '0' : '2px'};
    }
    .fill {
      height: 100%;
      min-width: ${goalStyle === 'minimal-bar' ? '0' : '40px'};
      border-radius: 9999px;
      background: linear-gradient(90deg, ${barColor}, ${lighterColor});
      ${goalStyle === 'neon-glow' ? `box-shadow: 0 0 18px ${barColor}cc;` : ''}
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 0 8px;
      transition: width 480ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .pct {
      font-family: 'JetBrains Mono', monospace;
      font-size: 12px;
      font-weight: 700;
      color: #ffffff;
      line-height: 1;
      font-variant-numeric: tabular-nums;
      display: ${goalStyle === 'minimal-bar' ? 'none' : 'inline'};
    }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="head">
      <div class="title-wrap">
        <div id="goal-title" class="title"></div>
        <span id="goal-done" class="done-badge">Tercapai!</span>
      </div>
      <div id="goal-counter" class="counter"></div>
    </div>
    <div class="track">
      <div id="goal-fill" class="fill">
        <span id="goal-pct" class="pct">0%</span>
      </div>
    </div>
  </div>
  <script>
    const cfg = ${safeCfg};
    let current = cfg.current;
    const titleEl = document.getElementById('goal-title');
    const doneEl = document.getElementById('goal-done');
    const counterEl = document.getElementById('goal-counter');
    const fillEl = document.getElementById('goal-fill');
    const pctEl = document.getElementById('goal-pct');

    function renderGoal() {
      const target = Math.max(1, Number(cfg.target) || 500);
      const pct = Math.min(100, Math.max(0, Math.floor((current / target) * 100)));
      titleEl.textContent = cfg.title || 'Follow gw';
      doneEl.className = current >= target ? 'done-badge show' : 'done-badge';
      counterEl.textContent = current + ' / ' + target + (cfg.unit ? ' ' + cfg.unit : '');
      fillEl.style.width = pct + '%';
      pctEl.textContent = pct + '%';
    }
    renderGoal();

    function connectWs() {
      if (!cfg.wsUrl) return;
      try {
        const ws = new WebSocket(cfg.wsUrl);
        ws.onmessage = function(ev) {
          try {
            const pkt = JSON.parse(ev.data);
            const evName = pkt.event || pkt.type;
            if (evName === 'follow') {
              current += 1;
              renderGoal();
            }
          } catch (_) {}
        };
        ws.onclose = function() {
          setTimeout(connectWs, 3500);
        };
      } catch (_) {}
    }
    connectWs();
  </script>
</body>
</html>`;
}

export function downloadTextFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
