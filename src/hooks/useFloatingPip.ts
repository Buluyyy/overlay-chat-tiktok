import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ElectronUpdaterState,
  TikTokMessage,
  TikTokOverlayConfig,
  TikTokStats,
} from '../types/chat';
import {
  encodeConfigToParams,
  encodeGoalConfigToParams,
  shouldDisplayTikTokMessage,
} from '../utils/presets';

interface DocumentPiP {
  requestWindow: (options?: {
    width?: number;
    height?: number;
    disallowReturnToOpener?: boolean;
  }) => Promise<Window>;
}

export interface ElectronOverlayState {
  open: boolean;
  clickThrough: boolean;
}

export interface ElectronHotkeysState {
  clickThroughKey: string;
  toggleKey: string;
  clickThroughRegistered: boolean;
  toggleRegistered: boolean;
}

export interface ElectronPerformanceMetrics {
  rssBytes: number;
  heapUsedBytes: number;
  heapTotalBytes: number;
  cpuPercentSystem: number;
  totalWorkingSetKb: number;
  processCount: number;
  windowCount: number;
  uptimeSec: number;
}

export interface ElectronAPI {
  isElectron: boolean;
  openDesktopOverlay: (queryString: string) => Promise<boolean>;
  closeDesktopOverlay: () => Promise<boolean>;
  setClickThrough: (enabled: boolean) => Promise<boolean>;
  getOverlayState: () => Promise<ElectronOverlayState>;
  getHotkeys: () => Promise<ElectronHotkeysState>;
  setHotkeys: (hotkeys: {
    clickThroughKey?: string;
    toggleKey?: string;
  }) => Promise<ElectronHotkeysState>;
  onOverlayStateChanged: (cb: (state: ElectronOverlayState) => void) => () => void;
  openGoalOverlay: (queryString: string) => Promise<boolean>;
  closeGoalOverlay: () => Promise<boolean>;
  getGoalState: () => Promise<{ open: boolean }>;
  onGoalStateChanged: (cb: (state: { open: boolean }) => void) => () => void;
  performance?: {
    getMetrics: () => Promise<ElectronPerformanceMetrics>;
  };
  updater?: {
    getState: () => Promise<ElectronUpdaterState>;
    checkForUpdates: () => Promise<ElectronUpdaterState>;
    downloadUpdate: () => Promise<ElectronUpdaterState>;
    installUpdate: () => Promise<boolean>;
    setFeedUrl: (url: string) => Promise<ElectronUpdaterState>;
    onStateChanged: (cb: (state: ElectronUpdaterState) => void) => () => void;
  };
}

declare global {
  interface Window {
    documentPictureInPicture?: DocumentPiP;
    electronAPI?: ElectronAPI;
  }
}

export type FloatingMode = 'none' | 'electron' | 'document-pip' | 'video-pip';

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function formatCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

function drawIconUsers(ctx: CanvasRenderingContext2D, cx: number, cy: number, color: string) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.75;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.arc(cx - 2, cy - 3, 3.2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx - 2, cy + 7.5, 5.5, Math.PI * 1.12, Math.PI * 1.88);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx + 5, cy - 2.5, 2.2, -Math.PI * 0.4, Math.PI * 0.4);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx + 3.5, cy + 7, 4.5, Math.PI * 1.45, Math.PI * 1.9);
  ctx.stroke();
  ctx.restore();
}

function drawIconGem(ctx: CanvasRenderingContext2D, cx: number, cy: number, color: string) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.75;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 5, cy - 6);
  ctx.lineTo(cx + 5, cy - 6);
  ctx.lineTo(cx + 8, cy - 1);
  ctx.lineTo(cx, cy + 7.5);
  ctx.lineTo(cx - 8, cy - 1);
  ctx.closePath();
  ctx.moveTo(cx - 8, cy - 1);
  ctx.lineTo(cx + 8, cy - 1);
  ctx.moveTo(cx - 2, cy - 6);
  ctx.lineTo(cx - 3.5, cy - 1);
  ctx.lineTo(cx, cy + 7.5);
  ctx.lineTo(cx + 3.5, cy - 1);
  ctx.lineTo(cx + 2, cy - 6);
  ctx.stroke();
  ctx.restore();
}

function drawIconUserPlus(ctx: CanvasRenderingContext2D, cx: number, cy: number, color: string) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.75;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.arc(cx - 2.5, cy - 3, 3.2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx - 2.5, cy + 7.5, 5.5, Math.PI * 1.12, Math.PI * 1.88);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx + 6, cy - 2);
  ctx.lineTo(cx + 6, cy + 3);
  ctx.moveTo(cx + 3.5, cy + 0.5);
  ctx.lineTo(cx + 8.5, cy + 0.5);
  ctx.stroke();
  ctx.restore();
}

function drawIconHeart(ctx: CanvasRenderingContext2D, cx: number, cy: number, color: string) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.75;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, cy + 6.5);
  ctx.bezierCurveTo(cx - 8.5, cy + 1, cx - 8.5, cy - 6, cx - 3.5, cy - 6);
  ctx.bezierCurveTo(cx - 1.2, cy - 6, cx, cy - 4.2, cx, cy - 3.2);
  ctx.bezierCurveTo(cx, cy - 4.2, cx + 1.2, cy - 6, cx + 3.5, cy - 6);
  ctx.bezierCurveTo(cx + 8.5, cy - 6, cx + 8.5, cy + 1, cx, cy + 6.5);
  ctx.stroke();
  ctx.restore();
}

function drawTopBarIcons(ctx: CanvasRenderingContext2D, w: number) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Close (X) at w - 26
  const xCx = w - 26;
  const topCy = 29;
  ctx.beginPath();
  ctx.moveTo(xCx - 5, topCy - 5);
  ctx.lineTo(xCx + 5, topCy + 5);
  ctx.moveTo(xCx + 5, topCy - 5);
  ctx.lineTo(xCx - 5, topCy + 5);
  ctx.stroke();

  // Lock icon at w - 58
  const lockCx = w - 58;
  drawRoundedRect(ctx, lockCx - 5.5, topCy - 1, 11, 7.5, 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(lockCx, topCy - 2, 3.2, Math.PI, 0);
  ctx.stroke();

  // Gear (Settings) icon at w - 90
  const gearCx = w - 90;
  ctx.beginPath();
  ctx.arc(gearCx, topCy, 2.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(gearCx, topCy, 6.2, 0, Math.PI * 2);
  ctx.setLineDash([2.2, 2.7]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawTikTokWidgetToCanvas(
  canvas: HTMLCanvasElement,
  messages: TikTokMessage[],
  config: TikTokOverlayConfig,
  stats: TikTokStats,
  isLive: boolean,
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // Translucent dark-blue frosted glass backdrop approximation
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#0D1B3E');
  grad.addColorStop(0.55, '#09132B');
  grad.addColorStop(1, '#070E1F');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle 1px inner border
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 1.5;
  drawRoundedRect(ctx, 2, 2, w - 4, h - 4, 16);
  ctx.stroke();

  // Status badge pill
  ctx.fillStyle = isLive ? 'rgba(16, 185, 129, 0.22)' : 'rgba(76, 5, 25, 0.65)';
  ctx.strokeStyle = isLive ? 'rgba(52, 211, 153, 0.35)' : 'rgba(244, 63, 94, 0.28)';
  ctx.lineWidth = 1;
  drawRoundedRect(ctx, 18, 17, 74, 24, 12);
  ctx.fill();
  ctx.stroke();

  ctx.font = '600 12.5px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = isLive ? '#6EE7B7' : '#FB7185';
  const badgeText = isLive ? 'Live' : 'Offline';
  const btw = ctx.measureText(badgeText).width;
  ctx.fillText(badgeText, 18 + (74 - btw) / 2, 33.5);

  // Top-right icons
  drawTopBarIcons(ctx, w);

  // 4-column stat strip with vector icons
  const statValues = [
    formatCompact(stats.viewers),
    formatCompact(stats.diamonds),
    formatCompact(stats.followers),
    formatCompact(stats.likes),
  ];
  const colW = (w - 36) / 4;
  statValues.forEach((val, idx) => {
    const cx = 18 + idx * colW + colW / 2;
    const cy = 72;
    ctx.font = '600 15px "JetBrains Mono", monospace';
    const numW = ctx.measureText(val).width;
    const totalW = 18 + 6 + numW;
    const iconX = cx - totalW / 2 + 8;
    const textX = iconX + 14;

    if (idx === 0) drawIconUsers(ctx, iconX, cy, 'rgba(255,255,255,0.88)');
    else if (idx === 1) drawIconGem(ctx, iconX, cy, 'rgba(255,255,255,0.88)');
    else if (idx === 2) drawIconUserPlus(ctx, iconX, cy, 'rgba(255,255,255,0.88)');
    else drawIconHeart(ctx, iconX, cy, 'rgba(255,255,255,0.88)');

    ctx.fillStyle = '#F8FAFC';
    ctx.fillText(val, textX, cy + 5.5);
  });

  const now = Date.now();
  const visible = messages
    .filter((m) => shouldDisplayTikTokMessage(m, config))
    .filter((m) => (config.fadeAfterSec > 0 ? now - m.createdAt < config.fadeAfterSec * 1000 : true))
    .slice(-config.maxMessages);

  if (visible.length === 0) {
    ctx.font = '400 14.5px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.74)';
    const lines = wrapTextLines(
      ctx,
      'Selamat datang di live chat, komentar dan gift akan muncul di sini saat TikTok Live terhubung ke siaran Anda.',
      w - 76,
    );
    let y = h * 0.44 - (lines.length * 22) / 2;
    lines.forEach((line) => {
      const tw = ctx.measureText(line).width;
      ctx.fillText(line, (w - tw) / 2, y);
      y += 23;
    });
    return;
  }

  const padX = 18;
  const maxCardW = w - padX * 2;
  const fontSize = Math.round(15 * config.fontScale);
  const authorSize = Math.round(13 * config.fontScale);
  const lineH = Math.round(fontSize * 1.42);
  const gap = 8;

  const measured = visible.map((msg) => {
    if (msg.type === 'join') {
      return { msg, lines: [] as string[], cardH: 36 };
    }
    ctx.font = `400 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
    if (config.chatLayout === 'classic' && msg.type === 'chat') {
      const lines = wrapTextLines(ctx, `${msg.author}: ${msg.text}`, maxCardW - 28);
      const cardH = 14 + lines.length * lineH;
      return { msg, lines, cardH };
    }
    const lines = wrapTextLines(ctx, msg.text, maxCardW - 28);
    const extraHeader = msg.type === 'gift' ? 22 : 0;
    const cardH = 16 + authorSize + 6 + lines.length * lineH + extraHeader;
    return { msg, lines, cardH };
  });

  let yCursor = h - 18;
  for (const item of [...measured].reverse()) {
    const { msg, lines, cardH } = item;
    const cardY = yCursor - cardH;
    if (cardY < 96) break;

    if (msg.type === 'join') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
      ctx.lineWidth = 1;
      drawRoundedRect(ctx, padX, cardY, maxCardW, cardH, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.beginPath();
      ctx.arc(padX + 20, cardY + cardH / 2, 10, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = `500 ${authorSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      const authorText = `${msg.author} `;
      const authorW = ctx.measureText(authorText).width;
      ctx.fillText(authorText, padX + 38, cardY + cardH / 2 + 4.5);

      ctx.font = `600 ${authorSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(msg.text || 'joined', padX + 38 + authorW, cardY + cardH / 2 + 4.5);

      yCursor = cardY - gap;
      continue;
    }

    const isGift = msg.type === 'gift';
    const isFollow = msg.type === 'follow';
    const isShare = msg.type === 'share';

    ctx.fillStyle = isGift
      ? 'rgba(254, 44, 85, 0.28)'
      : isFollow
        ? 'rgba(14, 165, 233, 0.18)'
        : isShare
          ? 'rgba(16, 185, 129, 0.18)'
          : 'rgba(255, 255, 255, 0.08)';
    ctx.strokeStyle = isGift
      ? 'rgba(254, 44, 85, 0.6)'
      : isFollow
        ? 'rgba(56, 189, 248, 0.35)'
        : isShare
          ? 'rgba(52, 211, 153, 0.35)'
          : 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 1;

    drawRoundedRect(ctx, padX, cardY, maxCardW, cardH, 12);
    ctx.fill();
    ctx.stroke();

    let textY = cardY + 20;
    if (config.chatLayout === 'classic' && msg.type === 'chat') {
      ctx.font = `600 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.fillStyle = '#FFFFFF';
      for (const line of lines) {
        ctx.fillText(line, padX + 14, textY);
        textY += lineH;
      }
      yCursor = cardY - gap;
      continue;
    }

    if (isGift) {
      ctx.font = '600 12px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillStyle = '#FFE4E6';
      ctx.fillText(`Gift · ${msg.giftName || 'Gift'} ×${msg.giftCount || 1}`, padX + 14, textY);
      textY += 20;
    }

    ctx.font = `600 ${authorSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillStyle = isGift ? '#FFFFFF' : msg.authorColor || '#38BDF8';
    ctx.fillText(msg.author, padX + 14, textY);
    textY += lineH + 2;

    ctx.font = `400 ${fontSize}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillStyle = '#FFFFFF';
    for (const line of lines) {
      ctx.fillText(line, padX + 14, textY);
      textY += lineH;
    }

    yCursor = cardY - gap;
  }
}

export function useFloatingPip(
  messages: TikTokMessage[],
  config: TikTokOverlayConfig,
  stats: TikTokStats,
  isLive: boolean,
) {
  const [floatingMode, setFloatingMode] = useState<FloatingMode>('none');
  const [goalFloatingOpen, setGoalFloatingOpen] = useState(false);
  const [pipContainer, setPipContainer] = useState<HTMLElement | null>(null);
  const [pipError, setPipError] = useState<string | null>(null);
  const [electronClickThrough, setElectronClickThrough] = useState(false);
  const [electronHotkeys, setElectronHotkeys] = useState<ElectronHotkeysState>({
    clickThroughKey: 'Alt+Shift+L',
    toggleKey: 'Alt+Shift+O',
    clickThroughRegistered: true,
    toggleRegistered: true,
  });

  const pipWindowRef = useRef<Window | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const prevDocTitleRef = useRef<string | null>(null);

  useEffect(() => {
    const api = window.electronAPI;
    if (!api?.isElectron) return;
    api.getOverlayState().then((st) => {
      setFloatingMode(st.open ? 'electron' : 'none');
      setElectronClickThrough(st.clickThrough);
    });
    api.getGoalState().then((st) => {
      setGoalFloatingOpen(Boolean(st?.open));
    });
    api.getHotkeys().then((hk) => {
      setElectronHotkeys(hk);
    });
    const unsubOverlay = api.onOverlayStateChanged((st) => {
      setFloatingMode(st.open ? 'electron' : 'none');
      setElectronClickThrough(st.clickThrough);
    });
    const unsubGoal = api.onGoalStateChanged((st) => {
      setGoalFloatingOpen(Boolean(st?.open));
    });
    return () => {
      unsubOverlay();
      unsubGoal();
    };
  }, []);

  const toggleGoalFloating = useCallback(async () => {
    const api = window.electronAPI;
    if (!api?.isElectron) return;
    if (goalFloatingOpen) {
      await api.closeGoalOverlay();
      setGoalFloatingOpen(false);
    } else {
      const params = encodeGoalConfigToParams(config);
      params.set('electron', '1');
      await api.openGoalOverlay(`?${params.toString()}`);
      setGoalFloatingOpen(true);
    }
  }, [config, goalFloatingOpen]);

  const updateElectronHotkeys = useCallback(
    async (next: { clickThroughKey?: string; toggleKey?: string }) => {
      if (!window.electronAPI?.isElectron) return;
      const updated = await window.electronAPI.setHotkeys(next);
      setElectronHotkeys(updated);
    },
    [],
  );

  const closeFloating = useCallback(async () => {
    if (window.electronAPI?.isElectron) {
      await window.electronAPI.closeDesktopOverlay();
      setFloatingMode('none');
      return;
    }

    if (pipWindowRef.current) {
      pipWindowRef.current.close();
      pipWindowRef.current = null;
    }
    if (prevDocTitleRef.current !== null) {
      document.title = prevDocTitleRef.current;
      prevDocTitleRef.current = null;
    }
    setPipContainer(null);

    if (document.pictureInPictureElement) {
      try {
        await document.exitPictureInPicture();
      } catch {
        // Ignore exit error
      }
    }
    if (videoRef.current) {
      const stream = videoRef.current.srcObject as MediaStream | null;
      if (stream && typeof stream.getTracks === 'function') {
        stream.getTracks().forEach((track) => track.stop());
      }
      videoRef.current.pause();
      videoRef.current.srcObject = null;
    }
    canvasRef.current = null;
    setFloatingMode('none');
  }, []);

  const toggleClickThrough = useCallback(async () => {
    if (!window.electronAPI?.isElectron) return;
    const next = await window.electronAPI.setClickThrough(!electronClickThrough);
    setElectronClickThrough(next);
  }, [electronClickThrough]);

  const openFloating = useCallback(async () => {
    setPipError(null);

    if (floatingMode !== 'none') {
      await closeFloating();
      return;
    }

    if (window.electronAPI?.isElectron) {
      const params = encodeConfigToParams(config, true);
      params.set('electron', '1');
      await window.electronAPI.openDesktopOverlay(`?${params.toString()}`);
      setFloatingMode('electron');
      return;
    }

    if (typeof window !== 'undefined' && window.documentPictureInPicture) {
      try {
        if (prevDocTitleRef.current === null) {
          prevDocTitleRef.current = document.title;
        }
        document.title = '\u200B';
        const pipWin = await window.documentPictureInPicture.requestWindow({
          width: 380,
          height: 640,
          disallowReturnToOpener: true,
        });
        pipWin.document.title = '\u200B';

        for (const sheet of Array.from(document.styleSheets)) {
          try {
            if (sheet.href) {
              const link = pipWin.document.createElement('link');
              link.rel = 'stylesheet';
              link.href = sheet.href;
              pipWin.document.head.appendChild(link);
            } else if (sheet.cssRules) {
              const style = pipWin.document.createElement('style');
              style.textContent = Array.from(sheet.cssRules)
                .map((r) => r.cssText)
                .join('\n');
              pipWin.document.head.appendChild(style);
            }
          } catch {
            // Cross-origin stylesheet skipped
          }
        }

        pipWin.document.documentElement.style.height = '100%';
        pipWin.document.body.style.margin = '0';
        pipWin.document.body.style.height = '100%';
        pipWin.document.body.style.background =
          'linear-gradient(180deg, #0D1B3E 0%, #09132B 55%, #070E1F 100%)';
        pipWin.document.body.style.overflow = 'hidden';

        const container = pipWin.document.createElement('div');
        container.style.width = '100%';
        container.style.height = '100%';
        container.style.display = 'flex';
        pipWin.document.body.appendChild(container);

        pipWin.addEventListener('pagehide', () => {
          pipWindowRef.current = null;
          setPipContainer(null);
          setFloatingMode('none');
          if (prevDocTitleRef.current !== null) {
            document.title = prevDocTitleRef.current;
            prevDocTitleRef.current = null;
          }
        });

        pipWindowRef.current = pipWin;
        setPipContainer(container);
        setFloatingMode('document-pip');
        return;
      } catch {
        if (prevDocTitleRef.current !== null) {
          document.title = prevDocTitleRef.current;
          prevDocTitleRef.current = null;
        }
        // Fallback to Canvas Video PiP
      }
    }

    try {
      if (!canvasRef.current) {
        const c = document.createElement('canvas');
        c.width = 420;
        c.height = 680;
        canvasRef.current = c;
      }
      drawTikTokWidgetToCanvas(canvasRef.current, messages, config, stats, isLive);

      if (!videoRef.current) {
        const v = document.createElement('video');
        v.muted = true;
        v.playsInline = true;
        v.style.position = 'fixed';
        v.style.width = '1px';
        v.style.height = '1px';
        v.style.opacity = '0';
        v.style.pointerEvents = 'none';
        document.body.appendChild(v);
        videoRef.current = v;

        v.addEventListener('leavepictureinpicture', () => {
          setFloatingMode('none');
        });
      }

      const stream = canvasRef.current.captureStream(15);
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
      await videoRef.current.requestPictureInPicture();
      setFloatingMode('video-pip');
    } catch {
      setPipError(
        'Browser membatasi jendela mengambang PiP. Gunakan versi Desktop (.exe) atau buka tab Chrome/Edge.',
      );
    }
  }, [closeFloating, config, floatingMode, isLive, messages, stats]);

  useEffect(() => {
    if (floatingMode !== 'video-pip' || !canvasRef.current) return;
    drawTikTokWidgetToCanvas(canvasRef.current, messages, config, stats, isLive);
    const id = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      if (canvasRef.current) {
        drawTikTokWidgetToCanvas(canvasRef.current, messages, config, stats, isLive);
      }
    }, 500);
    return () => window.clearInterval(id);
  }, [floatingMode, messages, config, stats, isLive]);

  useEffect(() => {
    return () => {
      if (pipWindowRef.current) {
        pipWindowRef.current.close();
      }
      if (videoRef.current) {
        const stream = videoRef.current.srcObject as MediaStream | null;
        if (stream && typeof stream.getTracks === 'function') {
          stream.getTracks().forEach((track) => track.stop());
        }
        videoRef.current.pause();
        videoRef.current.srcObject = null;
        if (videoRef.current.parentNode) {
          videoRef.current.parentNode.removeChild(videoRef.current);
        }
      }
      canvasRef.current = null;
      if (prevDocTitleRef.current !== null) {
        document.title = prevDocTitleRef.current;
        prevDocTitleRef.current = null;
      }
    };
  }, []);

  return {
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
    clearPipError: () => setPipError(null),
  };
}
