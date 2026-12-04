import React, { useMemo, useState } from 'react';
import {
  Activity,
  Archive,
  BarChart3,
  Download,
  Gem,
  Gift,
  Heart,
  History,
  MessageSquare,
  Radio,
  RotateCcw,
  Share2,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import type {
  AnalyticsBucket,
  AnalyticsDataSource,
  AnalyticsSessionSummary,
  AnalyticsTimeRange,
  TikTokConnectionState,
} from '../types/chat';
import {
  filterBucketsByTimeRange,
  type LiveSessionAnalyticsData,
} from '../utils/analyticsStore';

interface AnalyticsWorkspaceProps {
  realAnalytics: LiveSessionAnalyticsData;
  simAnalytics: LiveSessionAnalyticsData;
  connection: TikTokConnectionState;
  isSimulating: boolean;
  history: AnalyticsSessionSummary[];
  onExportCsv: (source: AnalyticsDataSource) => void;
  onResetSession: (source: AnalyticsDataSource) => void;
  onSaveSessionSnapshot: (source: AnalyticsDataSource) => void;
  onClearHistory: () => void;
}

const TIME_RANGES: { id: AnalyticsTimeRange; label: string }[] = [
  { id: '1m', label: '1 Menit' },
  { id: '5m', label: '5 Menit' },
  { id: '15m', label: '15 Menit' },
  { id: 'all', label: 'Semua' },
];

function fmtNum(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) {
    return 'Data tidak tersedia';
  }
  return new Intl.NumberFormat('id-ID').format(val);
}

function fmtDateTime(ts: number): string {
  return new Date(ts).toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

function fmtDuration(startMs: number, endMs: number): string {
  const sec = Math.max(0, Math.floor((endMs - startMs) / 1000));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
}

const MiniSeriesChart = React.memo(function MiniSeriesChart({
  title,
  subtitle,
  buckets,
  valueKey,
  secondaryKey,
  strokeColor,
  secondaryColor,
  emptyLabel,
}: {
  title: string;
  subtitle: string;
  buckets: AnalyticsBucket[];
  valueKey: keyof Pick<
    AnalyticsBucket,
    'chats' | 'followers' | 'likes' | 'gifts' | 'giftCoins' | 'shares' | 'joins'
  >;
  secondaryKey?: keyof Pick<
    AnalyticsBucket,
    'chats' | 'followers' | 'likes' | 'gifts' | 'giftCoins' | 'shares' | 'joins'
  >;
  strokeColor: string;
  secondaryColor?: string;
  emptyLabel: string;
}) {
  const points = useMemo(() => {
    const slice = buckets.slice(-18);
    const maxVal = Math.max(
      1,
      ...slice.map((b) =>
        Math.max(Number(b[valueKey] || 0), secondaryKey ? Number(b[secondaryKey] || 0) : 0),
      ),
    );
    return { slice, maxVal };
  }, [buckets, secondaryKey, valueKey]);

  const totalPrimary = points.slice.reduce((acc, b) => acc + Number(b[valueKey] || 0), 0);

  const w = 360;
  const h = 112;
  const padX = 10;
  const padY = 12;
  const innerW = w - padX * 2;
  const innerH = h - padY * 2;

  const buildPolyline = (key: typeof valueKey) => {
    if (points.slice.length === 0) return '';
    if (points.slice.length === 1) {
      const y = padY + innerH - (Number(points.slice[0][key] || 0) / points.maxVal) * innerH;
      return `${padX},${y} ${w - padX},${y}`;
    }
    return points.slice
      .map((b, i) => {
        const x = padX + (i / (points.slice.length - 1)) * innerW;
        const y = padY + innerH - (Number(b[key] || 0) / points.maxVal) * innerH;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  };

  const primaryLine = buildPolyline(valueKey);
  const secondaryLine = secondaryKey ? buildPolyline(secondaryKey) : '';

  const areaPath =
    points.slice.length > 0 && primaryLine
      ? `M ${primaryLine.split(' ')[0]} L ${primaryLine} L ${(points.slice.length === 1 ? w - padX : padX + innerW).toFixed(1)},${h - padY} L ${padX},${h - padY} Z`
      : '';

  return (
    <div className="rounded-2xl bg-[#0C0D14] border border-white/[0.08] p-4 flex flex-col justify-between">
      <div className="flex items-start justify-between gap-2 mb-3">
        <div>
          <h3 className="text-xs font-semibold text-white">{title}</h3>
          <p className="text-[11px] text-zinc-500 mt-0.5">{subtitle}</p>
        </div>
        <span className="font-mono-tabular text-xs font-semibold text-zinc-200">
          {fmtNum(totalPrimary)}
        </span>
      </div>

      {points.slice.length === 0 ? (
        <div className="h-[112px] flex items-center justify-center rounded-xl bg-white/[0.02] border border-dashed border-white/[0.07] text-[11px] text-zinc-500 px-3 text-center">
          {emptyLabel}
        </div>
      ) : (
        <div>
          <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-[112px] overflow-visible">
            <line
              x1={padX}
              y1={padY + innerH / 2}
              x2={w - padX}
              y2={padY + innerH / 2}
              stroke="rgba(255,255,255,0.06)"
              strokeDasharray="3 3"
            />
            <line
              x1={padX}
              y1={h - padY}
              x2={w - padX}
              y2={h - padY}
              stroke="rgba(255,255,255,0.09)"
            />
            {areaPath && <path d={areaPath} fill={strokeColor} fillOpacity={0.14} />}
            {secondaryLine && secondaryColor && (
              <polyline
                fill="none"
                stroke={secondaryColor}
                strokeWidth="1.8"
                strokeDasharray="4 3"
                points={secondaryLine}
              />
            )}
            <polyline
              fill="none"
              stroke={strokeColor}
              strokeWidth="2.2"
              strokeLinejoin="round"
              strokeLinecap="round"
              points={primaryLine}
            />
            {points.slice.map((b, i) => {
              const x =
                points.slice.length === 1
                  ? w / 2
                  : padX + (i / (points.slice.length - 1)) * innerW;
              const y = padY + innerH - (Number(b[valueKey] || 0) / points.maxVal) * innerH;
              return (
                <circle key={b.ts} cx={x} cy={y} r="2.7" fill={strokeColor}>
                  <title>{`${b.label}: ${b[valueKey]}`}</title>
                </circle>
              );
            })}
          </svg>
          <div className="flex items-center justify-between text-[10px] font-mono-tabular text-zinc-500 mt-1">
            <span>{points.slice[0]?.label || '-'}</span>
            <span>{points.slice[points.slice.length - 1]?.label || '-'}</span>
          </div>
        </div>
      )}
    </div>
  );
});

export const AnalyticsWorkspace: React.FC<AnalyticsWorkspaceProps> = React.memo(({
  realAnalytics,
  simAnalytics,
  connection,
  isSimulating,
  history,
  onExportCsv,
  onResetSession,
  onSaveSessionSnapshot,
  onClearHistory,
}) => {
  const [sourceTab, setSourceTab] = useState<AnalyticsDataSource>('real');
  const [timeRange, setTimeRange] = useState<AnalyticsTimeRange>('15m');

  const activeData = sourceTab === 'real' ? realAnalytics : simAnalytics;

  const filteredBuckets = useMemo(
    () => filterBucketsByTimeRange(activeData.buckets, timeRange),
    [activeData.buckets, timeRange],
  );

  const activityBars = useMemo(() => {
    const slice = filteredBuckets.slice(-14);
    const maxTotal = Math.max(
      1,
      ...slice.map((b) => b.chats + b.followers + b.gifts + b.shares),
    );
    return { slice, maxTotal };
  }, [filteredBuckets]);

  const connectionLabel =
    connection.status === 'live'
      ? `Terhubung (@${connection.username || 'live'})`
      : connection.status === 'connecting'
        ? 'Menghubungkan...'
        : connection.status === 'error'
          ? 'Error Koneksi'
          : 'Offline';

  const statusTone =
    connection.status === 'live'
      ? 'text-emerald-400'
      : connection.status === 'connecting'
        ? 'text-sky-400'
        : connection.status === 'error'
          ? 'text-rose-400'
          : 'text-zinc-400';

  return (
    <div className="flex-1 min-h-0 overflow-y-auto studio-scroll bg-[#090A0F] p-5 sm:p-7">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Top Controls Header */}
        <div className="rounded-2xl bg-[#0C0D14] border border-white/[0.08] p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="font-display text-lg font-semibold text-white">
                Live Analytics Dashboard
              </h2>
              <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${statusTone}`}>
                <Radio className="w-3.5 h-3.5" />
                <span>{connectionLabel}</span>
              </span>
            </div>
            <p className="text-xs text-zinc-400 mt-1">
              Metrik dihitung murni dari paket event TikTok Live yang diterima — data real-time dan simulasi dipisahkan secara ketat.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Data Source Selector */}
            <div className="inline-flex p-1 rounded-xl bg-white/[0.04] border border-white/[0.08]">
              <button
                type="button"
                onClick={() => setSourceTab('real')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  sourceTab === 'real'
                    ? 'bg-[#FE2C55] text-white'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Data Real-Time
              </button>
              <button
                type="button"
                onClick={() => setSourceTab('simulation')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  sourceTab === 'simulation'
                    ? 'bg-amber-500/85 text-zinc-950 font-semibold'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Data Simulasi {isSimulating ? '(Aktif)' : ''}
              </button>
            </div>

            {/* Time Range Filter */}
            <div className="inline-flex p-1 rounded-xl bg-white/[0.04] border border-white/[0.08]">
              {TIME_RANGES.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setTimeRange(r.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    timeRange === r.id
                      ? 'bg-white/15 text-white'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => onSaveSessionSnapshot(sourceTab)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-xs font-medium text-zinc-200 cursor-pointer whitespace-nowrap"
            >
              <Archive className="w-3.5 h-3.5" />
              <span>Simpan Sesi</span>
            </button>

            <button
              type="button"
              onClick={() => onExportCsv(sourceTab)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-xs font-semibold text-emerald-200 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Ekspor CSV</span>
            </button>

            <button
              type="button"
              onClick={() => onResetSession(sourceTab)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-xs font-medium text-rose-200 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Sesi</span>
            </button>
          </div>
        </div>

        {/* Source Honest Banner */}
        <div
          className={`rounded-xl px-4 py-2.5 border text-xs flex flex-wrap items-center justify-between gap-2 ${
            sourceTab === 'real'
              ? 'bg-sky-500/[0.06] border-sky-400/20 text-sky-100/90'
              : 'bg-amber-500/[0.08] border-amber-400/25 text-amber-100/90'
          }`}
        >
          <span>
            {sourceTab === 'real'
              ? 'Menampilkan data asli dari koneksi TikTok Live Connector / WebSocket. Nilai yang tidak dikirim server TikTok ditampilkan sebagai "Data tidak tersedia".'
              : 'Menampilkan metrik dari Mode Simulasi / Uji Event lokal. Tidak mencampur data live asli.'}
          </span>
          <span className="font-mono-tabular text-[11px] text-zinc-300">
            Mulai sesi: {fmtDateTime(activeData.startedAt)} · Durasi: {fmtDuration(activeData.startedAt, Date.now())}
          </span>
        </div>

        {/* 8 Core Real Metrics Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
          {[
            {
              label: 'Follower Baru (Sesi)',
              value: fmtNum(activeData.newFollowers),
              sub:
                activeData.baselineTotalFollowers !== null
                  ? `Total Akun: ${fmtNum(activeData.baselineTotalFollowers)}`
                  : 'Total pengikut akun: Data tidak tersedia',
              icon: UserPlus,
              color: 'text-sky-400',
            },
            {
              label: 'Total Likes Room',
              value: fmtNum(activeData.totalLikes),
              sub: `Delta sesi: +${fmtNum(activeData.sessionLikesDelta)}`,
              icon: Heart,
              color: 'text-pink-400',
            },
            {
              label: 'Total Gifts & Coins',
              value: `${fmtNum(activeData.totalGifts)} Gift`,
              sub:
                activeData.totalGiftCoins !== null
                  ? `${fmtNum(activeData.totalGiftCoins)} Diamond / Coins`
                  : 'Gift Coins: Data tidak tersedia',
              icon: Gift,
              color: 'text-[#FE2C55]',
            },
            {
              label: 'Total Shares',
              value: fmtNum(activeData.totalShares),
              sub: 'Event share terdeteksi',
              icon: Share2,
              color: 'text-emerald-400',
            },
            {
              label: 'Pesan Chat',
              value: fmtNum(activeData.chatMessages),
              sub: 'Komentar masuk sesi ini',
              icon: MessageSquare,
              color: 'text-indigo-300',
            },
            {
              label: 'Unique Chatters',
              value: fmtNum(activeData.uniqueChattersCount),
              sub: 'Penonton unik yang mengirim chat',
              icon: Users,
              color: 'text-cyan-300',
            },
            {
              label: 'Total Aktivitas Event',
              value: fmtNum(activeData.totalEvents),
              sub: 'Chat + Follow + Gift + Share + Join',
              icon: Activity,
              color: 'text-amber-300',
            },
            {
              label: 'Puncak Penonton',
              value: fmtNum(activeData.peakViewers),
              sub:
                activeData.peakViewers !== null
                  ? 'Berdasarkan event roomUser TikTok'
                  : 'Menunggu paket roomUser TikTok',
              icon: Gem,
              color: 'text-violet-300',
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
                className="rounded-2xl bg-[#0C0D14] border border-white/[0.08] p-4 flex flex-col justify-between"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-zinc-400">
                  <span>{card.label}</span>
                  <Icon className={`w-4 h-4 ${card.color} shrink-0`} />
                </div>
                <div className="font-mono-tabular text-lg sm:text-xl font-semibold text-white mt-2">
                  {card.value}
                </div>
                <div className="text-[11px] text-zinc-500 mt-1 truncate">{card.sub}</div>
              </div>
            );
          })}
        </div>

        {/* 6 Visual Charts Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {/* Chart 1: Live Activity Multi-bar */}
          <div className="rounded-2xl bg-[#0C0D14] border border-white/[0.08] p-4 flex flex-col justify-between">
            <div className="flex items-start justify-between gap-2 mb-3">
              <div>
                <h3 className="text-xs font-semibold text-white flex items-center gap-1.5">
                  <BarChart3 className="w-3.5 h-3.5 text-[#FE2C55]" />
                  <span>Live Activity (Per 30 Detik)</span>
                </h3>
                <p className="text-[11px] text-zinc-500 mt-0.5">
                  Gabungan chat, follow, gift, &amp; share
                </p>
              </div>
              <span className="font-mono-tabular text-xs font-semibold text-zinc-200">
                {fmtNum(activityBars.slice.reduce((a, b) => a + b.chats + b.followers + b.gifts + b.shares, 0))}
              </span>
            </div>

            {activityBars.slice.length === 0 ? (
              <div className="h-[112px] flex items-center justify-center rounded-xl bg-white/[0.02] border border-dashed border-white/[0.07] text-[11px] text-zinc-500">
                Belum ada aktivitas pada rentang waktu ini
              </div>
            ) : (
              <div>
                <div className="h-[112px] flex items-end gap-1.5 pt-2 pb-1 px-1 border-b border-white/[0.08]">
                  {activityBars.slice.map((b) => {
                    const total = b.chats + b.followers + b.gifts + b.shares;
                    const pct = Math.max(6, Math.round((total / activityBars.maxTotal) * 100));
                    return (
                      <div
                        key={b.ts}
                        title={`${b.label} — Chat:${b.chats} Follow:${b.followers} Gift:${b.gifts} Share:${b.shares}`}
                        className="flex-1 flex flex-col justify-end h-full group"
                      >
                        <div
                          style={{ height: `${pct}%` }}
                          className="w-full rounded-t bg-gradient-to-t from-[#FE2C55]/75 to-sky-400/80 transition-all group-hover:brightness-125"
                        />
                      </div>
                    );
                  })}
                </div>
                <div className="flex items-center justify-between text-[10px] font-mono-tabular text-zinc-500 mt-1">
                  <span>{activityBars.slice[0]?.label || '-'}</span>
                  <span>{activityBars.slice[activityBars.slice.length - 1]?.label || '-'}</span>
                </div>
              </div>
            )}
          </div>

          <MiniSeriesChart
            title="Follower Growth"
            subtitle="Follower baru per interval"
            buckets={filteredBuckets}
            valueKey="followers"
            strokeColor="#38BDF8"
            emptyLabel="Belum ada event follower tercatat"
          />

          <MiniSeriesChart
            title="Likes Activity"
            subtitle="Pertambahan likes per interval"
            buckets={filteredBuckets}
            valueKey="likes"
            strokeColor="#EC4899"
            emptyLabel="Belum ada event like tercatat"
          />

          <MiniSeriesChart
            title="Gift & Diamond Activity"
            subtitle="Jumlah gift (solid) vs coins (putus)"
            buckets={filteredBuckets}
            valueKey="gifts"
            secondaryKey="giftCoins"
            strokeColor="#FE2C55"
            secondaryColor="#FBBF24"
            emptyLabel="Belum ada event gift tercatat"
          />

          <MiniSeriesChart
            title="Chat Activity"
            subtitle="Volume pesan chat masuk"
            buckets={filteredBuckets}
            valueKey="chats"
            strokeColor="#25F4EE"
            emptyLabel="Belum ada pesan chat tercatat"
          />

          <MiniSeriesChart
            title="Share & Join Activity"
            subtitle="Share (solid) & Join (putus)"
            buckets={filteredBuckets}
            valueKey="shares"
            secondaryKey="joins"
            strokeColor="#10B981"
            secondaryColor="#94A3B8"
            emptyLabel="Belum ada event share/join tercatat"
          />
        </div>

        {/* Recent Events + Session History */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Recent Events Feed */}
          <div className="rounded-2xl bg-[#0C0D14] border border-white/[0.08] p-5 flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-white">Recent Events Summary</h3>
              <span className="font-mono-tabular text-xs text-zinc-400">
                {activeData.recentEvents.length} terbaru
              </span>
            </div>

            {activeData.recentEvents.length === 0 ? (
              <div className="py-12 text-center text-xs text-zinc-500">
                Belum ada event yang tercatat pada sumber {sourceTab === 'real' ? 'TikTok Live' : 'Simulasi'}.
              </div>
            ) : (
              <div className="space-y-1.5 max-h-[300px] overflow-y-auto studio-scroll pr-1">
                {activeData.recentEvents.slice(0, 40).map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-white/[0.025] border border-white/[0.05] text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <span className="font-semibold text-zinc-200">{ev.author}</span>
                      <span className="text-zinc-500 mx-1.5">·</span>
                      <span className="text-zinc-400 truncate">{ev.detail}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 font-mono-tabular text-[11px]">
                      {ev.value !== undefined && ev.value > 0 && (
                        <span className="text-amber-300 font-semibold">+{ev.value}</span>
                      )}
                      <span className="text-zinc-500 uppercase">{ev.type}</span>
                      <span className="text-zinc-500">
                        {new Date(ev.ts).toLocaleTimeString('id-ID', {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                          hour12: false,
                        })}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Session History */}
          <div className="rounded-2xl bg-[#0C0D14] border border-white/[0.08] p-5 flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <History className="w-4 h-4 text-sky-400" />
                <span>Riwayat Sesi Live ({history.length})</span>
              </h3>
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={onClearHistory}
                  className="inline-flex items-center gap-1 text-xs text-rose-300 hover:text-rose-200 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus Riwayat</span>
                </button>
              )}
            </div>

            {history.length === 0 ? (
              <div className="py-12 text-center text-xs text-zinc-500">
                Belum ada sesi tersimpan. Klik &ldquo;Simpan Sesi&rdquo; atau sesi akan otomatis tersimpan saat koneksi ditutup.
              </div>
            ) : (
              <div className="space-y-2 max-h-[300px] overflow-y-auto studio-scroll pr-1">
                {history.map((s) => (
                  <div
                    key={s.id}
                    className="p-3 rounded-xl bg-white/[0.025] border border-white/[0.06] space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-white">
                        {s.username ? `@${s.username}` : 'Tanpa Username'} ·{' '}
                        <span className={s.source === 'real' ? 'text-emerald-300' : 'text-amber-300'}>
                          {s.source === 'real' ? 'Real-Time' : 'Simulasi'}
                        </span>
                      </span>
                      <span className="font-mono-tabular text-[11px] text-zinc-400">
                        Durasi {fmtDuration(s.startedAt, s.endedAt)}
                      </span>
                    </div>
                    <div className="text-[11px] text-zinc-400 font-mono-tabular flex flex-wrap gap-x-3 gap-y-0.5">
                      <span>Chat: {fmtNum(s.chatMessages)}</span>
                      <span>Chatter: {fmtNum(s.uniqueChatters)}</span>
                      <span>Follow: +{fmtNum(s.newFollowers)}</span>
                      <span>Gift: {fmtNum(s.totalGifts)}</span>
                      <span>Coins: {s.totalGiftCoins ?? 'N/A'}</span>
                      <span>Likes: {s.totalLikes ?? 'N/A'}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
});
