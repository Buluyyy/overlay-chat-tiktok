import type {
  AnalyticsBucket,
  AnalyticsDataSource,
  AnalyticsEventRecord,
  AnalyticsSessionSummary,
  AnalyticsTimeRange,
  TikTokEventType,
} from '../types/chat';

export const ANALYTICS_HISTORY_KEY = 'layarchat_analytics_sessions_v1';
export const MAX_ANALYTICS_BUCKETS = 90; // 45 mins at 30s resolution
export const MAX_RECENT_EVENTS = 30;
export const MAX_UNIQUE_CHATTERS_TRACKED = 5000;

export interface LiveSessionAnalyticsData {
  startedAt: number;
  source: AnalyticsDataSource;
  newFollowers: number;
  baselineTotalFollowers: number | null; // only set if TikTok explicitly sends total followers
  totalLikes: number | null; // null until real like data arrives
  sessionLikesDelta: number;
  totalGifts: number;
  totalGiftCoins: number | null; // null if diamondCount is unavailable
  totalShares: number;
  chatMessages: number;
  uniqueChattersCount: number;
  peakViewers: number | null; // null until roomUser arrives
  totalEvents: number;
  buckets: AnalyticsBucket[];
  recentEvents: AnalyticsEventRecord[];
}

export function createEmptyAnalyticsState(
  source: AnalyticsDataSource = 'real',
): LiveSessionAnalyticsData {
  return {
    startedAt: Date.now(),
    source,
    newFollowers: 0,
    baselineTotalFollowers: null,
    totalLikes: null,
    sessionLikesDelta: 0,
    totalGifts: 0,
    totalGiftCoins: null,
    totalShares: 0,
    chatMessages: 0,
    uniqueChattersCount: 0,
    peakViewers: null,
    totalEvents: 0,
    buckets: [],
    recentEvents: [],
  };
}

export function getBucketTs(ts: number): number {
  // 30-second bucket resolution for responsive real-time charts
  return Math.floor(ts / 30000) * 30000;
}

export function formatBucketLabel(ts: number): string {
  return new Date(ts).toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

/**
 * Mutates a mutable analytics ref buffer in-place with strict bucket and recentEvent caps,
 * decoupling incoming high-rate TikTok packets from React re-renders.
 */
export function mutateAnalyticsInPlace(
  target: LiveSessionAnalyticsData,
  chatterSet: Set<string>,
  payload: {
    type: TikTokEventType | 'like';
    author: string;
    detail: string;
    value?: number;
    totalLikesExplicit?: number;
    viewerCount?: number;
  },
): void {
  const now = Date.now();
  const bucketTs = getBucketTs(now);

  if (payload.type === 'chat' && payload.author) {
    const key = payload.author.trim().toLowerCase();
    if (chatterSet.size < MAX_UNIQUE_CHATTERS_TRACKED) {
      chatterSet.add(key);
    }
    target.uniqueChattersCount = chatterSet.size;
  }

  let last = target.buckets[target.buckets.length - 1];
  if (!last || last.ts !== bucketTs) {
    last = {
      ts: bucketTs,
      label: formatBucketLabel(bucketTs),
      chats: 0,
      followers: 0,
      likes: 0,
      gifts: 0,
      giftCoins: 0,
      shares: 0,
      joins: 0,
      source: target.source,
    };
    target.buckets.push(last);
    if (target.buckets.length > MAX_ANALYTICS_BUCKETS) {
      target.buckets.splice(0, target.buckets.length - MAX_ANALYTICS_BUCKETS);
    }
  }

  if (payload.type === 'chat') {
    last.chats += 1;
    target.chatMessages += 1;
  } else if (payload.type === 'follow') {
    last.followers += 1;
    target.newFollowers += 1;
  } else if (payload.type === 'like') {
    const delta = payload.value || 1;
    last.likes += delta;
    target.sessionLikesDelta += delta;
    target.totalLikes =
      typeof payload.totalLikesExplicit === 'number'
        ? payload.totalLikesExplicit
        : (target.totalLikes ?? 0) + delta;
  } else if (payload.type === 'gift') {
    const coins = payload.value || 0;
    last.gifts += 1;
    last.giftCoins += coins;
    target.totalGifts += 1;
    target.totalGiftCoins = (target.totalGiftCoins ?? 0) + coins;
  } else if (payload.type === 'share') {
    last.shares += 1;
    target.totalShares += 1;
  } else if (payload.type === 'join') {
    last.joins += 1;
  }

  if (typeof payload.viewerCount === 'number') {
    target.peakViewers = Math.max(target.peakViewers ?? 0, payload.viewerCount);
  }

  target.totalEvents += 1;
  target.recentEvents.unshift({
    id: `an-${now}-${Math.random().toString(36).slice(2, 6)}`,
    ts: now,
    type: payload.type,
    author: payload.author,
    detail: payload.detail,
    value: payload.value,
    source: target.source,
  });
  if (target.recentEvents.length > MAX_RECENT_EVENTS) {
    target.recentEvents.length = MAX_RECENT_EVENTS;
  }
}

export function cloneAnalyticsSnapshot(src: LiveSessionAnalyticsData): LiveSessionAnalyticsData {
  return {
    ...src,
    buckets: src.buckets.slice(),
    recentEvents: src.recentEvents.slice(),
  };
}

export function filterBucketsByTimeRange(
  buckets: AnalyticsBucket[],
  range: AnalyticsTimeRange,
): AnalyticsBucket[] {
  if (range === 'all') return buckets;
  const now = Date.now();
  const cutoff =
    range === '1m' ? now - 60_000 : range === '5m' ? now - 300_000 : now - 900_000;
  return buckets.filter((b) => b.ts >= cutoff);
}

export function loadAnalyticsHistory(): AnalyticsSessionSummary[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(ANALYTICS_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as AnalyticsSessionSummary[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveAnalyticsSessionToHistory(summary: AnalyticsSessionSummary): AnalyticsSessionSummary[] {
  if (typeof window === 'undefined') return [];
  const existing = loadAnalyticsHistory().filter((item) => item.id !== summary.id);
  const next = [summary, ...existing].slice(0, 20);
  try {
    localStorage.setItem(ANALYTICS_HISTORY_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota errors
  }
  return next;
}

export function clearAnalyticsHistory(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(ANALYTICS_HISTORY_KEY);
  } catch {
    // Ignore storage error
  }
}

export function buildAnalyticsCsv(
  data: LiveSessionAnalyticsData,
  username: string,
  connectionStatus: string,
): string {
  const esc = (v: unknown) => {
    const str = String(v ?? '');
    if (/[",\n\r]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
    return str;
  };

  const lines: string[] = [];
  lines.push('LayarChat Studio Analytics Export');
  lines.push(`Username,${esc(username || 'Tidak diset')}`);
  lines.push(`Sumber Data,${esc(data.source === 'real' ? 'TikTok Live Real-Time' : 'Simulasi')}`);
  lines.push(`Status Koneksi,${esc(connectionStatus)}`);
  lines.push(`Mulai Sesi,${esc(new Date(data.startedAt).toISOString())}`);
  lines.push('');
  lines.push('Metrik,Nilai');
  lines.push(`Follower Baru,${data.newFollowers}`);
  lines.push(`Total Likes,${data.totalLikes ?? 'Data tidak tersedia'}`);
  lines.push(`Total Gifts,${data.totalGifts}`);
  lines.push(`Total Gift Coins,${data.totalGiftCoins ?? 'Data tidak tersedia'}`);
  lines.push(`Total Shares,${data.totalShares}`);
  lines.push(`Pesan Chat,${data.chatMessages}`);
  lines.push(`Unique Chatters,${data.uniqueChattersCount}`);
  lines.push(`Peak Viewers,${data.peakViewers ?? 'Data tidak tersedia'}`);
  lines.push(`Total Aktivitas Event,${data.totalEvents}`);
  lines.push('');
  lines.push('Timeline Bucket,Chat,Follow,Likes Delta,Gifts,Gift Coins,Shares,Joins');
  for (const b of data.buckets) {
    lines.push(
      [
        esc(b.label),
        b.chats,
        b.followers,
        b.likes,
        b.gifts,
        b.giftCoins,
        b.shares,
        b.joins,
      ].join(','),
    );
  }
  lines.push('');
  lines.push('Waktu,Tipe,Pengguna,Detail,Nilai,Sumber');
  for (const ev of data.recentEvents) {
    lines.push(
      [
        esc(new Date(ev.ts).toISOString()),
        esc(ev.type),
        esc(ev.author),
        esc(ev.detail),
        esc(ev.value ?? ''),
        esc(ev.source),
      ].join(','),
    );
  }
  return lines.join('\n');
}
