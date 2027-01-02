interface LiquidProgressProps {
  value: number; // 0-100
  label?: string;
  sublabel?: string;
  showPercent?: boolean;
  height?: number;
  className?: string;
}

export function LiquidProgress({ value, label, sublabel, showPercent = false, height = 8, className = '' }: LiquidProgressProps) {
  const pct = Math.min(100, Math.max(0, value));

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      {(label || sublabel || showPercent) && (
        <div className="flex justify-between items-baseline">
          <div>
            {label && <span className="text-sm font-medium text-dark-peony font-body">{label}</span>}
            {sublabel && <span className="text-xs text-muted-mauve ml-1 font-body">{sublabel}</span>}
          </div>
          {showPercent && <span className="text-xs font-semibold text-deep-rose font-body">{pct}%</span>}
        </div>
      )}
      <div
        className="liquid-progress-track"
        style={{ height }}
        role="progressbar"
        aria-label={label || 'Progress'}
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="liquid-progress-fill"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
