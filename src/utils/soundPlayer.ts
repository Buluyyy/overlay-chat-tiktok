import type { AudioChannelConfig, AudioChannelId, AudioMixerConfig } from '../types/chat';

export type SoundSlot = AudioChannelId;

export interface StoredCustomSound {
  slot: SoundSlot;
  name: string;
  mimeType?: string;
  blob?: Blob;
  dataUrl?: string; // Legacy compatibility only; new saves store Blob to minimize RAM
  updatedAt: number;
}

export interface CustomSoundMetadata {
  slot: SoundSlot;
  name: string;
  updatedAt: number;
}

const DB_NAME = 'layarchat_sounds_db';
const DB_VERSION = 1;
const STORE_NAME = 'sounds';
const MAX_AUDIO_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_DECODED_BUFFERS = 4;
const MAX_EVENT_DEDUPE = 120;
export const AUDIO_MIXER_STORAGE_KEY = 'layarchat_audio_mixer_v1';

export const AUDIO_CHANNEL_ORDER: AudioChannelId[] = [
  'gift',
  'follow',
  'like',
  'share',
  'alert',
  'notification',
];

export const DEFAULT_AUDIO_MIXER_CONFIG: AudioMixerConfig = {
  masterVolume: 90,
  masterMuted: false,
  preventOverlap: true,
  maxConcurrent: 3,
  channels: {
    gift: {
      id: 'gift',
      label: 'Gift Sound',
      description: 'Suara saat penonton mengirim gift / diamond',
      enabled: true,
      muted: false,
      volume: 85,
      customFileName: '',
      cooldownMs: 250,
    },
    follow: {
      id: 'follow',
      label: 'Follow Sound',
      description: 'Suara saat ada pengikut baru',
      enabled: true,
      muted: false,
      volume: 80,
      customFileName: '',
      cooldownMs: 300,
    },
    like: {
      id: 'like',
      label: 'Like Sound',
      description: 'Suara saat milestone like tercapai',
      enabled: true,
      muted: false,
      volume: 65,
      customFileName: '',
      cooldownMs: 1200,
    },
    share: {
      id: 'share',
      label: 'Share Sound',
      description: 'Suara saat siaran dibagikan',
      enabled: true,
      muted: false,
      volume: 70,
      customFileName: '',
      cooldownMs: 500,
    },
    alert: {
      id: 'alert',
      label: 'Alert Sound',
      description: 'Suara khusus untuk Custom Live Alert',
      enabled: true,
      muted: false,
      volume: 85,
      customFileName: '',
      cooldownMs: 300,
    },
    notification: {
      id: 'notification',
      label: 'Notification Sound',
      description: 'Suara lembut untuk penonton join / notif sistem',
      enabled: false,
      muted: false,
      volume: 45,
      customFileName: '',
      cooldownMs: 1500,
    },
  },
};

export function loadAudioMixerConfig(): AudioMixerConfig {
  if (typeof window === 'undefined') return DEFAULT_AUDIO_MIXER_CONFIG;
  try {
    const raw = localStorage.getItem(AUDIO_MIXER_STORAGE_KEY);
    if (!raw) return DEFAULT_AUDIO_MIXER_CONFIG;
    const parsed = JSON.parse(raw) as Partial<AudioMixerConfig>;
    const channels = { ...DEFAULT_AUDIO_MIXER_CONFIG.channels };
    for (const id of AUDIO_CHANNEL_ORDER) {
      if (parsed.channels?.[id]) {
        channels[id] = {
          ...DEFAULT_AUDIO_MIXER_CONFIG.channels[id],
          ...parsed.channels[id],
          id,
        };
      }
    }
    return {
      masterVolume:
        typeof parsed.masterVolume === 'number'
          ? Math.min(100, Math.max(0, parsed.masterVolume))
          : DEFAULT_AUDIO_MIXER_CONFIG.masterVolume,
      masterMuted: Boolean(parsed.masterMuted),
      preventOverlap:
        typeof parsed.preventOverlap === 'boolean'
          ? parsed.preventOverlap
          : DEFAULT_AUDIO_MIXER_CONFIG.preventOverlap,
      maxConcurrent:
        typeof parsed.maxConcurrent === 'number'
          ? Math.min(8, Math.max(1, parsed.maxConcurrent))
          : DEFAULT_AUDIO_MIXER_CONFIG.maxConcurrent,
      channels,
    };
  } catch {
    return DEFAULT_AUDIO_MIXER_CONFIG;
  }
}

export function saveAudioMixerConfig(config: AudioMixerConfig): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(AUDIO_MIXER_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
}

// LRU-bounded decoded AudioBuffer cache (no raw multi-MB base64 strings kept in JS memory)
const soundMetaCache = new Map<SoundSlot, CustomSoundMetadata | null>();
const decodedBufferCache = new Map<string, AudioBuffer>();
const lastPlayedAt = new Map<SoundSlot, number>();
const playedEventIds = new Map<string, number>();
const activeChannelPlays = new Map<SoundSlot, number>();
const channelActivityDecay = new Map<SoundSlot, number>();

let sharedAudioCtx: AudioContext | null = null;
let masterGainNode: GainNode | null = null;
const channelAnalysers = new Map<SoundSlot, AnalyserNode>();
const channelAnalyserData = new Map<SoundSlot, Uint8Array<ArrayBuffer>>();
const activeBufferSources = new Set<AudioBufferSourceNode>();
const activityListeners = new Set<() => void>();

function notifyAudioActivity(): void {
  for (const cb of activityListeners) {
    try {
      cb();
    } catch {
      // Ignore listener error
    }
  }
}

export function subscribeAudioActivity(cb: () => void): () => void {
  activityListeners.add(cb);
  return () => {
    activityListeners.delete(cb);
  };
}

export function hasActiveAudioPlayback(): boolean {
  if (activeBufferSources.size > 0) return true;
  const now = Date.now();
  for (const endAt of channelActivityDecay.values()) {
    if (endAt > now) return true;
  }
  return false;
}

export function getAudioRuntimeStatus(): {
  contextState: AudioContextState | 'uninitialized';
  activeSources: number;
  cachedBuffers: number;
  maxCachedBuffers: number;
} {
  return {
    contextState: sharedAudioCtx ? sharedAudioCtx.state : 'uninitialized',
    activeSources: activeBufferSources.size,
    cachedBuffers: decodedBufferCache.size,
    maxCachedBuffers: MAX_DECODED_BUFFERS,
  };
}

export function pruneAudioCaches(): void {
  decodedBufferCache.clear();
  playedEventIds.clear();
  const now = Date.now();
  for (const [slot, endAt] of activeChannelPlays.entries()) {
    if (endAt <= now) activeChannelPlays.delete(slot);
  }
  for (const [slot, endAt] of channelActivityDecay.entries()) {
    if (endAt <= now) channelActivityDecay.delete(slot);
  }
}

function setDecodedBufferLru(key: string, buffer: AudioBuffer): void {
  if (decodedBufferCache.has(key)) {
    decodedBufferCache.delete(key);
  }
  decodedBufferCache.set(key, buffer);
  while (decodedBufferCache.size > MAX_DECODED_BUFFERS) {
    const oldestKey = decodedBufferCache.keys().next().value;
    if (!oldestKey) break;
    decodedBufferCache.delete(oldestKey);
  }
}

function openSoundsDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB tidak tersedia di browser ini.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'slot' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Gagal membuka penyimpanan audio.'));
  });
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
    masterGainNode = sharedAudioCtx.createGain();
    masterGainNode.connect(sharedAudioCtx.destination);
  }
  return sharedAudioCtx;
}

function getChannelAnalyser(ctx: AudioContext, slot: SoundSlot): AnalyserNode {
  let analyser = channelAnalysers.get(slot);
  if (!analyser) {
    analyser = ctx.createAnalyser();
    analyser.fftSize = 128;
    analyser.smoothingTimeConstant = 0.72;
    if (masterGainNode) {
      analyser.connect(masterGainNode);
    } else {
      analyser.connect(ctx.destination);
    }
    channelAnalysers.set(slot, analyser);
    channelAnalyserData.set(slot, new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount)));
  }
  return analyser;
}

export function getChannelActivityLevel(slot: SoundSlot): number {
  const analyser = channelAnalysers.get(slot);
  const buf = channelAnalyserData.get(slot);
  let level = 0;
  if (analyser && buf && hasActiveAudioPlayback()) {
    analyser.getByteTimeDomainData(buf);
    let maxDev = 0;
    for (let i = 0; i < buf.length; i++) {
      const dev = Math.abs(buf[i] - 128) / 128;
      if (dev > maxDev) maxDev = dev;
    }
    level = Math.min(1, maxDev * 2.6);
  }
  const decay = channelActivityDecay.get(slot) || 0;
  const now = Date.now();
  if (decay > now) {
    const fallbackLevel = Math.min(1, (decay - now) / 650);
    return Math.max(level, fallbackLevel * 0.65);
  }
  return level;
}

export function getAllChannelActivityLevels(): Record<AudioChannelId, number> {
  return {
    gift: getChannelActivityLevel('gift'),
    follow: getChannelActivityLevel('follow'),
    like: getChannelActivityLevel('like'),
    share: getChannelActivityLevel('share'),
    alert: getChannelActivityLevel('alert'),
    notification: getChannelActivityLevel('notification'),
  };
}

export function unlockAudioPlayback(): void {
  const ctx = getAudioContext();
  if (ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
}

function isSupportedAudioFile(file: File): boolean {
  if (file.type && file.type.startsWith('audio/')) return true;
  return /\.(mp3|wav|ogg|m4a|aac|webm|flac|opus)$/i.test(file.name);
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Gagal membaca file audio.'));
    };
    reader.onerror = () => reject(new Error('Gagal membaca file audio.'));
    reader.readAsDataURL(blob);
  });
}

function dataUrlToArrayBuffer(dataUrl: string): ArrayBuffer {
  const commaIdx = dataUrl.indexOf(',');
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export async function saveCustomSound(
  slot: SoundSlot,
  file: File,
): Promise<CustomSoundMetadata> {
  if (!isSupportedAudioFile(file)) {
    throw new Error('Format file harus berupa audio (MP3, WAV, OGG, M4A, AAC, atau WebM).');
  }
  if (file.size > MAX_AUDIO_BYTES) {
    throw new Error('Ukuran file audio maksimal 10 MB.');
  }

  const updatedAt = Date.now();
  const record: StoredCustomSound = {
    slot,
    name: file.name,
    mimeType: file.type || 'audio/mpeg',
    blob: file,
    updatedAt,
  };

  const meta: CustomSoundMetadata = { slot, name: file.name, updatedAt };
  soundMetaCache.set(slot, meta);
  for (const key of decodedBufferCache.keys()) {
    if (key.startsWith(`${slot}:`)) decodedBufferCache.delete(key);
  }

  try {
    const db = await openSoundsDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Gagal menyimpan file audio.'));
    });
    db.close();
  } catch (err) {
    console.warn('IndexedDB sound save warning:', err);
  }

  return meta;
}

export async function loadCustomSoundRecord(slot: SoundSlot): Promise<StoredCustomSound | null> {
  try {
    const db = await openSoundsDb();
    const record = await new Promise<StoredCustomSound | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(slot);
      req.onsuccess = () => resolve((req.result as StoredCustomSound | undefined) ?? null);
      req.onerror = () => reject(req.error || new Error('Gagal membaca audio tersimpan.'));
    });
    db.close();
    soundMetaCache.set(
      slot,
      record ? { slot, name: record.name, updatedAt: record.updatedAt } : null,
    );
    return record;
  } catch {
    soundMetaCache.set(slot, null);
    return null;
  }
}

export async function deleteCustomSound(slot: SoundSlot): Promise<void> {
  soundMetaCache.set(slot, null);
  for (const key of decodedBufferCache.keys()) {
    if (key.startsWith(`${slot}:`)) decodedBufferCache.delete(key);
  }
  try {
    const db = await openSoundsDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(slot);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Gagal menghapus audio.'));
    });
    db.close();
  } catch {
    // Ignore IndexedDB errors on cleanup
  }
}

/**
 * Lightweight startup scan: returns only { slot, name, updatedAt } metadata
 * without retaining large binary audio Blobs or DataURLs in JS memory.
 */
export async function listCustomSoundMetadata(): Promise<
  Record<AudioChannelId, CustomSoundMetadata | null>
> {
  const result: Record<AudioChannelId, CustomSoundMetadata | null> = {
    gift: null,
    follow: null,
    like: null,
    share: null,
    alert: null,
    notification: null,
  };
  try {
    const db = await openSoundsDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (cursor) {
          const val = cursor.value as StoredCustomSound;
          if (val && val.slot && AUDIO_CHANNEL_ORDER.includes(val.slot)) {
            const meta: CustomSoundMetadata = {
              slot: val.slot,
              name: val.name,
              updatedAt: val.updatedAt,
            };
            result[val.slot] = meta;
            soundMetaCache.set(val.slot, meta);
          }
          cursor.continue();
        } else {
          resolve();
        }
      };
      req.onerror = () => reject(req.error);
    });
    db.close();
  } catch {
    // Ignore metadata read errors
  }
  return result;
}

/**
 * On-demand export helper: converts stored Blobs to DataURLs ONLY when exporting standalone HTML.
 */
export async function getAllStoredSoundDataUrls(): Promise<{
  followDataUrl: string | null;
  giftDataUrl: string | null;
  channels: Record<AudioChannelId, string | null>;
}> {
  const channels: Record<AudioChannelId, string | null> = {
    gift: null,
    follow: null,
    like: null,
    share: null,
    alert: null,
    notification: null,
  };

  await Promise.all(
    AUDIO_CHANNEL_ORDER.map(async (slot) => {
      const rec = await loadCustomSoundRecord(slot);
      if (!rec) return;
      if (rec.dataUrl) {
        channels[slot] = rec.dataUrl;
      } else if (rec.blob) {
        try {
          channels[slot] = await blobToDataUrl(rec.blob);
        } catch {
          channels[slot] = null;
        }
      }
    }),
  );

  return {
    followDataUrl: channels.follow,
    giftDataUrl: channels.gift,
    channels,
  };
}

const CHANNEL_CHIME_NOTES: Record<
  SoundSlot,
  { type: OscillatorType; notes: { freq: number; start: number; dur: number }[] }
> = {
  follow: {
    type: 'sine',
    notes: [
      { freq: 587.33, start: 0, dur: 0.14 },
      { freq: 880.0, start: 0.09, dur: 0.22 },
    ],
  },
  gift: {
    type: 'triangle',
    notes: [
      { freq: 523.25, start: 0, dur: 0.12 },
      { freq: 659.25, start: 0.07, dur: 0.12 },
      { freq: 783.99, start: 0.14, dur: 0.14 },
      { freq: 1046.5, start: 0.21, dur: 0.28 },
    ],
  },
  like: {
    type: 'sine',
    notes: [
      { freq: 698.46, start: 0, dur: 0.1 },
      { freq: 987.77, start: 0.08, dur: 0.18 },
    ],
  },
  share: {
    type: 'triangle',
    notes: [
      { freq: 440, start: 0, dur: 0.11 },
      { freq: 659.25, start: 0.08, dur: 0.14 },
      { freq: 880, start: 0.16, dur: 0.2 },
    ],
  },
  alert: {
    type: 'sawtooth',
    notes: [
      { freq: 587.33, start: 0, dur: 0.11 },
      { freq: 783.99, start: 0.09, dur: 0.14 },
      { freq: 1174.66, start: 0.18, dur: 0.26 },
    ],
  },
  notification: {
    type: 'sine',
    notes: [
      { freq: 523.25, start: 0, dur: 0.11 },
      { freq: 659.25, start: 0.09, dur: 0.15 },
    ],
  },
};

function playDefaultChime(slot: SoundSlot, volume: number): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }

  const now = ctx.currentTime;
  const analyser = getChannelAnalyser(ctx, slot);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(Math.max(0.001, Math.min(volume, 1)) * 0.28, now);
  gain.connect(analyser);

  const preset = CHANNEL_CHIME_NOTES[slot] || CHANNEL_CHIME_NOTES.notification;

  preset.notes.forEach((n, idx) => {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = preset.type;
    osc.frequency.setValueAtTime(n.freq, now + n.start);

    env.gain.setValueAtTime(0.001, now + n.start);
    env.gain.exponentialRampToValueAtTime(1, now + n.start + 0.02);
    env.gain.exponentialRampToValueAtTime(0.001, now + n.start + n.dur);

    osc.connect(env);
    env.connect(gain);
    osc.onended = () => {
      try {
        osc.disconnect();
        env.disconnect();
        if (idx === preset.notes.length - 1) gain.disconnect();
      } catch {
        // Ignore disconnect error
      }
    };
    osc.start(now + n.start);
    osc.stop(now + n.start + n.dur + 0.02);
  });

  channelActivityDecay.set(slot, Date.now() + 550);
  notifyAudioActivity();
}

export async function playAlertSound(
  slot: SoundSlot,
  volume: number,
  options?: {
    bypassThrottle?: boolean;
    eventId?: string;
    mixerConfig?: AudioMixerConfig;
  },
): Promise<void> {
  // Event deduplication (prevents duplicate sound from Electron BroadcastChannel sync or repeat packets)
  if (options?.eventId) {
    const now = Date.now();
    if (playedEventIds.has(options.eventId)) return;
    playedEventIds.set(options.eventId, now);
    while (playedEventIds.size > MAX_EVENT_DEDUPE) {
      const oldest = playedEventIds.keys().next().value;
      if (!oldest) break;
      playedEventIds.delete(oldest);
    }
  }

  const mixer = options?.mixerConfig;
  let effectiveVol = Math.max(0, Math.min(Number.isFinite(volume) ? volume : 0.8, 1));
  let cooldownMs = 140;

  if (mixer) {
    if (mixer.masterMuted && !options?.bypassThrottle) return;
    const ch: AudioChannelConfig | undefined = mixer.channels[slot];
    if (ch) {
      if (!options?.bypassThrottle && (!ch.enabled || ch.muted)) return;
      const chVol = Math.max(0, Math.min(ch.volume / 100, 1));
      const masterVol = Math.max(0, Math.min(mixer.masterVolume / 100, 1));
      effectiveVol = options?.bypassThrottle ? Math.max(0.15, chVol * masterVol) : chVol * masterVol;
      cooldownMs = Math.max(120, ch.cooldownMs || 250);
    }
    if (mixer.preventOverlap && !options?.bypassThrottle) {
      if (activeBufferSources.size >= (mixer.maxConcurrent || 3)) {
        return;
      }
      const prevEnd = activeChannelPlays.get(slot) || 0;
      if (Date.now() < prevEnd) {
        return;
      }
    }
  }

  if (effectiveVol <= 0.005) return;

  const now = Date.now();
  const prev = lastPlayedAt.get(slot) ?? 0;
  if (!options?.bypassThrottle && now - prev < cooldownMs) {
    return;
  }
  lastPlayedAt.set(slot, now);

  unlockAudioPlayback();

  // Check if metadata indicates a custom sound exists (skip IndexedDB round-trip when none exists)
  const cachedMeta = soundMetaCache.get(slot);
  if (cachedMeta === null) {
    playDefaultChime(slot, effectiveVol);
    return;
  }

  // Fast path: if decoded AudioBuffer is already in LRU cache for known updatedAt, play immediately without IDB read
  const ctx = getAudioContext();
  if (ctx && cachedMeta) {
    const fastKey = `${slot}:${cachedMeta.updatedAt}`;
    const fastBuf = decodedBufferCache.get(fastKey);
    if (fastBuf) {
      setDecodedBufferLru(fastKey, fastBuf);
      startDecodedBuffer(ctx, slot, fastBuf, effectiveVol);
      return;
    }
  }

  const stored = await loadCustomSoundRecord(slot);
  if (stored && (stored.blob || stored.dataUrl)) {
    if (ctx) {
      try {
        if (ctx.state === 'suspended') await ctx.resume();
        const cacheKey = `${slot}:${stored.updatedAt}`;
        let audioBuffer = decodedBufferCache.get(cacheKey);
        if (!audioBuffer) {
          const ab = stored.blob
            ? await stored.blob.arrayBuffer()
            : dataUrlToArrayBuffer(stored.dataUrl!);
          audioBuffer = await ctx.decodeAudioData(ab);
          setDecodedBufferLru(cacheKey, audioBuffer);
        }
        startDecodedBuffer(ctx, slot, audioBuffer, effectiveVol);
        return;
      } catch {
        // Fall through to HTMLAudioElement fallback
      }
    }

    // Fallback via revocable Object URL if WebAudio decode fails
    let tempUrl = '';
    try {
      const fallbackUrl = stored.blob
        ? (tempUrl = URL.createObjectURL(stored.blob))
        : stored.dataUrl!;
      const audio = new Audio(fallbackUrl);
      audio.volume = effectiveVol;
      audio.onended = () => {
        if (tempUrl) URL.revokeObjectURL(tempUrl);
      };
      channelActivityDecay.set(slot, Date.now() + 800);
      notifyAudioActivity();
      await audio.play();
      return;
    } catch {
      if (tempUrl) URL.revokeObjectURL(tempUrl);
      return;
    }
  }

  playDefaultChime(slot, effectiveVol);
}

function startDecodedBuffer(
  ctx: AudioContext,
  slot: SoundSlot,
  audioBuffer: AudioBuffer,
  effectiveVol: number,
): void {
  const source = ctx.createBufferSource();
  source.buffer = audioBuffer;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(effectiveVol, ctx.currentTime);
  const analyser = getChannelAnalyser(ctx, slot);
  source.connect(gain);
  gain.connect(analyser);

  activeBufferSources.add(source);
  const durMs = Math.min(8000, Math.max(300, Math.round(audioBuffer.duration * 1000)));
  activeChannelPlays.set(slot, Date.now() + Math.min(durMs, 1500));
  channelActivityDecay.set(slot, Date.now() + Math.min(durMs, 2500));
  notifyAudioActivity();

  source.onended = () => {
    activeBufferSources.delete(source);
    try {
      source.disconnect();
      gain.disconnect();
    } catch {
      // Ignore disconnect errors
    }
  };
  source.start(0);
}
