import React, { useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Palette,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  AvatarShape,
  BackdropScene,
  BorderStyleMode,
  ChatAnimationType,
  ChatLayoutMode,
  CustomThemeData,
  TextShadowMode,
  ThemeFontFamily,
} from '../types/chat';
import { BUILTIN_CUSTOM_THEMES } from '../utils/themeBuilder';
import { MountainBackdrop } from './MountainBackdrop';
import gamingBackdrop from '../assets/images/stream_gaming_backdrop_1796025282496.jpg';
import studioBackdrop from '../assets/images/stream_studio_backdrop_1796025283458.jpg';

interface ThemeBuilderWorkspaceProps {
  themes: CustomThemeData[];
  activeThemeId: string | null;
  onSelectTheme: (theme: CustomThemeData) => void;
  onUpdateTheme: (theme: CustomThemeData) => void;
  onCreateTheme: (name?: string) => void;
  onDuplicateTheme: (theme: CustomThemeData) => void;
  onDeleteTheme: (id: string) => void;
  onImportTheme: (jsonText: string) => void;
  onResetTheme: (id: string) => void;
  previewWidget: React.ReactNode;
  feedbackText?: string | null;
}

const FONT_OPTIONS: ThemeFontFamily[] = [
  'Plus Jakarta Sans',
  'Outfit',
  'DM Sans',
  'JetBrains Mono',
  'Oswald',
  'Playfair Display',
];

export const ThemeBuilderWorkspace: React.FC<ThemeBuilderWorkspaceProps> = ({
  themes,
  activeThemeId,
  onSelectTheme,
  onUpdateTheme,
  onCreateTheme,
  onDuplicateTheme,
  onDeleteTheme,
  onImportTheme,
  onResetTheme,
  previewWidget,
  feedbackText,
}) => {
  const [stageBg, setStageBg] = useState<BackdropScene>('alpha');
  const [renameValue, setRenameValue] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeTheme =
    themes.find((t) => t.id === activeThemeId) || themes[themes.length - 1] || BUILTIN_CUSTOM_THEMES[0];

  const patch = (partial: Partial<CustomThemeData>) => {
    onUpdateTheme({ ...activeTheme, ...partial });
  };

  const handleExportTheme = () => {
    const blob = new Blob([JSON.stringify(activeTheme, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeTheme.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.layarchat-theme.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden bg-[#090A0F]">
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          setImportError(null);
          try {
            const text = await file.text();
            onImportTheme(text);
          } catch (err) {
            setImportError(err instanceof Error ? err.message : 'Gagal mengimpor file tema JSON.');
          }
        }}
      />

      {/* Left Controls */}
      <aside className="w-full lg:w-[460px] shrink-0 border-b lg:border-b-0 lg:border-r border-white/[0.08] bg-[#0C0D14] flex flex-col overflow-hidden">
        <div className="p-4 border-b border-white/[0.07] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-semibold text-white flex items-center gap-1.5">
                <Palette className="w-4 h-4 text-[#FE2C55]" />
                <span>Custom Theme Builder</span>
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Perubahan langsung tampil di overlay tanpa reload
              </p>
            </div>
            {feedbackText && (
              <span className="inline-flex items-center gap-1 text-xs text-emerald-300">
                <Check className="w-3.5 h-3.5" />
                <span className="truncate max-w-[140px]">{feedbackText}</span>
              </span>
            )}
          </div>

          {/* Preset / Saved Theme Grid */}
          <div className="grid grid-cols-2 gap-1.5 max-h-36 overflow-y-auto studio-scroll pr-1">
            {themes.map((t) => {
              const selected = t.id === activeTheme.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    onSelectTheme(t);
                    setRenameValue(t.name);
                  }}
                  className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs border transition-all cursor-pointer ${
                    selected
                      ? 'bg-white/[0.1] border-[#FE2C55]/60 text-white'
                      : 'bg-white/[0.025] border-white/[0.07] text-zinc-300 hover:bg-white/[0.06]'
                  }`}
                >
                  <span className="truncate font-medium">{t.name}</span>
                  <span className="flex items-center gap-1 shrink-0">
                    <span
                      style={{ backgroundColor: t.primaryColor }}
                      className="w-2.5 h-2.5 rounded-full ring-1 ring-white/25"
                    />
                    <span
                      style={{ backgroundColor: t.secondaryColor }}
                      className="w-2.5 h-2.5 rounded-full ring-1 ring-white/25"
                    />
                  </span>
                </button>
              );
            })}
          </div>

          {/* Theme Management Buttons */}
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => onCreateTheme()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FE2C55] hover:bg-[#E11D48] text-[11px] font-semibold text-white cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3 h-3" />
              <span>Baru</span>
            </button>
            <button
              type="button"
              onClick={() => onUpdateTheme(activeTheme)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.14] text-[11px] font-medium text-white cursor-pointer whitespace-nowrap"
            >
              <Save className="w-3 h-3" />
              <span>Simpan</span>
            </button>
            <button
              type="button"
              onClick={() => onDuplicateTheme(activeTheme)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] text-[11px] text-zinc-200 cursor-pointer whitespace-nowrap"
            >
              <Copy className="w-3 h-3" />
              <span>Duplikat</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] text-[11px] text-zinc-200 cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3 h-3" />
              <span>Impor</span>
            </button>
            <button
              type="button"
              onClick={handleExportTheme}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.12] text-[11px] text-zinc-200 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3 h-3" />
              <span>Ekspor</span>
            </button>
            <button
              type="button"
              onClick={() => onResetTheme(activeTheme.id)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] text-[11px] text-zinc-300 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
            {!activeTheme.isBuiltIn && (
              <button
                type="button"
                onClick={() => onDeleteTheme(activeTheme.id)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-[11px] text-rose-200 cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-3 h-3" />
                <span>Hapus</span>
              </button>
            )}
          </div>
          {importError && <p className="text-xs text-rose-300">{importError}</p>}
        </div>

        {/* All 14 Visual Theme Controls */}
        <div className="flex-1 min-h-0 overflow-y-auto studio-scroll p-4 space-y-5">
          {/* Rename */}
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={renameValue || activeTheme.name}
              onChange={(e) => setRenameValue(e.target.value)}
              placeholder="Nama tema"
              className="flex-1 px-3 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.09] text-xs text-white focus:outline-none focus:border-[#FE2C55]/55"
            />
            <button
              type="button"
              onClick={() => {
                const nextName = (renameValue || activeTheme.name).trim();
                if (nextName) patch({ name: nextName });
              }}
              className="px-3 py-1.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.14] text-xs font-medium text-white cursor-pointer whitespace-nowrap"
            >
              Ubah Nama
            </button>
          </div>

          {/* 1-4 Colors & Gradient */}
          <div className="space-y-3 pt-3 border-t border-white/[0.07]">
            <span className="block text-xs font-semibold text-zinc-200">
              Warna, Background &amp; Gradient
            </span>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <label className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.07]">
                <span className="text-zinc-300">Warna Utama</span>
                <input
                  type="color"
                  value={activeTheme.primaryColor}
                  onChange={(e) => patch({ primaryColor: e.target.value })}
                  className="w-6 h-6 bg-transparent border-0 cursor-pointer p-0"
                />
              </label>
              <label className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.07]">
                <span className="text-zinc-300">Warna Sekunder</span>
                <input
                  type="color"
                  value={activeTheme.secondaryColor}
                  onChange={(e) => patch({ secondaryColor: e.target.value })}
                  className="w-6 h-6 bg-transparent border-0 cursor-pointer p-0"
                />
              </label>
              <label className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.07]">
                <span className="text-zinc-300">Latar Overlay</span>
                <input
                  type="color"
                  value={activeTheme.bgColor}
                  onChange={(e) => patch({ bgColor: e.target.value })}
                  className="w-6 h-6 bg-transparent border-0 cursor-pointer p-0"
                />
              </label>
              <label className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.07]">
                <span className="text-zinc-300">Latar Bubble</span>
                <input
                  type="color"
                  value={activeTheme.cardBgColor}
                  onChange={(e) => patch({ cardBgColor: e.target.value })}
                  className="w-6 h-6 bg-transparent border-0 cursor-pointer p-0"
                />
              </label>
            </div>

            <label className="flex items-center justify-between text-xs text-zinc-300 cursor-pointer">
              <span>Aktifkan Gradient Background</span>
              <input
                type="checkbox"
                checked={activeTheme.useGradient}
                onChange={(e) => patch({ useGradient: e.target.checked })}
                className="accent-[#FE2C55] w-4 h-4 cursor-pointer"
              />
            </label>

            {activeTheme.useGradient && (
              <div className="grid grid-cols-3 gap-2 items-center text-xs">
                <label className="flex items-center gap-1.5 text-zinc-300">
                  <input
                    type="color"
                    value={activeTheme.gradientStart}
                    onChange={(e) => patch({ gradientStart: e.target.value })}
                    className="w-6 h-6 bg-transparent border-0 cursor-pointer p-0"
                  />
                  <span>Awal</span>
                </label>
                <label className="flex items-center gap-1.5 text-zinc-300">
                  <input
                    type="color"
                    value={activeTheme.gradientEnd}
                    onChange={(e) => patch({ gradientEnd: e.target.value })}
                    className="w-6 h-6 bg-transparent border-0 cursor-pointer p-0"
                  />
                  <span>Akhir</span>
                </label>
                <div className="flex items-center gap-1.5">
                  <span className="text-zinc-400">Sudut</span>
                  <input
                    type="number"
                    min={0}
                    max={360}
                    value={activeTheme.gradientAngle}
                    onChange={(e) =>
                      patch({ gradientAngle: parseInt(e.target.value, 10) || 150 })
                    }
                    className="w-14 px-2 py-1 rounded bg-white/[0.04] border border-white/[0.09] font-mono-tabular text-xs text-white text-center"
                  />
                </div>
              </div>
            )}
          </div>

          {/* 5-8 Transparansi, Border, Radius, Shadow & Glow */}
          <div className="space-y-3 pt-3 border-t border-white/[0.07]">
            <span className="block text-xs font-semibold text-zinc-200">
              Transparansi, Border &amp; Glow
            </span>

            <label className="flex items-center justify-between text-xs text-zinc-300 cursor-pointer">
              <span>Mode Transparan Penuh (OBS)</span>
              <input
                type="checkbox"
                checked={activeTheme.transparentMode}
                onChange={(e) =>
                  patch({
                    transparentMode: e.target.checked,
                    bgOpacity: e.target.checked ? 0 : Math.max(0.35, activeTheme.bgOpacity),
                  })
                }
                className="accent-[#FE2C55] w-4 h-4 cursor-pointer"
              />
            </label>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <div className="flex justify-between text-zinc-400 mb-1">
                  <span>Opasitas Latar</span>
                  <span className="font-mono-tabular">{Math.round(activeTheme.bgOpacity * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.85}
                  step={0.02}
                  value={activeTheme.bgOpacity}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value);
                    patch({ bgOpacity: v, transparentMode: v <= 0.01 });
                  }}
                  className="w-full studio-slider"
                />
              </div>
              <div>
                <div className="flex justify-between text-zinc-400 mb-1">
                  <span>Opasitas Bubble</span>
                  <span className="font-mono-tabular">
                    {Math.round(activeTheme.cardBgOpacity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.05}
                  max={0.95}
                  step={0.03}
                  value={activeTheme.cardBgOpacity}
                  onChange={(e) => patch({ cardBgOpacity: parseFloat(e.target.value) })}
                  className="w-full studio-slider"
                />
              </div>
              <div>
                <div className="flex justify-between text-zinc-400 mb-1">
                  <span>Blur Kaca</span>
                  <span className="font-mono-tabular">{activeTheme.blurPx}px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={24}
                  step={1}
                  value={activeTheme.blurPx}
                  onChange={(e) => patch({ blurPx: parseInt(e.target.value, 10) })}
                  className="w-full studio-slider"
                />
              </div>
              <div>
                <div className="flex justify-between text-zinc-400 mb-1">
                  <span>Intensitas Glow</span>
                  <span className="font-mono-tabular">{activeTheme.glowIntensity}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={activeTheme.glowIntensity}
                  onChange={(e) => patch({ glowIntensity: parseInt(e.target.value, 10) })}
                  className="w-full studio-slider"
                />
              </div>
              <div>
                <div className="flex justify-between text-zinc-400 mb-1">
                  <span>Radius Panel</span>
                  <span className="font-mono-tabular">{activeTheme.borderRadius}px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={28}
                  step={2}
                  value={activeTheme.borderRadius}
                  onChange={(e) => patch({ borderRadius: parseInt(e.target.value, 10) })}
                  className="w-full studio-slider"
                />
              </div>
              <div>
                <div className="flex justify-between text-zinc-400 mb-1">
                  <span>Radius Bubble</span>
                  <span className="font-mono-tabular">{activeTheme.cardRadius}px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={24}
                  step={2}
                  value={activeTheme.cardRadius}
                  onChange={(e) => patch({ cardRadius: parseInt(e.target.value, 10) })}
                  className="w-full studio-slider"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs">
              <label className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.07]">
                <span className="text-zinc-300">Border</span>
                <input
                  type="color"
                  value={activeTheme.borderColor}
                  onChange={(e) => patch({ borderColor: e.target.value })}
                  className="w-5 h-5 bg-transparent border-0 cursor-pointer p-0"
                />
              </label>
              <select
                value={activeTheme.borderStyle}
                onChange={(e) => patch({ borderStyle: e.target.value as BorderStyleMode })}
                className="px-2 py-1.5 rounded-lg bg-[#151722] border border-white/[0.09] text-xs text-white"
              >
                <option value="solid">Solid</option>
                <option value="dashed">Dashed</option>
                <option value="glow">Glow</option>
              </select>
              <select
                value={activeTheme.borderWidth}
                onChange={(e) => patch({ borderWidth: parseInt(e.target.value, 10) })}
                className="px-2 py-1.5 rounded-lg bg-[#151722] border border-white/[0.09] text-xs text-white"
              >
                <option value={0}>0px</option>
                <option value={1}>1px</option>
                <option value={2}>2px</option>
                <option value={3}>3px</option>
              </select>
            </div>
          </div>

          {/* 9-14 Typography, Avatar, Bubble, Spacing, Animation */}
          <div className="space-y-3 pt-3 border-t border-white/[0.07]">
            <span className="block text-xs font-semibold text-zinc-200">
              Tipografi, Avatar, Spacing &amp; Animasi
            </span>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div>
                <label className="block text-zinc-400 mb-1">Font Overlay</label>
                <select
                  value={activeTheme.fontFamily}
                  onChange={(e) => patch({ fontFamily: e.target.value as ThemeFontFamily })}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#151722] border border-white/[0.09] text-xs text-white"
                >
                  {FONT_OPTIONS.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">Bentuk Avatar</label>
                <select
                  value={activeTheme.avatarShape}
                  onChange={(e) => patch({ avatarShape: e.target.value as AvatarShape })}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#151722] border border-white/[0.09] text-xs text-white"
                >
                  <option value="circle">Bulat</option>
                  <option value="rounded">Sudut Tumpul</option>
                  <option value="square">Kotak</option>
                  <option value="hidden">Sembunyikan</option>
                </select>
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">Gaya Bubble</label>
                <select
                  value={activeTheme.chatLayout}
                  onChange={(e) => patch({ chatLayout: e.target.value as ChatLayoutMode })}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#151722] border border-white/[0.09] text-xs text-white"
                >
                  <option value="classic">Tema Klasik</option>
                  <option value="modern">Kartu Modern</option>
                </select>
              </div>
              <div>
                <label className="block text-zinc-400 mb-1">Animasi Masuk</label>
                <select
                  value={activeTheme.chatAnimation}
                  onChange={(e) => patch({ chatAnimation: e.target.value as ChatAnimationType })}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#151722] border border-white/[0.09] text-xs text-white"
                >
                  <option value="pop-bounce">Pop Membal</option>
                  <option value="slide-left">Geser Kiri</option>
                  <option value="slide-up">Naik Halus</option>
                  <option value="zoom-fade">Zoom Halus</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <div className="flex justify-between text-zinc-400 mb-1">
                  <span>Ukuran Font</span>
                  <span className="font-mono-tabular">{activeTheme.fontScale.toFixed(2)}×</span>
                </div>
                <input
                  type="range"
                  min={0.8}
                  max={1.35}
                  step={0.05}
                  value={activeTheme.fontScale}
                  onChange={(e) => patch({ fontScale: parseFloat(e.target.value) })}
                  className="w-full studio-slider"
                />
              </div>
              <div>
                <div className="flex justify-between text-zinc-400 mb-1">
                  <span>Jarak Pesan</span>
                  <span className="font-mono-tabular">{activeTheme.messageGap}px</span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={20}
                  step={1}
                  value={activeTheme.messageGap}
                  onChange={(e) => patch({ messageGap: parseInt(e.target.value, 10) })}
                  className="w-full studio-slider"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">Bayangan Teks</label>
              <div className="grid grid-cols-4 gap-1.5">
                {(['none', 'subtle', 'medium', 'strong'] as TextShadowMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => patch({ textShadow: mode })}
                    className={`py-1.5 rounded-lg text-xs border cursor-pointer ${
                      activeTheme.textShadow === mode
                        ? 'bg-white/15 border-white/30 text-white'
                        : 'bg-white/[0.03] border-white/[0.08] text-zinc-400'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Right Live Preview */}
      <section className="flex-1 min-w-0 flex flex-col overflow-hidden studio-stage-grid">
        <div className="px-5 py-3 bg-[#0B0C12]/92 border-b border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            {(['alpha', 'gaming', 'studio', 'mountain'] as BackdropScene[]).map((bg) => (
              <button
                key={bg}
                type="button"
                onClick={() => setStageBg(bg)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer ${
                  stageBg === bg
                    ? 'bg-white/[0.12] text-white'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {bg === 'alpha'
                  ? 'Transparan'
                  : bg === 'gaming'
                    ? 'Gameplay'
                    : bg === 'studio'
                      ? 'Studio'
                      : 'Pegunungan'}
              </button>
            ))}
          </div>
          <span className="font-mono-tabular text-xs text-zinc-400">
            Live Theme Preview · {activeTheme.name}
          </span>
        </div>

        <div className="relative flex-1 min-h-[420px] flex items-center justify-center p-6 overflow-hidden">
          {stageBg === 'mountain' && <MountainBackdrop />}
          {stageBg === 'alpha' && <div className="absolute inset-0 alpha-checkerboard" />}
          {stageBg === 'gaming' && (
            <img src={gamingBackdrop} alt="" className="absolute inset-0 w-full h-full object-cover" />
          )}
          {stageBg === 'studio' && (
            <img src={studioBackdrop} alt="" className="absolute inset-0 w-full h-full object-cover" />
          )}

          <div className="relative z-10 w-[380px] h-[640px] max-w-full max-h-full">
            {previewWidget}
          </div>
        </div>
      </section>
    </div>
  );
};
