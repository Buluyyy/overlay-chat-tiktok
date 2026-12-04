import React from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, Sparkles } from 'lucide-react';
import type { GoalStyle, TikTokOverlayConfig } from '../types/chat';

interface FollowerGoalWidgetProps {
  config: TikTokOverlayConfig;
  isStandaloneOverlay?: boolean;
  className?: string;
}

function adjustColorHex(hex: string, amount: number): string {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return hex;
  const num = parseInt(clean, 16);
  const r = Math.min(255, Math.max(0, ((num >> 16) & 0xff) + amount));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 0xff) + amount));
  const b = Math.min(255, Math.max(0, (num & 0xff) + amount));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

export const FollowerGoalWidget: React.FC<FollowerGoalWidgetProps> = React.memo(({
  config,
  isStandaloneOverlay = false,
  className = '',
}) => {
  const target = Math.max(1, Number(config.goalTarget) || 500);
  const current = Math.max(0, Number(config.goalCurrent) || 0);
  const rawPct = Math.floor((current / target) * 100);
  const percent = Math.min(100, Math.max(0, rawPct));
  const isCompleted = current >= target;

  const barColor = config.goalColor || '#00897B';
  const lighterColor = adjustColorHex(barColor, 34);
  const titleText = config.goalTitle.trim() || 'Follow gw';
  const unitText = config.goalUnit.trim();
  const goalStyle: GoalStyle = config.goalStyle || 'modern-pill';

  const dragStyle = isStandaloneOverlay
    ? ({ WebkitAppRegion: 'drag' } as React.CSSProperties)
    : undefined;

  if (goalStyle === 'minimal-bar') {
    return (
      <div style={dragStyle} className={`w-full select-none px-1 ${className}`}>
        <div className="flex items-baseline justify-between gap-3 mb-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[16px] sm:text-[18px] font-bold text-white leading-tight truncate chat-text-shadow-strong">
              {titleText}
            </span>
            {isCompleted && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-500/25 text-emerald-200 border border-emerald-400/40 shrink-0">
                <CheckCircle2 className="w-3 h-3" />
                Tercapai
              </span>
            )}
          </div>
          <div className="flex items-baseline gap-2 whitespace-nowrap shrink-0 chat-text-shadow-strong">
            <span className="font-mono-tabular text-[15px] sm:text-[17px] font-bold text-white">
              {current} / {target}
              {unitText ? ` ${unitText}` : ''}
            </span>
            <span
              style={{ color: lighterColor }}
              className="font-mono-tabular text-[13px] font-bold"
            >
              {percent}%
            </span>
          </div>
        </div>

        <div className="w-full h-3 rounded-full bg-black/50 border border-white/15 overflow-hidden backdrop-blur-sm">
          <motion.div
            initial={false}
            animate={{ width: `${percent}%` }}
            transition={{ type: 'spring', stiffness: 120, damping: 20 }}
            style={{
              background: `linear-gradient(90deg, ${barColor}, ${lighterColor})`,
              boxShadow: `0 0 14px ${barColor}99`,
            }}
            className="h-full rounded-full relative overflow-hidden"
          >
            {isCompleted && <div className="absolute inset-0 gift-shimmer-once" />}
          </motion.div>
        </div>
      </div>
    );
  }

  if (goalStyle === 'glass-capsule') {
    return (
      <div
        style={dragStyle}
        className={`w-full select-none rounded-2xl px-4 py-3 bg-[#0A0F1E]/65 backdrop-blur-xl border border-white/20 shadow-[0_14px_34px_rgba(0,0,0,0.45)] ${className}`}
      >
        <div className="flex items-center justify-between gap-3 mb-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[15px] sm:text-[17px] font-bold text-white leading-tight truncate">
              {titleText}
            </span>
            {isCompleted && (
              <motion.span
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/25 text-emerald-200 border border-emerald-400/40 shrink-0"
              >
                <Sparkles className="w-3 h-3" />
                Tercapai!
              </motion.span>
            )}
          </div>
          <span className="font-mono-tabular text-[14px] sm:text-[16px] font-bold text-white/95 whitespace-nowrap shrink-0">
            {current} / {target}
            {unitText ? ` ${unitText}` : ''}
          </span>
        </div>

        <div className="relative w-full h-7 rounded-full bg-white/10 border border-white/10 overflow-hidden flex items-center">
          <motion.div
            initial={false}
            animate={{ width: `${Math.max(percent, 8)}%` }}
            transition={{ type: 'spring', stiffness: 120, damping: 20 }}
            style={{
              background: `linear-gradient(90deg, ${barColor}, ${lighterColor})`,
              boxShadow: `0 0 18px ${barColor}88`,
            }}
            className="h-full rounded-full flex items-center justify-end px-2.5 relative overflow-hidden"
          >
            {isCompleted && <div className="absolute inset-0 gift-shimmer-once" />}
            <span className="relative z-10 font-mono-tabular text-[12px] font-bold text-white leading-none">
              {percent}%
            </span>
          </motion.div>
        </div>
      </div>
    );
  }

  if (goalStyle === 'neon-glow') {
    return (
      <div style={dragStyle} className={`w-full select-none px-1 ${className}`}>
        <div className="flex items-baseline justify-between gap-3 mb-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[16px] sm:text-[18px] font-bold text-white leading-tight truncate chat-text-shadow-strong">
              {titleText}
            </span>
            {isCompleted && (
              <motion.span
                initial={{ scale: 0.85, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-400/20 text-amber-200 border border-amber-300/45 shrink-0"
              >
                <Sparkles className="w-3 h-3" />
                Target Tercapai
              </motion.span>
            )}
          </div>
          <span className="font-mono-tabular text-[15px] sm:text-[17px] font-bold text-white leading-tight whitespace-nowrap chat-text-shadow-strong shrink-0">
            {current} / {target}
            {unitText ? ` ${unitText}` : ''}
          </span>
        </div>

        <div
          style={{
            boxShadow: `0 0 22px ${barColor}45`,
          }}
          className="w-full h-8 rounded-full bg-[#090D1A]/90 border border-white/20 overflow-hidden flex items-center p-0.5"
        >
          <motion.div
            initial={false}
            animate={{ width: `${percent}%` }}
            transition={{ type: 'spring', stiffness: 120, damping: 20 }}
            style={{
              minWidth: '40px',
              background: `linear-gradient(90deg, ${barColor}, ${lighterColor})`,
              boxShadow: `0 0 18px ${barColor}cc`,
            }}
            className="h-full rounded-full flex items-center justify-center px-2.5 relative overflow-hidden shrink-0"
          >
            {isCompleted && <div className="absolute inset-0 gift-shimmer-once" />}
            <span className="relative z-10 font-mono-tabular text-[12px] font-bold text-white leading-none drop-shadow">
              {percent}%
            </span>
          </motion.div>
        </div>
      </div>
    );
  }

  // Default: 'modern-pill' (refined evolution of the classic pill bar with gradient + smooth motion + celebration)
  return (
    <div style={dragStyle} className={`w-full select-none ${className}`}>
      <div className="flex items-baseline justify-between gap-4 mb-1.5 px-0.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[17px] sm:text-[19px] font-bold text-white leading-tight truncate chat-text-shadow-strong">
            {titleText}
          </span>
          {isCompleted && (
            <motion.span
              initial={{ scale: 0.85, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/30 text-emerald-100 border border-emerald-300/45 shrink-0"
            >
              <CheckCircle2 className="w-3 h-3" />
              Tercapai!
            </motion.span>
          )}
        </div>
        <span className="font-mono-tabular text-[16px] sm:text-[18px] font-bold text-white leading-tight whitespace-nowrap chat-text-shadow-strong shrink-0">
          {current} / {target}
          {unitText ? ` ${unitText}` : ''}
        </span>
      </div>

      <div className="w-full h-9 rounded-full bg-white/92 overflow-hidden shadow-[inset_0_1px_3px_rgba(0,0,0,0.18),0_8px_24px_rgba(0,0,0,0.28)] flex items-center p-0.5">
        <motion.div
          initial={false}
          animate={{ width: `${percent}%` }}
          transition={{ type: 'spring', stiffness: 120, damping: 20 }}
          style={{
            minWidth: '40px',
            background: `linear-gradient(90deg, ${barColor}, ${lighterColor})`,
            boxShadow: isCompleted ? `0 0 18px ${barColor}aa` : undefined,
          }}
          className="h-full rounded-full flex items-center justify-center px-2.5 relative overflow-hidden shrink-0"
        >
          {isCompleted && <div className="absolute inset-0 gift-shimmer-once" />}
          <span className="relative z-10 font-mono-tabular text-[13px] font-bold text-white leading-none">
            {percent}%
          </span>
        </motion.div>
      </div>
    </div>
  );
});
