import type {
  AlertEventType,
  AlertRuleConfig,
  LiveAlertSystemConfig,
  QueuedAlertItem,
} from '../types/chat';

export const LIVE_ALERTS_STORAGE_KEY = 'layarchat_live_alerts_v1';
const MEDIA_DB_NAME = 'layarchat_alert_media_db';
const MEDIA_DB_VERSION = 1;
const MEDIA_STORE_NAME = 'alert_media';
const MAX_MEDIA_BYTES = 6 * 1024 * 1024; // 6 MB (supports animated GIF / PNG / WebP)

export interface StoredAlertMedia {
  eventType: AlertEventType;
  name: string;
  mimeType: string;
  blob?: Blob;
  dataUrl?: string; // Legacy compatibility; new uploads store Blob to avoid multi-MB base64 strings in JS heap
  updatedAt: number;
}

export const ALERT_EVENT_ORDER: AlertEventType[] = [
  'follow',
  'gift',
  'like',
  'share',
  'join',
  'custom',
];

export const DEFAULT_LIVE_ALERT_CONFIG: LiveAlertSystemConfig = {
  masterEnabled: true,
  queue: {
    queueEnabled: true,
    gapMs: 400,
    maxQueueSize: 25,
    dedupeWindowMs: 1800,
  },
  rules: {
    follow: {
      eventType: 'follow',
      label: 'New Follower',
      enabled: true,
      preset: 'neon-pop',
      templateText: '{user} baru saja follow!',
      subText: 'Terima kasih sudah bergabung di komunitas',
      fontFamily: 'Outfit',
      fontSize: 20,
      primaryColor: '#38BDF8',
      secondaryColor: '#25F4EE',
      useGradient: true,
      imageName: '',
      soundChannel: 'follow',
      volume: 85,
      durationSec: 4,
      position: 'top-center',
      scale: 1,
      priority: 7,
    },
    gift: {
      eventType: 'gift',
      label: 'Gift Received',
      enabled: true,
      preset: 'gaming-explosion',
      templateText: '{user} mengirim {gift} ×{count}!',
      subText: 'Dukungan luar biasa (+{diamonds} Diamond)',
      fontFamily: 'Outfit',
      fontSize: 22,
      primaryColor: '#FE2C55',
      secondaryColor: '#FBBF24',
      useGradient: true,
      imageName: '',
      soundChannel: 'gift',
      volume: 90,
      durationSec: 5,
      position: 'top-center',
      scale: 1.05,
      priority: 10,
    },
    like: {
      eventType: 'like',
      label: 'Like Milestone',
      enabled: true,
      preset: 'cyber-glow',
      templateText: 'Target {likes} Likes Tercapai!',
      subText: 'Terus tap-tap layarnya guys!',
      fontFamily: 'JetBrains Mono',
      fontSize: 19,
      primaryColor: '#EC4899',
      secondaryColor: '#22D3EE',
      useGradient: true,
      imageName: '',
      soundChannel: 'like',
      volume: 70,
      durationSec: 4,
      position: 'top-right',
      scale: 0.95,
      priority: 5,
      likeMilestoneStep: 500,
    },
    share: {
      eventType: 'share',
      label: 'Share Event',
      enabled: true,
      preset: 'slide-in',
      templateText: '{user} membagikan live ini!',
      subText: 'Bantu sebarkan ke teman lainnya',
      fontFamily: 'Plus Jakarta Sans',
      fontSize: 18,
      primaryColor: '#10B981',
      secondaryColor: '#38BDF8',
      useGradient: true,
      imageName: '',
      soundChannel: 'share',
      volume: 75,
      durationSec: 3.5,
      position: 'top-center',
      scale: 0.95,
      priority: 6,
    },
    join: {
      eventType: 'join',
      label: 'New Viewer',
      enabled: false,
      preset: 'smooth-fade',
      templateText: 'Selamat datang, {user}!',
      subText: 'Selamat menikmati siaran live',
      fontFamily: 'Plus Jakarta Sans',
      fontSize: 16,
      primaryColor: '#94A3B8',
      secondaryColor: '#38BDF8',
      useGradient: false,
      imageName: '',
      soundChannel: 'notification',
      volume: 45,
      durationSec: 3,
      position: 'bottom-center',
      scale: 0.9,
      priority: 2,
    },
    custom: {
      eventType: 'custom',
      label: 'Custom Alert',
      enabled: true,
      preset: 'glass-notification',
      templateText: '{message}',
      subText: 'Pengumuman dari Host Studio',
      fontFamily: 'Outfit',
      fontSize: 20,
      primaryColor: '#A855F7',
      secondaryColor: '#FE2C55',
      useGradient: true,
      imageName: '',
      soundChannel: 'alert',
      volume: 85,
      durationSec: 5,
      position: 'center',
      scale: 1,
      priority: 9,
    },
  },
};

export function loadLiveAlertConfig(): LiveAlertSystemConfig {
  if (typeof window === 'undefined') return DEFAULT_LIVE_ALERT_CONFIG;
  try {
    const raw = localStorage.getItem(LIVE_ALERTS_STORAGE_KEY);
    if (!raw) return DEFAULT_LIVE_ALERT_CONFIG;
    const parsed = JSON.parse(raw) as Partial<LiveAlertSystemConfig>;
    const mergedRules = { ...DEFAULT_LIVE_ALERT_CONFIG.rules };
    for (const evt of ALERT_EVENT_ORDER) {
      if (parsed.rules?.[evt]) {
        mergedRules[evt] = {
          ...DEFAULT_LIVE_ALERT_CONFIG.rules[evt],
          ...parsed.rules[evt],
          eventType: evt,
        };
      }
    }
    return {
      masterEnabled:
        typeof parsed.masterEnabled === 'boolean'
          ? parsed.masterEnabled
          : DEFAULT_LIVE_ALERT_CONFIG.masterEnabled,
      queue: {
        ...DEFAULT_LIVE_ALERT_CONFIG.queue,
        ...(parsed.queue || {}),
      },
      rules: mergedRules,
    };
  } catch {
    return DEFAULT_LIVE_ALERT_CONFIG;
  }
}

export function saveLiveAlertConfig(config: LiveAlertSystemConfig): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LIVE_ALERTS_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage error
  }
}

export function formatAlertTemplate(
  rule: AlertRuleConfig,
  item: Pick<
    QueuedAlertItem,
    'author' | 'message' | 'giftName' | 'giftCount' | 'diamonds' | 'likesCount'
  >,
): { headline: string; subline: string } {
  const replaceTokens = (tpl: string) =>
    tpl
      .replace(/\{user\}/gi, item.author || 'Penonton')
      .replace(/\{gift\}/gi, item.giftName || 'Gift')
      .replace(/\{count\}/gi, String(item.giftCount || 1))
      .replace(/\{diamonds\}/gi, String(item.diamonds || 0))
      .replace(/\{likes\}/gi, new Intl.NumberFormat('id-ID').format(item.likesCount || 0))
      .replace(/\{message\}/gi, item.message || 'Notifikasi Live');

  return {
    headline: replaceTokens(rule.templateText || '{user}'),
    subline: replaceTokens(rule.subText || ''),
  };
}

// Managed Object URL registry to avoid holding multi-MB base64 strings in React state & revoke safely
const objectUrlRegistry = new Map<AlertEventType, { url: string; updatedAt: number }>();

function revokeTrackedUrl(eventType: AlertEventType): void {
  const existing = objectUrlRegistry.get(eventType);
  if (existing && existing.url.startsWith('blob:')) {
    try {
      URL.revokeObjectURL(existing.url);
    } catch {
      // Ignore revoke error
    }
  }
  objectUrlRegistry.delete(eventType);
}

export function revokeAllAlertObjectUrls(): void {
  for (const evt of Array.from(objectUrlRegistry.keys())) {
    revokeTrackedUrl(evt);
  }
}

export function getActiveAlertObjectUrlCount(): number {
  return objectUrlRegistry.size;
}

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB tidak tersedia.'));
      return;
    }
    const req = indexedDB.open(MEDIA_DB_NAME, MEDIA_DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(MEDIA_STORE_NAME)) {
        db.createObjectStore(MEDIA_STORE_NAME, { keyPath: 'eventType' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Gagal membuka penyimpanan media alert.'));
  });
}

function isSupportedImageFile(file: File): boolean {
  if (file.type && /^image\/(png|jpeg|jpg|gif|webp|svg\+xml)$/i.test(file.type)) return true;
  return /\.(png|jpe?g|gif|webp)$/i.test(file.name);
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Gagal membaca file gambar/GIF.'));
    };
    reader.onerror = () => reject(new Error('Gagal membaca file gambar/GIF.'));
    reader.readAsDataURL(blob);
  });
}

function dataUrlToBlob(dataUrl: string, fallbackMime = 'image/png'): Blob {
  const commaIdx = dataUrl.indexOf(',');
  const header = commaIdx >= 0 ? dataUrl.slice(0, commaIdx) : '';
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  const mimeMatch = header.match(/data:([^;]+)/i);
  const mime = mimeMatch ? mimeMatch[1] : fallbackMime;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export async function saveAlertMedia(
  eventType: AlertEventType,
  file: File,
): Promise<{ eventType: AlertEventType; name: string; objectUrl: string; updatedAt: number }> {
  if (!isSupportedImageFile(file)) {
    throw new Error('Format media harus PNG, JPG, WebP, atau GIF.');
  }
  if (file.size > MAX_MEDIA_BYTES) {
    throw new Error('Ukuran gambar/GIF maksimal 6 MB.');
  }

  const updatedAt = Date.now();
  const record: StoredAlertMedia = {
    eventType,
    name: file.name,
    mimeType: file.type || 'image/png',
    blob: file,
    updatedAt,
  };

  revokeTrackedUrl(eventType);
  const objectUrl = URL.createObjectURL(file);
  objectUrlRegistry.set(eventType, { url: objectUrl, updatedAt });

  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(MEDIA_STORE_NAME, 'readwrite');
      tx.objectStore(MEDIA_STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Gagal menyimpan media alert.'));
    });
    db.close();
  } catch (err) {
    console.warn('IndexedDB alert media warning:', err);
  }

  return { eventType, name: file.name, objectUrl, updatedAt };
}

export async function loadAlertMediaRecord(
  eventType: AlertEventType,
): Promise<StoredAlertMedia | null> {
  try {
    const db = await openMediaDb();
    const record = await new Promise<StoredAlertMedia | null>((resolve, reject) => {
      const tx = db.transaction(MEDIA_STORE_NAME, 'readonly');
      const req = tx.objectStore(MEDIA_STORE_NAME).get(eventType);
      req.onsuccess = () => resolve((req.result as StoredAlertMedia | undefined) ?? null);
      req.onerror = () => reject(req.error || new Error('Gagal membaca media alert.'));
    });
    db.close();
    return record;
  } catch {
    return null;
  }
}

export async function deleteAlertMedia(eventType: AlertEventType): Promise<void> {
  revokeTrackedUrl(eventType);
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(MEDIA_STORE_NAME, 'readwrite');
      tx.objectStore(MEDIA_STORE_NAME).delete(eventType);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Gagal menghapus media alert.'));
    });
    db.close();
  } catch {
    // Ignore cleanup errors
  }
}

/**
 * Loads revocable blob: Object URLs for alert media (avoids keeping multi-MB base64 strings in React state).
 */
export async function preloadAllAlertMedia(
  onlyRulesWithImage?: LiveAlertSystemConfig,
): Promise<Record<AlertEventType, string | null>> {
  const result: Record<AlertEventType, string | null> = {
    follow: null,
    gift: null,
    like: null,
    share: null,
    join: null,
    custom: null,
  };

  await Promise.all(
    ALERT_EVENT_ORDER.map(async (evt) => {
      if (onlyRulesWithImage && !onlyRulesWithImage.rules[evt]?.imageName) {
        revokeTrackedUrl(evt);
        return;
      }
      const existing = objectUrlRegistry.get(evt);
      if (existing) {
        result[evt] = existing.url;
        return;
      }
      const media = await loadAlertMediaRecord(evt);
      if (!media) return;
      const blob =
        media.blob ??
        (media.dataUrl ? dataUrlToBlob(media.dataUrl, media.mimeType || 'image/png') : null);
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      objectUrlRegistry.set(evt, { url, updatedAt: media.updatedAt });
      result[evt] = url;
    }),
  );

  return result;
}

/**
 * Reads DataURLs strictly on-demand when exporting standalone OBS HTML.
 */
export async function getAllAlertMediaDataUrls(): Promise<Record<AlertEventType, string | null>> {
  const result: Record<AlertEventType, string | null> = {
    follow: null,
    gift: null,
    like: null,
    share: null,
    join: null,
    custom: null,
  };

  await Promise.all(
    ALERT_EVENT_ORDER.map(async (evt) => {
      const media = await loadAlertMediaRecord(evt);
      if (!media) return;
      if (media.dataUrl) {
        result[evt] = media.dataUrl;
      } else if (media.blob) {
        try {
          result[evt] = await blobToDataUrl(media.blob);
        } catch {
          result[evt] = null;
        }
      }
    }),
  );

  return result;
}
