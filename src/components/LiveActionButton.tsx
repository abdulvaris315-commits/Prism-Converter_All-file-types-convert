import React, { useState } from 'react';
import { Loader2, Check, Download } from 'lucide-react';

interface LiveActionButtonProps {
  onClick: () => void | Promise<void>;
  disabled?: boolean;
  isLoading?: boolean;
  progress?: number; // 0 to 100
  label: string;
  loadingLabel?: string;
  variant?: 'primary' | 'success' | 'secondary';
  size?: 'sm' | 'md';
  icon?: React.ReactNode;
  className?: string;
}

export const LiveActionButton: React.FC<LiveActionButtonProps> = ({
  onClick,
  disabled = false,
  isLoading = false,
  progress = 0,
  label,
  loadingLabel,
  variant = 'primary',
  size = 'md',
  icon,
  className = '',
}) => {
  const baseStyles =
    variant === 'primary'
      ? 'bg-blue-600 text-white hover:bg-blue-700 border border-blue-600/20 shadow-sm'
      : variant === 'success'
        ? 'bg-emerald-600 text-white hover:bg-emerald-700 border border-emerald-600/20 shadow-sm'
        : 'bg-white/80 text-slate-800 hover:bg-white border border-slate-200/90 shadow-xs';

  const fillBarColor =
    variant === 'secondary' ? 'bg-blue-500/20' : 'bg-white/25';

  const sizeStyles = size === 'sm' ? 'px-3.5 py-1.5 text-xs' : 'px-5 py-2.5 text-sm';

  const clampedProgress = Math.max(0, Math.min(100, progress));

  return (
    <button
      type="button"
      disabled={disabled || isLoading}
      onClick={onClick}
      className={`relative overflow-hidden inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-all duration-200 active:scale-[0.98] disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap shrink-0 ${baseStyles} ${sizeStyles} ${className}`}
    >
      {/* Live Filling Progress Bar */}
      {isLoading && (
        <span
          aria-hidden="true"
          className={`absolute inset-y-0 left-0 transition-all duration-300 ease-out ${fillBarColor}`}
          style={{ width: `${Math.max(12, clampedProgress)}%` }}
        />
      )}

      <span className="relative z-10 inline-flex items-center gap-2">
        {isLoading ? (
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
        ) : (
          icon
        )}
        <span className="tabular-nums">
          {isLoading
            ? `${loadingLabel || 'Working...'}${clampedProgress > 0 ? ` ${Math.round(clampedProgress)}%` : ''}`
            : label}
        </span>
      </span>
    </button>
  );
};

interface LiveDownloadButtonProps {
  onDownload: () => void | Promise<void>;
  label?: string;
  size?: 'sm' | 'md';
  className?: string;
}

export const LiveDownloadButton: React.FC<LiveDownloadButtonProps> = ({
  onDownload,
  label = 'Save File',
  size = 'sm',
  className = '',
}) => {
  const [phase, setPhase] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [fill, setFill] = useState(0);

  const handleClick = async () => {
    if (phase === 'saving') return;
    setPhase('saving');
    setFill(35);
    await new Promise((r) => setTimeout(r, 150));
    setFill(85);
    await onDownload();
    await new Promise((r) => setTimeout(r, 140));
    setFill(100);
    setPhase('saved');
    setTimeout(() => {
      setPhase('idle');
      setFill(0);
    }, 1800);
  };

  const sizeStyles = size === 'sm' ? 'px-3.5 py-1.5 text-xs' : 'px-4 py-2.5 text-sm';

  return (
    <button
      type="button"
      onClick={handleClick}
      className={`relative overflow-hidden inline-flex items-center justify-center gap-1.5 rounded-xl font-medium transition-all duration-200 active:scale-[0.98] whitespace-nowrap shrink-0 shadow-sm ${
        phase === 'saved'
          ? 'bg-emerald-600 text-white border border-emerald-600/20'
          : 'bg-slate-900 text-white hover:bg-slate-800 border border-slate-900/15'
      } ${sizeStyles} ${className}`}
    >
      {phase === 'saving' && (
        <span
          aria-hidden="true"
          className="absolute inset-y-0 left-0 bg-white/25 transition-all duration-200 ease-out"
          style={{ width: `${fill}%` }}
        />
      )}
      <span className="relative z-10 inline-flex items-center gap-1.5">
        {phase === 'saving' ? (
          <>
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>Saving...</span>
          </>
        ) : phase === 'saved' ? (
          <>
            <Check className="w-3.5 h-3.5" />
            <span>Saved</span>
          </>
        ) : (
          <>
            <Download className="w-3.5 h-3.5" />
            <span>{label}</span>
          </>
        )}
      </span>
    </button>
  );
};
