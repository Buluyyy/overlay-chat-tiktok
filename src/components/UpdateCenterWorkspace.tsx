import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileText,
  Globe,
  Info,
  Loader2,
  RefreshCw,
  RotateCw,
  ShieldCheck,
} from 'lucide-react';
import type { ElectronUpdaterState } from '../types/chat';

interface UpdateCenterWorkspaceProps {
  updaterState: ElectronUpdaterState;
  isElectron: boolean;
  onCheckForUpdates: () => Promise<void>;
  onDownloadUpdate: () => Promise<void>;
  onInstallUpdate: () => Promise<void>;
  onSaveFeedUrl: (url: string) => Promise<void>;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const UpdateCenterWorkspace: React.FC<UpdateCenterWorkspaceProps> = ({
  updaterState,
  isElectron,
  onCheckForUpdates,
  onDownloadUpdate,
  onInstallUpdate,
  onSaveFeedUrl,
}) => {
  const [feedInput, setFeedInput] = useState(updaterState.feedUrl || '');
  const [confirmDownload, setConfirmDownload] = useState(false);
  const [confirmInstall, setConfirmInstall] = useState(false);

  useEffect(() => {
    setFeedInput(updaterState.feedUrl || '');
  }, [updaterState.feedUrl]);

  const statusMeta = (() => {
    switch (updaterState.status) {
      case 'checking':
        return {
          label: 'Memeriksa pembaruan...',
          tone: 'text-sky-300',
          icon: Loader2,
          spin: true,
        };
      case 'available':
        return {
          label: `Versi baru tersedia (v${updaterState.latestVersion || 'terbaru'})`,
          tone: 'text-emerald-300',
          icon: Download,
          spin: false,
        };
      case 'not-available':
        return {
          label: 'Aplikasi sudah menggunakan versi terbaru',
          tone: 'text-emerald-300',
          icon: CheckCircle2,
          spin: false,
        };
      case 'downloading':
        return {
          label: `Mengunduh pembaruan (${updaterState.progressPercent}%)`,
          tone: 'text-sky-300',
          icon: Loader2,
          spin: true,
        };
      case 'downloaded':
        return {
          label: 'Pembaruan siap dipasang (Restart aplikasi)',
          tone: 'text-emerald-300',
          icon: CheckCircle2,
          spin: false,
        };
      case 'error':
        return {
          label: 'Terjadi kesalahan saat memeriksa pembaruan',
          tone: 'text-rose-300',
          icon: AlertCircle,
          spin: false,
        };
      case 'unconfigured':
        return {
          label: 'Server release belum dikonfigurasi / mode web',
          tone: 'text-amber-300',
          icon: Info,
          spin: false,
        };
      case 'idle':
      default:
        return {
          label: 'Siap memeriksa pembaruan',
          tone: 'text-zinc-300',
          icon: RefreshCw,
          spin: false,
        };
    }
  })();

  const StatusIcon = statusMeta.icon;

  return (
    <div className="flex-1 min-h-0 overflow-y-auto studio-scroll bg-[#090A0F] p-5 sm:p-7">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Top Update Header */}
        <div className="rounded-2xl bg-[#0C0D14] border border-white/[0.08] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-white/[0.04] border border-white/[0.09] flex items-center justify-center shrink-0">
              <StatusIcon
                className={`w-5 h-5 ${statusMeta.tone} ${statusMeta.spin ? 'animate-spin' : ''}`}
              />
            </div>
            <div>
              <h2 className="font-display text-lg font-semibold text-white">
                Update Center (Desktop Electron)
              </h2>
              <p className={`text-xs font-medium mt-0.5 ${statusMeta.tone}`}>{statusMeta.label}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onCheckForUpdates}
              disabled={updaterState.status === 'checking' || updaterState.status === 'downloading'}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.1] text-xs font-semibold text-white disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${updaterState.status === 'checking' ? 'animate-spin' : ''}`}
              />
              <span>Check for Updates</span>
            </button>

            {updaterState.status === 'available' && !confirmDownload && (
              <button
                type="button"
                onClick={() => setConfirmDownload(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FE2C55] hover:bg-[#E11D48] text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Update</span>
              </button>
            )}

            {updaterState.status === 'downloaded' && !confirmInstall && (
              <button
                type="button"
                onClick={() => setConfirmInstall(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-semibold text-zinc-950 cursor-pointer whitespace-nowrap"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>Install &amp; Restart</span>
              </button>
            )}
          </div>
        </div>

        {/* Browser Preview Fallback Notice */}
        {!isElectron && (
          <div className="rounded-xl p-4 bg-amber-500/[0.07] border border-amber-400/25 text-xs text-amber-100/90 leading-relaxed">
            Anda sedang membuka LayarChat Studio di <span className="font-semibold">mode Web Browser</span>. Auto-update <span className="font-mono-tabular">electron-updater</span> bekerja saat aplikasi dijalankan sebagai aplikasi Desktop Windows (<span className="font-mono-tabular">LayarChat-Overlay.exe</span>). Konfigurasi server release tetap dapat disiapkan melalui panduan <span className="font-mono-tabular">RELEASE_GUIDE.md</span>.
          </div>
        )}

        {/* User Confirmation Dialogs (Explicit Consent Required) */}
        {confirmDownload && updaterState.status === 'available' && (
          <div className="rounded-2xl bg-sky-500/[0.08] border border-sky-400/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-sky-100">
              <div className="font-semibold text-sm text-white">
                Konfirmasi Unduh Pembaruan v{updaterState.latestVersion}
              </div>
              <p className="text-sky-100/80 mt-0.5">
                Paket installer resmi akan diunduh dari server HTTPS. Pengaturan overlay, tema, audio mixer, dan live alerts di <span className="font-mono-tabular">userData</span> tetap aman.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmDownload(false)}
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs text-white cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  setConfirmDownload(false);
                  await onDownloadUpdate();
                }}
                className="px-3.5 py-1.5 rounded-lg bg-[#FE2C55] hover:bg-[#E11D48] text-xs font-semibold text-white cursor-pointer"
              >
                Ya, Unduh Sekarang
              </button>
            </div>
          </div>
        )}

        {confirmInstall && updaterState.status === 'downloaded' && (
          <div className="rounded-2xl bg-emerald-500/[0.09] border border-emerald-400/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-emerald-100">
              <div className="font-semibold text-sm text-white">
                Konfirmasi Install &amp; Restart Aplikasi
              </div>
              <p className="text-emerald-100/80 mt-0.5">
                Aplikasi akan ditutup sementara untuk menerapkan pembaruan. Pastikan Anda tidak sedang merekam/live menggunakan jendela overlay desktop.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmInstall(false)}
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs text-white cursor-pointer"
              >
                Nanti Saja
              </button>
              <button
                type="button"
                onClick={async () => {
                  setConfirmInstall(false);
                  await onInstallUpdate();
                }}
                className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-xs font-semibold text-zinc-950 cursor-pointer"
              >
                Install &amp; Restart
              </button>
            </div>
          </div>
        )}

        {/* Version Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl bg-[#0C0D14] border border-white/[0.08] p-4">
            <div className="text-xs text-zinc-400">Versi Terpasang</div>
            <div className="font-mono-tabular text-xl font-semibold text-white mt-1.5">
              v{updaterState.currentVersion || '1.0.0'}
            </div>
            <div className="text-[11px] text-zinc-500 mt-1">
              {isElectron
                ? updaterState.isPackaged
                  ? 'Packaged Desktop (.exe)'
                  : 'Electron Development Mode'
                : 'Web Studio Mode'}
            </div>
          </div>

          <div className="rounded-2xl bg-[#0C0D14] border border-white/[0.08] p-4">
            <div className="text-xs text-zinc-400">Versi Terbaru (Server)</div>
            <div className="font-mono-tabular text-xl font-semibold text-white mt-1.5">
              {updaterState.latestVersion ? `v${updaterState.latestVersion}` : 'Belum dicek'}
            </div>
            <div className="text-[11px] text-zinc-500 mt-1">
              {updaterState.lastCheckedAt
                ? `Dicek: ${new Date(updaterState.lastCheckedAt).toLocaleTimeString('id-ID', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                    hour12: false,
                  })}`
                : 'Belum ada pemeriksaan pada sesi ini'}
            </div>
          </div>

          <div className="rounded-2xl bg-[#0C0D14] border border-white/[0.08] p-4">
            <div className="text-xs text-zinc-400 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>Keamanan Konfigurasi Lokal</span>
            </div>
            <div className="text-sm font-semibold text-emerald-300 mt-1.5">
              User Data Terlindungi
            </div>
            <div className="text-[11px] text-zinc-500 mt-1">
              Tema, Audio Mixer, Alert, &amp; Hotkeys disimpan di folder <span className="font-mono-tabular">userData</span> terpisah dari biner aplikasi.
            </div>
          </div>
        </div>

        {/* Download Progress */}
        {(updaterState.status === 'downloading' || updaterState.status === 'downloaded') && (
          <div className="rounded-2xl bg-[#0C0D14] border border-white/[0.08] p-5 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-white">Progress Unduhan Pembaruan</span>
              <span className="font-mono-tabular text-zinc-300">
                {updaterState.progressPercent}% ({formatBytes(updaterState.transferredBytes)} /{' '}
                {formatBytes(updaterState.totalBytes)}) · {formatBytes(updaterState.bytesPerSecond)}/s
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-white/[0.06] overflow-hidden">
              <div
                style={{ width: `${Math.min(100, Math.max(0, updaterState.progressPercent))}%` }}
                className="h-full rounded-full bg-gradient-to-r from-[#FE2C55] to-sky-400 transition-all duration-300"
              />
            </div>
          </div>
        )}

        {/* HTTPS Update Feed Configuration & Release Notes */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await onSaveFeedUrl(feedInput.trim());
            }}
            className="rounded-2xl bg-[#0C0D14] border border-white/[0.08] p-5 space-y-3.5"
          >
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-sky-400" />
              <h3 className="text-sm font-semibold text-white">Konfigurasi Server Release (HTTPS)</h3>
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Masukkan URL server release HTTPS yang menyediakan file <span className="font-mono-tabular text-zinc-300">latest.yml</span> dan installer <span className="font-mono-tabular text-zinc-300">.exe</span>. Hanya protokol <span className="font-mono-tabular text-emerald-300">https://</span> yang diizinkan untuk keamanan.
            </p>
            <input
              type="url"
              value={feedInput}
              onChange={(e) => setFeedInput(e.target.value)}
              placeholder="https://releases.layarchat.example.com/win"
              className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.1] font-mono-tabular text-xs text-white placeholder-zinc-600 focus:outline-none focus:border-white/25"
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-zinc-500">
                Status: {updaterState.providerConfigured ? 'Provider terkonfigurasi' : 'Belum dikonfigurasi'}
              </span>
              <button
                type="submit"
                disabled={!isElectron}
                className="px-3.5 py-1.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.12] text-xs font-medium text-white disabled:opacity-45 cursor-pointer"
              >
                Simpan Feed URL
              </button>
            </div>
            {updaterState.error && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs text-rose-200 leading-relaxed">
                {updaterState.error}
              </div>
            )}
          </form>

          <div className="rounded-2xl bg-[#0C0D14] border border-white/[0.08] p-5 space-y-3">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#FE2C55]" />
              <h3 className="text-sm font-semibold text-white">Catatan Rilis (Release Notes)</h3>
            </div>
            <div className="min-h-[120px] p-3.5 rounded-xl bg-white/[0.025] border border-white/[0.06] text-xs text-zinc-300 whitespace-pre-wrap leading-relaxed">
              {updaterState.releaseNotes
                ? updaterState.releaseNotes
                : 'Catatan rilis akan tampil otomatis saat versi terbaru terdeteksi dari server release HTTPS.'}
            </div>
            <p className="text-[11px] text-zinc-500 leading-relaxed">
              Lihat file <span className="font-mono-tabular text-zinc-300">RELEASE_GUIDE.md</span> di folder project untuk panduan membangun installer NSIS dan menerbitkan pembaruan ke GitHub Releases atau server HTTPS Anda.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
