import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Bell, Gift, Heart, LogIn, Share2, Sparkles, UserPlus } from 'lucide-react';
import type {
  AlertAnimationPreset,
  AlertEventType,
  AlertPosition,
  AlertRuleConfig,
  LiveAlertSystemConfig,
  QueuedAlertItem,
} from '../types/chat';
import { formatAlertTemplate } from '../utils/alertEngine';

interface LiveAlertOverlayProps {
  activeAlert: QueuedAlertItem | null;
  alertConfig: LiveAlertSystemConfig;
  mediaMap: Record<AlertEventType, string | null>;
  className?: string;
  compactStage?: boolean;
}

function getPositionClasses(pos: AlertPosition): string {
  switch (pos) {
    case 'top-left':
      return 'items-start justify-start p-4';
    case 'top-center':
      return 'items-start justify-center p-4';
    case 'top-right':
      return 'items-start justify-end p-4';
    case 'bottom-left':
      return 'items-end justify-start p-4';
    case 'bottom-center':
      return 'items-end justify-center p-4';
    case 'bottom-right':
      return 'items-end justify-end p-4';
    case 'center':
    default:
      return 'items-center justify-center p-4';
  }
}

function getPresetMotion(preset: AlertAnimationPreset) {
  switch (preset) {
    case 'neon-pop':
      return {
        initial: { opacity: 0, scale: 0.72, y: 14 },
        animate: { opacity: 1, scale: 1, y: 0 },
        exit: { opacity: 0, scale: 0.88, y: -10 },
        transition: { type: 'spring' as const, stiffness: 440, damping: 22, mass: 0.82 },
      };
    case 'smooth-fade':
      return {
        initial: { opacity: 0, y: 8, scale: 0.98 },
        animate: { opacity: 1, y: 0, scale: 1 },
        exit: { opacity: 0, y: -6, scale: 0.98 },
        transition: { duration: 0.42, ease: [0.22, 1, 0.36, 1] as const },
      };
    case 'slide-in':
      return {
        initial: { opacity: 0, x: -48, scale: 0.96 },
        animate: { opacity: 1, x: 0, scale: 1 },
        exit: { opacity: 0, x: 42, scale: 0.96 },
        transition: { duration: 0.34, ease: [0.16, 1, 0.3, 1] as const },
      };
    case 'cyber-glow':
      return {
        initial: { opacity: 0, x: -24, scale: 0.9, skewX: -6 },
        animate: { opacity: 1, x: 0, scale: 1, skewX: 0 },
        exit: { opacity: 0, x: 24, scale: 0.92, skewX: 4 },
        transition: { duration: 0.32, ease: [0.16, 1, 0.3, 1] as const },
      };
    case 'glass-notification':
      return {
        initial: { opacity: 0, y: -18, scale: 0.94 },
        animate: { opacity: 1, y: 0, scale: 1 },
        exit: { opacity: 0, y: -14, scale: 0.94 },
        transition: { type: 'spring' as const, stiffness: 360, damping: 28 },
      };
    case 'gaming-explosion':
      return {
        initial: { opacity: 0, scale: 0.45, rotate: -4 },
        animate: { opacity: 1, scale: [0.45, 1.09, 0.98, 1], rotate: [ -4, 1.5, 0 ] },
        exit: { opacity: 0, scale: 1.12, y: -12 },
        transition: { duration: 0.48, ease: [0.16, 1, 0.3, 1] as const },
      };
  }
}

function getEventIcon(eventType: AlertEventType) {
  switch (eventType) {
    case 'gift':
      return Gift;
    case 'follow':
      return UserPlus;
    case 'like':
      return Heart;
    case 'share':
      return Share2;
    case 'join':
      return LogIn;
    case 'custom':
    default:
      return Bell;
  }
}

function buildCardVisualStyle(rule: AlertRuleConfig, compactStage?: boolean): React.CSSProperties {
  const accentBg = rule.useGradient
    ? `linear-gradient(135deg, ${rule.primaryColor}38, ${rule.secondaryColor}28)`
    : `${rule.primaryColor}2b`;

  const scaleFactor = compactStage ? Math.min(rule.scale, 1) * 0.88 : rule.scale;

  const base: React.CSSProperties = {
    fontFamily: `'${rule.fontFamily}', 'Plus Jakarta Sans', system-ui, sans-serif`,
    transform: `scale(${scaleFactor})`,
    transformOrigin: 'center',
  };

  switch (rule.preset) {
    case 'cyber-glow':
      return {
        ...base,
        background: `linear-gradient(135deg, rgba(8, 13, 28, 0.92), rgba(14, 21, 44, 0.88))`,
        borderColor: rule.primaryColor,
        boxShadow: `0 0 26px ${rule.primaryColor}55, inset 0 0 18px ${rule.secondaryColor}22`,
        borderRadius: '6px',
      };
    case 'glass-notification':
      return {
        ...base,
        background: 'rgba(13, 18, 34, 0.72)',
        backdropFilter: 'blur(18px)',
        WebkitBackdropFilter: 'blur(18px)',
        borderColor: 'rgba(255, 255, 255, 0.24)',
        boxShadow: `0 18px 44px rgba(0, 0, 0, 0.55), 0 0 20px ${rule.primaryColor}30`,
        borderRadius: '18px',
      };
    case 'gaming-explosion':
      return {
        ...base,
        background: `linear-gradient(135deg, rgba(16, 10, 24, 0.94), ${rule.primaryColor}45)`,
        borderColor: rule.secondaryColor,
        boxShadow: `0 14px 40px rgba(0, 0, 0, 0.65), 0 0 34px ${rule.primaryColor}66`,
        borderRadius: '14px',
      };
    case 'neon-pop':
      return {
        ...base,
        background: `linear-gradient(135deg, rgba(12, 14, 26, 0.92), ${rule.primaryColor}36)`,
        borderColor: `${rule.primaryColor}cc`,
        boxShadow: `0 12px 36px rgba(0, 0, 0, 0.6), 0 0 28px ${rule.primaryColor}55`,
        borderRadius: '16px',
      };
    case 'slide-in':
      return {
        ...base,
        background: `linear-gradient(90deg, rgba(10, 14, 25, 0.94), rgba(15, 22, 38, 0.88))`,
        borderColor: `${rule.primaryColor}88`,
        boxShadow: `0 12px 32px rgba(0, 0, 0, 0.52)`,
        borderRadius: '12px',
      };
    case 'smooth-fade':
    default:
      return {
        ...base,
        background: accentBg,
        backdropFilter: 'blur(14px)',
        WebkitBackdropFilter: 'blur(14px)',
        borderColor: 'rgba(255, 255, 255, 0.18)',
        boxShadow: '0 14px 36px rgba(0, 0, 0, 0.45)',
        borderRadius: '14px',
      };
  }
}

export const LiveAlertOverlay: React.FC<LiveAlertOverlayProps> = React.memo(({
  activeAlert,
  alertConfig,
  mediaMap,
  className = '',
  compactStage = false,
}) => {
  const [isHidden, setIsHidden] = useState(() =>
    typeof document !== 'undefined' ? document.hidden : false,
  );

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const handleVis = () => setIsHidden(document.hidden);
    document.addEventListener('visibilitychange', handleVis);
    return () => document.removeEventListener('visibilitychange', handleVis);
  }, []);

  if (!activeAlert || !alertConfig.masterEnabled) {
    return null;
  }

  const rule = alertConfig.rules[activeAlert.eventType] || alertConfig.rules.custom;
  const presetMotion = getPresetMotion(rule.preset);
  const { headline, subline } = formatAlertTemplate(rule, activeAlert);
  const customMediaUrl = mediaMap[activeAlert.eventType] || null;
  const Icon = getEventIcon(activeAlert.eventType);

  return (
    <div
      className={`pointer-events-none absolute inset-0 z-30 flex overflow-hidden ${getPositionClasses(rule.position)} ${isHidden ? 'doc-hidden' : ''} ${className}`}
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={activeAlert.id}
          initial={isHidden ? false : presetMotion.initial}
          animate={presetMotion.animate}
          exit={isHidden ? undefined : presetMotion.exit}
          transition={isHidden ? { duration: 0.01 } : presetMotion.transition}
          style={buildCardVisualStyle(rule, compactStage)}
          className="relative max-w-[92%] min-w-[240px] border px-4 py-3 text-white overflow-hidden"
        >
          {/* Gaming Explosion Shockwave Ring */}
          {rule.preset === 'gaming-explosion' && !isHidden && (
            <motion.div
              aria-hidden="true"
              initial={{ scale: 0.4, opacity: 0.85 }}
              animate={{ scale: 2.2, opacity: 0 }}
              transition={{ duration: 0.7, ease: 'easeOut' }}
              style={{
                borderColor: rule.secondaryColor,
              }}
              className="pointer-events-none absolute inset-0 rounded-full border-2"
            />
          )}

          {/* Cyber Glow Top Accent */}
          {rule.preset === 'cyber-glow' && (
            <div
              aria-hidden="true"
              style={{
                background: `linear-gradient(90deg, ${rule.primaryColor}, ${rule.secondaryColor})`,
              }}
              className="absolute inset-x-0 top-0 h-[2px]"
            />
          )}

          {/* Shimmer sweep */}
          {!isHidden && <div className="pointer-events-none absolute inset-0 gift-shimmer-once" />}

          <div className="relative z-10 flex items-center gap-3.5">
            {customMediaUrl ? (
              <img
                src={customMediaUrl}
                alt={rule.label}
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-xl object-cover shrink-0 border border-white/25 shadow-lg"
              />
            ) : activeAlert.avatarUrl ? (
              <img
                src={activeAlert.avatarUrl}
                alt={activeAlert.author}
                referrerPolicy="no-referrer"
                className="w-12 h-12 rounded-full object-cover shrink-0 border-2 border-white/30 shadow-lg"
              />
            ) : (
              <div
                style={{
                  background: rule.useGradient
                    ? `linear-gradient(135deg, ${rule.primaryColor}, ${rule.secondaryColor})`
                    : rule.primaryColor,
                  boxShadow: `0 0 18px ${rule.primaryColor}66`,
                }}
                className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 text-white"
              >
                <Icon className="w-5 h-5" />
              </div>
            )}

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold tracking-wider uppercase text-white/75 mb-0.5">
                <Sparkles className="w-3 h-3" style={{ color: rule.secondaryColor }} />
                <span>{rule.label}</span>
              </div>

              <div
                style={{
                  fontSize: `${compactStage ? Math.max(14, rule.fontSize * 0.85) : rule.fontSize}px`,
                  lineHeight: 1.2,
                  ...(rule.useGradient
                    ? {
                        backgroundImage: `linear-gradient(90deg, #FFFFFF, ${rule.secondaryColor})`,
                        WebkitBackgroundClip: 'text',
                        color: 'transparent',
                      }
                    : { color: '#FFFFFF' }),
                }}
                className="font-bold tracking-tight break-words drop-shadow"
              >
                {headline}
              </div>

              {subline && (
                <p className="text-xs text-white/80 mt-0.5 leading-snug break-words">
                  {subline}
                </p>
              )}
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
});
